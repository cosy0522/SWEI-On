import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { todayKST } from "@/lib/matching";

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const csvText = String(body.csv || "").trim();
    if (!csvText) {
      return NextResponse.json({ error: "CSV 내용을 입력하거나 파일을 선택해 주세요." }, { status: 400 });
    }

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return NextResponse.json(
        { error: "헤더 행과 최소 1개 이상의 데이터 행이 필요합니다." },
        { status: 400 }
      );
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idxOf = (names: string[]) => headers.findIndex((h) => names.includes(h));

    const iTitle = idxOf(["title", "공고명", "제목"]);
    if (iTitle < 0) {
      return NextResponse.json(
        { error: "필수 컬럼(title 또는 공고명)이 CSV 헤더에 없습니다." },
        { status: 400 }
      );
    }

    const iSub = idxOf(["subcategory", "분류"]);
    const iProg = idxOf(["programtype", "사업구분"]);
    const iOrg = idxOf(["org", "주관기관"]);
    const iTarget = idxOf(["target", "대상"]);
    const iEnd = idxOf(["enddate", "마감일"]);
    const iBenefit = idxOf(["benefit", "혜택"]);
    const iUrl = idxOf(["url", "원문링크"]);

    let imported = 0;
    const today = todayKST();

    for (let r = 1; r < Math.min(lines.length, 101); r++) {
      const cols = parseCsvLine(lines[r]);
      const title = (cols[iTitle] || "").trim();
      if (!title) continue;

      await prisma.notice.create({
        data: {
          slug: `csv-${Date.now().toString(36)}-${r}`,
          postedOn: today,
          title: title.slice(0, 200),
          category: (cols[iSub] || "교육·부트캠프").slice(0, 40),
          subcategory: (cols[iSub] || "교육·부트캠프").slice(0, 40),
          programType: (cols[iProg] || "SW중심대학").slice(0, 40),
          origin: "교내",
          org: (cols[iOrg] || "부산대 AI융합교육원").slice(0, 120),
          target: (cols[iTarget] || "부산대학교 재학생").slice(0, 300),
          applyPeriod: cols[iEnd] ? `~ ${cols[iEnd]}` : "원문 확인",
          benefit: (cols[iBenefit] || "").slice(0, 400),
          endDate: /^\d{4}-\d{2}-\d{2}$/.test(cols[iEnd] || "") ? cols[iEnd] : "",
          url: (cols[iUrl] || "").slice(0, 500),
          workflowStatus: "DRAFT",
          updatedByName: auth.user.name,
        },
      });
      imported++;
    }

    await recordAuditLog({
      actor: auth.user,
      action: "CREATE",
      targetType: "NOTICE",
      targetId: "csv-import",
      summary: `CSV 일괄 등록 완료 (${imported}건, 초안 상태)`,
    });

    return NextResponse.json({ ok: true, imported });
  } catch (err) {
    console.error("[POST /api/admin/notices/import]", err);
    return NextResponse.json({ error: "CSV 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
