import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canApprove, requireAdmin } from "@/lib/auth";
import { bannerPayloadSchema, safeJsonParse } from "@/lib/cms-types";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const banners = await prisma.banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });
  return NextResponse.json({ banners });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = bannerPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "배너 입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const wantStatus = body.workflowStatus === "PENDING_REVIEW" ? "PENDING_REVIEW" : "DRAFT";
    const created = await prisma.banner.create({
      data: {
        ...parsed.data,
        workflowStatus: wantStatus,
        updatedByName: auth.user.name,
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: "CREATE",
      targetType: "BANNER",
      targetId: created.id,
      summary: `배너 등록 (${wantStatus}): ${created.title}`,
    });

    return NextResponse.json({ ok: true, banner: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/banners]", err);
    return NextResponse.json({ error: "배너 생성에 실패했습니다." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const id = String(body.id || "");
    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "배너를 찾을 수 없습니다." }, { status: 404 });

    const parsed = bannerPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "배너 입력값을 확인해 주세요." }, { status: 400 });
    }

    const submit = body.submit === true;
    const updated = await prisma.banner.update({
      where: { id },
      data:
        existing.workflowStatus === "PUBLISHED"
          ? {
              draftPayloadJson: JSON.stringify(parsed.data),
              workflowStatus: submit ? "PENDING_REVIEW" : "DRAFT",
              rejectReason: null,
              updatedByName: auth.user.name,
            }
          : {
              ...parsed.data,
              draftPayloadJson: null,
              workflowStatus: submit ? "PENDING_REVIEW" : "DRAFT",
              rejectReason: null,
              updatedByName: auth.user.name,
            },
    });

    await recordAuditLog({
      actor: auth.user,
      action: submit ? "SUBMIT" : "UPDATE_DRAFT",
      targetType: "BANNER",
      targetId: id,
      summary: `배너 수정: ${parsed.data.title}`,
    });

    return NextResponse.json({ ok: true, banner: updated });
  } catch (err) {
    console.error("[PUT /api/admin/banners]", err);
    return NextResponse.json({ error: "배너 수정에 실패했습니다." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const id = String(body.id || "");
  const action = String(body.action || "");
  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "배너를 찾을 수 없습니다." }, { status: 404 });

  if (action === "submit") {
    const updated = await prisma.banner.update({
      where: { id },
      data: { workflowStatus: "PENDING_REVIEW", rejectReason: null, updatedByName: auth.user.name },
    });
    return NextResponse.json({ ok: true, banner: updated });
  }

  if (!canApprove(auth.user.role)) {
    return NextResponse.json({ error: "승인자 이상 권한이 필요합니다." }, { status: 403 });
  }

  if (action === "reject") {
    const reason = String(body.reason || "보완 필요");
    const updated = await prisma.banner.update({
      where: { id },
      data: { workflowStatus: "REJECTED", rejectReason: reason },
    });
    await recordAuditLog({
      actor: auth.user,
      action: "REJECT",
      targetType: "BANNER",
      targetId: id,
      summary: `배너 반려: ${existing.title} (${reason})`,
    });
    return NextResponse.json({ ok: true, banner: updated });
  }

  if (action === "approve") {
    const draft = safeJsonParse<Record<string, unknown> | null>(existing.draftPayloadJson, null);
    const updated = await prisma.banner.update({
      where: { id },
      data: {
        ...(draft
          ? {
              title: String(draft.title ?? existing.title),
              subtitle: String(draft.subtitle ?? existing.subtitle),
              eyebrow: String(draft.eyebrow ?? existing.eyebrow),
              ctaText: String(draft.ctaText ?? existing.ctaText),
              ctaLink: String(draft.ctaLink ?? existing.ctaLink),
              imageUrl: String(draft.imageUrl ?? existing.imageUrl),
              placement: String(draft.placement ?? existing.placement),
              startDate: String(draft.startDate ?? existing.startDate),
              endDate: String(draft.endDate ?? existing.endDate),
              sortOrder: Number(draft.sortOrder ?? existing.sortOrder),
              isVisible: Boolean(draft.isVisible ?? existing.isVisible),
            }
          : {}),
        draftPayloadJson: null,
        workflowStatus: "PUBLISHED",
        rejectReason: null,
        approvedByName: auth.user.name,
        publishedAt: new Date(),
      },
    });
    await recordAuditLog({
      actor: auth.user,
      action: "APPROVE",
      targetType: "BANNER",
      targetId: id,
      summary: `배너 게시 승인: ${updated.title}`,
    });
    return NextResponse.json({ ok: true, banner: updated });
  }

  return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID가 필요합니다." }, { status: 400 });

  await prisma.banner.delete({ where: { id } });
  await recordAuditLog({
    actor: auth.user,
    action: "DELETE",
    targetType: "BANNER",
    targetId: id,
    summary: `배너 삭제 (${id})`,
  });
  return NextResponse.json({ ok: true });
}
