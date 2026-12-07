import { prisma } from "./prisma";
import { DEFAULT_SITE_CONFIG } from "./default-config";
import { safeJsonParse, type SiteConfig } from "./cms-types";
import type { PublicNotice } from "./matching";

export interface PublicBanner {
  id: string;
  title: string;
  subtitle: string;
  eyebrow: string;
  ctaText: string;
  ctaLink: string;
  imageUrl: string;
  placement: string;
  startDate: string;
  endDate: string;
  sortOrder: number;
  isVisible: boolean;
  workflowStatus?: string;
}

export interface PublicCommunityPost {
  id: string;
  boardType: string;
  title: string;
  content: string;
  authorName: string;
  isPinned: boolean;
  thumbnailUrl: string;
  attachments: { name: string; url: string }[];
  answerContent: string;
  answeredAt: string | null;
  viewCount: number;
  createdAt: string;
  workflowStatus?: string;
}

export interface PublicAcademicEvent {
  id: string;
  title: string;
  shortLabel: string;
  startDate: string;
  endDate: string;
  category: string;
}

export interface BootstrapPayload {
  previewMode: boolean;
  configVersion: number;
  draftStatus: string;
  publishedAt: string;
  config: SiteConfig;
  notices: PublicNotice[];
  banners: PublicBanner[];
  communityPosts: PublicCommunityPost[];
  academicEvents: PublicAcademicEvent[];
}

export function mapDbNotice(n: {
  id: string;
  slug: string;
  postedOn: string;
  title: string;
  category: string;
  subcategory: string;
  programType: string;
  origin: string;
  org: string;
  target: string;
  applyPeriod: string;
  schedule: string;
  scale: string;
  benefit: string;
  howToApply: string;
  statusLabel: string;
  endDate: string;
  url: string;
  posterUrl: string;
  collegesJson: string;
  deptsJson: string;
  gradesJson: string;
  course: string;
  trackTagsJson: string;
  memo: string;
  viewCount: number;
  interestCount: number;
  isFeatured: boolean;
  workflowStatus: string;
  draftPayloadJson: string | null;
}, useDraft = false): PublicNotice {
  const base: PublicNotice = {
    id: n.id,
    slug: n.slug,
    postedOn: n.postedOn,
    title: n.title,
    category: n.category,
    subcategory: n.subcategory,
    programType: n.programType,
    origin: n.origin === "교외" ? "교외" : "교내",
    org: n.org,
    target: n.target,
    applyPeriod: n.applyPeriod,
    schedule: n.schedule,
    scale: n.scale,
    benefit: n.benefit,
    howToApply: n.howToApply,
    statusLabel: n.statusLabel,
    endDate: n.endDate,
    url: n.url,
    posterUrl: n.posterUrl,
    colleges: safeJsonParse<string[]>(n.collegesJson, []),
    depts: safeJsonParse<string[]>(n.deptsJson, []),
    grades: safeJsonParse<number[]>(n.gradesJson, []),
    course: n.course,
    trackTags: safeJsonParse<string[]>(n.trackTagsJson, []),
    memo: n.memo,
    viewCount: n.viewCount,
    interestCount: n.interestCount,
    isFeatured: n.isFeatured,
    workflowStatus: n.workflowStatus,
  };

  if (useDraft && n.draftPayloadJson) {
    const draft = safeJsonParse<Partial<PublicNotice>>(n.draftPayloadJson, {});
    return { ...base, ...draft, id: base.id, slug: base.slug, workflowStatus: n.workflowStatus };
  }
  return base;
}

export async function loadBootstrapData(previewMode = false): Promise<BootstrapPayload> {
  const [cfgRow, noticeRows, bannerRows, postRows, acadRows] = await Promise.all([
    prisma.siteConfigState.findUnique({ where: { key: "main" } }),
    prisma.notice.findMany({
      where: previewMode
        ? { workflowStatus: { in: ["PUBLISHED", "PENDING_REVIEW", "DRAFT"] } }
        : { workflowStatus: "PUBLISHED" },
      orderBy: [{ isFeatured: "desc" }, { postedOn: "desc" }, { createdAt: "desc" }],
    }),
    prisma.banner.findMany({
      where: previewMode
        ? { workflowStatus: { in: ["PUBLISHED", "PENDING_REVIEW", "DRAFT"] } }
        : { workflowStatus: "PUBLISHED", isVisible: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.communityPost.findMany({
      where: previewMode
        ? { workflowStatus: { in: ["PUBLISHED", "PENDING_REVIEW", "DRAFT"] } }
        : { workflowStatus: "PUBLISHED" },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    }),
    prisma.academicEvent.findMany({
      orderBy: { startDate: "asc" },
    }),
  ]);

  const rawConfig = previewMode
    ? safeJsonParse<SiteConfig>(cfgRow?.draftJson, DEFAULT_SITE_CONFIG)
    : safeJsonParse<SiteConfig>(cfgRow?.publishedJson, DEFAULT_SITE_CONFIG);

  const config: SiteConfig = {
    ...DEFAULT_SITE_CONFIG,
    ...rawConfig,
    theme: { ...DEFAULT_SITE_CONFIG.theme, ...(rawConfig.theme || {}) },
    about: { ...DEFAULT_SITE_CONFIG.about, ...(rawConfig.about || {}) },
  };

  const notices = noticeRows.map((r) => mapDbNotice(r, previewMode));
  const banners: PublicBanner[] = bannerRows
    .map((b) => {
      const base: PublicBanner = {
        id: b.id,
        title: b.title,
        subtitle: b.subtitle,
        eyebrow: b.eyebrow,
        ctaText: b.ctaText,
        ctaLink: b.ctaLink,
        imageUrl: b.imageUrl,
        placement: b.placement,
        startDate: b.startDate,
        endDate: b.endDate,
        sortOrder: b.sortOrder,
        isVisible: b.isVisible,
        workflowStatus: b.workflowStatus,
      };
      if (previewMode && b.draftPayloadJson) {
        return { ...base, ...safeJsonParse<Partial<PublicBanner>>(b.draftPayloadJson, {}) };
      }
      return base;
    })
    .filter((b) => previewMode || b.isVisible);

  const communityPosts: PublicCommunityPost[] = postRows.map((p) => {
    const base: PublicCommunityPost = {
      id: p.id,
      boardType: p.boardType,
      title: p.title,
      content: p.content,
      authorName: p.authorName,
      isPinned: p.isPinned,
      thumbnailUrl: p.thumbnailUrl,
      attachments: safeJsonParse<{ name: string; url: string }[]>(p.attachmentsJson, []),
      answerContent: p.answerContent,
      answeredAt: p.answeredAt ? p.answeredAt.toISOString() : null,
      viewCount: p.viewCount,
      createdAt: p.createdAt.toISOString(),
      workflowStatus: p.workflowStatus,
    };
    if (previewMode && p.draftPayloadJson) {
      return { ...base, ...safeJsonParse<Partial<PublicCommunityPost>>(p.draftPayloadJson, {}) };
    }
    return base;
  });

  return {
    previewMode,
    configVersion: cfgRow?.version ?? 1,
    draftStatus: cfgRow?.draftStatus ?? "PUBLISHED",
    publishedAt: (cfgRow?.publishedAt ?? new Date()).toISOString(),
    config,
    notices,
    banners,
    communityPosts,
    academicEvents: acadRows.map((a) => ({
      id: a.id,
      title: a.title,
      shortLabel: a.shortLabel,
      startDate: a.startDate,
      endDate: a.endDate,
      category: a.category,
    })),
  };
}
