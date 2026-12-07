import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canApprove, requireAdmin } from "@/lib/auth";
import { communityPostSchema, safeJsonParse } from "@/lib/cms-types";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const rows = await prisma.communityPost.findMany({
    orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json({
    posts: rows.map((p) => ({
      ...p,
      attachments: safeJsonParse<{ name: string; url: string }[]>(p.attachmentsJson, []),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const parsed = communityPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "게시글 입력값을 확인해 주세요." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const wantStatus = body.workflowStatus === "PENDING_REVIEW" ? "PENDING_REVIEW" : "DRAFT";

  const created = await prisma.communityPost.create({
    data: {
      boardType: d.boardType,
      title: d.title,
      content: d.content,
      authorName: d.authorName,
      isPinned: d.isPinned,
      thumbnailUrl: d.thumbnailUrl,
      attachmentsJson: JSON.stringify(d.attachments),
      answerContent: d.answerContent,
      answeredAt: d.answerContent ? new Date() : null,
      workflowStatus: wantStatus,
      updatedByName: auth.user.name,
    },
  });

  await recordAuditLog({
    actor: auth.user,
    action: "CREATE",
    targetType: "COMMUNITY",
    targetId: created.id,
    summary: `게시글 작성 [${d.boardType}]: ${d.title}`,
  });

  return NextResponse.json({ ok: true, post: created }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const id = String(body.id || "");
  const existing = await prisma.communityPost.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });

  const parsed = communityPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "입력값을 확인해 주세요." }, { status: 400 });
  }
  const d = parsed.data;
  const submit = body.submit === true;

  // Answering a published Q&A can be immediately reflected if approver+, otherwise goes to workflow
  const isQnaAnswerOnly =
    existing.boardType === "QNA" &&
    existing.workflowStatus === "PUBLISHED" &&
    d.answerContent &&
    canApprove(auth.user.role);

  const updated = await prisma.communityPost.update({
    where: { id },
    data: isQnaAnswerOnly
      ? {
          answerContent: d.answerContent,
          answeredAt: new Date(),
          approvedByName: auth.user.name,
        }
      : {
          boardType: d.boardType,
          title: d.title,
          content: d.content,
          authorName: d.authorName,
          isPinned: d.isPinned,
          thumbnailUrl: d.thumbnailUrl,
          attachmentsJson: JSON.stringify(d.attachments),
          answerContent: d.answerContent,
          answeredAt: d.answerContent ? new Date() : existing.answeredAt,
          workflowStatus: submit ? "PENDING_REVIEW" : "DRAFT",
          rejectReason: null,
          updatedByName: auth.user.name,
        },
  });

  await recordAuditLog({
    actor: auth.user,
    action: isQnaAnswerOnly ? "APPROVE" : submit ? "SUBMIT" : "UPDATE_DRAFT",
    targetType: "COMMUNITY",
    targetId: id,
    summary: isQnaAnswerOnly ? `Q&A 답변 등록: ${d.title}` : `게시글 수정: ${d.title}`,
  });

  return NextResponse.json({ ok: true, post: updated });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const id = String(body.id || "");
  const action = String(body.action || "");
  const existing = await prisma.communityPost.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "게시글을 찾을 수 없습니다." }, { status: 404 });

  if (action === "submit") {
    const updated = await prisma.communityPost.update({
      where: { id },
      data: { workflowStatus: "PENDING_REVIEW", rejectReason: null, updatedByName: auth.user.name },
    });
    return NextResponse.json({ ok: true, post: updated });
  }

  if (!canApprove(auth.user.role)) {
    return NextResponse.json({ error: "승인자 이상 권한이 필요합니다." }, { status: 403 });
  }

  if (action === "reject") {
    const reason = String(body.reason || "보완 필요");
    const updated = await prisma.communityPost.update({
      where: { id },
      data: { workflowStatus: "REJECTED", rejectReason: reason },
    });
    await recordAuditLog({
      actor: auth.user,
      action: "REJECT",
      targetType: "COMMUNITY",
      targetId: id,
      summary: `게시글 반려: ${existing.title} (${reason})`,
    });
    return NextResponse.json({ ok: true, post: updated });
  }

  if (action === "approve") {
    const updated = await prisma.communityPost.update({
      where: { id },
      data: {
        workflowStatus: "PUBLISHED",
        rejectReason: null,
        approvedByName: auth.user.name,
        publishedAt: new Date(),
      },
    });
    await recordAuditLog({
      actor: auth.user,
      action: "APPROVE",
      targetType: "COMMUNITY",
      targetId: id,
      summary: `게시글 승인: ${existing.title}`,
    });
    return NextResponse.json({ ok: true, post: updated });
  }

  return NextResponse.json({ error: "지원하지 않는 요청입니다." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID가 필요합니다." }, { status: 400 });

  await prisma.communityPost.delete({ where: { id } });
  await recordAuditLog({
    actor: auth.user,
    action: "DELETE",
    targetType: "COMMUNITY",
    targetId: id,
    summary: `게시글 삭제 (${id})`,
  });
  return NextResponse.json({ ok: true });
}
