import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { safeJsonArray } from "@/lib/partners-types";

export const dynamic = "force-dynamic";

async function ensureSyncConfig() {
  return prisma.googleSheetsSyncConfig.upsert({
    where: { key: "students" },
    update: {},
    create: {
      key: "students",
      ownerEmail: "cosy0522jdh@gmail.com",
      sheetName: "교육이수생_이력DB",
      webhookSecret: `swei_gs_${crypto.randomBytes(12).toString("hex")}`,
      lastSyncStatus: "READY",
    },
  });
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const [students, syncConfig, syncLogs] = await Promise.all([
    prisma.studentRecord.findMany({
      orderBy: [{ cohort: "desc" }, { score: "desc" }, { studentNo: "asc" }],
    }),
    ensureSyncConfig(),
    prisma.syncHistoryLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  const formatted = students.map((s) => ({
    ...s,
    skills: safeJsonArray(s.skillsJson),
    syncedAt: s.syncedAt ? s.syncedAt.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  }));

  const completed = formatted.filter(
    (s) => s.completionStatus === "이수완료" || s.completionStatus === "우수수료"
  ).length;
  const careerSuccess = formatted.filter((s) =>
    ["취업완료", "인턴십참여", "창업", "대학원진학"].includes(s.careerStatus)
  ).length;
  const consentCount = formatted.filter((s) => s.talentRecommendConsent).length;
  const avgScore =
    formatted.length > 0
      ? Number((formatted.reduce((sum, s) => sum + s.score, 0) / formatted.length).toFixed(1))
      : 0;

  return NextResponse.json({
    students: formatted,
    summary: {
      total: formatted.length,
      completed,
      completionRate: formatted.length > 0 ? Math.round((completed / formatted.length) * 100) : 0,
      careerSuccess,
      careerRate: formatted.length > 0 ? Math.round((careerSuccess / formatted.length) * 100) : 0,
      consentCount,
      avgScore,
    },
    syncConfig: {
      ...syncConfig,
      lastSyncAt: syncConfig.lastSyncAt ? syncConfig.lastSyncAt.toISOString() : null,
      updatedAt: syncConfig.updatedAt.toISOString(),
    },
    syncLogs: syncLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const b = await req.json();
    const studentNo = String(b.studentNo || "").trim();
    const name = String(b.name || "").trim();
    if (!studentNo || !name) {
      return NextResponse.json({ error: "학번과 성명은 필수입니다." }, { status: 400 });
    }

    const skills: string[] = Array.isArray(b.skills)
      ? b.skills.map(String).map((s: string) => s.trim()).filter(Boolean)
      : String(b.skills || "")
          .split(/[,;|]/)
          .map((s) => s.trim())
          .filter(Boolean);

    const created = await prisma.studentRecord.create({
      data: {
        studentNo,
        name,
        college: String(b.college || "정보의생명공학대학").trim(),
        department: String(b.department || "정보컴퓨터공학부").trim(),
        grade: String(b.grade || "4학년").trim(),
        email: String(b.email || "").trim(),
        phone: String(b.phone || "").trim(),
        programName: String(b.programName || "AI부트캠프(첨단산업)").trim(),
        cohort: String(b.cohort || "2026-2학기").trim(),
        completionStatus: String(b.completionStatus || "이수완료").trim(),
        completedAt: String(b.completedAt || "").trim(),
        score: Math.min(100, Math.max(0, Number(b.score ?? 85) || 0)),
        topcitLevel: String(b.topcitLevel || "미응시").trim(),
        milestonePoints: Math.max(0, Number(b.milestonePoints ?? 0) || 0),
        skillsJson: JSON.stringify(skills),
        projectTitle: String(b.projectTitle || "").trim(),
        awardHistory: String(b.awardHistory || "").trim(),
        careerStatus: String(b.careerStatus || "재학중").trim(),
        companyOrLab: String(b.companyOrLab || "").trim(),
        talentRecommendConsent: Boolean(b.talentRecommendConsent),
        memo: String(b.memo || "").trim(),
        sheetRowKey: `ROW-${studentNo}`,
        syncedAt: new Date(),
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: "CREATE",
      targetType: "STUDENT_RECORD",
      targetId: created.id,
      summary: `교육이수생 학생이력 신규 등록 [${created.studentNo} ${created.name}]`,
    });

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json({ error: "이미 등록된 학번입니다." }, { status: 409 });
    }
    return NextResponse.json({ error: "학생이력 등록 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const b = await req.json();
    const id = String(b.id || "");
    if (!id) return NextResponse.json({ error: "학생 ID가 필요합니다." }, { status: 400 });

    const existing = await prisma.studentRecord.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "학생 기록을 찾을 수 없습니다." }, { status: 404 });

    const skills: string[] = Array.isArray(b.skills)
      ? b.skills.map(String).map((s: string) => s.trim()).filter(Boolean)
      : typeof b.skills === "string"
        ? b.skills
            .split(/[,;|]/)
            .map((s: string) => s.trim())
            .filter(Boolean)
        : safeJsonArray(existing.skillsJson);

    const updated = await prisma.studentRecord.update({
      where: { id },
      data: {
        studentNo: b.studentNo !== undefined ? String(b.studentNo).trim() : existing.studentNo,
        name: b.name !== undefined ? String(b.name).trim() : existing.name,
        college: b.college !== undefined ? String(b.college).trim() : existing.college,
        department: b.department !== undefined ? String(b.department).trim() : existing.department,
        grade: b.grade !== undefined ? String(b.grade).trim() : existing.grade,
        email: b.email !== undefined ? String(b.email).trim() : existing.email,
        phone: b.phone !== undefined ? String(b.phone).trim() : existing.phone,
        programName: b.programName !== undefined ? String(b.programName).trim() : existing.programName,
        cohort: b.cohort !== undefined ? String(b.cohort).trim() : existing.cohort,
        completionStatus:
          b.completionStatus !== undefined ? String(b.completionStatus).trim() : existing.completionStatus,
        completedAt: b.completedAt !== undefined ? String(b.completedAt).trim() : existing.completedAt,
        score: b.score !== undefined ? Math.min(100, Math.max(0, Number(b.score) || 0)) : existing.score,
        topcitLevel: b.topcitLevel !== undefined ? String(b.topcitLevel).trim() : existing.topcitLevel,
        milestonePoints:
          b.milestonePoints !== undefined
            ? Math.max(0, Number(b.milestonePoints) || 0)
            : existing.milestonePoints,
        skillsJson: JSON.stringify(skills),
        projectTitle: b.projectTitle !== undefined ? String(b.projectTitle).trim() : existing.projectTitle,
        awardHistory: b.awardHistory !== undefined ? String(b.awardHistory).trim() : existing.awardHistory,
        careerStatus: b.careerStatus !== undefined ? String(b.careerStatus).trim() : existing.careerStatus,
        companyOrLab: b.companyOrLab !== undefined ? String(b.companyOrLab).trim() : existing.companyOrLab,
        talentRecommendConsent:
          typeof b.talentRecommendConsent === "boolean"
            ? b.talentRecommendConsent
            : existing.talentRecommendConsent,
        memo: b.memo !== undefined ? String(b.memo).trim() : existing.memo,
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: "UPDATE_DRAFT",
      targetType: "STUDENT_RECORD",
      targetId: updated.id,
      summary: `교육이수생 학생이력 수정 [${updated.studentNo} ${updated.name}]`,
    });

    return NextResponse.json({ ok: true, id: updated.id });
  } catch {
    return NextResponse.json({ error: "학생이력 수정 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "삭제할 ID가 필요합니다." }, { status: 400 });

  const existing = await prisma.studentRecord.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "대상을 찾을 수 없습니다." }, { status: 404 });

  await prisma.studentRecord.delete({ where: { id } });

  await recordAuditLog({
    actor: auth.user,
    action: "DELETE",
    targetType: "STUDENT_RECORD",
    targetId: id,
    summary: `교육이수생 학생이력 삭제 [${existing.studentNo} ${existing.name}]`,
  });

  return NextResponse.json({ ok: true });
}
