import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { safeJsonArray } from "@/lib/partners-types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const [proposals, recommendations, talents] = await Promise.all([
    prisma.partnerProposal.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.talentRecommendationRequest.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.talentProfile.findMany({ orderBy: { codeName: "asc" } }),
  ]);

  return NextResponse.json({
    proposals: proposals.map((p) => ({
      ...p,
      requiredSkills: safeJsonArray(p.requiredSkillsJson),
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    })),
    recommendations: recommendations.map((r) => ({
      ...r,
      preferredTalentIds: safeJsonArray(r.preferredTalentIdsJson),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
    talents: talents.map((t) => ({
      ...t,
      skills: safeJsonArray(t.skillsJson),
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const kind = String(body.kind || "");
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "대상 ID가 필요합니다." }, { status: 400 });

    if (kind === "proposal") {
      const existing = await prisma.partnerProposal.findUnique({ where: { id } });
      if (!existing) return NextResponse.json({ error: "제안서를 찾을 수 없습니다." }, { status: 404 });

      const status = body.status ? String(body.status) : existing.status;
      const isPublic =
        typeof body.isPublic === "boolean"
          ? body.isPublic
          : status === "APPROVED"
            ? true
            : status === "REJECTED" || status === "PENDING"
              ? false
              : existing.isPublic;
      const adminNote =
        typeof body.adminNote === "string" ? body.adminNote : existing.adminNote;

      const updated = await prisma.partnerProposal.update({
        where: { id },
        data: { status, isPublic, adminNote },
      });

      await recordAuditLog({
        actor: auth.user,
        action: status === "APPROVED" ? "APPROVE" : "UPDATE_DRAFT",
        targetType: "PARTNER_PROPOSAL",
        targetId: id,
        summary: `기업 산학제안 [${updated.companyName}] 상태 변경 → ${status} (공개:${isPublic ? "Y" : "N"})`,
      });

      return NextResponse.json({ ok: true, item: updated });
    }

    if (kind === "recommendation") {
      const existing = await prisma.talentRecommendationRequest.findUnique({ where: { id } });
      if (!existing) return NextResponse.json({ error: "추천 요청을 찾을 수 없습니다." }, { status: 404 });

      const status = body.status ? String(body.status) : existing.status;
      const adminNote =
        typeof body.adminNote === "string" ? body.adminNote : existing.adminNote;

      const updated = await prisma.talentRecommendationRequest.update({
        where: { id },
        data: { status, adminNote },
      });

      await recordAuditLog({
        actor: auth.user,
        action: "UPDATE_DRAFT",
        targetType: "TALENT_REQUEST",
        targetId: id,
        summary: `인재 추천 요청 [${updated.companyName} · ${updated.positionTitle}] 상태 변경 → ${status}`,
      });

      return NextResponse.json({ ok: true, item: updated });
    }

    if (kind === "talent") {
      const existing = await prisma.talentProfile.findUnique({ where: { id } });
      if (!existing) return NextResponse.json({ error: "이수생 프로필을 찾을 수 없습니다." }, { status: 404 });

      const isActive =
        typeof body.isActive === "boolean" ? body.isActive : !existing.isActive;
      const updated = await prisma.talentProfile.update({
        where: { id },
        data: { isActive },
      });

      await recordAuditLog({
        actor: auth.user,
        action: "UPDATE_DRAFT",
        targetType: "TALENT_PROFILE",
        targetId: id,
        summary: `AI 이수생 인재풀 [${updated.codeName}] 공개 상태 → ${isActive ? "활성" : "비활성"}`,
      });

      return NextResponse.json({ ok: true, item: updated });
    }

    return NextResponse.json({ error: "유효하지 않은 요청 유형입니다." }, { status: 400 });
  } catch (err) {
    console.error("Admin partners PATCH error:", err);
    return NextResponse.json({ error: "상태 업데이트 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const codeName = String(body.codeName || "").trim();
    const headline = String(body.headline || "").trim();
    const completedProgram = String(body.completedProgram || "AI부트캠프(첨단산업)").trim();
    const major = String(body.major || "").trim();
    const projectSummary = String(body.projectSummary || "").trim();

    if (!codeName || !headline || !major || !projectSummary) {
      return NextResponse.json(
        { error: "코드명, 한줄 소개, 전공, 대표 프로젝트 실적을 모두 입력해주세요." },
        { status: 400 }
      );
    }

    const skills = Array.isArray(body.skills)
      ? body.skills.map(String).filter(Boolean)
      : String(body.skills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    const created = await prisma.talentProfile.create({
      data: {
        codeName,
        headline,
        completedProgram,
        major,
        skillsJson: JSON.stringify(skills),
        projectSummary,
        awardOrCert: String(body.awardOrCert || "").trim(),
        availableFrom: String(body.availableFrom || "즉시 가능").trim(),
        desiredRole: String(body.desiredRole || "AI 엔지니어").trim(),
        isActive: true,
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: "CREATE",
      targetType: "TALENT_PROFILE",
      targetId: created.id,
      summary: `AI 이수생 인재풀 신규 등록 [${created.codeName}]`,
    });

    return NextResponse.json({ ok: true, item: created }, { status: 201 });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json({ error: "이미 존재하는 이수생 코드명입니다." }, { status: 409 });
    }
    return NextResponse.json({ error: "인재 프로필 등록 중 오류가 발생했습니다." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "";
  const id = searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "ID가 필요합니다." }, { status: 400 });

  if (kind === "proposal") {
    await prisma.partnerProposal.delete({ where: { id } });
  } else if (kind === "recommendation") {
    await prisma.talentRecommendationRequest.delete({ where: { id } });
  } else if (kind === "talent") {
    await prisma.talentProfile.delete({ where: { id } });
  } else {
    return NextResponse.json({ error: "잘못된 삭제 유형입니다." }, { status: 400 });
  }

  await recordAuditLog({
    actor: auth.user,
    action: "DELETE",
    targetType: `B2B2C_${kind.toUpperCase()}`,
    targetId: id,
    summary: `B2B2C 항목 삭제 (${kind}: ${id})`,
  });

  return NextResponse.json({ ok: true });
}
