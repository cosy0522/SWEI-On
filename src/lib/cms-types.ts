import { z } from "zod";

export const ADMIN_ROLES = ["SUPER_ADMIN", "APPROVER", "EDITOR"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const WORKFLOW_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "REJECTED",
  "ARCHIVED",
] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export const BOARD_TYPES = [
  "NOTICE",
  "RESOURCES",
  "QNA",
  "FREE",
  "GALLERY",
  "PRESS",
] as const;
export type BoardType = (typeof BOARD_TYPES)[number];

export const BOARD_LABELS: Record<BoardType, string> = {
  NOTICE: "공지사항",
  RESOURCES: "자료실",
  QNA: "Q&A",
  FREE: "자유게시판",
  GALLERY: "포토갤러리",
  PRESS: "홍보자료·News",
};

export const PROGRAM_TYPES = [
  "SW중심대학",
  "AI부트캠프",
  "산학·가치확산",
  "외부연계",
] as const;

export const SUBCATEGORIES = [
  "장학·지원금",
  "공모전·해커톤",
  "취업·인턴십",
  "교육·부트캠프",
  "특강·세미나",
  "창업·사업화",
  "가치확산·봉사",
  "역량평가·학사",
  "기타",
] as const;

export const AI_TRACKS = [
  "AI기본교육",
  "AI융합교육",
  "AI전공교육",
  "온라인 AI교육",
  "AI부트캠프",
  "AI취업·인턴십",
  "AI창업",
  "가치확산·교육지원",
] as const;

export const PNU_COLLEGES: { name: string; depts: string[] }[] = [
  { name: "정보의생명공학대학", depts: ["정보컴퓨터공학부", "의생명융합공학부"] },
  {
    name: "공과대학",
    depts: [
      "기계공학부",
      "전기전자공학부",
      "화공생명공학부",
      "산업공학과",
      "재료공학부",
      "항공우주공학과",
      "조선해양공학과",
      "건설융합학부",
      "첨단IT자율전공",
    ],
  },
  {
    name: "자연과학대학",
    depts: ["수학과", "통계학과", "물리학과", "화학과", "생명과학과", "해양학과"],
  },
  { name: "경영대학", depts: ["경영학과", "핀테크융합전공"] },
  {
    name: "경제통상대학",
    depts: ["경제학부", "무역학부", "국제학부", "공공정책학부", "관광컨벤션학과"],
  },
  {
    name: "인문대학",
    depts: ["국어국문학과", "영어영문학과", "사학과", "철학과", "언어정보학과"],
  },
  {
    name: "사회과학대학",
    depts: ["미디어커뮤니케이션학과", "심리학과", "사회학과", "행정학과", "정치외교학과", "문헌정보학과"],
  },
  {
    name: "사범대학",
    depts: ["교육학과", "수학교육과", "영어교육과", "국어교육과", "물리교육과"],
  },
  { name: "나노과학기술대학", depts: ["나노에너지공학과", "나노메카트로닉스공학과", "광메카트로닉스공학과"] },
  { name: "생명자원과학대학", depts: ["IT응용공학과", "식품공학과", "바이오환경에너지학과", "조경학과"] },
  { name: "생활환경대학", depts: ["식품영양학과", "의류학과", "실내환경디자인학과", "아동가족학과"] },
  { name: "예술대학", depts: ["디자인학과", "예술문화영상학과", "미술학과", "음악학과"] },
  { name: "간호·의약학계열", depts: ["간호학과", "의학과", "약학과", "치의학과", "한의학과"] },
  { name: "첨단융합·자유전공", depts: ["첨단융합학부", "글로벌자유전공학부", "자유전공학부", "학부대학"] },
  { name: "타교·예비대학생·지역사회", depts: [] },
];

export const themeSchema = z.object({
  brandName: z.string().min(1).max(40),
  brandSub: z.string().max(40),
  slogan: z.string().max(120),
  logoUrl: z.string().max(500),
  logoAlt: z.string().max(80),
  bg: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  panel: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  surface: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  ink: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  sub: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  line: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  darkBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  accent: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  spark: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  signal: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  fontFamily: z.enum(["pretendard", "noto", "nanum", "system"]),
  radius: z.number().min(0).max(24),
  btnRadius: z.number().min(0).max(20),
});

export const menuItemSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(30),
  target: z.string().min(1).max(200), // mine | all | calendar | programs | community | saved | about | https://...
  visible: z.boolean(),
  order: z.number().int().min(0),
  badge: z.string().max(16).optional(),
  mobilePrimary: z.boolean().optional(),
});

export const homeSectionSchema = z.object({
  id: z.string().min(1).max(40),
  type: z.enum([
    "fit_hero",
    "promo_banner",
    "quick_menu",
    "popular_rail",
    "recommended_rail",
    "soon_rail",
    "bootcamp_rail",
    "career_rail",
    "gallery_news",
  ]),
  title: z.string().min(1).max(80),
  subtitle: z.string().max(160),
  visible: z.boolean(),
  order: z.number().int().min(0),
});

export const quickMenuItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(40),
  desc: z.string().max(80),
  url: z.string().min(1).max(300),
  icon: z.string().max(30),
});

export const programTrackSchema = z.object({
  id: z.string().min(1),
  group: z.enum(["AI교육", "AI부트캠프", "산학협력", "가치확산"]),
  title: z.string().min(1).max(80),
  summary: z.string().max(300),
  bullets: z.array(z.string().max(160)),
  target: z.string().max(120),
  link: z.string().max(300).optional(),
});

export const aboutPageSchema = z.object({
  introTitle: z.string().max(120),
  introBody: z.string().max(2000),
  vision: z.string().max(300),
  history: z.array(z.object({ year: z.string().max(20), detail: z.string().max(200) })),
  orgChart: z.array(z.object({ team: z.string().max(60), role: z.string().max(200), tel: z.string().max(60) })),
  address: z.string().max(200),
  tel: z.string().max(100),
  email: z.string().max(120),
  footerNotice: z.string().max(400),
  relatedSites: z.array(z.object({ name: z.string().max(60), url: z.string().max(300) })),
});

export const siteConfigSchema = z.object({
  theme: themeSchema,
  menus: z.array(menuItemSchema),
  sections: z.array(homeSectionSchema),
  quickMenus: z.array(quickMenuItemSchema),
  programTracks: z.array(programTrackSchema),
  about: aboutPageSchema,
});

export type SiteConfig = z.infer<typeof siteConfigSchema>;
export type ThemeConfig = z.infer<typeof themeSchema>;
export type MenuItemConfig = z.infer<typeof menuItemSchema>;
export type HomeSectionConfig = z.infer<typeof homeSectionSchema>;

export const noticePayloadSchema = z.object({
  title: z.string().min(2).max(200),
  postedOn: z.string().min(4).max(20),
  category: z.string().min(1).max(40),
  subcategory: z.string().min(1).max(40),
  programType: z.string().min(1).max(40),
  origin: z.enum(["교내", "교외"]),
  org: z.string().min(1).max(120),
  target: z.string().min(1).max(300),
  applyPeriod: z.string().max(200).default(""),
  schedule: z.string().max(200).default(""),
  scale: z.string().max(120).default(""),
  benefit: z.string().max(400).default(""),
  howToApply: z.string().max(200).default("원문 참조"),
  statusLabel: z.string().max(40).default("접수중"),
  endDate: z.string().max(20).default(""),
  url: z.string().max(500).default(""),
  posterUrl: z.string().max(500).default(""),
  colleges: z.array(z.string()).default([]),
  depts: z.array(z.string()).default([]),
  grades: z.array(z.number().int().min(1).max(5)).default([]),
  course: z.string().default("전체"),
  trackTags: z.array(z.string()).default([]),
  memo: z.string().max(600).default(""),
  isFeatured: z.boolean().default(false),
});

export const bannerPayloadSchema = z.object({
  title: z.string().min(1).max(120),
  subtitle: z.string().max(300).default(""),
  eyebrow: z.string().max(60).default(""),
  ctaText: z.string().max(40).default("자세히 보기"),
  ctaLink: z.string().max(300).default("#all"),
  imageUrl: z.string().max(500).default(""),
  placement: z.enum(["HERO_PROMO", "POPUP", "FOOTER"]).default("HERO_PROMO"),
  startDate: z.string().max(20).default(""),
  endDate: z.string().max(20).default(""),
  sortOrder: z.number().int().default(0),
  isVisible: z.boolean().default(true),
});

export const communityPostSchema = z.object({
  boardType: z.enum(BOARD_TYPES),
  title: z.string().min(2).max(200),
  content: z.string().min(2).max(8000),
  authorName: z.string().min(1).max(60).default("AI융합교육원"),
  isPinned: z.boolean().default(false),
  thumbnailUrl: z.string().max(500).default(""),
  attachments: z.array(z.object({ name: z.string(), url: z.string() })).default([]),
  answerContent: z.string().max(4000).default(""),
});

export function fontFamilyCss(key: ThemeConfig["fontFamily"]): string {
  switch (key) {
    case "noto":
      return '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    case "nanum":
      return '"Nanum Gothic", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    case "system":
      return 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Malgun Gothic", sans-serif';
    case "pretendard":
    default:
      return '"Pretendard Variable", "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';
  }
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
