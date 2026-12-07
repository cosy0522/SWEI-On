import type { KeywordItem } from "./text-analytics";

export interface KmsNoticeItem {
  id: string;
  title: string;
  postedOn: string;
  endDate: string;
  programType: string;
  subcategory: string;
  origin: string;
  org: string;
  target: string;
  applyPeriod: string;
  benefit: string;
  howToApply: string;
  url: string;
  trackTags: string[];
  viewCount: number;
  interestCount: number;
  relevanceScore: number;
}

export interface KmsPostItem {
  id: string;
  boardType: string;
  boardLabel: string;
  title: string;
  content: string;
  authorName: string;
  answerContent: string;
  createdAt: string;
  attachments: { name: string; url: string }[];
}

export interface KmsTrackItem {
  id: string;
  group: string;
  title: string;
  summary: string;
  target: string;
  bullets: string[];
  link?: string;
}

export interface KmsTimelineGroup {
  key: string;
  label: string;
  noticeCount: number;
  postCount: number;
  notices: KmsNoticeItem[];
  posts: KmsPostItem[];
}

export interface KmsTopicCluster {
  topic: string;
  count: number;
  totalViews: number;
  totalInterests: number;
  avgViews: number;
  keyBenefits: string[];
  targets: string[];
  topKeywords: string[];
  notices: KmsNoticeItem[];
}

export interface KmsAnalysisResponse {
  generatedAt: string;
  query: string;
  terms: string[];
  dateFrom: string;
  dateTo: string;
  periodGroup: "month" | "week" | "status";
  programFilter: string;
  summary: {
    matchedNotices: number;
    matchedPosts: number;
    matchedTracks: number;
    activeNotices: number;
    soon7Notices: number;
    totalViews: number;
    totalInterests: number;
    topKeywords: string[];
    insights: string[];
  };
  keywords: KeywordItem[];
  topicClusters: KmsTopicCluster[];
  timelineGroups: KmsTimelineGroup[];
  notices: KmsNoticeItem[];
  posts: KmsPostItem[];
  tracks: KmsTrackItem[];
}

export interface KmsReportOptions {
  reportTitle: string;
  author: string;
  customNote: string;
  includeSummary: boolean;
  includeKeywords: boolean;
  includeTopics: boolean;
  includeTimeline: boolean;
  includeCommunity: boolean;
}

function fmtKstDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  } catch {
    return iso;
  }
}

export function generateKmsMarkdownReport(
  data: KmsAnalysisResponse,
  opts: KmsReportOptions
): string {
  const lines: string[] = [];
  const periodLabel =
    data.dateFrom || data.dateTo
      ? `${data.dateFrom || "처음"} ~ ${data.dateTo || "현재"}`
      : "전체 기간";

  lines.push(`# ${opts.reportTitle}`);
  lines.push("");
  lines.push(`- **검색 키워드**: ${data.query ? `\`${data.query}\`` : "전체 (SWEI-On 지식 베이스 전체)"}`);
  lines.push(`- **분석 기간**: ${periodLabel} (정리 기준: ${data.periodGroup === "month" ? "월별" : data.periodGroup === "week" ? "주차별" : "진행상태별"})`);
  lines.push(`- **사업 구분**: ${data.programFilter}`);
  lines.push(`- **작성자 / 소속**: ${opts.author}`);
  lines.push(`- **생성 일시**: ${fmtKstDate(data.generatedAt)}`);
  lines.push("");
  lines.push("---");
  lines.push("");

  if (opts.includeSummary) {
    lines.push("## 1. 종합 요약 (Executive Summary)");
    lines.push("");
    lines.push(`| 항목 | 수치 |`);
    lines.push(`| :--- | ---: |`);
    lines.push(`| 관련 공고·프로그램 | ${data.summary.matchedNotices}건 (진행 중 ${data.summary.activeNotices}건 · 7일 마감 ${data.summary.soon7Notices}건) |`);
    lines.push(`| 관련 커뮤니티·자료실·Q&A | ${data.summary.matchedPosts}건 |`);
    lines.push(`| 관련 교육·사업 트랙 | ${data.summary.matchedTracks}건 |`);
    lines.push(`| 누적 조회수 / 관심수 | ${data.summary.totalViews.toLocaleString()}회 / ${data.summary.totalInterests.toLocaleString()}건 |`);
    lines.push(`| 핵심 연관 키워드 TOP 5 | ${data.summary.topKeywords.slice(0, 5).join(", ") || "-"} |`);
    lines.push("");
    if (data.summary.insights.length > 0) {
      lines.push("### 핵심 분석 인사이트");
      data.summary.insights.forEach((ins) => lines.push(`- ${ins}`));
      lines.push("");
    }
    if (opts.customNote.trim()) {
      lines.push("### 작성자 종합 의견 · 제언");
      lines.push(opts.customNote.trim());
      lines.push("");
    }
  }

  if (opts.includeKeywords && data.keywords.length > 0) {
    lines.push("## 2. 핵심 키워드 분석");
    lines.push("");
    lines.push("| 순위 | 키워드 | 출현 빈도 | 포함 문서 수 |");
    lines.push("| :---: | :--- | ---: | ---: |");
    data.keywords.slice(0, 15).forEach((k, i) => {
      lines.push(`| ${i + 1} | **${k.word}** | ${k.count}회 | ${k.matchedIds.length}건 |`);
    });
    lines.push("");
  }

  if (opts.includeTopics && data.topicClusters.length > 0) {
    lines.push("## 3. 주제별(카테고리별) 심층 보고서");
    lines.push("");
    data.topicClusters.forEach((c, idx) => {
      lines.push(`### 3-${idx + 1}. ${c.topic} (${c.count}건 · 평균 조회 ${c.avgViews}회)`);
      if (c.topKeywords.length) {
        lines.push(`- **주제 핵심어**: ${c.topKeywords.join(", ")}`);
      }
      if (c.keyBenefits.length) {
        lines.push(`- **주요 혜택·지원**: ${c.keyBenefits.slice(0, 3).join(" / ")}`);
      }
      if (c.targets.length) {
        lines.push(`- **주요 대상**: ${c.targets.slice(0, 2).join(" / ")}`);
      }
      lines.push("");
      c.notices.forEach((n) => {
        lines.push(
          `- **${n.title}** (${n.programType}, 게시 ${n.postedOn}${n.endDate ? `, 마감 ${n.endDate}` : ""})${n.url ? ` — [원문 바로가기](${n.url})` : ""}`
        );
      });
      lines.push("");
    });
  }

  if (opts.includeTimeline && data.timelineGroups.length > 0) {
    lines.push("## 4. 기간별 공지 타임라인 정리");
    lines.push("");
    data.timelineGroups.forEach((g) => {
      lines.push(`### ${g.label} (공고 ${g.noticeCount}건 · 게시글 ${g.postCount}건)`);
      lines.push("");
      if (g.notices.length > 0) {
        lines.push("| 게시일 | 마감일 | 사업/분류 | 공고명 | 주요 혜택 | 원문 |");
        lines.push("| :---: | :---: | :--- | :--- | :--- | :---: |");
        g.notices.forEach((n) => {
          const ben = (n.benefit || "-").replace(/\|/g, "/").slice(0, 60);
          const ttl = n.title.replace(/\|/g, "/");
          lines.push(
            `| ${n.postedOn} | ${n.endDate || "상시"} | ${n.programType}/${n.subcategory} | ${ttl} | ${ben} | ${n.url ? `[직통](${n.url})` : "-"} |`
          );
        });
        lines.push("");
      }
    });
  }

  if (opts.includeCommunity && (data.posts.length > 0 || data.tracks.length > 0)) {
    lines.push("## 5. 관련 교육·사업 트랙 및 지식·커뮤니티 자료");
    lines.push("");
    if (data.tracks.length > 0) {
      lines.push("### 연계 교육·사업 트랙");
      data.tracks.forEach((t) => {
        lines.push(`- **[${t.group}] ${t.title}**: ${t.summary} (대상: ${t.target})`);
      });
      lines.push("");
    }
    if (data.posts.length > 0) {
      lines.push("### 관련 커뮤니티·자료실·Q&A");
      data.posts.forEach((p) => {
        lines.push(`- **[${p.boardLabel}] ${p.title}** (${p.createdAt.slice(0, 10)})`);
        lines.push(`  - 요약: ${p.content.replace(/\s+/g, " ").slice(0, 140)}`);
        if (p.answerContent) {
          lines.push(`  - 공식 답변: ${p.answerContent.replace(/\s+/g, " ").slice(0, 140)}`);
        }
      });
      lines.push("");
    }
  }

  return lines.join("\n");
}

function escHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateKmsWordHtml(
  data: KmsAnalysisResponse,
  opts: KmsReportOptions
): string {
  const periodLabel =
    data.dateFrom || data.dateTo
      ? `${data.dateFrom || "처음"} ~ ${data.dateTo || "현재"}`
      : "전체 기간";

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<title>${escHtml(opts.reportTitle)}</title>
<style>
  body { font-family: "Malgun Gothic", "Pretendard", sans-serif; color: #0f1f3a; line-height: 1.65; margin: 28px; font-size: 10.5pt; }
  h1 { font-size: 20pt; color: #0f2a52; border-bottom: 3px solid #0f2a52; padding-bottom: 10px; margin-bottom: 14px; }
  h2 { font-size: 14pt; color: #124eaa; margin-top: 24px; border-left: 4px solid #124eaa; padding-left: 10px; }
  h3 { font-size: 11.5pt; color: #0f2a52; margin-top: 16px; }
  .meta { background: #eaf2fc; border: 1px solid #c5d6ec; padding: 12px 16px; border-radius: 6px; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; font-size: 9.5pt; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }
  th { background: #eaf2fc; color: #0f2a52; font-weight: bold; }
  .note { background: #fffbeb; border: 1px solid #fde68a; padding: 10px 14px; margin: 10px 0; }
  ul { padding-left: 20px; }
  li { margin-bottom: 5px; }
  a { color: #124eaa; }
</style>
</head>
<body>
  <h1>${escHtml(opts.reportTitle)}</h1>
  <div class="meta">
    <b>검색 키워드:</b> ${escHtml(data.query || "전체")} &nbsp;|&nbsp;
    <b>분석 기간:</b> ${escHtml(periodLabel)} &nbsp;|&nbsp;
    <b>사업 구분:</b> ${escHtml(data.programFilter)}<br/>
    <b>작성자:</b> ${escHtml(opts.author)} &nbsp;|&nbsp;
    <b>생성 일시:</b> ${escHtml(fmtKstDate(data.generatedAt))}
  </div>

  ${
    opts.includeSummary
      ? `<h2>1. 종합 요약</h2>
  <table>
    <tr><th>관련 공고</th><td>${data.summary.matchedNotices}건 (진행 중 ${data.summary.activeNotices}건 / 7일 마감 ${data.summary.soon7Notices}건)</td><th>관련 지식·게시글</th><td>${data.summary.matchedPosts}건</td></tr>
    <tr><th>누적 조회 / 관심</th><td>${data.summary.totalViews.toLocaleString()}회 / ${data.summary.totalInterests.toLocaleString()}건</td><th>핵심 연관 키워드</th><td>${escHtml(data.summary.topKeywords.slice(0, 5).join(", ") || "-")}</td></tr>
  </table>
  <ul>${data.summary.insights.map((x) => `<li>${escHtml(x)}</li>`).join("")}</ul>
  ${opts.customNote.trim() ? `<div class="note"><b>작성자 종합 의견:</b><br/>${escHtml(opts.customNote.trim()).replace(/\n/g, "<br/>")}</div>` : ""}`
      : ""
  }

  ${
    opts.includeKeywords && data.keywords.length
      ? `<h2>2. 핵심 키워드 빈도 분석</h2>
  <table>
    <thead><tr><th>순위</th><th>키워드</th><th>출현 빈도</th><th>포함 문서 수</th></tr></thead>
    <tbody>
      ${data.keywords
        .slice(0, 15)
        .map((k, i) => `<tr><td>${i + 1}</td><td><b>${escHtml(k.word)}</b></td><td>${k.count}회</td><td>${k.matchedIds.length}건</td></tr>`)
        .join("")}
    </tbody>
  </table>`
      : ""
  }

  ${
    opts.includeTopics && data.topicClusters.length
      ? `<h2>3. 주제별 심층 정리</h2>
  ${data.topicClusters
    .map(
      (c, i) => `<h3>3-${i + 1}. ${escHtml(c.topic)} (${c.count}건 · 평균 조회 ${c.avgViews}회)</h3>
  <p><b>핵심어:</b> ${escHtml(c.topKeywords.join(", "))}<br/>
  <b>주요 혜택:</b> ${escHtml(c.keyBenefits.slice(0, 3).join(" / ") || "원문 확인")}</p>
  <ul>${c.notices
    .map(
      (n) =>
        `<li><b>${escHtml(n.title)}</b> (${escHtml(n.programType)}, 게시 ${escHtml(n.postedOn)}${n.endDate ? `, 마감 ${escHtml(n.endDate)}` : ""})${n.url ? ` — <a href="${escHtml(n.url)}">원문 링크</a>` : ""}</li>`
    )
    .join("")}</ul>`
    )
    .join("")}`
      : ""
  }

  ${
    opts.includeTimeline && data.timelineGroups.length
      ? `<h2>4. 기간별 공지 타임라인</h2>
  ${data.timelineGroups
    .map(
      (g) => `<h3>${escHtml(g.label)} (공고 ${g.noticeCount}건 · 게시글 ${g.postCount}건)</h3>
  ${
    g.notices.length
      ? `<table>
    <thead><tr><th>게시일</th><th>마감일</th><th>사업/분류</th><th>공고명</th><th>주요 혜택</th></tr></thead>
    <tbody>${g.notices
      .map(
        (n) =>
          `<tr><td>${escHtml(n.postedOn)}</td><td>${escHtml(n.endDate || "상시")}</td><td>${escHtml(n.programType)} / ${escHtml(n.subcategory)}</td><td><b>${escHtml(n.title)}</b></td><td>${escHtml(n.benefit || "-")}</td></tr>`
      )
      .join("")}</tbody>
  </table>`
      : ""
  }`
    )
    .join("")}`
      : ""
  }

  ${
    opts.includeCommunity && (data.posts.length || data.tracks.length)
      ? `<h2>5. 관련 교육 트랙 및 지식·커뮤니티 자료</h2>
  <ul>
    ${data.tracks.map((t) => `<li><b>[${escHtml(t.group)}] ${escHtml(t.title)}</b> — ${escHtml(t.summary)}</li>`).join("")}
    ${data.posts.map((p) => `<li><b>[${escHtml(p.boardLabel)}] ${escHtml(p.title)}</b> (${escHtml(p.createdAt.slice(0, 10))}) — ${escHtml(p.content.slice(0, 120))}</li>`).join("")}
  </ul>`
      : ""
  }
</body>
</html>`;
}

export function generateKmsCsv(data: KmsAnalysisResponse): string {
  const escCsv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["기간그룹", "게시일", "마감일", "사업구분", "주제분류", "주관기관", "공고명", "지원대상", "주요혜택", "조회수", "관심수", "직통원문URL"];
  const rows: string[] = [header.map(escCsv).join(",")];

  for (const g of data.timelineGroups) {
    for (const n of g.notices) {
      rows.push(
        [
          g.label,
          n.postedOn,
          n.endDate || "상시",
          n.programType,
          n.subcategory,
          n.org,
          n.title,
          n.target,
          n.benefit,
          n.viewCount,
          n.interestCount,
          n.url,
        ]
          .map(escCsv)
          .join(",")
      );
    }
  }
  return "\uFEFF" + rows.join("\n");
}
