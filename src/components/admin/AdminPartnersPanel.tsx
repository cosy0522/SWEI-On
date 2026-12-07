"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  GraduationCap,
  Handshake,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
} from "lucide-react";
import {
  AI_PROGRAM_OPTIONS,
  PROPOSAL_STATUS_LABELS,
  PROPOSAL_TYPE_LABELS,
  RECOMMENDATION_STATUS_LABELS,
  type AdminPartnerProposal,
  type AdminTalentRecommendation,
  type ProposalStatus,
  type PublicTalentProfile,
  type RecommendationStatus,
} from "@/lib/partners-types";

function downloadCsv(rows: string[][], filename: string) {
  const bom = "\uFEFF";
  const body = rows
    .map((r) => r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([bom + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminPartnersPanel({
  onToast,
  onChanged,
}: {
  onToast: (msg: string) => void;
  onChanged?: () => void;
}) {
  const [subTab, setSubTab] = useState<"proposals" | "recommendations" | "talents">("proposals");
  const [proposals, setProposals] = useState<AdminPartnerProposal[]>([]);
  const [recommendations, setRecommendations] = useState<AdminTalentRecommendation[]>([]);
  const [talents, setTalents] = useState<PublicTalentProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // New Talent Form
  const [tCode, setTCode] = useState("");
  const [tHeadline, setTHeadline] = useState("");
  const [tProgram, setTProgram] = useState<string>(AI_PROGRAM_OPTIONS[1]);
  const [tMajor, setTMajor] = useState("");
  const [tSkills, setTSkills] = useState("PyTorch, Python, FastAPI");
  const [tProject, setTProject] = useState("");
  const [tAward, setTAward] = useState("");
  const [tAvail, setTAvail] = useState("즉시 가능");
  const [tRole, setTRole] = useState("AI 엔지니어");
  const [addingTalent, setAddingTalent] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/partners", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setProposals(json.proposals || []);
        setRecommendations(json.recommendations || []);
        setTalents(json.talents || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateProposal(
    p: AdminPartnerProposal,
    patch: { status?: ProposalStatus; isPublic?: boolean; adminNote?: string }
  ) {
    const res = await fetch("/api/admin/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "proposal", id: p.id, ...patch }),
    });
    if (res.ok) {
      onToast(`[${p.companyName}] 제안 상태가 업데이트되었습니다.`);
      await loadData();
      onChanged?.();
    } else {
      const d = await res.json().catch(() => ({}));
      alert(d.error || "업데이트 실패");
    }
  }

  async function updateRecommendation(
    r: AdminTalentRecommendation,
    patch: { status?: RecommendationStatus; adminNote?: string }
  ) {
    const res = await fetch("/api/admin/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "recommendation", id: r.id, ...patch }),
    });
    if (res.ok) {
      onToast(`[${r.companyName}] 인재 추천 요청 상태가 업데이트되었습니다.`);
      await loadData();
      onChanged?.();
    } else {
      const d = await res.json().catch(() => ({}));
      alert(d.error || "업데이트 실패");
    }
  }

  async function toggleTalentActive(t: PublicTalentProfile) {
    const res = await fetch("/api/admin/partners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "talent", id: t.id, isActive: !t.isActive }),
    });
    if (res.ok) {
      onToast(`[${t.codeName}] 인재 풀 공개 상태가 변경되었습니다.`);
      await loadData();
    }
  }

  async function createTalent(e: React.FormEvent) {
    e.preventDefault();
    setAddingTalent(true);
    try {
      const res = await fetch("/api/admin/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codeName: tCode,
          headline: tHeadline,
          completedProgram: tProgram,
          major: tMajor,
          skills: tSkills,
          projectSummary: tProject,
          awardOrCert: tAward,
          availableFrom: tAvail,
          desiredRole: tRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "등록 실패");
      } else {
        onToast(`AI 이수생 [${tCode}] 인재 풀에 등록되었습니다.`);
        setTCode("");
        setTHeadline("");
        setTMajor("");
        setTProject("");
        setTAward("");
        await loadData();
      }
    } finally {
      setAddingTalent(false);
    }
  }

  async function deleteItem(kind: "proposal" | "recommendation" | "talent", id: string) {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    const res = await fetch(`/api/admin/partners?kind=${kind}&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      onToast("삭제되었습니다.");
      await loadData();
      onChanged?.();
    } else {
      const d = await res.json().catch(() => ({}));
      alert(d.error || "삭제 권한이 없거나 실패했습니다.");
    }
  }

  function exportProposalsCsv() {
    downloadCsv(
      [
        [
          "접수일",
          "유형",
          "기업명",
          "기업사이트",
          "업종",
          "제안제목",
          "필요인원",
          "수행기간",
          "인건비여부",
          "인건비상세",
          "담당자",
          "이메일",
          "연락처",
          "상태",
          "학생공개",
          "학생관심수",
        ],
        ...proposals.map((p) => [
          p.createdAt.slice(0, 10),
          PROPOSAL_TYPE_LABELS[p.proposalType],
          p.companyName,
          p.companyWebsite,
          p.industry,
          p.title,
          p.headcount,
          p.duration,
          p.compensationType,
          p.compensationDetail,
          p.contactName,
          p.contactEmail,
          p.contactPhone,
          PROPOSAL_STATUS_LABELS[p.status],
          p.isPublic ? "공개" : "비공개",
          String(p.interestCount),
        ]),
      ],
      `SWEI-On_B2B2C_기업제안_${new Date().toISOString().slice(0, 10)}.csv`
    );
  }

  function exportRecommendationsCsv() {
    downloadCsv(
      [
        [
          "접수일",
          "기업명",
          "기업사이트",
          "희망직무",
          "선호교육과정",
          "필요기술",
          "희망인원",
          "근무기간",
          "인건비여부",
          "급여상세",
          "지정인재코드",
          "담당자",
          "이메일",
          "연락처",
          "상태",
        ],
        ...recommendations.map((r) => [
          r.createdAt.slice(0, 10),
          r.companyName,
          r.companyWebsite,
          r.positionTitle,
          r.targetProgram,
          r.requiredSkills,
          r.headcount,
          r.duration,
          r.compensationType,
          r.compensationDetail,
          r.preferredTalentIds.join(" | "),
          r.contactName,
          r.contactEmail,
          r.contactPhone,
          RECOMMENDATION_STATUS_LABELS[r.status],
        ]),
      ],
      `SWEI-On_B2B2C_인재추천요청_${new Date().toISOString().slice(0, 10)}.csv`
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      {/* Header */}
      <div
        className="admin-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ fontSize: 19, fontWeight: 900, display: "flex", alignItems: "center", gap: 8 }}>
            <Handshake size={20} color="#124EAA" /> B2B2C 산학협력 · 인재추천 관리
          </h2>
          <p style={{ fontSize: 13, color: "#64748B", marginTop: 4 }}>
            외부 기업이 접수한 인턴십·산학협력 프로젝트 제안을 승인하여 학생 보드에 공개하고, AI 교육
            이수생 추천 요청 및 인재 풀을 통합 관리합니다.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a
            href="/partners"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline btn-sm"
            style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
          >
            B2B2C 공개페이지 열기 <ExternalLink size={13} />
          </a>
          <button type="button" className="btn-outline btn-sm" onClick={loadData}>
            <RefreshCw size={13} /> 새로고침
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {[
          {
            id: "proposals" as const,
            label: `기업 인턴십·산학제안 (${proposals.length})`,
            pending: proposals.filter((p) => p.status === "PENDING").length,
          },
          {
            id: "recommendations" as const,
            label: `AI 이수생 추천 요청 (${recommendations.length})`,
            pending: recommendations.filter((r) => r.status === "PENDING").length,
          },
          {
            id: "talents" as const,
            label: `AI 이수생 인재 풀 (${talents.length})`,
            pending: 0,
          },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            style={{
              padding: "9px 14px",
              borderRadius: 10,
              border: subTab === t.id ? "1px solid #0B1C39" : "1px solid #E2E8F0",
              background: subTab === t.id ? "#0B1C39" : "#fff",
              color: subTab === t.id ? "#fff" : "#0F172A",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {t.label}
            {t.pending > 0 && (
              <span
                style={{
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: "#DC2626",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                신규 {t.pending}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="admin-card" style={{ textAlign: "center", padding: 40, color: "#64748B" }}>
          데이터를 불러오는 중입니다...
        </div>
      ) : subTab === "proposals" ? (
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn-outline btn-sm" onClick={exportProposalsCsv}>
              <Download size={14} /> 제안 목록 CSV 다운로드
            </button>
          </div>
          {proposals.map((p) => (
            <div key={p.id} className="admin-card" style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                    <span className="status-pill">{PROPOSAL_TYPE_LABELS[p.proposalType]}</span>
                    <span
                      className="status-pill"
                      style={{
                        background:
                          p.status === "APPROVED"
                            ? "#DCFCE7"
                            : p.status === "PENDING"
                              ? "#FEF3C7"
                              : "#E2E8F0",
                        color:
                          p.status === "APPROVED"
                            ? "#166534"
                            : p.status === "PENDING"
                              ? "#92400E"
                              : "#334155",
                      }}
                    >
                      {PROPOSAL_STATUS_LABELS[p.status]}
                    </span>
                    <span className="status-pill">
                      학생 공개: {p.isPublic ? "공개중" : "비공개"} (관심 {p.interestCount})
                    </span>
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 800 }}>{p.title}</h3>
                  <div style={{ fontSize: 13, color: "#475569", marginTop: 4, display: "flex", flexWrap: "wrap", gap: 12 }}>
                    <span>
                      <Building2 size={13} style={{ display: "inline", marginRight: 4 }} />
                      <strong>{p.companyName}</strong> ({p.industry} · {p.companySize})
                    </span>
                    {p.companyWebsite && (
                      <a href={p.companyWebsite} target="_blank" rel="noopener noreferrer" style={{ color: "#124EAA" }}>
                        {p.companyWebsite}
                      </a>
                    )}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {p.status !== "APPROVED" && (
                    <button
                      type="button"
                      className="btn-fill btn-accent btn-sm"
                      onClick={() => updateProposal(p, { status: "APPROVED", isPublic: true })}
                    >
                      <CheckCircle2 size={14} /> 승인 · 학생 공개
                    </button>
                  )}
                  <select
                    value={p.status}
                    onChange={(e) =>
                      updateProposal(p, { status: e.target.value as ProposalStatus })
                    }
                    style={{
                      padding: "5px 8px",
                      borderRadius: 8,
                      border: "1px solid #CBD5E1",
                      fontSize: 12.5,
                    }}
                  >
                    {(Object.keys(PROPOSAL_STATUS_LABELS) as ProposalStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {PROPOSAL_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => updateProposal(p, { isPublic: !p.isPublic })}
                  >
                    {p.isPublic ? "공개 숨김" : "학생 공개"}
                  </button>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => deleteItem("proposal", p.id)}
                    style={{ color: "#DC2626" }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <p style={{ fontSize: 13, color: "#334155", lineHeight: 1.6, background: "#F8FAFC", padding: 12, borderRadius: 8 }}>
                {p.topicSummary}
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, fontSize: 12.5 }}>
                <div>
                  <strong>필요인원:</strong> {p.headcount}
                </div>
                <div>
                  <strong>기간·방식:</strong> {p.duration} ({p.workMode})
                </div>
                <div>
                  <strong>인건비:</strong> {p.compensationType}{" "}
                  {p.compensationDetail && `(${p.compensationDetail})`}
                </div>
                <div>
                  <strong>담당자:</strong> {p.contactName} ·{" "}
                  <Mail size={11} style={{ display: "inline" }} /> {p.contactEmail} ·{" "}
                  <Phone size={11} style={{ display: "inline" }} /> {p.contactPhone}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  value={noteDrafts[p.id] ?? p.adminNote}
                  onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  placeholder="교육원 담당자 검토 메모 입력..."
                  style={{
                    flex: 1,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid #CBD5E1",
                    fontSize: 12.5,
                  }}
                />
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() =>
                    updateProposal(p, { adminNote: noteDrafts[p.id] ?? p.adminNote })
                  }
                >
                  메모 저장
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : subTab === "recommendations" ? (
        <div style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn-outline btn-sm" onClick={exportRecommendationsCsv}>
              <Download size={14} /> 추천 요청 CSV 다운로드
            </button>
          </div>
          {recommendations.map((r) => (
            <div key={r.id} className="admin-card" style={{ display: "grid", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                    <span
                      className="status-pill"
                      style={{
                        background:
                          r.status === "RECOMMENDED"
                            ? "#DCFCE7"
                            : r.status === "PENDING"
                              ? "#FEF3C7"
                              : "#DBEAFE",
                        color:
                          r.status === "RECOMMENDED"
                            ? "#166534"
                            : r.status === "PENDING"
                              ? "#92400E"
                              : "#1E40AF",
                      }}
                    >
                      {RECOMMENDATION_STATUS_LABELS[r.status]}
                    </span>
                    <span className="status-pill">{r.targetProgram}</span>
                    {r.preferredTalentIds.length > 0 && (
                      <span className="status-pill" style={{ background: "#EDE9FE", color: "#5B21B6" }}>
                        지정 후보: {r.preferredTalentIds.join(", ")}
                      </span>
                    )}
                  </div>
                  <h3 style={{ fontSize: 16, fontWeight: 800 }}>
                    [{r.companyName}] {r.positionTitle}
                  </h3>
                  {r.companyWebsite && (
                    <a href={r.companyWebsite} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, color: "#124EAA" }}>
                      {r.companyWebsite}
                    </a>
                  )}
                </div>

                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <select
                    value={r.status}
                    onChange={(e) =>
                      updateRecommendation(r, { status: e.target.value as RecommendationStatus })
                    }
                    style={{
                      padding: "6px 10px",
                      borderRadius: 8,
                      border: "1px solid #CBD5E1",
                      fontSize: 12.5,
                    }}
                  >
                    {(Object.keys(RECOMMENDATION_STATUS_LABELS) as RecommendationStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {RECOMMENDATION_STATUS_LABELS[st]}
                        </option>
                      )
                    )}
                  </select>
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => deleteItem("recommendation", r.id)}
                    style={{ color: "#DC2626" }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 8, fontSize: 12.5 }}>
                <div>
                  <strong>희망인원:</strong> {r.headcount}
                </div>
                <div>
                  <strong>근무형태·기간:</strong> {r.duration}
                </div>
                <div>
                  <strong>인건비/급여:</strong> {r.compensationType}{" "}
                  {r.compensationDetail && `(${r.compensationDetail})`}
                </div>
                <div>
                  <strong>요구기술:</strong> {r.requiredSkills || "-"}
                </div>
                <div>
                  <strong>담당자:</strong> {r.contactName} ({r.contactEmail} / {r.contactPhone})
                </div>
              </div>

              {r.jobDescription && (
                <p style={{ fontSize: 13, color: "#334155", background: "#F8FAFC", padding: 10, borderRadius: 8 }}>
                  {r.jobDescription}
                </p>
              )}

              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  value={noteDrafts[r.id] ?? r.adminNote}
                  onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder="후보자 추천 진행 메모 (예: PNU-AI-2026-01 면담 의향 확인 완료)..."
                  style={{
                    flex: 1,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid #CBD5E1",
                    fontSize: 12.5,
                  }}
                />
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() =>
                    updateRecommendation(r, { adminNote: noteDrafts[r.id] ?? r.adminNote })
                  }
                >
                  메모 저장
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {/* Register New Talent Profile */}
          <form onSubmit={createTalent} className="admin-card" style={{ display: "grid", gap: 12 }}>
            <h3 style={{ fontSize: 15, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
              <GraduationCap size={17} color="#0F766E" /> 익명 AI 교육 이수생 인재 풀 신규 등록
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10 }}>
              <input
                required
                value={tCode}
                onChange={(e) => setTCode(e.target.value)}
                placeholder="코드명 (예: PNU-AI-2026-07)"
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
              <select
                value={tProgram}
                onChange={(e) => setTProgram(e.target.value)}
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              >
                {AI_PROGRAM_OPTIONS.slice(1).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <input
                required
                value={tMajor}
                onChange={(e) => setTMajor(e.target.value)}
                placeholder="전공·학년 (예: 정보컴퓨터공학부 4학년)"
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
              <input
                value={tRole}
                onChange={(e) => setTRole(e.target.value)}
                placeholder="희망 직무 (예: AI 엔지니어)"
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
            </div>
            <input
              required
              value={tHeadline}
              onChange={(e) => setTHeadline(e.target.value)}
              placeholder="한줄 요약 소개 (예: LLM 에이전트·FastAPI 백엔드 구축 AI부트캠프 우수 수료생)"
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
            />
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 10 }}>
              <input
                value={tSkills}
                onChange={(e) => setTSkills(e.target.value)}
                placeholder="보유 기술 (쉼표 구분: PyTorch, RAG, Docker)"
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
              <input
                value={tAward}
                onChange={(e) => setTAward(e.target.value)}
                placeholder="수상·자격 인증"
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
              <input
                value={tAvail}
                onChange={(e) => setTAvail(e.target.value)}
                placeholder="참여 가능 시기"
                style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
              />
            </div>
            <textarea
              required
              rows={2}
              value={tProject}
              onChange={(e) => setTProject(e.target.value)}
              placeholder="대표 프로젝트 실적 요약..."
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: 13 }}
            />
            <div>
              <button type="submit" disabled={addingTalent} className="btn-fill btn-accent btn-sm">
                <Plus size={14} /> {addingTalent ? "등록 중..." : "인재 풀에 추가"}
              </button>
            </div>
          </form>

          {/* Existing Talents */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
            {talents.map((t) => (
              <div key={t.id} className="admin-card" style={{ display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontFamily: "monospace", color: "#124EAA" }}>{t.codeName}</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => toggleTalentActive(t)}
                    >
                      <UserCheck size={13} /> {t.isActive ? "공개중" : "비공개"}
                    </button>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => deleteItem("talent", t.id)}
                      style={{ color: "#DC2626" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{t.headline}</div>
                <div style={{ fontSize: 12, color: "#64748B" }}>
                  {t.completedProgram} · {t.major} · {t.availableFrom}
                </div>
                <div style={{ fontSize: 12.5, color: "#334155" }}>{t.projectSummary}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
