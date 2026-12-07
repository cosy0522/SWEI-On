import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const RSS_URL = "https://swedu.pusan.ac.kr/bbs/swedu/2265/rssList.do?row=20";

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\}+$/g, "")
    .trim();
}

function inferMeta(title: string) {
  let subcategory = "교육·부트캠프";
  let programType = "SW중심대학";
  const trackTags: string[] = [];

  if (/장학/.test(title)) subcategory = "장학·지원금";
  else if (/해커톤|경진대회|공모전/.test(title)) subcategory = "공모전·해커톤";
  else if (/인턴십|현장실습|채용|취업/.test(title)) subcategory = "취업·인턴십";
  else if (/특강|세미나|설명회/.test(title)) subcategory = "특강·세미나";
  else if (/창업/.test(title)) subcategory = "창업·사업화";
  else if (/역량평가|수강|교수계획표/.test(title)) subcategory = "역량평가·학사";

  if (/부트캠프|PBL|마일스톤/.test(title)) {
    programType = "AI부트캠프";
    trackTags.push("AI부트캠프");
  } else if (/채용|인턴|메타넷|SK|Microsoft|부산정보/.test(title)) {
    programType = "산학·가치확산";
    trackTags.push("AI취업·인턴십");
  }
  if (/융합/.test(title)) trackTags.push("AI융합교육");
  if (/창업/.test(title)) trackTags.push("AI창업");
  if (trackTags.length === 0) trackTags.push("AI기본교육");

  const origin = /메타넷|SK AX|Microsoft|부산정보산업진흥원/.test(title) ? "교외" : "교내";
  return { subcategory, programType, trackTags, origin };
}

export async function POST() {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const res = await fetch(RSS_URL, {
      headers: { "User-Agent": "SWEI-On-RSS-Sync/1.0" },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ error: `RSS 조회 실패 (HTTP ${res.status})` }, { status: 502 });
    }
    const xml = await res.text();
    const itemMatches = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/gi));

    let added = 0;
    let skipped = 0;

    for (const m of itemMatches) {
      const block = m[1];
      const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "";
      const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "";
      const pubDateRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "";
      const descRaw = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || "";

      const title = decodeXml(titleRaw).slice(0, 200);
      const rawLink = decodeXml(linkRaw).replace(/\?layout=unknown$/i, "");
      if (!title || !rawLink) continue;

      const directUrl = rawLink.startsWith("http")
        ? rawLink
        : `https://swedu.pusan.ac.kr${rawLink.startsWith("/") ? "" : "/"}${rawLink}`;

      // Deduplicate by exact direct URL
      const exists = await prisma.notice.findFirst({ where: { url: directUrl } });
      if (exists) {
        skipped++;
        continue;
      }

      const postedOn =
        pubDateRaw.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ||
        new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
      const descClean = decodeXml(descRaw).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const meta = inferMeta(title);
      const artclId = directUrl.match(/\/(\d+)\/artclView\.do/)?.[1] || Date.now().toString(36);

      await prisma.notice.create({
        data: {
          slug: `swedu-${artclId}`,
          postedOn,
          title,
          category: meta.subcategory,
          subcategory: meta.subcategory,
          programType: meta.programType,
          origin: meta.origin,
          org: "부산대 AI융합교육원",
          target: "부산대학교 재학생 (세부 자격 원문 확인)",
          applyPeriod: "원문 공지 참조",
          benefit: descClean.slice(0, 180) || "세부 내용 원문 참조",
          howToApply: "원문 공지 내 신청 링크·서식 확인",
          statusLabel: "접수중",
          endDate: "",
          url: directUrl,
          trackTagsJson: JSON.stringify(meta.trackTags),
          memo: "AI융합교육원 공식 RSS에서 자동 수집된 공고입니다.",
          workflowStatus: "DRAFT",
          updatedByName: auth.user.name,
        },
      });
      added++;
    }

    await recordAuditLog({
      actor: auth.user,
      action: "CREATE",
      targetType: "NOTICE",
      targetId: "rss-sync",
      summary: `AI융합교육원 RSS 동기화: 신규 초안 ${added}건 추가 (기존 ${skipped}건 건너뜀)`,
    });

    return NextResponse.json({ ok: true, added, skipped });
  } catch (err) {
    console.error("[POST /api/admin/notices/sync-rss]", err);
    return NextResponse.json({ error: "RSS 동기화 중 오류가 발생했습니다." }, { status: 500 });
  }
}
