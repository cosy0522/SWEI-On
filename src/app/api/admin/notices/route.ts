import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canApprove, requireAdmin } from "@/lib/auth";
import { noticePayloadSchema, safeJsonParse } from "@/lib/cms-types";
import { recordAuditLog } from "@/lib/audit";
import { mapDbNotice } from "@/lib/public-data";

export const dynamic = "force-dynamic";

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  return `${base || "notice"}-${Date.now().toString(36)}`;
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const rows = await prisma.notice.findMany({
    orderBy: [{ updatedAt: "desc" }],
  });

  return NextResponse.json({
    notices: rows.map((r) => ({
      ...mapDbNotice(r, false),
      draftPayload: safeJsonParse(r.draftPayloadJson, null),
      rejectReason: r.rejectReason,
      updatedByName: r.updatedByName,
      approvedByName: r.approvedByName,
      publishedAt: r.publishedAt,
      updatedAt: r.updatedAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = noticePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "공고 입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const wantStatus = body.workflowStatus === "PENDING_REVIEW" ? "PENDING_REVIEW" : "DRAFT";

    const created = await prisma.notice.create({
      data: {
        slug: slugify(d.title),
        postedOn: d.postedOn,
        title: d.title,
        category: d.category,
        subcategory: d.subcategory,
        programType: d.programType,
        origin: d.origin,
        org: d.org,
        target: d.target,
        applyPeriod: d.applyPeriod,
        schedule: d.schedule,
        scale: d.scale,
        benefit: d.benefit,
        howToApply: d.howToApply,
        statusLabel: d.statusLabel,
        endDate: d.endDate,
        url: d.url,
        posterUrl: d.posterUrl,
        collegesJson: JSON.stringify(d.colleges),
        deptsJson: JSON.stringify(d.depts),
        gradesJson: JSON.stringify(d.grades),
        course: d.course,
        trackTagsJson: JSON.stringify(d.trackTags),
        memo: d.memo,
        isFeatured: d.isFeatured,
        workflowStatus: wantStatus,
        updatedByName: auth.user.name,
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: "CREATE",
      targetType: "NOTICE",
      targetId: created.id,
      summary: `공고 생성 (${wantStatus}): ${d.title}`,
      after: d,
    });

    return NextResponse.json({ ok: true, notice: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/notices]", err);
    return NextResponse.json({ error: "공고 생성에 실패했습니다." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "공고 ID가 필요합니다." }, { status: 400 });

    const existing = await prisma.notice.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "공고를 찾을 수 없습니다." }, { status: 404 });

    const parsed = noticePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "공고 입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const submitForReview = body.submit === true;

    // If already PUBLISHED, keep live columns intact and save edits into draftPayloadJson until approved!
    if (existing.workflowStatus === "PUBLISHED") {
      const updated = await prisma.notice.update({
        where: { id },
        data: {
          draftPayloadJson: JSON.stringify(d),
          workflowStatus: submitForReview ? "PENDING_REVIEW" : "DRAFT",
          rejectReason: null,
          updatedByName: auth.user.name,
        },
      });
      await recordAuditLog({
        actor: auth.user,
        action: submitForReview ? "SUBMIT" : "UPDATE_DRAFT",
        targetType: "NOTICE",
        targetId: id,
        summary: `게시 중 공고 수정 초안 저장: ${d.title}`,
        after: d,
      });
      return NextResponse.json({ ok: true, notice: updated });
    }

    const updated = await prisma.notice.update({
      where: { id },
      data: {
        postedOn: d.postedOn,
        title: d.title,
        category: d.category,
        subcategory: d.subcategory,
        programType: d.programType,
        origin: d.origin,
        org: d.org,
        target: d.target,
        applyPeriod: d.applyPeriod,
        schedule: d.schedule,
        scale: d.scale,
        benefit: d.benefit,
        howToApply: d.howToApply,
        statusLabel: d.statusLabel,
        endDate: d.endDate,
        url: d.url,
        posterUrl: d.posterUrl,
        collegesJson: JSON.stringify(d.colleges),
        deptsJson: JSON.stringify(d.depts),
        gradesJson: JSON.stringify(d.grades),
        course: d.course,
        trackTagsJson: JSON.stringify(d.trackTags),
        memo: d.memo,
        isFeatured: d.isFeatured,
        draftPayloadJson: null,
        workflowStatus: submitForReview ? "PENDING_REVIEW" : "DRAFT",
        rejectReason: null,
        updatedByName: auth.user.name,
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: submitForReview ? "SUBMIT" : "UPDATE_DRAFT",
      targetType: "NOTICE",
      targetId: id,
      summary: `공고 수정: ${d.title}`,
      after: d,
    });

    return NextResponse.json({ ok: true, notice: updated });
  } catch (err) {
    console.error("[PUT /api/admin/notices]", err);
    return NextResponse.json({ error: "공고 수정에 실패했습니다." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const id = String(body.id || "");
    const action = String(body.action || "");
    const reason = String(body.reason || "").trim();

    const existing = await prisma.notice.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "공고를 찾을 수 없습니다." }, { status: 404 });

    if (action === "submit") {
      const updated = await prisma.notice.update({
        where: { id },
        data: { workflowStatus: "PENDING_REVIEW", rejectReason: null, updatedByName: auth.user.name },
      });
      await recordAuditLog({
        actor: auth.user,
        action: "SUBMIT",
        targetType: "NOTICE",
        targetId: id,
        summary: `공고 승인 요청: ${existing.title}`,
      });
      return NextResponse.json({ ok: true, notice: updated });
    }

    if (!canApprove(auth.user.role)) {
      return NextResponse.json(
        { error: "공고 게시 승인·반려는 승인자(APPROVER) 이상 권한이 필요합니다." },
        { status: 403 }
      );
    }

    if (action === "reject") {
      const msg = reason || "내용 보완 후 다시 요청해 주세요.";
      const updated = await prisma.notice.update({
        where: { id },
        data: { workflowStatus: "REJECTED", rejectReason: msg },
      });
      await recordAuditLog({
        actor: auth.user,
        action: "REJECT",
        targetType: "NOTICE",
        targetId: id,
        summary: `공고 반려 (${existing.title}): ${msg}`,
      });
      return NextResponse.json({ ok: true, notice: updated });
    }

    if (action === "approve") {
      const draft = safeJsonParse<Record<string, unknown> | null>(existing.draftPayloadJson, null);
      const mergeData = draft
        ? {
            postedOn: String(draft.postedOn ?? existing.postedOn),
            title: String(draft.title ?? existing.title),
            category: String(draft.category ?? existing.category),
            subcategory: String(draft.subcategory ?? existing.subcategory),
            programType: String(draft.programType ?? existing.programType),
            origin: String(draft.origin ?? existing.origin),
            org: String(draft.org ?? existing.org),
            target: String(draft.target ?? existing.target),
            applyPeriod: String(draft.applyPeriod ?? existing.applyPeriod),
            schedule: String(draft.schedule ?? existing.schedule),
            scale: String(draft.scale ?? existing.scale),
            benefit: String(draft.benefit ?? existing.benefit),
            howToApply: String(draft.howToApply ?? existing.howToApply),
            statusLabel: String(draft.statusLabel ?? existing.statusLabel),
            endDate: String(draft.endDate ?? existing.endDate),
            url: String(draft.url ?? existing.url),
            posterUrl: String(draft.posterUrl ?? existing.posterUrl),
            collegesJson: JSON.stringify(draft.colleges ?? safeJsonParse(existing.collegesJson, [])),
            deptsJson: JSON.stringify(draft.depts ?? safeJsonParse(existing.deptsJson, [])),
            gradesJson: JSON.stringify(draft.grades ?? safeJsonParse(existing.gradesJson, [])),
            course: String(draft.course ?? existing.course),
            trackTagsJson: JSON.stringify(draft.trackTags ?? safeJsonParse(existing.trackTagsJson, [])),
            memo: String(draft.memo ?? existing.memo),
            isFeatured: Boolean(draft.isFeatured ?? existing.isFeatured),
          }
        : {};

      const updated = await prisma.notice.update({
        where: { id },
        data: {
          ...mergeData,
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
        targetType: "NOTICE",
        targetId: id,
        summary: `공고 게시 승인: ${updated.title}`,
      });
      return NextResponse.json({ ok: true, notice: updated });
    }

    return NextResponse.json({ error: "지원하지 않는 액션입니다." }, { status: 400 });
  } catch (err) {
    console.error("[PATCH /api/admin/notices]", err);
    return NextResponse.json({ error: "공고 상태 변경에 실패했습니다." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "공고 ID가 필요합니다." }, { status: 400 });

  const existing = await prisma.notice.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "공고를 찾을 수 없습니다." }, { status: 404 });

  await prisma.notice.delete({ where: { id } });
  await recordAuditLog({
    actor: auth.user,
    action: "DELETE",
    targetType: "NOTICE",
    targetId: id,
    summary: `공고 삭제: ${existing.title}`,
  });

  return NextResponse.json({ ok: true });
}
