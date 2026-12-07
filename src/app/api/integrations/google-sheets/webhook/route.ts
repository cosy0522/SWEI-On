import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  mapRowToStudentInput,
  STUDENT_SHEET_HEADERS,
  type ParsedStudentInput,
} from "@/lib/google-sheets";
import { safeJsonArray } from "@/lib/partners-types";

export const dynamic = "force-dynamic";

async function verifySecret(req: NextRequest) {
  const secret = req.headers.get("x-swei-secret") || "";
  const cfg = await prisma.googleSheetsSyncConfig.findUnique({ where: { key: "students" } });
  if (!cfg || !cfg.webhookSecret || secret !== cfg.webhookSecret) {
    return null;
  }
  return cfg;
}

// Google Apps Script -> Pull SWEI-On Student DB into Google Sheets
export async function GET(req: NextRequest) {
  const cfg = await verifySecret(req);
  if (!cfg) {
    return NextResponse.json({ error: "인증 토큰(x-swei-secret)이 일치하지 않습니다." }, { status: 401 });
  }

  const students = await prisma.studentRecord.findMany({
    orderBy: [{ cohort: "desc" }, { studentNo: "asc" }],
  });

  const rows = students.map((s) => [
    s.studentNo,
    s.name,
    s.college,
    s.department,
    s.grade,
    s.email,
    s.phone,
    s.programName,
    s.cohort,
    s.completionStatus,
    s.completedAt,
    s.score,
    s.topcitLevel,
    s.milestonePoints,
    safeJsonArray(s.skillsJson).join("; "),
    s.projectTitle,
    s.awardHistory,
    s.careerStatus,
    s.companyOrLab,
    s.talentRecommendConsent ? "Y" : "N",
    s.memo,
  ]);

  return NextResponse.json({
    ok: true,
    ownerEmail: cfg.ownerEmail,
    sheetName: cfg.sheetName,
    headers: Array.from(STUDENT_SHEET_HEADERS),
    rows,
  });
}

// Google Apps Script -> Push Google Sheets rows into SWEI-On DB
export async function POST(req: NextRequest) {
  const cfg = await verifySecret(req);
  if (!cfg) {
    return NextResponse.json({ error: "인증 토큰(x-swei-secret)이 일치하지 않습니다." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rawRows: Record<string, string>[] = Array.isArray(body.rows) ? body.rows : [];
    const actorEmail = String(
      body.actorEmail || req.headers.get("x-swei-actor") || cfg.ownerEmail || "cosy0522jdh@gmail.com"
    ).trim();

    const mapped = rawRows.map(mapRowToStudentInput).filter(Boolean) as ParsedStudentInput[];
    const skipped = rawRows.length - mapped.length;

    let inserted = 0;
    let updated = 0;
    const now = new Date();

    for (const s of mapped) {
      const existing = await prisma.studentRecord.findUnique({
        where: { studentNo: s.studentNo },
        select: { id: true },
      });
      const data = {
        name: s.name,
        college: s.college,
        department: s.department,
        grade: s.grade,
        email: s.email,
        phone: s.phone,
        programName: s.programName,
        cohort: s.cohort,
        completionStatus: s.completionStatus,
        completedAt: s.completedAt,
        score: s.score,
        topcitLevel: s.topcitLevel,
        milestonePoints: s.milestonePoints,
        skillsJson: JSON.stringify(s.skills),
        projectTitle: s.projectTitle,
        awardHistory: s.awardHistory,
        careerStatus: s.careerStatus,
        companyOrLab: s.companyOrLab,
        talentRecommendConsent: s.talentRecommendConsent,
        memo: s.memo,
        sheetRowKey: `GAS-${s.studentNo}`,
        syncedAt: now,
      };
      if (existing) {
        await prisma.studentRecord.update({ where: { id: existing.id }, data });
        updated++;
      } else {
        await prisma.studentRecord.create({ data: { studentNo: s.studentNo, ...data } });
        inserted++;
      }
    }

    const summary = `Google Apps Script 웹훅 수신 완료: 신규 ${inserted}명 · 갱신 ${updated}명 (건너뜀 ${skipped}건)`;
    await prisma.googleSheetsSyncConfig.update({
      where: { key: "students" },
      data: {
        lastSyncAt: now,
        lastSyncStatus: "SUCCESS",
        lastSyncSummary: summary,
      },
    });
    await prisma.syncHistoryLog.create({
      data: {
        direction: "WEBHOOK_PUSH",
        status: "SUCCESS",
        insertedCount: inserted,
        updatedCount: updated,
        skippedCount: skipped,
        summary,
        actorEmail,
      },
    });

    return NextResponse.json({ ok: true, inserted, updated, skipped, summary });
  } catch (err) {
    console.error("[POST /api/integrations/google-sheets/webhook]", err);
    return NextResponse.json({ error: "웹훅 데이터 처리 중 오류 발생" }, { status: 500 });
  }
}
