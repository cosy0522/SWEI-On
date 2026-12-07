import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { todayKST } from "@/lib/matching";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const today = todayKST();
  const in7 = new Date();
  in7.setDate(in7.getDate() + 7);
  const weekLimit = in7.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

  const [
    cfg,
    publishedNotices,
    soonNotices,
    pendingNotices,
    pendingBanners,
    pendingPosts,
    unansweredQna,
    openFeedback,
    pendingProposals,
    pendingRecommendations,
    recentLogs,
  ] = await Promise.all([
    prisma.siteConfigState.findUnique({ where: { key: "main" } }),
    prisma.notice.count({ where: { workflowStatus: "PUBLISHED" } }),
    prisma.notice.count({
      where: {
        workflowStatus: "PUBLISHED",
        endDate: { gte: today, lte: weekLimit },
      },
    }),
    prisma.notice.findMany({
      where: { workflowStatus: "PENDING_REVIEW" },
      select: { id: true, title: true, updatedByName: true, updatedAt: true, category: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.banner.findMany({
      where: { workflowStatus: "PENDING_REVIEW" },
      select: { id: true, title: true, updatedByName: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.communityPost.findMany({
      where: { workflowStatus: "PENDING_REVIEW" },
      select: { id: true, title: true, boardType: true, updatedByName: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.communityPost.count({
      where: { boardType: "QNA", workflowStatus: "PUBLISHED", answerContent: "" },
    }),
    prisma.feedback.count({ where: { status: "OPEN" } }),
    prisma.partnerProposal.count({ where: { status: "PENDING" } }),
    prisma.talentRecommendationRequest.count({ where: { status: "PENDING" } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
  ]);

  const configPending = cfg?.draftStatus === "PENDING_REVIEW";
  const pendingTotal =
    (configPending ? 1 : 0) + pendingNotices.length + pendingBanners.length + pendingPosts.length;
  const pendingPartners = pendingProposals + pendingRecommendations;

  return NextResponse.json({
    user: auth.user,
    kpis: {
      configVersion: cfg?.version ?? 1,
      configDraftStatus: cfg?.draftStatus ?? "PUBLISHED",
      publishedNotices,
      soonNotices,
      pendingTotal,
      unansweredQna,
      openFeedback,
      pendingPartners,
    },
    pendingQueue: {
      siteConfig: configPending
        ? {
            version: cfg.version,
            submittedBy: cfg.submittedBy,
            updatedAt: cfg.updatedAt,
          }
        : null,
      notices: pendingNotices,
      banners: pendingBanners,
      posts: pendingPosts,
    },
    recentLogs,
  });
}
