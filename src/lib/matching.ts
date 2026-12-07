export interface PublicNotice {
  id: string;
  slug: string;
  postedOn: string;
  title: string;
  category: string;
  subcategory: string;
  programType: string;
  origin: "교내" | "교외";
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
  colleges: string[];
  depts: string[];
  grades: number[];
  course: string;
  trackTags: string[];
  memo: string;
  viewCount: number;
  interestCount: number;
  isFeatured: boolean;
  workflowStatus?: string;
}

export interface StudentProfile {
  course: string; // 학부 | 대학원 | 일반·지역
  college: string;
  dept: string;
  grade: string;
  tracks: string[];
}

export interface MatchResult {
  score: number;
  trackHit: boolean;
  check: boolean;
  why: string[];
}

export function todayKST(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

export function daysLeft(endDate: string | null | undefined): number | null {
  if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return null;
  const today = new Date(`${todayKST()}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  return Math.round((end.getTime() - today.getTime()) / 86400000);
}

export function isNoticeActive(notice: Pick<PublicNotice, "endDate">): boolean {
  if (!notice.endDate) return true;
  return notice.endDate >= todayKST();
}

export function formatDdayBadge(endDate: string): {
  label: string;
  dateShort: string;
  tone: "soon" | "week" | "normal" | "ended" | "unk";
} {
  const d = daysLeft(endDate);
  if (d === null) return { label: "마감일 확인", dateShort: "", tone: "unk" };
  const md = `${Number(endDate.slice(5, 7))}.${Number(endDate.slice(8, 10))}`;
  if (d < 0) return { label: "종료됨", dateShort: md, tone: "ended" };
  if (d === 0) return { label: "오늘 마감", dateShort: md, tone: "soon" };
  if (d <= 3) return { label: `D-${d}`, dateShort: md, tone: "soon" };
  if (d <= 7) return { label: `D-${d}`, dateShort: md, tone: "week" };
  return { label: `D-${d}`, dateShort: md, tone: "normal" };
}

export function matchNotice(notice: PublicNotice, profile: StudentProfile): MatchResult | null {
  const why: string[] = [];
  let check = false;
  let score = 0;

  if (notice.course && notice.course !== "전체") {
    if (notice.course !== profile.course) return null;
    score += 1;
    why.push(`${profile.course} 대상`);
  }

  const deptHit = Boolean(profile.dept && notice.depts.length > 0 && notice.depts.includes(profile.dept));
  if (notice.colleges.length > 0 && !deptHit) {
    if (profile.college && !notice.colleges.includes(profile.college)) return null;
    if (profile.college) {
      score += 4;
      why.push(`${profile.college} 대상`);
    }
  }

  if (notice.depts.length > 0) {
    if (profile.dept) {
      if (!deptHit) return null;
      score += 6;
      why.push(`${profile.dept} 대상`);
    } else {
      check = true;
      why.push(`학과 조건: ${notice.depts.slice(0, 2).join(", ")}`);
    }
  }

  if (notice.grades.length > 0) {
    if (profile.course === "대학원") return null;
    if (profile.grade) {
      if (!notice.grades.includes(Number(profile.grade))) return null;
      score += 2;
      why.push(`${profile.grade}학년 대상`);
    } else {
      check = true;
    }
  }

  if (why.length === 0) why.push("전체 대상");

  const trackHit =
    profile.tracks.length > 0 &&
    notice.trackTags.some((t) => profile.tracks.includes(t));
  if (trackHit) {
    score += 3;
    why.unshift("★ 관심 트랙");
  }

  return { score, trackHit, check, why };
}

export function compareEndDate(a: Pick<PublicNotice, "endDate" | "postedOn">, b: Pick<PublicNotice, "endDate" | "postedOn">): number {
  return (a.endDate || "9999-99-99").localeCompare(b.endDate || "9999-99-99") ||
    (b.postedOn || "").localeCompare(a.postedOn || "");
}

export function extractAwards(notice: Pick<PublicNotice, "benefit" | "title">): [string, string][] {
  const t = `${notice.benefit} ${notice.title}`.replace(/\s+/g, " ");
  const out: [string, string][] = [];
  const money = "([\\d,.]+\\s*(?:억|천만|백만|만)?\\s*원)";

  const mTotal = t.match(new RegExp(`총\\s*상금\\s*(?:규모\\s*)?${money}`));
  if (mTotal) out.push(["총 상금", mTotal[1].replace(/\s+/g, "")]);

  const mFirst = t.match(new RegExp(`(?:대상|1등|최우수상?)\\s*(?:[:：(]\\s*)?(?:1[건팀명]\\s*)?${money}`));
  if (mFirst) out.push(["1등 상금", mFirst[1].replace(/\s+/g, "")]);

  const mMonthly = t.match(/(월\s*(?:최대\s*)?[\d,.]+\s*만\s*원)/);
  if (mMonthly) out.push(["월 지급", mMonthly[1].replace(/\s+/g, "")]);

  const mGrant = t.match(new RegExp(`(?:장학금|지원금|활동비|수당)\\s*(?:[:：]\\s*)?(?:1인\\s*)?${money}`));
  if (mGrant && out.length < 3) {
    out.push([/장학/.test(mGrant[0]) ? "장학금" : "지원금", mGrant[1].replace(/\s+/g, "")]);
  }

  const perks = Array.from(
    new Set(
      (
        t.match(
          /채용\s*(?:우대|연계|가산점|면제)|인턴십?\s*(?:기회|연계)|수료증|인증서|학점\s*인정|비교과\s*마일리지|교육비\s*무료|참가비\s*무료|전액\s*지원|GPU|클라우드\s*크레딧/g
        ) || []
      ).map((x) => x.replace(/\s+/g, " "))
    )
  ).slice(0, 3);
  if (perks.length) out.push(["특전·혜택", perks.join(" · ")]);

  return out.slice(0, 4);
}

export function buildGoogleCalendarUrl(notice: PublicNotice, shareUrl: string): string {
  if (!notice.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(notice.endDate)) return "";
  const start = notice.endDate.replace(/-/g, "");
  const dt = new Date(`${notice.endDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + 1);
  const end = dt.toISOString().slice(0, 10).replace(/-/g, "");
  const details = [
    `주관: ${notice.org}`,
    notice.applyPeriod ? `접수 기간: ${notice.applyPeriod}` : "",
    notice.url ? `원문: ${notice.url}` : "",
    `SWEI-On 보기: ${shareUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `[마감] ${notice.title}`
  )}&dates=${start}/${end}&details=${encodeURIComponent(details)}`;
}

export function toneIndexOf(subcategory: string): number {
  const list = [
    "장학·지원금",
    "공모전·해커톤",
    "취업·인턴십",
    "교육·부트캠프",
    "특강·세미나",
    "창업·사업화",
    "가치확산·봉사",
    "역량평가·학사",
  ];
  const idx = list.indexOf(subcategory);
  return idx >= 0 ? idx % 8 : 0;
}
