import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canApprove, requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { safeJsonParse, type SiteConfig } from "@/lib/cms-types";
import { DEFAULT_SITE_CONFIG } from "@/lib/default-config";

const workflowSchema = z.object({
  action: z.enum(["submit", "approve", "reject", "discard"]),
  summary: z.string().max(160).optional(),
  reason: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const json = await req.json();
    const parsed = workflowSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "유효하지 않은 워크플로우 요청입니다." }, { status: 400 });
    }

    const { action, summary, reason } = parsed.data;
    const row = await prisma.siteConfigState.findUnique({ where: { key: "main" } });
    if (!row) {
      return NextResponse.json({ error: "사이트 설정이 초기화되지 않았습니다." }, { status: 404 });
    }

    if (action === "submit") {
      const updated = await prisma.siteConfigState.update({
        where: { key: "main" },
        data: {
          draftStatus: "PENDING_REVIEW",
          submittedBy: auth.user.name,
          rejectReason: null,
        },
      });
      await recordAuditLog({
        actor: auth.user,
        action: "SUBMIT",
        targetType: "SITE_CONFIG",
        targetId: "main",
        summary: summary || "사이트 설정 게시 승인 요청",
      });
      return NextResponse.json({ ok: true, draftStatus: updated.draftStatus });
    }

    if (action === "discard") {
      const updated = await prisma.siteConfigState.update({
        where: { key: "main" },
        data: {
          draftJson: row.publishedJson,
          draftStatus: "PUBLISHED",
          rejectReason: null,
        },
      });
      await recordAuditLog({
        actor: auth.user,
        action: "UPDATE_DRAFT",
        targetType: "SITE_CONFIG",
        targetId: "main",
        summary: "사이트 설정 초안 변경사항 취소(현재 게시본으로 되돌림)",
      });
      return NextResponse.json({ ok: true, draftStatus: updated.draftStatus });
    }

    if (!canApprove(auth.user.role)) {
      return NextResponse.json(
        { error: "게시 승인 및 반려는 승인자(APPROVER) 또는 최고관리자(SUPER_ADMIN) 권한이 필요합니다." },
        { status: 403 }
      );
    }

    if (action === "reject") {
      const rejectMsg = (reason || "").trim() || "검토 결과 보완이 필요합니다.";
      const updated = await prisma.siteConfigState.update({
        where: { key: "main" },
        data: {
          draftStatus: "REJECTED",
          rejectReason: rejectMsg,
        },
      });
      await recordAuditLog({
        actor: auth.user,
        action: "REJECT",
        targetType: "SITE_CONFIG",
        targetId: "main",
        summary: `사이트 설정 게시 반려: ${rejectMsg}`,
      });
      return NextResponse.json({ ok: true, draftStatus: updated.draftStatus, rejectReason: rejectMsg });
    }

    // APPROVE -> Publish Draft to Live + Create Immutable Revision Snapshot
    const nextVersion = row.version + 1;
    const prevPub = safeJsonParse<SiteConfig>(row.publishedJson, DEFAULT_SITE_CONFIG);
    const nextPub = safeJsonParse<SiteConfig>(row.draftJson, DEFAULT_SITE_CONFIG);
    const revSummary = (summary || "").trim() || `v${nextVersion} 사이트 설정 게시 승인`;

    const updated = await prisma.$transaction(async (tx) => {
      const cfg = await tx.siteConfigState.update({
        where: { key: "main" },
        data: {
          version: nextVersion,
          publishedJson: row.draftJson,
          draftStatus: "PUBLISHED",
          approvedBy: auth.user.name,
          rejectReason: null,
          publishedAt: new Date(),
        },
      });
      await tx.configRevision.create({
        data: {
          version: nextVersion,
          summary: revSummary,
          snapshotJson: row.draftJson,
          actorId: auth.user.id,
          actorName: auth.user.name,
        },
      });
      return cfg;
    });

    await recordAuditLog({
      actor: auth.user,
      action: "APPROVE",
      targetType: "SITE_CONFIG",
      targetId: `v${nextVersion}`,
      summary: revSummary,
      before: prevPub,
      after: nextPub,
    });

    return NextResponse.json({
      ok: true,
      version: updated.version,
      draftStatus: updated.draftStatus,
      publishedAt: updated.publishedAt,
    });
  } catch (err) {
    console.error("[POST /api/admin/config/workflow]", err);
    return NextResponse.json({ error: "워크플로우 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
