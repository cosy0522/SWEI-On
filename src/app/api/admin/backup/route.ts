import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { safeJsonParse, siteConfigSchema } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin(["SUPER_ADMIN"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const [siteConfig, notices, banners, communityPosts, academicEvents, revisions] = await Promise.all([
    prisma.siteConfigState.findUnique({ where: { key: "main" } }),
    prisma.notice.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.communityPost.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.academicEvent.findMany({ orderBy: { startDate: "asc" } }),
    prisma.configRevision.findMany({ orderBy: { version: "asc" } }),
  ]);

  const backup = {
    schemaVersion: "1.0",
    exportedAt: new Date().toISOString(),
    exportedBy: auth.user.email,
    siteConfig: siteConfig
      ? {
          version: siteConfig.version,
          published: safeJsonParse(siteConfig.publishedJson, {}),
          draft: safeJsonParse(siteConfig.draftJson, {}),
          draftStatus: siteConfig.draftStatus,
        }
      : null,
    notices,
    banners,
    communityPosts,
    academicEvents,
    revisions: revisions.map((r) => ({
      version: r.version,
      summary: r.summary,
      snapshotJson: r.snapshotJson,
      actorName: r.actorName,
      createdAt: r.createdAt,
    })),
  };

  await recordAuditLog({
    actor: auth.user,
    action: "BACKUP",
    targetType: "BACKUP",
    targetId: backup.exportedAt,
    summary: `전체 CMS 데이터 백업 다운로드 (공고 ${notices.length}건, 게시글 ${communityPosts.length}건)`,
  });

  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="swei-on-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}

const restoreSchema = z.object({
  schemaVersion: z.string(),
  siteConfig: z
    .object({
      version: z.number().int().min(1),
      published: siteConfigSchema,
      draft: siteConfigSchema,
      draftStatus: z.string().optional(),
    })
    .nullable()
    .optional(),
  notices: z.array(z.record(z.any())).optional(),
  banners: z.array(z.record(z.any())).optional(),
  communityPosts: z.array(z.record(z.any())).optional(),
  academicEvents: z.array(z.record(z.any())).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = restoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "백업 파일 형식이 유효하지 않습니다.", issues: parsed.error.issues.slice(0, 5) },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const currentCfg = await prisma.siteConfigState.findUnique({ where: { key: "main" } });

    await prisma.$transaction(async (tx) => {
      // Save automatic pre-restore safety revision
      if (currentCfg) {
        await tx.configRevision.create({
          data: {
            version: currentCfg.version + 1,
            summary: `[자동 안전 스냅샷] 백업 복원 직전 상태 보존`,
            snapshotJson: currentCfg.publishedJson,
            actorId: auth.user.id,
            actorName: auth.user.name,
          },
        });
      }

      if (data.siteConfig) {
        const nextVer = (currentCfg?.version ?? 1) + 2;
        const pubStr = JSON.stringify(data.siteConfig.published);
        const draftStr = JSON.stringify(data.siteConfig.draft);
        await tx.siteConfigState.upsert({
          where: { key: "main" },
          create: {
            key: "main",
            version: nextVer,
            publishedJson: pubStr,
            draftJson: draftStr,
            draftStatus: "PUBLISHED",
            approvedBy: auth.user.name,
            publishedAt: new Date(),
          },
          update: {
            version: nextVer,
            publishedJson: pubStr,
            draftJson: draftStr,
            draftStatus: "PUBLISHED",
            approvedBy: auth.user.name,
            rejectReason: null,
            publishedAt: new Date(),
          },
        });
        await tx.configRevision.create({
          data: {
            version: nextVer,
            summary: `백업 파일로부터 사이트 설정 복원 (v${nextVer})`,
            snapshotJson: pubStr,
            actorId: auth.user.id,
            actorName: auth.user.name,
          },
        });
      }

      if (Array.isArray(data.notices)) {
        await tx.notice.deleteMany();
        for (const n of data.notices) {
          await tx.notice.create({
            data: {
              slug: String(n.slug || `restored-${Math.random().toString(36).slice(2, 8)}`),
              postedOn: String(n.postedOn || ""),
              title: String(n.title || "제목 없음"),
              category: String(n.category || "일반"),
              subcategory: String(n.subcategory || "기타"),
              programType: String(n.programType || "SW중심대학"),
              origin: String(n.origin || "교내"),
              org: String(n.org || "부산대 AI융합교육원"),
              target: String(n.target || "전체"),
              applyPeriod: String(n.applyPeriod || ""),
              schedule: String(n.schedule || ""),
              scale: String(n.scale || ""),
              benefit: String(n.benefit || ""),
              howToApply: String(n.howToApply || ""),
              statusLabel: String(n.statusLabel || "접수중"),
              endDate: String(n.endDate || ""),
              url: String(n.url || ""),
              posterUrl: String(n.posterUrl || ""),
              collegesJson: String(n.collegesJson || "[]"),
              deptsJson: String(n.deptsJson || "[]"),
              gradesJson: String(n.gradesJson || "[]"),
              course: String(n.course || "전체"),
              trackTagsJson: String(n.trackTagsJson || "[]"),
              memo: String(n.memo || ""),
              viewCount: Number(n.viewCount || 0),
              interestCount: Number(n.interestCount || 0),
              isFeatured: Boolean(n.isFeatured),
              workflowStatus: String(n.workflowStatus || "PUBLISHED"),
              publishedAt: n.publishedAt ? new Date(String(n.publishedAt)) : new Date(),
            },
          });
        }
      }

      if (Array.isArray(data.banners)) {
        await tx.banner.deleteMany();
        for (const b of data.banners) {
          await tx.banner.create({
            data: {
              title: String(b.title || "배너"),
              subtitle: String(b.subtitle || ""),
              eyebrow: String(b.eyebrow || ""),
              ctaText: String(b.ctaText || "자세히 보기"),
              ctaLink: String(b.ctaLink || "#all"),
              imageUrl: String(b.imageUrl || ""),
              placement: String(b.placement || "HERO_PROMO"),
              startDate: String(b.startDate || ""),
              endDate: String(b.endDate || ""),
              sortOrder: Number(b.sortOrder || 0),
              isVisible: b.isVisible !== false,
              workflowStatus: String(b.workflowStatus || "PUBLISHED"),
              publishedAt: new Date(),
            },
          });
        }
      }

      if (Array.isArray(data.communityPosts)) {
        await tx.communityPost.deleteMany();
        for (const p of data.communityPosts) {
          await tx.communityPost.create({
            data: {
              boardType: String(p.boardType || "NOTICE"),
              title: String(p.title || "게시글"),
              content: String(p.content || ""),
              authorName: String(p.authorName || "AI융합교육원"),
              isPinned: Boolean(p.isPinned),
              thumbnailUrl: String(p.thumbnailUrl || ""),
              attachmentsJson: String(p.attachmentsJson || "[]"),
              answerContent: String(p.answerContent || ""),
              viewCount: Number(p.viewCount || 0),
              workflowStatus: String(p.workflowStatus || "PUBLISHED"),
              publishedAt: new Date(),
            },
          });
        }
      }

      if (Array.isArray(data.academicEvents)) {
        await tx.academicEvent.deleteMany();
        for (const a of data.academicEvents) {
          await tx.academicEvent.create({
            data: {
              title: String(a.title || "일정"),
              shortLabel: String(a.shortLabel || "일정"),
              startDate: String(a.startDate || ""),
              endDate: String(a.endDate || ""),
              category: String(a.category || "교육원"),
            },
          });
        }
      }
    });

    await recordAuditLog({
      actor: auth.user,
      action: "RESTORE",
      targetType: "BACKUP",
      targetId: new Date().toISOString(),
      summary: `JSON 백업 파일로부터 CMS 데이터 전체 복원 완료`,
    });

    return NextResponse.json({ ok: true, message: "백업 복원이 완료되었습니다." });
  } catch (err) {
    console.error("[POST /api/admin/backup]", err);
    return NextResponse.json({ error: "백업 복원 중 오류가 발생했습니다." }, { status: 500 });
  }
}
