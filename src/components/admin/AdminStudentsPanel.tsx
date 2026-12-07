"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ClipboardCopy,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import {
  CAREER_STATUSES,
  COMPLETION_STATUSES,
  generateAppsScriptCode,
  STUDENT_PROGRAMS,
  studentsToCsv,
  TOPCIT_LEVELS,
} from "@/lib/google-sheets";

interface StudentRow {
  id: string;
  studentNo: string;
  name: string;
  college: string;
  department: string;
  grade: string;
  email: string;
  phone: string;
  programName: string;
  cohort: string;
  completionStatus: string;
  completedAt: string;
  score: number;
  topcitLevel: string;
  milestonePoints: number;
  skills: string[];
  projectTitle: string;
  awardHistory: string;
  careerStatus: string;
  companyOrLab: string;
  talentRecommendConsent: boolean;
  memo: string;
  syncedAt: string | null;
}

interface SyncConfigState {
  ownerEmail: string;
  spreadsheetUrl: string;
  spreadsheetId: string;
  sheetName: string;
  appsScriptWebhookUrl: string;
  webhookSecret: string;
  autoSyncEnabled: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: string;
  lastSyncSummary: string;
}

interface SyncLogRow {
  id: string;
  direction: string;
  status: string;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  summary: string;
  actorEmail: string;
  createdAt: string;
}

const EMPTY_FORM = {
  id: "",
  studentNo: "",
  name: "",
  college: "정보의생명공학대학",
  department: "정보컴퓨터공학부",
  grade: "4학년",
  email: "",
  phone: "",
  programName: STUDENT_PROGRAMS[0] as string,
  cohort: "2026-2학기",
  completionStatus: "이수완료",
  completedAt: "",
  score: 90,
  topcitLevel: "수준3",
  milestonePoints: 700,
  skills: "Python, PyTorch, RAG",
  projectTitle: "",
  awardHistory: "",
  careerStatus: "재학중",
  companyOrLab: "",
  talentRecommendConsent: true,
  memo: "",
};

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminStudentsPanel({
  onToast,
  onOpenStudentAnalytics,
}: {
  onToast: (msg: string) => void;
  onOpenStudentAnalytics?: () => void;
}) {
  const [subTab, setSubTab] = useState<"roster" | "sheets" | "logs">("roster");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    completed: 0,
    completionRate: 0,
    careerSuccess: 0,
    careerRate: 0,
    consentCount: 0,
    avgScore: 0,
  });
  const [syncConfig, setSyncConfig] = useState<SyncConfigState>({
    ownerEmail: "cosy0522jdh@gmail.com",
    spreadsheetUrl: "",
    spreadsheetId: "",
    sheetName: "교육이수생_이력DB",
    appsScriptWebhookUrl: "",
    webhookSecret: "",
    autoSyncEnabled: false,
    lastSyncAt: null,
    lastSyncStatus: "READY",
    lastSyncSummary: "",
  });
  const [syncLogs, setSyncLogs] = useState<SyncLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Filters
  const [q, setQ] = useState("");
  const [cohortFilter, setCohortFilter] = useState("전체");
  const [progFilter, setProgFilter] = useState("전체");
  const [careerFilter, setCareerFilter] = useState("전체");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // Paste TSV/CSV state
  const [pasteText, setPasteText] = useState("");
  const [originBase, setOriginBase] = useState("http://localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginBase(window.location.origin);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/students", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setStudents(json.students || []);
        if (json.summary) setSummary(json.summary);
        if (json.syncConfig) setSyncConfig(json.syncConfig);
        setSyncLogs(json.syncLogs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const cohorts = useMemo(
    () => Array.from(new Set(students.map((s) => s.cohort))).sort().reverse(),
    [students]
  );

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return students.filter((s) => {
      if (cohortFilter !== "전체" && s.cohort !== cohortFilter) return false;
      if (progFilter !== "전체" && s.programName !== progFilter) return false;
      if (careerFilter !== "전체" && s.careerStatus !== careerFilter) return false;
      if (!kw) return true;
      return [
        s.studentNo,
        s.name,
        s.college,
        s.department,
        s.programName,
        s.projectTitle,
        s.companyOrLab,
        ...s.skills,
      ]
        .join(" ")
        .toLowerCase()
        .includes(kw);
    });
  }, [students, q, cohortFilter, progFilter, careerFilter]);

  const appsScriptCode = useMemo(
    () =>
      generateAppsScriptCode({
        apiBaseUrl: originBase,
        webhookSecret: syncConfig.webhookSecret,
        sheetName: syncConfig.sheetName,
        ownerEmail: syncConfig.ownerEmail || "cosy0522jdh@gmail.com",
      }),
    [originBase, syncConfig.webhookSecret, syncConfig.sheetName, syncConfig.ownerEmail]
  );

  function openNewModal() {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(s: StudentRow) {
    setForm({
      id: s.id,
      studentNo: s.studentNo,
      name: s.name,
      college: s.college,
      department: s.department,
      grade: s.grade,
      email: s.email,
      phone: s.phone,
      programName: s.programName,
      cohort: s.cohort,
      completionStatus: s.completionStatus,
      completedAt: s.completedAt,
      score: s.score,
      topcitLevel: s.topcitLevel,
      milestonePoints: s.milestonePoints,
      skills: s.skills.join(", "),
      projectTitle: s.projectTitle,
      awardHistory: s.awardHistory,
      careerStatus: s.careerStatus,
      companyOrLab: s.companyOrLab,
      talentRecommendConsent: s.talentRecommendConsent,
      memo: s.memo,
    });
    setModalOpen(true);
  }

  async function saveStudent(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const isEdit = Boolean(form.id);
      const res = await fetch("/api/admin/students", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "저장 실패");
      } else {
        onToast(isEdit ? "학생이력이 수정되었습니다." : "신규 교육이수생이 등록되었습니다.");
        setModalOpen(false);
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteStudent(s: StudentRow) {
    if (!confirm(`[${s.studentNo} ${s.name}] 학생이력을 삭제하시겠습니까?`)) return;
    const res = await fetch(`/api/admin/students?id=${s.id}`, { method: "DELETE" });
    if (res.ok) {
      onToast("학생이력이 삭제되었습니다.");
      await loadAll();
    } else {
      const d = await res.json().catch(() => ({}));
      alert(d.error || "삭제 권한이 없거나 실패했습니다.");
    }
  }

  async function runSyncAction(action: string, extra?: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/students/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "동기화 실행 실패");
      } else {
        onToast(json.summary || "처리가 완료되었습니다.");
        if (action === "import_text") setPasteText("");
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv() {
    const csv = studentsToCsv(students);
    downloadFile(
      csv,
      `SWEI-On_교육이수생_학생이력DB_${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8;"
    );
    onToast("구글 시트 호환 CSV 파일이 다운로드되었습니다.");
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      onToast(`${label} 복사 완료!`);
    } catch {
      alert("클립보드 복사 권한이 없어 수동으로 복사해주세요.");
    }
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {/* Header Banner */}
      <div
        className="admin-card"
        style={{
          background: "linear-gradient(135deg, #0b1c39 0%, #12366f 100%)",
          color: "#fff",
          border: "none",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "3px 10px",
                borderRadius: 999,
                background: "rgba(16, 185, 129, 0.22)",
                color: "#6EE7B7",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              <FileSpreadsheet size={14} /> Google Sheets 연동 백엔드
            </span>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.14)",
                color: "#E2E8F0",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              관리자 ID: <strong>{syncConfig.ownerEmail || "cosy0522jdh@gmail.com"}</strong>
            </span>
          </div>
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 900 }}>
            교육이수생 학생이력관리시스템 (Student History DB)
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "rgba(255,255,255,0.82)" }}>
            구글 스프레드시트 양방향 연동으로 AI 교육이수생의 학적·이수과정·역량·취업 진로를 DB화하고,
            통계분석 시각화 및 B2B2C 인재 풀에 즉시 반영합니다.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onOpenStudentAnalytics && (
            <button
              type="button"
              onClick={onOpenStudentAnalytics}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 10,
                border: "none",
                background: "#F59E0B",
                color: "#0F172A",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              <BarChart3 size={15} /> 학생이력 통계 시각화 보기
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => runSyncAction("sync_talents")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 14px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.3)",
              background: "rgba(255,255,255,0.12)",
              color: "#fff",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            <UserCheck size={15} /> B2B2C 인재풀 동기화 ({summary.consentCount}명)
          </button>
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12 }}>
        {[
          { label: "전체 등록 교육이수생", value: `${summary.total}명`, sub: `${cohorts.length}개 기수 누적`, color: "#0F2A52" },
          { label: "이수·우수수료율", value: `${summary.completionRate}%`, sub: `수료 ${summary.completed}명`, color: "#0F766E" },
          { label: "평균 역량평가 점수", value: `${summary.avgScore}점`, sub: "100점 만점 기준", color: "#124EAA" },
          { label: "취업·인턴·창업·진학", value: `${summary.careerRate}%`, sub: `진로성과 ${summary.careerSuccess}명`, color: "#B45309" },
          { label: "B2B2C 인재추천 동의", value: `${summary.consentCount}명`, sub: "/partners 인재풀 연계", color: "#4338CA" },
        ].map((k) => (
          <div key={k.label} className="admin-card" style={{ padding: "14px 16px" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#64748B" }}>{k.label}</div>
            <div style={{ fontSize: 24, fontWeight: 900, color: k.color, marginTop: 4 }}>{k.value}</div>
            <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 4 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Sub Tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {[
            { id: "roster" as const, label: `학생이력 마스터 DB (${students.length})`, icon: <Database size={14} /> },
            { id: "sheets" as const, label: "구글 스프레드시트 연동 설정 (Push/Pull)", icon: <FileSpreadsheet size={14} /> },
            { id: "logs" as const, label: `동기화 이력 (${syncLogs.length})`, icon: <History size={14} /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 10,
                border: subTab === t.id ? "1px solid #0B1C39" : "1px solid #CBD5E1",
                background: subTab === t.id ? "#0B1C39" : "#fff",
                color: subTab === t.id ? "#fff" : "#0F172A",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn-outline btn-sm" onClick={handleExportCsv}>
            <Download size={14} /> 구글 시트용 CSV 다운로드
          </button>
          <button type="button" className="btn-fill btn-accent btn-sm" onClick={openNewModal}>
            <Plus size={14} /> 학생이력 개별 등록
          </button>
        </div>
      </div>

      {/* =================================================================
          SUB-TAB 1: STUDENT MASTER DB TABLE
         ================================================================= */}
      {subTab === "roster" && (
        <div className="admin-card" style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 10px",
                borderRadius: 8,
                border: "1px solid #CBD5E1",
                background: "#F8FAFC",
                flex: "1 1 220px",
              }}
            >
              <Search size={14} color="#64748B" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="학번, 성명, 학과, 프로젝트, 기업명, 기술스택 검색..."
                style={{ border: "none", outline: "none", background: "transparent", width: "100%", fontSize: 13 }}
              />
            </div>
            <select
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value)}
              style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
            >
              <option value="전체">전체 기수</option>
              {cohorts.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={progFilter}
              onChange={(e) => setProgFilter(e.target.value)}
              style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
            >
              <option value="전체">전체 이수과정</option>
              {STUDENT_PROGRAMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={careerFilter}
              onChange={(e) => setCareerFilter(e.target.value)}
              style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
            >
              <option value="전체">전체 진로현황</option>
              {CAREER_STATUSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button type="button" className="btn-outline btn-sm" onClick={loadAll}>
              <RefreshCw size={13} />
            </button>
          </div>

          {loading ? (
            <div style={{ padding: 36, textAlign: "center", color: "#64748B" }}>
              학생이력 DB를 불러오는 중입니다...
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: "#F1F5F9", textAlign: "left", borderBottom: "2px solid #CBD5E1" }}>
                    <th style={{ padding: "9px 10px" }}>학번 / 성명</th>
                    <th style={{ padding: "9px 10px" }}>소속 · 학년</th>
                    <th style={{ padding: "9px 10px" }}>이수과정 · 기수</th>
                    <th style={{ padding: "9px 10px" }}>수료 / 점수</th>
                    <th style={{ padding: "9px 10px" }}>보유 AI 기술</th>
                    <th style={{ padding: "9px 10px" }}>진로 · 소속기업</th>
                    <th style={{ padding: "9px 10px" }}>추천동의</th>
                    <th style={{ padding: "9px 10px" }}>관리</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                      <td style={{ padding: "10px" }}>
                        <div style={{ fontWeight: 800, color: "#0F172A" }}>{s.name}</div>
                        <div style={{ fontSize: 11.5, color: "#64748B", fontFamily: "monospace" }}>
                          {s.studentNo}
                        </div>
                      </td>
                      <td style={{ padding: "10px" }}>
                        <div style={{ fontWeight: 600 }}>{s.department}</div>
                        <div style={{ fontSize: 11.5, color: "#64748B" }}>
                          {s.college} · {s.grade}
                        </div>
                      </td>
                      <td style={{ padding: "10px" }}>
                        <div style={{ fontWeight: 700, color: "#124EAA" }}>{s.programName}</div>
                        <div style={{ fontSize: 11.5, color: "#64748B" }}>{s.cohort}</div>
                      </td>
                      <td style={{ padding: "10px" }}>
                        <span
                          className="status-pill"
                          style={{
                            background:
                              s.completionStatus === "우수수료"
                                ? "#DCFCE7"
                                : s.completionStatus === "이수완료"
                                  ? "#DBEAFE"
                                  : s.completionStatus === "수강중"
                                    ? "#FEF3C7"
                                    : "#FEE2E2",
                            color:
                              s.completionStatus === "우수수료"
                                ? "#166534"
                                : s.completionStatus === "이수완료"
                                  ? "#1E40AF"
                                  : s.completionStatus === "수강중"
                                    ? "#92400E"
                                    : "#991B1B",
                          }}
                        >
                          {s.completionStatus}
                        </span>
                        <div style={{ fontSize: 11.5, color: "#334155", marginTop: 3 }}>
                          <strong>{s.score}점</strong> · {s.topcitLevel}
                        </div>
                      </td>
                      <td style={{ padding: "10px", maxWidth: 210 }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                          {s.skills.slice(0, 4).map((sk) => (
                            <span
                              key={sk}
                              style={{
                                padding: "2px 6px",
                                borderRadius: 5,
                                background: "#F1F5F9",
                                color: "#0F2A52",
                                fontSize: 11,
                                fontWeight: 700,
                              }}
                            >
                              {sk}
                            </span>
                          ))}
                          {s.skills.length > 4 && (
                            <span style={{ fontSize: 11, color: "#64748B" }}>+{s.skills.length - 4}</span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: "10px" }}>
                        <div style={{ fontWeight: 700 }}>{s.careerStatus}</div>
                        {s.companyOrLab && (
                          <div style={{ fontSize: 11.5, color: "#0F766E" }}>{s.companyOrLab}</div>
                        )}
                      </td>
                      <td style={{ padding: "10px" }}>
                        {s.talentRecommendConsent ? (
                          <span className="status-pill status-PUBLISHED">동의</span>
                        ) : (
                          <span className="status-pill" style={{ background: "#F1F5F9", color: "#64748B" }}>
                            미동의
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "10px" }}>
                        <div style={{ display: "flex", gap: 5 }}>
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            style={{ minHeight: 30, padding: "0 8px" }}
                            onClick={() => openEditModal(s)}
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            style={{ minHeight: 30, padding: "0 8px", color: "#DC2626" }}
                            onClick={() => deleteStudent(s)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          SUB-TAB 2: GOOGLE SHEETS SYNC CENTER (PULL / PUSH / APPS SCRIPT / PASTE)
         ================================================================= */}
      {subTab === "sheets" && (
        <div style={{ display: "grid", gap: 16 }}>
          {/* 1. Direct Google Sheets URL & Admin Config */}
          <div className="admin-card" style={{ display: "grid", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 7 }}>
                  <FileSpreadsheet size={18} color="#059669" /> 1단계: 구글 스프레드시트 연결 설정 (관리자: {syncConfig.ownerEmail})
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                  구글 스프레드시트 주소(공유: 링크가 있는 사용자 뷰어 또는 웹에 게시 CSV)를 입력하면 별도 API 키 없이 즉시 학생이력 DB로 동기화합니다.
                </p>
              </div>
              {syncConfig.lastSyncSummary && (
                <span className="status-pill status-PUBLISHED">
                  <CheckCircle2 size={13} style={{ marginRight: 4 }} /> {syncConfig.lastSyncSummary}
                </span>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                  구글 시트 관리자 계정 ID
                </label>
                <input
                  value={syncConfig.ownerEmail}
                  onChange={(e) => setSyncConfig((c) => ({ ...c, ownerEmail: e.target.value }))}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                  구글 시트 탭 이름 (Sheet Name)
                </label>
                <input
                  value={syncConfig.sheetName}
                  onChange={(e) => setSyncConfig((c) => ({ ...c, sheetName: e.target.value }))}
                  placeholder="교육이수생_이력DB"
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                구글 스프레드시트 URL (https://docs.google.com/spreadsheets/d/...)
              </label>
              <input
                value={syncConfig.spreadsheetUrl}
                onChange={(e) => setSyncConfig((c) => ({ ...c, spreadsheetUrl: e.target.value }))}
                placeholder="https://docs.google.com/spreadsheets/d/1AbCdEf.../edit#gid=0"
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                (선택) Google Apps Script 웹앱 URL — SWEI-On DB → 구글 시트 Push용
              </label>
              <input
                value={syncConfig.appsScriptWebhookUrl}
                onChange={(e) => setSyncConfig((c) => ({ ...c, appsScriptWebhookUrl: e.target.value }))}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={busy}
                className="btn-outline btn-sm"
                onClick={() => runSyncAction("save_config", syncConfig as any)}
              >
                연동 설정 저장
              </button>
              <button
                type="button"
                disabled={busy || !syncConfig.spreadsheetUrl.trim()}
                className="btn-fill btn-accent btn-sm"
                onClick={() =>
                  runSyncAction("pull_sheet", {
                    spreadsheetUrl: syncConfig.spreadsheetUrl,
                    sheetName: syncConfig.sheetName,
                  })
                }
              >
                <CloudDownload size={14} /> 구글 시트에서 지금 가져오기 (Pull)
              </button>
              <button
                type="button"
                disabled={busy || !syncConfig.appsScriptWebhookUrl.trim()}
                className="btn-outline btn-sm"
                onClick={() =>
                  runSyncAction("push_sheet", {
                    appsScriptWebhookUrl: syncConfig.appsScriptWebhookUrl,
                  })
                }
              >
                <CloudUpload size={14} /> SWEI-On DB → 구글 시트 전송 (Push)
              </button>
            </div>
          </div>

          {/* 2. Google Apps Script Two-Way Webhook Generator */}
          <div className="admin-card" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 7 }}>
                  <Sparkles size={17} color="#124EAA" /> 2단계: Google Apps Script 양방향 실시간 연동 코드 ({syncConfig.ownerEmail})
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748B" }}>
                  비공개 구글 시트도 안전하게 연동됩니다. 구글 시트의 <strong>[확장 프로그램 &gt; Apps Script]</strong>에 아래 코드를 붙여넣으면 시트 상단에 <strong>[SWEI-On 학생이력 연동]</strong> 메뉴가 자동 생성됩니다.
                </p>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => runSyncAction("rotate_secret")}
                >
                  <KeyRound size={13} /> 보안 토큰 재발급
                </button>
                <button
                  type="button"
                  className="btn-fill btn-accent btn-sm"
                  onClick={() => copyText(appsScriptCode, "Google Apps Script 코드")}
                >
                  <ClipboardCopy size={14} /> 스크립트 코드 복사
                </button>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12.5, background: "#F8FAFC", padding: "10px 12px", borderRadius: 8, border: "1px solid #E2E8F0" }}>
              <div>
                <strong>웹훅 API:</strong>{" "}
                <code style={{ color: "#124EAA" }}>{originBase}/api/integrations/google-sheets/webhook</code>
              </div>
              <div>
                <strong>인증 토큰(x-swei-secret):</strong>{" "}
                <code style={{ color: "#B45309" }}>{syncConfig.webhookSecret}</code>
              </div>
            </div>

            <pre
              style={{
                margin: 0,
                padding: 14,
                borderRadius: 10,
                background: "#0F172A",
                color: "#E2E8F0",
                fontSize: 11.5,
                lineHeight: 1.55,
                maxHeight: 260,
                overflow: "auto",
              }}
            >
              {appsScriptCode}
            </pre>
          </div>

          {/* 3. Direct Copy-Paste (TSV/CSV) Import */}
          <div className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, display: "flex", alignItems: "center", gap: 7 }}>
              <Upload size={17} color="#0F766E" /> 3단계: 구글 스프레드시트 셀 복사·붙여넣기 즉시 반영 (TSV / CSV)
            </h3>
            <p style={{ margin: 0, fontSize: 12.5, color: "#64748B" }}>
              구글 시트에서 헤더 행(<code>학번</code>, <code>성명</code>, <code>이수과정</code> 등) 포함 범위를 <strong>Ctrl+C</strong>로 복사해 아래에 붙여넣으면 학번 기준으로 신규 등록·자동 갱신됩니다.
            </p>
            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={"학번\t성명\t단과대학\t학과\t학년\t이수과정\t기수\t수료상태\t역량점수\t보유기술\t진로현황\n202555901\t김구글\t정보의생명공학대학\t정보컴퓨터공학부\t4학년\tAI부트캠프(첨단산업)\t2026-2학기\t우수수료\t94\tPython; PyTorch; RAG\t인턴십참여"}
              style={{
                width: "100%",
                padding: 10,
                borderRadius: 8,
                border: "1px solid #CBD5E1",
                fontSize: 12.5,
                fontFamily: "monospace",
              }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                disabled={busy || !pasteText.trim()}
                className="btn-fill btn-accent btn-sm"
                onClick={() => runSyncAction("import_text", { rawText: pasteText })}
              >
                <Upload size={14} /> 붙여넣은 시트 데이터 DB 일괄 반영
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          SUB-TAB 3: SYNC LOGS
         ================================================================= */}
      {subTab === "logs" && (
        <div className="admin-card">
          <h3 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 800 }}>
            구글 스프레드시트 동기화 실행 이력
          </h3>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#F1F5F9", textAlign: "left", borderBottom: "2px solid #CBD5E1" }}>
                  <th style={{ padding: "8px 10px" }}>실행 시각</th>
                  <th style={{ padding: "8px 10px" }}>구분</th>
                  <th style={{ padding: "8px 10px" }}>상태</th>
                  <th style={{ padding: "8px 10px" }}>처리 결과</th>
                  <th style={{ padding: "8px 10px" }}>실행 관리자</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.map((l) => (
                  <tr key={l.id} style={{ borderBottom: "1px solid #E2E8F0" }}>
                    <td style={{ padding: "9px 10px", whiteSpace: "nowrap" }}>
                      {new Date(l.createdAt).toLocaleString("ko-KR")}
                    </td>
                    <td style={{ padding: "9px 10px", fontWeight: 700 }}>{l.direction}</td>
                    <td style={{ padding: "9px 10px" }}>
                      <span
                        className={`status-pill ${
                          l.status === "SUCCESS" ? "status-PUBLISHED" : "status-REJECTED"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td style={{ padding: "9px 10px" }}>{l.summary}</td>
                    <td style={{ padding: "9px 10px", color: "#475569" }}>{l.actorEmail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Student Modal */}
      {modalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            zIndex: 120,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <form
            onSubmit={saveStudent}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff",
              borderRadius: 14,
              maxWidth: 720,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 22,
              display: "grid",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {form.id ? "교육이수생 학생이력 수정" : "신규 교육이수생 학생이력 등록"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, width: 32, height: 32, display: "grid", placeItems: "center" }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>학번 *</label>
                <input
                  required
                  value={form.studentNo}
                  onChange={(e) => setForm({ ...form, studentNo: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>성명 *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>단과대학</label>
                <input
                  value={form.college}
                  onChange={(e) => setForm({ ...form, college: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>학과/전공</label>
                <input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>학년/과정</label>
                <input
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>기수/학기</label>
                <input
                  value={form.cohort}
                  onChange={(e) => setForm({ ...form, cohort: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>이수과정</label>
                <select
                  value={form.programName}
                  onChange={(e) => setForm({ ...form, programName: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                >
                  {STUDENT_PROGRAMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>수료상태</label>
                <select
                  value={form.completionStatus}
                  onChange={(e) => setForm({ ...form, completionStatus: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                >
                  {COMPLETION_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>역량점수 (0~100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={form.score}
                  onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>TOPCIT 등급</label>
                <select
                  value={form.topcitLevel}
                  onChange={(e) => setForm({ ...form, topcitLevel: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                >
                  {TOPCIT_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>{lv}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>진로/취업 현황</label>
                <select
                  value={form.careerStatus}
                  onChange={(e) => setForm({ ...form, careerStatus: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                >
                  {CAREER_STATUSES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>취업기업 / 연구실</label>
                <input
                  value={form.companyOrLab}
                  onChange={(e) => setForm({ ...form, companyOrLab: e.target.value })}
                  style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>보유 AI/SW 기술스택 (쉼표 구분)</label>
              <input
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
                style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>대표 프로젝트 / 캡스톤 과제명</label>
              <input
                value={form.projectTitle}
                onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
                style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              />
            </div>

            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={form.talentRecommendConsent}
                onChange={(e) => setForm({ ...form, talentRecommendConsent: e.target.checked })}
              />
              B2B2C 외부 기업 인재추천 동의 (동의 시 /partners 익명 인재 풀 연계 가능)
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn-outline btn-sm" onClick={() => setModalOpen(false)}>
                취소
              </button>
              <button type="submit" disabled={busy} className="btn-fill btn-accent btn-sm">
                {busy ? "저장 중..." : "저장하기"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
