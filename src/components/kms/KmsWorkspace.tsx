"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  CalendarRange,
  Cloud,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Handshake,
  Printer,
  Search,
  Settings,
  Sparkles,
  Tag,
} from "lucide-react";
import { PROGRAM_TYPES, fontFamilyCss, type ThemeConfig } from "@/lib/cms-types";
import { formatDdayBadge } from "@/lib/matching";
import {
  generateKmsCsv,
  generateKmsMarkdownReport,
  generateKmsWordHtml,
  type KmsAnalysisResponse,
  type KmsReportOptions,
} from "@/lib/kms-report";
import { BrandLogo } from "@/components/public/BrandLogo";

const SUGGESTED_KEYWORDS = [
  "부트캠프",
  "장학",
  "해커톤",
  "인턴십",
  "생성형AI",
  "PBL",
  "창업",
  "역량평가",
  "특강",
  "취업",
];

const CLOUD_COLORS = [
  "#0F2A52",
  "#124EAA",
  "#0369A1",
  "#0F766E",
  "#B45309",
  "#C4361F",
  "#3730A3",
];

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function daysAgoYmd(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  return dt.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

export function KmsWorkspace({
  theme,
  initialQuery = "",
}: {
  theme: ThemeConfig;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [periodGroup, setPeriodGroup] = useState<"month" | "week" | "status">("month");
  const [programFilter, setProgramFilter] = useState("전체");
  const [includeCommunity, setIncludeCommunity] = useState(true);

  const [subTab, setSubTab] = useState<"timeline" | "keywords" | "topics" | "report">("timeline");
  const [data, setData] = useState<KmsAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // Report Customization State
  const [reportTitle, setReportTitle] = useState("SWEI-On 지식정보(KMS) 주제별 분석 보고서");
  const [author, setAuthor] = useState("부산대학교 AI융합교육원");
  const [customNote, setCustomNote] = useState("");
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeKeywords, setIncludeKeywords] = useState(true);
  const [includeTopics, setIncludeTopics] = useState(true);
  const [includeTimeline, setIncludeTimeline] = useState(true);
  const [includeCommSec, setIncludeCommSec] = useState(true);

  // Inject CMS theme tokens
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--bg", theme.bg);
    root.style.setProperty("--panel", theme.panel);
    root.style.setProperty("--surface", theme.surface);
    root.style.setProperty("--ink", theme.ink);
    root.style.setProperty("--sub", theme.sub);
    root.style.setProperty("--line", theme.line);
    root.style.setProperty("--dark-bg", theme.darkBg);
    root.style.setProperty("--accent", theme.accent);
    root.style.setProperty("--spark", theme.spark);
    root.style.setProperty("--signal", theme.signal);
    root.style.setProperty("--font-main", fontFamilyCss(theme.fontFamily));
    root.style.setProperty("--radius", `${theme.radius}px`);
    root.style.setProperty("--btn-radius", `${theme.btnRadius}px`);
  }, [theme]);

  const runSearch = useCallback(
    async (overrides?: {
      q?: string;
      from?: string;
      to?: string;
      grp?: "month" | "week" | "status";
      prog?: string;
      comm?: boolean;
    }) => {
      const q = overrides?.q !== undefined ? overrides.q : query;
      const from = overrides?.from !== undefined ? overrides.from : dateFrom;
      const to = overrides?.to !== undefined ? overrides.to : dateTo;
      const grp = overrides?.grp !== undefined ? overrides.grp : periodGroup;
      const prog = overrides?.prog !== undefined ? overrides.prog : programFilter;
      const comm = overrides?.comm !== undefined ? overrides.comm : includeCommunity;

      setLoading(true);
      try {
        const res = await fetch("/api/public/kms/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: q,
            dateFrom: from,
            dateTo: to,
            periodGroup: grp,
            programFilter: prog,
            includeCommunity: comm,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as KmsAnalysisResponse;
          setData(json);
          setReportTitle(
            q.trim()
              ? `SWEI-On 「${q.trim()}」 키워드 기간별·주제별 분석 보고서`
              : "SWEI-On 전체 지식정보(KMS) 기간별·주제별 분석 보고서"
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [query, dateFrom, dateTo, periodGroup, programFilter, includeCommunity]
  );

  // Initial load on mount
  useEffect(() => {
    runSearch({ q: initialQuery });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reportOpts: KmsReportOptions = useMemo(
    () => ({
      reportTitle,
      author,
      customNote,
      includeSummary,
      includeKeywords,
      includeTopics,
      includeTimeline,
      includeCommunity: includeCommSec,
    }),
    [
      reportTitle,
      author,
      customNote,
      includeSummary,
      includeKeywords,
      includeTopics,
      includeTimeline,
      includeCommSec,
    ]
  );

  const cloudOrdered = useMemo(() => {
    if (!data) return [];
    const out: typeof data.keywords = [];
    data.keywords.forEach((w, i) => {
      if (i % 2 === 0) out.push(w);
      else out.unshift(w);
    });
    return out;
  }, [data]);

  function handleDownloadMd() {
    if (!data) return;
    const md = generateKmsMarkdownReport(data, reportOpts);
    const slug = (data.query || "all").replace(/[^a-zA-Z0-9가-힣_-]+/g, "_").slice(0, 24);
    triggerDownload(
      md,
      `SWEI-On_KMS_보고서_${slug}_${new Date().toISOString().slice(0, 10)}.md`,
      "text/markdown;charset=utf-8;"
    );
  }

  function handleDownloadWord() {
    if (!data) return;
    const html = generateKmsWordHtml(data, reportOpts);
    const slug = (data.query || "all").replace(/[^a-zA-Z0-9가-힣_-]+/g, "_").slice(0, 24);
    triggerDownload(
      "\uFEFF" + html,
      `SWEI-On_KMS_보고서_${slug}_${new Date().toISOString().slice(0, 10)}.doc`,
      "application/msword;charset=utf-8;"
    );
  }

  function handleDownloadCsv() {
    if (!data) return;
    const csv = generateKmsCsv(data);
    const slug = (data.query || "all").replace(/[^a-zA-Z0-9가-힣_-]+/g, "_").slice(0, 24);
    triggerDownload(
      csv,
      `SWEI-On_KMS_공지목록_${slug}_${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8;"
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Top Sticky Header */}
      <header className="site-header no-print">
        <div className="wrap header-bar">
          <Link href="/" style={{ display: "inline-flex" }}>
            <BrandLogo theme={theme} />
          </Link>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "6px 14px",
                borderRadius: 999,
                background: "var(--panel)",
                color: "var(--dark-bg)",
                fontSize: 13.5,
                fontWeight: 800,
              }}
            >
              <BookOpen size={15} color="var(--accent)" />
              검색 지식정보제공 (KMS) · 보고서 스튜디오
            </span>
          </div>

          <div className="header-right">
            <Link href="/partners" className="header-pill-btn">
              <Handshake size={14} color="var(--accent)" />
              <span className="hide-xs">산학·인재 B2B2C</span>
            </Link>
            <Link href="/" className="header-pill-btn">
              <ArrowLeft size={14} />
              <span>홈으로</span>
            </Link>
            <Link href="/admin" className="header-pill-btn header-admin-btn">
              <Settings size={14} />
              <span className="hide-xs">관리자 CMS</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="wrap" style={{ paddingTop: 24, paddingBottom: 60 }}>
        {/* KMS Hero Search Box */}
        <section className="fit-panel dark-surface no-print" style={{ marginBottom: 20 }}>
          <span className="fit-eyebrow">
            <Sparkles size={14} /> SWEI-On Knowledge Management System (KMS)
          </span>
          <h1 className="fit-title">키워드 지식 검색 · 기간별 정리 · 주제별 보고서 생성</h1>
          <p className="fit-sub">
            키워드를 입력하면 부산대 AI융합교육원 공고·자료실·Q&A·교육트랙을 통합 검색해 기간별 타임라인과 핵심 키워드 분석, 다운로드 가능한 주제별 보고서를 자동 작성합니다.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch();
            }}
            style={{ display: "flex", flexDirection: "column", gap: 12 }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10 }}>
              <div style={{ position: "relative" }}>
                <Search
                  size={18}
                  style={{
                    position: "absolute",
                    left: 14,
                    top: 15,
                    color: "var(--dark-sub)",
                  }}
                />
                <input
                  type="search"
                  className="fit-select"
                  style={{ paddingLeft: 42, height: 48, fontSize: 15 }}
                  placeholder="분석할 키워드 입력 (예: 부트캠프, 해커톤, 장학, 인턴십, 창업 — 비우면 전체 분석)"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-fill" style={{ height: 48, padding: "0 26px" }} disabled={loading}>
                {loading ? "분석 중..." : "지식 검색 · 분석"}
              </button>
            </div>

            {/* Suggested Keywords */}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "var(--dark-sub)", fontWeight: 700, marginRight: 4 }}>
                추천 키워드:
              </span>
              <button
                type="button"
                className={`fit-track-chip ${query === "" ? "active" : ""}`}
                onClick={() => {
                  setQuery("");
                  runSearch({ q: "" });
                }}
              >
                전체 분석
              </button>
              {SUGGESTED_KEYWORDS.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  className={`fit-track-chip ${query === kw ? "active" : ""}`}
                  onClick={() => {
                    setQuery(kw);
                    runSearch({ q: kw });
                  }}
                >
                  #{kw}
                </button>
              ))}
            </div>

            {/* Period & Filter Controls */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
                gap: 10,
                paddingTop: 10,
                borderTop: "1px solid var(--dark-line)",
                alignItems: "end",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--dark-sub)", marginBottom: 4 }}>
                  시작일 (게시일 기준)
                </label>
                <input
                  type="date"
                  className="fit-select"
                  style={{ height: 40, fontSize: 13 }}
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--dark-sub)", marginBottom: 4 }}>
                  종료일 (게시일 기준)
                </label>
                <input
                  type="date"
                  className="fit-select"
                  style={{ height: 40, fontSize: 13 }}
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--dark-sub)", marginBottom: 4 }}>
                  기간별 정리 단위
                </label>
                <select
                  className="fit-select"
                  style={{ height: 40, fontSize: 13 }}
                  value={periodGroup}
                  onChange={(e) => {
                    const v = e.target.value as "month" | "week" | "status";
                    setPeriodGroup(v);
                    runSearch({ grp: v });
                  }}
                >
                  <option value="month">월별 정리</option>
                  <option value="week">주차별 정리</option>
                  <option value="status">진행상태별 (마감임박/진행중)</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--dark-sub)", marginBottom: 4 }}>
                  사업 구분
                </label>
                <select
                  className="fit-select"
                  style={{ height: 40, fontSize: 13 }}
                  value={programFilter}
                  onChange={(e) => {
                    setProgramFilter(e.target.value);
                    runSearch({ prog: e.target.value });
                  }}
                >
                  <option value="전체">전체 사업</option>
                  {PROGRAM_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div style={{ display: "flex", gap: 5 }}>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    style={{ minHeight: 32, padding: "0 9px", fontSize: 11.5 }}
                    onClick={() => {
                      setDateFrom("");
                      setDateTo("");
                      runSearch({ from: "", to: "" });
                    }}
                  >
                    전체기간
                  </button>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    style={{ minHeight: 32, padding: "0 9px", fontSize: 11.5 }}
                    onClick={() => {
                      const f = daysAgoYmd(7);
                      setDateFrom(f);
                      setDateTo("");
                      runSearch({ from: f, to: "" });
                    }}
                  >
                    7일
                  </button>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    style={{ minHeight: 32, padding: "0 9px", fontSize: 11.5 }}
                    onClick={() => {
                      const f = daysAgoYmd(30);
                      setDateFrom(f);
                      setDateTo("");
                      runSearch({ from: f, to: "" });
                    }}
                  >
                    30일
                  </button>
                </div>
                <label style={{ fontSize: 12, color: "var(--dark-sub)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={includeCommunity}
                    onChange={(e) => {
                      setIncludeCommunity(e.target.checked);
                      runSearch({ comm: e.target.checked });
                    }}
                  />
                  자료실·Q&A·홍보 포함
                </label>
              </div>
            </div>
          </form>
        </section>

        {/* Summary KPIs & Insights */}
        {data ? (
          <>
            <div
              className="no-print"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div className="admin-card">
                <div style={{ fontSize: 12, color: "var(--sub)", fontWeight: 700 }}>검색된 관련 공고</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--dark-bg)", marginTop: 4 }}>
                  {data.summary.matchedNotices}건
                </div>
                <div style={{ fontSize: 12, color: "var(--signal)", fontWeight: 700 }}>
                  진행 중 {data.summary.activeNotices}건 · 7일 마감 {data.summary.soon7Notices}건
                </div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12, color: "var(--sub)", fontWeight: 700 }}>연계 지식 · 교육트랙</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "var(--accent)", marginTop: 4 }}>
                  {data.summary.matchedPosts + data.summary.matchedTracks}건
                </div>
                <div style={{ fontSize: 12, color: "var(--sub)" }}>
                  커뮤니티 {data.summary.matchedPosts}건 · 트랙 {data.summary.matchedTracks}건
                </div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12, color: "var(--sub)", fontWeight: 700 }}>주제 클러스터</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#0f766e", marginTop: 4 }}>
                  {data.topicClusters.length}개 주제
                </div>
                <div style={{ fontSize: 12, color: "var(--sub)" }}>
                  대표 주제: <b>{data.topicClusters[0]?.topic || "-"}</b>
                </div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12, color: "var(--sub)", fontWeight: 700 }}>연관 핵심 키워드</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: "#b45309", marginTop: 4 }}>
                  {data.keywords.length}개
                </div>
                <div style={{ fontSize: 12, color: "var(--sub)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {data.summary.topKeywords.slice(0, 3).join(", ") || "-"}
                </div>
              </div>
            </div>

            {/* Auto Insights Box */}
            <div
              className="admin-card no-print"
              style={{
                marginBottom: 18,
                background: "#f8fbff",
                borderColor: "var(--line)",
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)", marginBottom: 6 }}>
                자동 지식 브리핑 요약
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, display: "flex", flexDirection: "column", gap: 4 }}>
                {data.summary.insights.map((ins, i) => (
                  <li key={i}>{ins}</li>
                ))}
              </ul>
            </div>

            {/* Sub-Tab Switcher + Quick Download */}
            <div
              className="no-print"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div className="seg-group">
                <button
                  type="button"
                  className={`seg-btn ${subTab === "timeline" ? "active" : ""}`}
                  onClick={() => setSubTab("timeline")}
                >
                  <CalendarRange size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  기간별 정리 ({data.timelineGroups.length})
                </button>
                <button
                  type="button"
                  className={`seg-btn ${subTab === "keywords" ? "active" : ""}`}
                  onClick={() => setSubTab("keywords")}
                >
                  <Cloud size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  핵심 키워드 분석
                </button>
                <button
                  type="button"
                  className={`seg-btn ${subTab === "topics" ? "active" : ""}`}
                  onClick={() => setSubTab("topics")}
                >
                  <FolderKanban size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  주제별 정리 ({data.topicClusters.length})
                </button>
                <button
                  type="button"
                  className={`seg-btn ${subTab === "report" ? "active" : ""}`}
                  onClick={() => setSubTab("report")}
                >
                  <FileText size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />
                  주제별 보고서 작성 · 다운로드
                </button>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" className="btn-outline btn-sm" onClick={handleDownloadMd}>
                  <Download size={14} /> 보고서 (.md)
                </button>
                <button type="button" className="btn-fill btn-accent btn-sm" onClick={handleDownloadWord}>
                  <FileText size={14} /> Word/한글 (.doc)
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={handleDownloadCsv}>
                  <FileSpreadsheet size={14} /> 엑셀 (.csv)
                </button>
              </div>
            </div>

            {/* ==================== SUB-TAB 1: PERIOD TIMELINE ==================== */}
            {subTab === "timeline" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {data.timelineGroups.length === 0 ? (
                  <div className="admin-card" style={{ textAlign: "center", padding: 44, color: "var(--sub)" }}>
                    조건에 해당하는 공지나 지식 문서가 없습니다.
                  </div>
                ) : (
                  data.timelineGroups.map((g) => (
                    <section key={g.key} className="admin-card">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          paddingBottom: 12,
                          marginBottom: 14,
                          borderBottom: "2px solid var(--bg)",
                        }}
                      >
                        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--dark-bg)" }}>
                          {g.label}
                        </h2>
                        <span style={{ fontSize: 13, color: "var(--sub)", fontWeight: 700 }}>
                          공고 {g.noticeCount}건 · 게시글 {g.postCount}건
                        </span>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {g.notices.map((n) => {
                          const b = formatDdayBadge(n.endDate);
                          return (
                            <div
                              key={n.id}
                              style={{
                                border: "1px solid var(--line)",
                                borderRadius: 10,
                                padding: "14px 16px",
                                background: "#fff",
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 14,
                                flexWrap: "wrap",
                              }}
                            >
                              <div style={{ flex: 1, minWidth: 260 }}>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                                  <span className="tag-pill">{n.programType}</span>
                                  <span className="tag-pill prog">{n.subcategory}</span>
                                  <span
                                    style={{
                                      padding: "2px 8px",
                                      borderRadius: 4,
                                      fontSize: 11,
                                      fontWeight: 700,
                                      background: b.tone === "soon" ? "#fee2e2" : "#f1f5f9",
                                      color: b.tone === "soon" ? "#991b1b" : "#334155",
                                    }}
                                  >
                                    {b.label} {n.endDate ? `(${n.endDate})` : ""}
                                  </span>
                                  <span style={{ fontSize: 12, color: "var(--sub)" }}>게시 {n.postedOn}</span>
                                </div>
                                <div style={{ fontSize: 16, fontWeight: 800, color: "var(--ink)" }}>{n.title}</div>
                                <div style={{ fontSize: 13, color: "var(--sub)", marginTop: 4 }}>
                                  <b>대상:</b> {n.target}
                                </div>
                                {n.benefit ? (
                                  <div style={{ fontSize: 13, color: "var(--accent)", marginTop: 3, fontWeight: 600 }}>
                                    <b>혜택:</b> {n.benefit}
                                  </div>
                                ) : null}
                              </div>

                              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                                <Link href={`/#notice-${n.id}`} className="btn-outline btn-sm">
                                  SWEI-On 상세
                                </Link>
                                {n.url ? (
                                  <a
                                    href={n.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-fill btn-accent btn-sm"
                                  >
                                    원문 직통 <ExternalLink size={13} />
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}

                        {g.posts.map((p) => (
                          <div
                            key={p.id}
                            style={{
                              border: "1px dashed var(--line)",
                              borderRadius: 10,
                              padding: "12px 16px",
                              background: "#f8fafc",
                            }}
                          >
                            <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
                              <span className="tag-pill">{p.boardLabel}</span>
                              <span style={{ fontSize: 12, color: "var(--sub)" }}>
                                {p.authorName} · {p.createdAt.slice(0, 10)}
                              </span>
                            </div>
                            <div style={{ fontSize: 14.5, fontWeight: 700 }}>{p.title}</div>
                            <div style={{ fontSize: 13, color: "var(--sub)", marginTop: 3 }}>
                              {p.content.slice(0, 150)}
                              {p.content.length > 150 ? "…" : ""}
                            </div>
                            {p.answerContent ? (
                              <div style={{ fontSize: 12.5, color: "var(--accent)", marginTop: 5, fontWeight: 600 }}>
                                공식 답변: {p.answerContent.slice(0, 140)}
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            ) : null}

            {/* ==================== SUB-TAB 2: KEYWORD ANALYSIS ==================== */}
            {subTab === "keywords" ? (
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 1fr)", gap: 16 }}>
                <section className="admin-card">
                  <h3 style={{ margin: "0 0 10px", fontSize: 17, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                    <Cloud size={18} color="var(--accent)" /> 검색 결과 핵심 키워드 워드클라우드
                  </h3>
                  <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--sub)" }}>
                    키워드를 클릭하면 해당 키워드로 즉시 재검색·심층 분석합니다.
                  </p>
                  <div
                    style={{
                      minHeight: 280,
                      background: "var(--bg)",
                      borderRadius: 12,
                      padding: 22,
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px 14px",
                    }}
                  >
                    {cloudOrdered.map((w, idx) => (
                      <button
                        key={w.word}
                        type="button"
                        onClick={() => {
                          setQuery(w.word);
                          runSearch({ q: w.word });
                        }}
                        style={{
                          fontSize: Math.round(13 + w.weight * 26),
                          fontWeight: w.weight > 0.5 ? 800 : 700,
                          color: CLOUD_COLORS[idx % CLOUD_COLORS.length],
                          padding: "3px 7px",
                          lineHeight: 1.2,
                        }}
                      >
                        {w.word}
                        <span style={{ fontSize: 11, opacity: 0.65, marginLeft: 3 }}>{w.count}</span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="admin-card">
                  <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>연관 핵심어 빈도 TOP 15</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {data.keywords.slice(0, 15).map((k, idx) => {
                      const max = data.keywords[0]?.count || 1;
                      const pct = Math.max(8, Math.round((k.count / max) * 100));
                      return (
                        <div
                          key={k.word}
                          style={{
                            display: "grid",
                            gridTemplateColumns: "24px 100px 1fr 48px",
                            alignItems: "center",
                            gap: 8,
                            fontSize: 13,
                          }}
                        >
                          <span style={{ fontWeight: 800, color: idx < 3 ? "var(--accent)" : "var(--sub)" }}>
                            {idx + 1}
                          </span>
                          <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {k.word}
                          </span>
                          <div style={{ height: 10, background: "var(--bg)", borderRadius: 99, overflow: "hidden" }}>
                            <div
                              style={{
                                width: `${pct}%`,
                                height: "100%",
                                background: idx < 3 ? "var(--accent)" : "#60a5fa",
                                borderRadius: 99,
                              }}
                            />
                          </div>
                          <span style={{ textAlign: "right", fontWeight: 700, color: "var(--sub)" }}>
                            {k.count}회
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            ) : null}

            {/* ==================== SUB-TAB 3: TOPIC CLUSTERS ==================== */}
            {subTab === "topics" ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 16 }}>
                {data.topicClusters.map((c) => (
                  <article key={c.topic} className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--dark-bg)" }}>
                        {c.topic}
                      </h3>
                      <span className="tag-pill">{c.count}건 · 평균조회 {c.avgViews}</span>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {c.topKeywords.map((kw) => (
                        <span key={kw} style={{ fontSize: 11.5, background: "var(--bg)", color: "var(--accent)", padding: "2px 8px", borderRadius: 99, fontWeight: 700 }}>
                          <Tag size={10} style={{ marginRight: 3 }} />
                          {kw}
                        </span>
                      ))}
                    </div>

                    {c.keyBenefits.length > 0 ? (
                      <div style={{ fontSize: 13, background: "#f8fafc", padding: "10px 12px", borderRadius: 8 }}>
                        <b style={{ color: "var(--accent)" }}>주요 혜택 요약:</b>
                        <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
                          {c.keyBenefits.slice(0, 3).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: "auto", paddingTop: 8, borderTop: "1px solid var(--line)" }}>
                      {c.notices.map((n) => (
                        <a
                          key={n.id}
                          href={n.url || `/#notice-${n.id}`}
                          target={n.url ? "_blank" : undefined}
                          rel={n.url ? "noopener noreferrer" : undefined}
                          style={{ fontSize: 13.5, fontWeight: 600, color: "var(--ink)", display: "flex", justifyContent: "space-between", gap: 8 }}
                        >
                          <span>• {n.title}</span>
                          <span style={{ fontSize: 12, color: "var(--sub)", whiteSpace: "nowrap" }}>{n.endDate || "상시"}</span>
                        </a>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {/* ==================== SUB-TAB 4: REPORT STUDIO & DOWNLOAD ==================== */}
            {subTab === "report" ? (
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 0.85fr) minmax(0, 1.35fr)", gap: 18 }}>
                {/* Report Builder Controls */}
                <aside className="admin-card no-print" style={{ display: "flex", flexDirection: "column", gap: 12, alignSelf: "start" }}>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>보고서 구성 & 내보내기 설정</h3>

                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>보고서 제목</label>
                    <input className="field-input" value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>작성자 / 부서</label>
                    <input className="field-input" value={author} onChange={(e) => setAuthor(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                      작성자 종합 의견 · 제언 (선택)
                    </label>
                    <textarea
                      className="field-textarea"
                      style={{ minHeight: 84 }}
                      placeholder="보고서에 추가할 검토 의견이나 시사점을 입력하세요..."
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                    />
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13.5, fontWeight: 600 }}>
                    <span style={{ fontSize: 12.5, color: "var(--sub)" }}>포함할 보고서 섹션</span>
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={includeSummary} onChange={(e) => setIncludeSummary(e.target.checked)} />
                      1. 종합 요약 & 핵심 인사이트
                    </label>
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={includeKeywords} onChange={(e) => setIncludeKeywords(e.target.checked)} />
                      2. 핵심 키워드 빈도 분석표
                    </label>
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={includeTopics} onChange={(e) => setIncludeTopics(e.target.checked)} />
                      3. 주제별 심층 분석 보고서
                    </label>
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={includeTimeline} onChange={(e) => setIncludeTimeline(e.target.checked)} />
                      4. 기간별 공지 타임라인 표
                    </label>
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={includeCommSec} onChange={(e) => setIncludeCommSec(e.target.checked)} />
                      5. 연계 교육트랙 및 자료실·Q&A
                    </label>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                    <button type="button" className="btn-fill btn-accent" onClick={handleDownloadWord}>
                      <FileText size={16} /> Word / 한글 호환 보고서 (.doc) 다운로드
                    </button>
                    <button type="button" className="btn-fill" onClick={handleDownloadMd}>
                      <Download size={16} /> Markdown 보고서 (.md) 다운로드
                    </button>
                    <button type="button" className="btn-outline" onClick={handleDownloadCsv}>
                      <FileSpreadsheet size={16} /> 기간별 공지 데이터 (.csv) 다운로드
                    </button>
                    <button type="button" className="btn-outline" onClick={() => window.print()}>
                      <Printer size={16} /> PDF 인쇄 / 저장 (A4 서식)
                    </button>
                  </div>
                </aside>

                {/* Live A4 Report Preview Sheet */}
                <article
                  className="admin-card kms-print-sheet"
                  style={{
                    padding: "30px 34px",
                    background: "#ffffff",
                    border: "1px solid #cbd5e1",
                  }}
                >
                  <div style={{ borderBottom: "3px solid var(--dark-bg)", paddingBottom: 14, marginBottom: 18 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "var(--accent)" }}>
                      SWEI-On 지식정보제공(KMS) 자동 분석 보고서
                    </div>
                    <h2 style={{ margin: "6px 0 8px", fontSize: 22, fontWeight: 800, color: "var(--dark-bg)" }}>
                      {reportTitle}
                    </h2>
                    <div style={{ fontSize: 12.5, color: "var(--sub)", display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
                      <span><b>키워드:</b> {data.query || "전체"}</span>
                      <span><b>기간:</b> {data.dateFrom || "처음"} ~ {data.dateTo || "현재"}</span>
                      <span><b>작성:</b> {author}</span>
                      <span><b>기준일:</b> {new Date(data.generatedAt).toLocaleDateString("ko-KR")}</span>
                    </div>
                  </div>

                  {includeSummary ? (
                    <section style={{ marginBottom: 22 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)", borderLeft: "4px solid var(--accent)", paddingLeft: 10 }}>
                        1. 종합 요약 (Executive Summary)
                      </h3>
                      <ul style={{ fontSize: 14, lineHeight: 1.7, paddingLeft: 20 }}>
                        {data.summary.insights.map((ins, i) => (
                          <li key={i}>{ins}</li>
                        ))}
                      </ul>
                      {customNote.trim() ? (
                        <div style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: "10px 14px", fontSize: 13.5, whiteSpace: "pre-wrap" }}>
                          <b>작성자 종합 의견:</b>
                          <div style={{ marginTop: 4 }}>{customNote}</div>
                        </div>
                      ) : null}
                    </section>
                  ) : null}

                  {includeKeywords && data.keywords.length > 0 ? (
                    <section style={{ marginBottom: 22 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)", borderLeft: "4px solid var(--accent)", paddingLeft: 10 }}>
                        2. 핵심 키워드 빈도 분석 (TOP 10)
                      </h3>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                        <thead>
                          <tr style={{ background: "var(--bg)" }}>
                            <th style={{ border: "1px solid #cbd5e1", padding: "6px 8px" }}>순위</th>
                            <th style={{ border: "1px solid #cbd5e1", padding: "6px 8px", textAlign: "left" }}>핵심 키워드</th>
                            <th style={{ border: "1px solid #cbd5e1", padding: "6px 8px" }}>출현 빈도</th>
                            <th style={{ border: "1px solid #cbd5e1", padding: "6px 8px" }}>포함 문서</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.keywords.slice(0, 10).map((k, i) => (
                            <tr key={k.word}>
                              <td style={{ border: "1px solid #cbd5e1", padding: "6px 8px", textAlign: "center" }}>{i + 1}</td>
                              <td style={{ border: "1px solid #cbd5e1", padding: "6px 8px", fontWeight: 700 }}>{k.word}</td>
                              <td style={{ border: "1px solid #cbd5e1", padding: "6px 8px", textAlign: "center" }}>{k.count}회</td>
                              <td style={{ border: "1px solid #cbd5e1", padding: "6px 8px", textAlign: "center" }}>{k.matchedIds.length}건</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </section>
                  ) : null}

                  {includeTopics && data.topicClusters.length > 0 ? (
                    <section style={{ marginBottom: 22 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)", borderLeft: "4px solid var(--accent)", paddingLeft: 10 }}>
                        3. 주제별 심층 정리
                      </h3>
                      {data.topicClusters.map((c, idx) => (
                        <div key={c.topic} style={{ marginBottom: 14 }}>
                          <h4 style={{ margin: "8px 0 4px", fontSize: 14.5, fontWeight: 800 }}>
                            3-{idx + 1}. {c.topic} ({c.count}건)
                          </h4>
                          <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--sub)" }}>
                            핵심어: {c.topKeywords.join(", ")} · 평균 조회 {c.avgViews}회
                          </p>
                          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>
                            {c.notices.map((n) => (
                              <li key={n.id}>
                                <b>{n.title}</b> ({n.postedOn} 게시{n.endDate ? ` / ${n.endDate} 마감` : ""})
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </section>
                  ) : null}

                  {includeTimeline && data.timelineGroups.length > 0 ? (
                    <section style={{ marginBottom: 22 }}>
                      <h3 style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)", borderLeft: "4px solid var(--accent)", paddingLeft: 10 }}>
                        4. 기간별 공지 정리
                      </h3>
                      {data.timelineGroups.map((g) => (
                        <div key={g.key} style={{ marginBottom: 12 }}>
                          <h4 style={{ margin: "6px 0", fontSize: 14, fontWeight: 800 }}>
                            {g.label} (공고 {g.noticeCount}건)
                          </h4>
                          {g.notices.length > 0 ? (
                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                              <thead>
                                <tr style={{ background: "var(--bg)" }}>
                                  <th style={{ border: "1px solid #cbd5e1", padding: "5px 7px" }}>게시일</th>
                                  <th style={{ border: "1px solid #cbd5e1", padding: "5px 7px" }}>마감일</th>
                                  <th style={{ border: "1px solid #cbd5e1", padding: "5px 7px", textAlign: "left" }}>공고명</th>
                                  <th style={{ border: "1px solid #cbd5e1", padding: "5px 7px", textAlign: "left" }}>혜택</th>
                                </tr>
                              </thead>
                              <tbody>
                                {g.notices.map((n) => (
                                  <tr key={n.id}>
                                    <td style={{ border: "1px solid #cbd5e1", padding: "5px 7px", whiteSpace: "nowrap" }}>{n.postedOn}</td>
                                    <td style={{ border: "1px solid #cbd5e1", padding: "5px 7px", whiteSpace: "nowrap" }}>{n.endDate || "상시"}</td>
                                    <td style={{ border: "1px solid #cbd5e1", padding: "5px 7px", fontWeight: 700 }}>{n.title}</td>
                                    <td style={{ border: "1px solid #cbd5e1", padding: "5px 7px" }}>{n.benefit.slice(0, 50)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          ) : null}
                        </div>
                      ))}
                    </section>
                  ) : null}

                  {includeCommSec && (data.tracks.length > 0 || data.posts.length > 0) ? (
                    <section>
                      <h3 style={{ fontSize: 16, fontWeight: 800, color: "var(--accent)", borderLeft: "4px solid var(--accent)", paddingLeft: 10 }}>
                        5. 연계 교육트랙 및 자료실·Q&A 지식
                      </h3>
                      <ul style={{ fontSize: 13.5, paddingLeft: 18 }}>
                        {data.tracks.map((t) => (
                          <li key={t.id}>
                            <b>[{t.group}] {t.title}</b> — {t.summary}
                          </li>
                        ))}
                        {data.posts.map((p) => (
                          <li key={p.id}>
                            <b>[{p.boardLabel}] {p.title}</b> ({p.createdAt.slice(0, 10)})
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                </article>
              </div>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
