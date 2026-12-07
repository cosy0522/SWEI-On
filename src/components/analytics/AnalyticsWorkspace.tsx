"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Cloud,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  GraduationCap,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { PROGRAM_TYPES } from "@/lib/cms-types";
import { buildWordCloudData, type KeywordItem } from "@/lib/text-analytics";

interface AnalyticsData {
  generatedAt: string;
  scope: string;
  programFilter: string;
  kpis: {
    totalNotices: number;
    activeNotices: number;
    soon7: number;
    totalViews: number;
    totalInterests: number;
    interestRate: number;
    totalPosts: number;
    qnaAnswerRate: number;
    totalFeedback: number;
    uniqueKeywords: number;
  };
  wordCloud: KeywordItem[];
  byProgram: { label: string; count: number; views: number; interests: number }[];
  bySubcategory: { label: string; count: number }[];
  byOrigin: { label: string; count: number }[];
  byCourse: { label: string; count: number }[];
  byTrack: { track: string; count: number; views: number; interests: number }[];
  deadlineBuckets: { label: string; count: number; tone: string }[];
  byBoard: { label: string; count: number }[];
  topNotices: {
    id: string;
    title: string;
    programType: string;
    subcategory: string;
    endDate: string;
    viewCount: number;
    interestCount: number;
    conversionRate: number;
  }[];
  docLookup: Record<string, { id: string; type: "notice" | "post"; title: string; meta: string }>;
  studentAnalytics?: {
    cohortFilter: string;
    studentProgramFilter: string;
    availableCohorts: string[];
    availableStudentPrograms: string[];
    syncMeta: {
      ownerEmail: string;
      sheetName: string;
      connected: boolean;
      lastSyncAt: string | null;
      lastSyncStatus: string;
      lastSyncSummary: string;
    };
    kpis: {
      totalStudents: number;
      completedStudents: number;
      honorsStudents: number;
      completionRate: number;
      careerOutcomeCount: number;
      careerOutcomeRate: number;
      consentStudents: number;
      avgScore: number;
      avgMilestone: number;
    };
    cohortTrend: {
      cohort: string;
      total: number;
      completed: number;
      honors: number;
      avgScore: number;
    }[];
    byProgram: {
      label: string;
      count: number;
      completionRate: number;
      avgScore: number;
      careerRate: number;
    }[];
    byCareer: { label: string; count: number }[];
    byCollege: { label: string; count: number }[];
    byDepartment: { label: string; count: number }[];
    byCompletion: { label: string; count: number }[];
    byTopcit: { label: string; count: number }[];
    skillWordCloud: { word: string; count: number; weight: number }[];
    projectWordCloud: KeywordItem[];
    topOrganizations: { label: string; count: number }[];
  };
}

const CLOUD_PALETTE = [
  "#0F2A52",
  "#124EAA",
  "#0369A1",
  "#0F766E",
  "#B45309",
  "#C4361F",
  "#3730A3",
  "#1E3A8A",
];

function arrangeCloudOrder(words: KeywordItem[]): KeywordItem[] {
  // Interleave high-frequency words toward the middle for organic cloud symmetry
  const out: KeywordItem[] = [];
  words.forEach((w, idx) => {
    if (idx % 2 === 0) out.push(w);
    else out.unshift(w);
  });
  return out;
}

function DonutChart({
  items,
  colors,
}: {
  items: { label: string; count: number }[];
  colors: string[];
}) {
  const total = items.reduce((s, i) => s + i.count, 0) || 1;
  let offset = 0;
  const r = 46;
  const circ = 2 * Math.PI * r;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
      <svg width="128" height="128" viewBox="0 0 128 128" aria-label="분포 도넛 차트">
        <circle cx="64" cy="64" r={r} fill="none" stroke="#e2e8f0" strokeWidth="18" />
        {items.map((it, idx) => {
          const frac = it.count / total;
          const dash = frac * circ;
          const seg = (
            <circle
              key={it.label}
              cx="64"
              cy="64"
              r={r}
              fill="none"
              stroke={colors[idx % colors.length]}
              strokeWidth="18"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 64 64)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text
          x="64"
          y="60"
          textAnchor="middle"
          fontSize="18"
          fontWeight="800"
          fill="#0F1F3A"
        >
          {total}
        </text>
        <text x="64" y="76" textAnchor="middle" fontSize="11" fill="#4A5A75">
          전체 건수
        </text>
      </svg>

      <div style={{ display: "flex", flexDirection: "column", gap: 7, flex: 1, minWidth: 140 }}>
        {items.map((it, idx) => {
          const pct = Math.round((it.count / total) * 100);
          return (
            <div key={it.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontWeight: 600 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: colors[idx % colors.length],
                    display: "inline-block",
                  }}
                />
                {it.label}
              </span>
              <span style={{ color: "#4A5A75", fontWeight: 700 }}>
                {it.count}건 ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AnalyticsWorkspace({
  onOpenNotice,
  compactHeader = false,
  initialMode = "live",
}: {
  onOpenNotice?: (noticeId: string) => void;
  compactHeader?: boolean;
  initialMode?: "live" | "students" | "custom";
}) {
  const [mode, setMode] = useState<"live" | "students" | "custom">(initialMode);
  const [scope, setScope] = useState<"all" | "notices" | "community">("all");
  const [program, setProgram] = useState<string>("전체");
  const [cohortFilter, setCohortFilter] = useState<string>("전체");
  const [studentProgramFilter, setStudentProgramFilter] = useState<string>("전체");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Custom Text Word Cloud Analyzer state
  const [customText, setCustomText] = useState(
    "부산대학교 AI융합교육원 첨단산업 인재양성 부트캠프 생성형AI PBL 해커톤 장학금 지원\n" +
      "AWS 클라우드AI 마에스트로 해커톤 실전 프로젝트 팀 멘토링 취업 연계 인턴십\n" +
      "온디바이스AI 반도체 특강 딥러닝 NVIDIA GPU 실습 서버 지원 AI역량평가 수료증\n" +
      "SW중심대학 AI기본교육 AI융합교육 AI창업 경진대회 마일스톤장학 부트캠프 인턴십"
  );

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        scope,
        program,
        cohort: cohortFilter,
        studentProgram: studentProgramFilter,
      });
      const res = await fetch(`/api/public/analytics?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AnalyticsData;
        setData(json);
        setSelectedWord(null);
      }
    } finally {
      setLoading(false);
    }
  }, [scope, program, cohortFilter, studentProgramFilter]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const customWords = useMemo(() => {
    if (!customText.trim()) return [];
    const lines = customText
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((l, i) => ({ id: `line-${i}`, text: l }));
    return buildWordCloudData(lines, 50);
  }, [customText]);

  const activeWords = mode === "live" ? data?.wordCloud || [] : customWords;
  const arrangedCloud = useMemo(() => arrangeCloudOrder(activeWords), [activeWords]);

  const selectedKeywordObj = useMemo(
    () => activeWords.find((w) => w.word === selectedWord) || null,
    [activeWords, selectedWord]
  );

  const drilldownDocs = useMemo(() => {
    if (mode !== "live" || !selectedKeywordObj || !data) return [];
    return selectedKeywordObj.matchedIds
      .map((k) => data.docLookup[k])
      .filter(Boolean);
  }, [mode, selectedKeywordObj, data]);

  function downloadKeywordCsv() {
    const rows = [
      ["순위", "키워드", "출현빈도", "상대가중치"].join(","),
      ...activeWords.map((w, i) => [i + 1, `"${w.word}"`, w.count, w.weight].join(",")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `swei-on-keywords-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Header & Controls */}
      <div
        className="admin-card"
        style={{
          background: "linear-gradient(135deg, var(--dark-bg) 0%, #163a70 100%)",
          color: "#fff",
          border: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--spark)" }}>
              <BarChart3 size={15} /> SWEI-On 데이터 인사이트 스튜디오
            </div>
            <h2 style={{ margin: "4px 0 4px", fontSize: compactHeader ? 20 : 24, fontWeight: 800 }}>
              공고 · 키워드 워드클라우드 & 통계 분석
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--dark-sub)" }}>
              실시간 DB 기반 키워드 워드클라우드, 사업·분류·AI트랙별 수요 분포, 관심 전환율과 직접 텍스트 분석을 제공합니다.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn-sm ${mode === "live" ? "btn-fill" : "btn-outline"}`}
              style={
                mode === "live"
                  ? { background: "#fff", color: "var(--dark-bg)", borderColor: "#fff" }
                  : { color: "#fff", borderColor: "rgba(255,255,255,0.3)" }
              }
              onClick={() => setMode("live")}
            >
              <BarChart3 size={14} /> 실시간 공고 통계
            </button>
            <button
              type="button"
              className={`btn-sm ${mode === "students" ? "btn-fill" : "btn-outline"}`}
              style={
                mode === "students"
                  ? { background: "#F59E0B", color: "#0F172A", borderColor: "#F59E0B" }
                  : { color: "#fff", borderColor: "rgba(255,255,255,0.3)" }
              }
              onClick={() => setMode("students")}
            >
              <GraduationCap size={14} /> 교육이수생 학생이력 DB 시각화
            </button>
            <button
              type="button"
              className={`btn-sm ${mode === "custom" ? "btn-fill" : "btn-outline"}`}
              style={
                mode === "custom"
                  ? { background: "#fff", color: "var(--dark-bg)", borderColor: "#fff" }
                  : { color: "#fff", borderColor: "rgba(255,255,255,0.3)" }
              }
              onClick={() => setMode("custom")}
            >
              <FileText size={14} /> 직접 텍스트 워드클라우드
            </button>
            <button
              type="button"
              className="btn-outline btn-sm"
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)" }}
              onClick={downloadKeywordCsv}
            >
              <Download size={14} /> 키워드 CSV
            </button>
          </div>
        </div>

        {mode === "live" ? (
          <div
            style={{
              marginTop: 16,
              paddingTop: 14,
              borderTop: "1px solid rgba(255,255,255,0.14)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 10,
            }}
          >
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--dark-sub)", display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Filter size={13} /> 분석 범위:
            </span>
            {(
              [
                ["all", "전체 (공고+커뮤니티)"],
                ["notices", "공고·프로그램만"],
                ["community", "커뮤니티·Q&A만"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`fit-track-chip ${scope === val ? "active" : ""}`}
                onClick={() => setScope(val)}
              >
                {label}
              </button>
            ))}

            <select
              className="fit-select"
              style={{ width: 165, height: 36, fontSize: 13 }}
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              aria-label="사업 구분 필터"
            >
              <option value="전체">사업 구분: 전체</option>
              {PROGRAM_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-outline btn-sm"
              style={{ color: "#fff", borderColor: "rgba(255,255,255,0.28)", marginLeft: "auto" }}
              onClick={loadAnalytics}
            >
              <RefreshCw size={13} /> 새로고침
            </button>
          </div>
        ) : null}
      </div>

      {/* ==================== CUSTOM TEXT ANALYZER MODE ==================== */}
      {mode === "custom" ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.35fr)", gap: 16 }}>
          <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>분석할 텍스트 입력</h3>
            <p style={{ margin: 0, fontSize: 13, color: "var(--sub)" }}>
              설문조사 응답, 공고 모음, 강의 후기 등 원하는 한국어/영문 텍스트를 붙여넣으면 실시간으로 불용어를 제거하고 워드클라우드를 생성합니다.
            </p>
            <textarea
              className="field-textarea"
              style={{ minHeight: 240, fontSize: 13.5, lineHeight: 1.6 }}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="분석할 텍스트를 입력하세요..."
            />
            <div style={{ fontSize: 12.5, color: "var(--sub)" }}>
              추출된 고유 핵심 키워드: <b>{customWords.length}개</b>
            </div>
          </div>

          <div className="admin-card">
            <h3 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
              <Cloud size={18} color="var(--accent)" /> 실시간 워드클라우드 결과
            </h3>
            <div
              style={{
                minHeight: 240,
                background: "var(--bg)",
                borderRadius: 12,
                padding: "24px 18px",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px 14px",
              }}
            >
              {arrangedCloud.length === 0 ? (
                <span style={{ color: "var(--sub)", fontSize: 14 }}>텍스트를 입력하면 키워드가 표시됩니다.</span>
              ) : (
                arrangedCloud.map((w, idx) => {
                  const fontSize = Math.round(14 + w.weight * 28);
                  const color = CLOUD_PALETTE[idx % CLOUD_PALETTE.length];
                  return (
                    <span
                      key={w.word}
                      title={`${w.word}: ${w.count}회`}
                      style={{
                        fontSize,
                        fontWeight: w.weight > 0.55 ? 800 : 700,
                        color,
                        lineHeight: 1.15,
                        padding: "3px 6px",
                      }}
                    >
                      {w.word}
                      <sup style={{ fontSize: 10.5, opacity: 0.7, marginLeft: 2 }}>{w.count}</sup>
                    </span>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* ==================== STUDENT HISTORY DB VISUALIZATION MODE ==================== */}
      {mode === "students" && data?.studentAnalytics ? (
        (() => {
          const sa = data.studentAnalytics;
          const maxCohortTotal = Math.max(1, ...sa.cohortTrend.map((c) => c.total));
          const maxCollege = Math.max(1, ...sa.byCollege.map((c) => c.count));
          const maxDept = Math.max(1, ...sa.byDepartment.map((d) => d.count));
          const maxTopcit = Math.max(1, ...sa.byTopcit.map((t) => t.count));

          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* Google Sheets Sync Info + Filters */}
              <section
                className="admin-card"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  background: "#F8FAFC",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "5px 11px",
                      borderRadius: 999,
                      background: "#DCFCE7",
                      color: "#166534",
                      fontSize: 12.5,
                      fontWeight: 800,
                    }}
                  >
                    <FileSpreadsheet size={14} /> 구글 스프레드시트 학생이력 DB 연동
                  </span>
                  <span style={{ fontSize: 12.5, color: "#475569" }}>
                    관리자: <strong>{sa.syncMeta.ownerEmail}</strong> · 시트: <strong>{sa.syncMeta.sheetName}</strong>
                    {sa.syncMeta.lastSyncAt
                      ? ` · 최근 동기화 ${new Date(sa.syncMeta.lastSyncAt).toLocaleDateString("ko-KR")}`
                      : ""}
                  </span>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <select
                    value={cohortFilter}
                    onChange={(e) => setCohortFilter(e.target.value)}
                    style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12.5, background: "#fff" }}
                  >
                    <option value="전체">전체 기수</option>
                    {sa.availableCohorts.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={studentProgramFilter}
                    onChange={(e) => setStudentProgramFilter(e.target.value)}
                    style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 12.5, background: "#fff" }}
                  >
                    <option value="전체">전체 교육과정</option>
                    {sa.availableStudentPrograms.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <button type="button" className="btn-outline btn-sm" onClick={loadAnalytics}>
                    <RefreshCw size={13} /> 새로고침
                  </button>
                </div>
              </section>

              {/* 5 Student KPIs */}
              <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12 }}>
                {[
                  { label: "누적 교육이수생", value: `${sa.kpis.totalStudents}명`, sub: `우수수료 ${sa.kpis.honorsStudents}명 포함`, color: "#0F2A52" },
                  { label: "과정 이수율", value: `${sa.kpis.completionRate}%`, sub: `수료 ${sa.kpis.completedStudents}명`, color: "#0F766E" },
                  { label: "평균 역량점수", value: `${sa.kpis.avgScore}점`, sub: `평균 마일스톤 ${sa.kpis.avgMilestone}pt`, color: "#124EAA" },
                  { label: "취업·인턴·창업·진학", value: `${sa.kpis.careerOutcomeRate}%`, sub: `진로성과 ${sa.kpis.careerOutcomeCount}명`, color: "#B45309" },
                  { label: "B2B2C 추천동의 인재", value: `${sa.kpis.consentStudents}명`, sub: "외부 기업 매칭 가능", color: "#4338CA" },
                ].map((k) => (
                  <div key={k.label} className="admin-card" style={{ padding: "15px 16px" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B" }}>{k.label}</div>
                    <div style={{ fontSize: 25, fontWeight: 900, color: k.color, marginTop: 4 }}>{k.value}</div>
                    <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 4 }}>{k.sub}</div>
                  </div>
                ))}
              </section>

              {/* Row 1: Cohort Trend Chart + Skill Word Cloud */}
              <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16 }}>
                {/* Cohort Bar + Avg Score Line SVG Chart */}
                <div className="admin-card">
                  <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                    <TrendingUp size={17} color="#124EAA" /> 기수별 교육이수생 수 & 평균 역량점수 추이
                  </h3>
                  <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#64748B" }}>
                    막대: 기수별 전체 인원(연파랑) / 수료 인원(진파랑) · 꺾은선: 평균 역량점수
                  </p>
                  {sa.cohortTrend.length === 0 ? (
                    <div style={{ padding: 30, textAlign: "center", color: "#64748B" }}>데이터가 없습니다.</div>
                  ) : (
                    <svg viewBox="0 0 460 220" style={{ width: "100%", height: "auto", overflow: "visible" }}>
                      {[0, 0.25, 0.5, 0.75, 1].map((r) => {
                        const y = 180 - r * 140;
                        return (
                          <line
                            key={r}
                            x1="36"
                            y1={y}
                            x2="444"
                            y2={y}
                            stroke="#E2E8F0"
                            strokeDasharray="3 3"
                          />
                        );
                      })}
                      {sa.cohortTrend.map((c, idx) => {
                        const step = 400 / Math.max(1, sa.cohortTrend.length);
                        const cx = 42 + step * idx + step / 2;
                        const totalH = (c.total / maxCohortTotal) * 96;
                        const compH = (c.completed / maxCohortTotal) * 96;
                        return (
                          <g key={c.cohort}>
                            <rect
                              x={cx - 24}
                              y={180 - totalH}
                              width="22"
                              height={totalH}
                              rx="4"
                              fill="#93C5FD"
                            />
                            <rect
                              x={cx + 2}
                              y={180 - compH}
                              width="22"
                              height={compH}
                              rx="4"
                              fill="#124EAA"
                            />
                            <text x={cx - 13} y={175 - totalH} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1E3A8A">
                              {c.total}
                            </text>
                            <text x={cx + 13} y={175 - compH} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F2A52">
                              {c.completed}
                            </text>
                            <text x={cx} y="202" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#334155">
                              {c.cohort}
                            </text>
                          </g>
                        );
                      })}
                      {/* Avg Score Line (positioned cleanly in upper band y=24..64) */}
                      {sa.cohortTrend.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#D97706"
                          strokeWidth="2.5"
                          points={sa.cohortTrend
                            .map((c, idx) => {
                              const step = 400 / sa.cohortTrend.length;
                              const cx = 42 + step * idx + step / 2;
                              const sy = 64 - ((Math.max(50, c.avgScore) - 50) / 50) * 38;
                              return `${cx},${sy}`;
                            })
                            .join(" ")}
                        />
                      )}
                      {sa.cohortTrend.map((c, idx) => {
                        const step = 400 / Math.max(1, sa.cohortTrend.length);
                        const cx = 42 + step * idx + step / 2;
                        const sy = 64 - ((Math.max(50, c.avgScore) - 50) / 50) * 38;
                        return (
                          <g key={`${c.cohort}-pt`}>
                            <circle cx={cx} cy={sy} r="4.5" fill="#F59E0B" stroke="#fff" strokeWidth="1.5" />
                            <text x={cx} y={sy - 9} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#B45309">
                              {c.avgScore}점
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>

                {/* AI/SW Skill Word Cloud */}
                <div className="admin-card">
                  <h3 style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                    <Cloud size={17} color="#0F766E" /> 교육이수생 보유 AI/SW 기술스택 워드클라우드
                  </h3>
                  <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "#64748B" }}>
                    학생이력 DB에 등록된 보유 기술 태그 빈도 시각화 (숫자 = 보유 이수생 수)
                  </p>
                  <div
                    style={{
                      minHeight: 205,
                      background: "#F8FAFC",
                      borderRadius: 12,
                      padding: "18px 14px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px 12px",
                    }}
                  >
                    {sa.skillWordCloud.map((w, idx) => (
                      <span
                        key={w.word}
                        style={{
                          fontSize: Math.round(13 + w.weight * 22),
                          fontWeight: w.weight > 0.5 ? 900 : 700,
                          color: CLOUD_PALETTE[idx % CLOUD_PALETTE.length],
                          lineHeight: 1.15,
                        }}
                      >
                        {w.word}
                        <sup style={{ fontSize: 10.5, opacity: 0.72, marginLeft: 2 }}>{w.count}</sup>
                      </span>
                    ))}
                  </div>
                </div>
              </section>

              {/* Row 2: Career Outcome Donut + TOPCIT & Completion Breakdown */}
              <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
                <div className="admin-card">
                  <h3 style={{ margin: "0 0 14px", fontSize: 16, fontWeight: 800 }}>
                    진로 · 취업 현황 분포
                  </h3>
                  <DonutChart
                    items={sa.byCareer}
                    colors={["#0F766E", "#124EAA", "#6D28D9", "#D97706", "#0284C7", "#64748B"]}
                  />
                </div>

                <div className="admin-card">
                  <h3 style={{ margin: "0 0 14px", fontSize: 16, fontWeight: 800 }}>
                    수료 상태 분포
                  </h3>
                  <DonutChart
                    items={sa.byCompletion}
                    colors={["#059669", "#2563EB", "#F59E0B", "#DC2626"]}
                  />
                </div>

                <div className="admin-card">
                  <h3 style={{ margin: "0 0 14px", fontSize: 16, fontWeight: 800 }}>
                    TOPCIT 역량 인증 등급 분포
                  </h3>
                  <div style={{ display: "grid", gap: 9 }}>
                    {sa.byTopcit.map((t, idx) => (
                      <div key={t.label}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                          <span>{t.label}</span>
                          <span>{t.count}명</span>
                        </div>
                        <div style={{ height: 9, borderRadius: 99, background: "#E2E8F0", overflow: "hidden" }}>
                          <div
                            style={{
                              width: `${Math.max(8, (t.count / maxTopcit) * 100)}%`,
                              height: "100%",
                              borderRadius: 99,
                              background: CLOUD_PALETTE[idx % CLOUD_PALETTE.length],
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Row 3: Program Performance Matrix */}
              <section className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
                <div style={{ padding: "16px 18px 10px" }}>
                  <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                    교육과정별 이수 성과 · 평균 역량점수 · 진로 연계 매트릭스
                  </h3>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: "#F8FAFC", borderTop: "1px solid #E2E8F0", borderBottom: "1px solid #E2E8F0", textAlign: "left" }}>
                      <th style={{ padding: "10px 14px" }}>교육과정 / 트랙</th>
                      <th style={{ padding: "10px 14px", textAlign: "right" }}>참여 인원</th>
                      <th style={{ padding: "10px 14px", textAlign: "right" }}>수료율</th>
                      <th style={{ padding: "10px 14px", textAlign: "right" }}>평균 역량점수</th>
                      <th style={{ padding: "10px 14px", textAlign: "right" }}>진로성과율(취업·인턴·창업·진학)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sa.byProgram.map((p) => (
                      <tr key={p.label} style={{ borderBottom: "1px solid #F1F5F9" }}>
                        <td style={{ padding: "10px 14px", fontWeight: 800, color: "#0F2A52" }}>{p.label}</td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700 }}>{p.count}명</td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "#0F766E" }}>{p.completionRate}%</td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "#124EAA" }}>{p.avgScore}점</td>
                        <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "#B45309" }}>{p.careerRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {/* Row 4: College, Department, Top Companies */}
              <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                <div className="admin-card">
                  <h3 style={{ margin: "0 0 12px", fontSize: 15.5, fontWeight: 800 }}>단과대학별 참여 분포</h3>
                  <div style={{ display: "grid", gap: 9 }}>
                    {sa.byCollege.map((c) => (
                      <div key={c.label}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 3 }}>
                          <span>{c.label}</span>
                          <span>{c.count}명</span>
                        </div>
                        <div style={{ height: 8, borderRadius: 99, background: "#E2E8F0", overflow: "hidden" }}>
                          <div style={{ width: `${(c.count / maxCollege) * 100}%`, height: "100%", background: "#124EAA", borderRadius: 99 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="admin-card">
                  <h3 style={{ margin: "0 0 12px", fontSize: 15.5, fontWeight: 800 }}>전공/학과별 TOP 8</h3>
                  <div style={{ display: "grid", gap: 9 }}>
                    {sa.byDepartment.map((d) => (
                      <div key={d.label}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 3 }}>
                          <span>{d.label}</span>
                          <span>{d.count}명</span>
                        </div>
                        <div style={{ height: 8, borderRadius: 99, background: "#E2E8F0", overflow: "hidden" }}>
                          <div style={{ width: `${(d.count / maxDept) * 100}%`, height: "100%", background: "#0F766E", borderRadius: 99 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="admin-card">
                  <h3 style={{ margin: "0 0 12px", fontSize: 15.5, fontWeight: 800 }}>주요 취업 · 인턴 · 창업 연계 기관</h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                    {sa.topOrganizations.map((org) => (
                      <span
                        key={org.label}
                        style={{
                          padding: "6px 11px",
                          borderRadius: 999,
                          background: "#EFF6FF",
                          border: "1px solid #BFDBFE",
                          color: "#1E3A8A",
                          fontSize: 12.5,
                          fontWeight: 700,
                        }}
                      >
                        {org.label} ({org.count})
                      </span>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          );
        })()
      ) : null}

      {/* ==================== LIVE DB ANALYTICS MODE ==================== */}
      {mode === "live" && (loading || !data) ? (
        <div className="admin-card" style={{ textAlign: "center", padding: 48, color: "var(--sub)" }}>
          실시간 통계 데이터를 분석하고 있습니다...
        </div>
      ) : null}

      {mode === "live" && !loading && data ? (
        <>
          {/* KPI Row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))", gap: 12 }}>
            <div className="admin-card">
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--sub)" }}>게시 공고 / 진행 중</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: "var(--dark-bg)", marginTop: 4 }}>
                {data.kpis.activeNotices}
                <span style={{ fontSize: 14, fontWeight: 500, color: "var(--sub)" }}> / {data.kpis.totalNotices}건</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--signal)", fontWeight: 700, marginTop: 2 }}>
                7일 이내 마감 {data.kpis.soon7}건
              </div>
            </div>

            <div className="admin-card">
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--sub)" }}>누적 조회 · 관심 반응</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: "var(--accent)", marginTop: 4 }}>
                {data.kpis.totalViews.toLocaleString()}
                <span style={{ fontSize: 13, fontWeight: 600, color: "var(--sub)" }}> 조회</span>
              </div>
              <div style={{ fontSize: 12, color: "#0f766e", fontWeight: 700, marginTop: 2 }}>
                관심 {data.kpis.totalInterests}건 · 전환율 {data.kpis.interestRate}%
              </div>
            </div>

            <div className="admin-card">
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--sub)" }}>커뮤니티 · Q&A 응답률</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: "#0f766e", marginTop: 4 }}>
                {data.kpis.qnaAnswerRate}%
              </div>
              <div style={{ fontSize: 12, color: "var(--sub)", marginTop: 2 }}>
                전체 게시글 {data.kpis.totalPosts}건 · 제보 {data.kpis.totalFeedback}건
              </div>
            </div>

            <div className="admin-card">
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--sub)" }}>추출 핵심 키워드</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: "#b45309", marginTop: 4 }}>
                {data.kpis.uniqueKeywords}개
              </div>
              <div style={{ fontSize: 12, color: "var(--sub)", marginTop: 2 }}>
                최다 출현: <b>{data.wordCloud[0]?.word || "-"}</b> ({data.wordCloud[0]?.count || 0}회)
              </div>
            </div>
          </div>

          {/* Word Cloud + Top 12 Keyword Frequency Bar */}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 0.95fr)", gap: 16 }}>
            <section className="admin-card" style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" }}>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, display: "flex", alignItems: "center", gap: 7 }}>
                  <Cloud size={18} color="var(--accent)" /> 키워드 워드클라우드
                </h3>
                <span style={{ fontSize: 12, color: "var(--sub)" }}>
                  키워드를 클릭하면 관련 공고·게시글을 바로 필터링합니다
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  minHeight: 270,
                  background: "var(--bg)",
                  border: "1px solid var(--line)",
                  borderRadius: 12,
                  padding: "24px 18px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "center",
                  alignContent: "center",
                  gap: "8px 14px",
                }}
              >
                {arrangedCloud.map((w, idx) => {
                  const isSel = selectedWord === w.word;
                  const fontSize = Math.round(13 + w.weight * 27);
                  const color = CLOUD_PALETTE[idx % CLOUD_PALETTE.length];
                  return (
                    <button
                      key={w.word}
                      type="button"
                      onClick={() => setSelectedWord(isSel ? null : w.word)}
                      title={`"${w.word}" ${w.count}회 출현 (클릭하여 관련 항목 보기)`}
                      style={{
                        fontSize,
                        fontWeight: w.weight > 0.5 ? 800 : 700,
                        color: isSel ? "#ffffff" : color,
                        background: isSel ? "var(--dark-bg)" : "transparent",
                        padding: "3px 9px",
                        borderRadius: 999,
                        lineHeight: 1.2,
                        transition: "transform 0.14s, background 0.14s",
                        transform: isSel ? "scale(1.08)" : "none",
                      }}
                    >
                      {w.word}
                      <span style={{ fontSize: 11, opacity: isSel ? 0.9 : 0.65, marginLeft: 3 }}>
                        {w.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Keyword Drill-Down Result */}
              {selectedKeywordObj ? (
                <div
                  style={{
                    marginTop: 14,
                    background: "#f8fafc",
                    border: "1px solid var(--accent)",
                    borderRadius: 10,
                    padding: 14,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 800, color: "var(--dark-bg)" }}>
                      <Sparkles size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} color="var(--accent)" />
                      &ldquo;{selectedKeywordObj.word}&rdquo; 포함 항목 ({drilldownDocs.length}건 · 총 {selectedKeywordObj.count}회 출현)
                    </span>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setSelectedWord(null)}>
                      선택 해제
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 200, overflowY: "auto" }}>
                    {drilldownDocs.map((d) => (
                      <div
                        key={`${d.type}-${d.id}`}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 10,
                          background: "#fff",
                          padding: "8px 10px",
                          borderRadius: 8,
                          border: "1px solid #e2e8f0",
                          fontSize: 13,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <span className="tag-pill" style={{ marginRight: 6 }}>
                            {d.type === "notice" ? "공고" : "게시글"}
                          </span>
                          <b>{d.title}</b>
                          <div style={{ fontSize: 11.5, color: "var(--sub)", marginTop: 2 }}>{d.meta}</div>
                        </div>
                        {d.type === "notice" && onOpenNotice ? (
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            onClick={() => onOpenNotice(d.id)}
                          >
                            열기 <ExternalLink size={12} />
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>

            {/* Top 12 Keywords Bar Chart */}
            <section className="admin-card">
              <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>
                핵심 키워드 출현 빈도 TOP 12
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {data.wordCloud.slice(0, 12).map((w, idx) => {
                  const max = data.wordCloud[0]?.count || 1;
                  const pct = Math.max(8, Math.round((w.count / max) * 100));
                  return (
                    <button
                      key={w.word}
                      type="button"
                      onClick={() => setSelectedWord(w.word)}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "24px 98px 1fr 42px",
                        alignItems: "center",
                        gap: 8,
                        textAlign: "left",
                        fontSize: 13,
                      }}
                    >
                      <span style={{ fontWeight: 800, color: idx < 3 ? "var(--accent)" : "var(--sub)" }}>
                        {idx + 1}
                      </span>
                      <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {w.word}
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
                        {w.count}회
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Distribution Charts Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
            {/* Program Type Distribution */}
            <section className="admin-card">
              <h3 style={{ margin: "0 0 14px", fontSize: 16.5, fontWeight: 800 }}>사업 구분별 분포</h3>
              <DonutChart
                items={data.byProgram.map((p) => ({ label: p.label, count: p.count }))}
                colors={["#0F2A52", "#124EAA", "#0F766E", "#D97706"]}
              />
            </section>

            {/* Subcategory Bars */}
            <section className="admin-card">
              <h3 style={{ margin: "0 0 14px", fontSize: 16.5, fontWeight: 800 }}>카테고리별 공고 분포</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {data.bySubcategory.map((c) => {
                  const max = data.bySubcategory[0]?.count || 1;
                  const pct = Math.round((c.count / max) * 100);
                  return (
                    <div key={c.label} style={{ display: "grid", gridTemplateColumns: "110px 1fr 40px", alignItems: "center", gap: 8, fontSize: 13 }}>
                      <span style={{ fontWeight: 600 }}>{c.label}</span>
                      <div style={{ height: 10, background: "var(--bg)", borderRadius: 99, overflow: "hidden" }}>
                        <div style={{ width: `${pct}%`, height: "100%", background: "var(--dark-bg)", borderRadius: 99 }} />
                      </div>
                      <span style={{ textAlign: "right", fontWeight: 700 }}>{c.count}건</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Deadline Urgency + Origin */}
            <section className="admin-card">
              <h3 style={{ margin: "0 0 12px", fontSize: 16.5, fontWeight: 800 }}>마감 긴급도 · 교내외 비율</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                {data.deadlineBuckets.map((b) => (
                  <div key={b.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, background: "var(--bg)", padding: "8px 12px", borderRadius: 8 }}>
                    <span style={{ fontWeight: 600 }}>{b.label}</span>
                    <b style={{ color: b.tone === "signal" ? "var(--signal)" : "var(--dark-bg)" }}>{b.count}건</b>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {data.byOrigin.map((o) => (
                  <span key={o.label} className="tag-pill" style={{ padding: "5px 10px", fontSize: 12.5 }}>
                    {o.label}: {o.count}건
                  </span>
                ))}
                {data.byCourse.map((c) => (
                  <span key={c.label} className="tag-pill prog" style={{ padding: "5px 10px", fontSize: 12.5 }}>
                    {c.label}: {c.count}건
                  </span>
                ))}
              </div>
            </section>
          </div>

          {/* AI Track Demand Matrix */}
          <section className="admin-card">
            <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
              <TrendingUp size={18} color="var(--accent)" /> AI·SW 트랙별 공급(공고 수) 및 학생 관심도 매트릭스
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
              {data.byTrack.map((t) => {
                const maxV = data.byTrack[0]?.views || 1;
                const pct = Math.round((t.views / maxV) * 100);
                return (
                  <div key={t.track} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13.5, fontWeight: 800 }}>
                      <span>{t.track}</span>
                      <span className="tag-pill">{t.count}건</span>
                    </div>
                    <div style={{ height: 8, background: "var(--bg)", borderRadius: 99, overflow: "hidden", margin: "10px 0 6px" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)", borderRadius: 99 }} />
                    </div>
                    <div style={{ fontSize: 12, color: "var(--sub)", display: "flex", justifyContent: "space-between" }}>
                      <span>누적 조회 {t.views.toLocaleString()}</span>
                      <b style={{ color: "#0f766e" }}>관심 {t.interests}</b>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top 10 Engagement Table */}
          <section className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
            <div style={{ padding: "16px 18px 10px" }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>학생 반응 TOP 10 인기 프로그램</h3>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
              <thead>
                <tr style={{ background: "#f8fafc", borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                  <th style={{ padding: "10px 14px", width: 48 }}>순위</th>
                  <th style={{ padding: "10px 14px" }}>프로그램명</th>
                  <th style={{ padding: "10px 14px" }}>사업/분류</th>
                  <th style={{ padding: "10px 14px", textAlign: "right" }}>조회</th>
                  <th style={{ padding: "10px 14px", textAlign: "right" }}>관심</th>
                  <th style={{ padding: "10px 14px", textAlign: "right" }}>전환율</th>
                </tr>
              </thead>
              <tbody>
                {data.topNotices.map((n, idx) => (
                  <tr key={n.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: "10px 14px", fontWeight: 800, color: idx < 3 ? "var(--accent)" : "var(--sub)" }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: "10px 14px", fontWeight: 700 }}>
                      {onOpenNotice ? (
                        <button
                          type="button"
                          onClick={() => onOpenNotice(n.id)}
                          style={{ textAlign: "left", fontWeight: 700, color: "var(--ink)" }}
                        >
                          {n.title}
                        </button>
                      ) : (
                        n.title
                      )}
                    </td>
                    <td style={{ padding: "10px 14px", whiteSpace: "nowrap", color: "var(--sub)" }}>
                      {n.programType} · {n.subcategory}
                    </td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700 }}>{n.viewCount}</td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "var(--signal)" }}>
                      {n.interestCount}
                    </td>
                    <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 700, color: "#0f766e" }}>
                      {n.conversionRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      ) : null}
    </div>
  );
}
