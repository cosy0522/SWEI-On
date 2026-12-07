import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const publishImmediately = body.mode === "publish" && auth.user.role === "SUPER_ADMIN";

    const rev = await prisma.configRevision.findUnique({ where: { id } });
    if (!rev) {
      return NextResponse.json({ error: "복원할 버전을 찾을 수 없습니다." }, { status: 404 });
    }

    const current = await prisma.siteConfigState.findUnique({ where: { key: "main" } });
    if (!current) {
      return NextResponse.json({ error: "현재 사이트 설정을 찾을 수 없습니다." }, { status: 404 });
    }

    if (publishImmediately) {
      const nextVersion = current.version + 1;
      const summary = `v${rev.version} 버전으로 즉시 복원 (→ v${nextVersion})`;
      await prisma.$transaction(async (tx) => {
        await tx.siteConfigState.update({
          where: { key: "main" },
          data: {
            version: nextVersion,
            publishedJson: rev.snapshotJson,
            draftJson: rev.snapshotJson,
            draftStatus: "PUBLISHED",
            approvedBy: auth.user.name,
            rejectReason: null,
            publishedAt: new Date(),
          },
        });
        await tx.configRevision.create({
          data: {
            version: nextVersion,
            summary,
            snapshotJson: rev.snapshotJson,
            actorId: auth.user.id,
            actorName: auth.user.name,
          },
        });
      });

      await recordAuditLog({
        actor: auth.user,
        action: "ROLLBACK",
        targetType: "SITE_CONFIG",
        targetId: `v${nextVersion}`,
        summary,
      });

      return NextResponse.json({ ok: true, mode: "published", version: nextVersion });
    } else {
      await prisma.siteConfigState.update({
        where: { key: "main" },
        data: {
          draftJson: rev.snapshotJson,
          draftStatus: "DRAFT",
          rejectReason: null,
        },
      });
      await recordAuditLog({
        actor: auth.user,
        action: "ROLLBACK",
        targetType: "SITE_CONFIG",
        targetId: rev.id,
        summary: `v${rev.version} 스냅샷을 초안(Draft)으로 불러옴`,
      });
      return NextResponse.json({ ok: true, mode: "draft", restoredFromVersion: rev.version });
    }
  } catch (err) {
    console.error("[POST /api/admin/revisions/[id]/rollback]", err);
    return NextResponse.json({ error: "버전 복원에 실패했습니다." }, { status: 500 });
  }
}
