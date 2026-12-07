import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { safeJsonParse, siteConfigSchema, type SiteConfig } from "@/lib/cms-types";
import { DEFAULT_SITE_CONFIG } from "@/lib/default-config";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const row = await prisma.siteConfigState.findUnique({ where: { key: "main" } });
  const published = safeJsonParse<SiteConfig>(row?.publishedJson, DEFAULT_SITE_CONFIG);
  const draft = safeJsonParse<SiteConfig>(row?.draftJson, DEFAULT_SITE_CONFIG);

  return NextResponse.json({
    version: row?.version ?? 1,
    draftStatus: row?.draftStatus ?? "PUBLISHED",
    rejectReason: row?.rejectReason ?? null,
    submittedBy: row?.submittedBy ?? null,
    approvedBy: row?.approvedBy ?? null,
    publishedAt: row?.publishedAt ?? new Date(),
    updatedAt: row?.updatedAt ?? new Date(),
    published,
    draft,
    hasPendingChanges: JSON.stringify(published) !== JSON.stringify(draft),
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = siteConfigSchema.safeParse(body.draft ?? body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "설정 형식이 올바르지 않습니다.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const summary = typeof body.summary === "string" && body.summary.trim()
      ? body.summary.trim().slice(0, 120)
      : "사이트 설정(디자인·메뉴·섹션·페이지) 초안 저장";

    const existing = await prisma.siteConfigState.findUnique({ where: { key: "main" } });
    const prevDraft = safeJsonParse<SiteConfig>(existing?.draftJson, DEFAULT_SITE_CONFIG);
    const nextStr = JSON.stringify(parsed.data);

    const updated = await prisma.siteConfigState.upsert({
      where: { key: "main" },
      create: {
        key: "main",
        version: 1,
        publishedJson: JSON.stringify(DEFAULT_SITE_CONFIG),
        draftJson: nextStr,
        draftStatus: "DRAFT",
        rejectReason: null,
      },
      update: {
        draftJson: nextStr,
        draftStatus: "DRAFT",
        rejectReason: null,
      },
    });

    await recordAuditLog({
      actor: auth.user,
      action: "UPDATE_DRAFT",
      targetType: "SITE_CONFIG",
      targetId: "main",
      summary,
      before: prevDraft,
      after: parsed.data,
    });

    return NextResponse.json({
      ok: true,
      version: updated.version,
      draftStatus: updated.draftStatus,
      draft: parsed.data,
    });
  } catch (err) {
    console.error("[PUT /api/admin/config]", err);
    return NextResponse.json({ error: "초안 저장에 실패했습니다." }, { status: 500 });
  }
}
