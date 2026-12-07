"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Coins,
  ExternalLink,
  Globe,
  GraduationCap,
  Handshake,
  Heart,
  Layers,
  Mail,
  Phone,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { fontFamilyCss, type ThemeConfig } from "@/lib/cms-types";
import {
  AI_PROGRAM_OPTIONS,
  AI_SKILL_PRESETS,
  COMPANY_SIZES,
  PARTNER_INDUSTRIES,
  PROPOSAL_COMPENSATIONS,
  PROPOSAL_STATUS_LABELS,
  PROPOSAL_TYPE_LABELS,
  TALENT_COMPENSATIONS,
  WORK_MODES,
  type PartnersHubPayload,
  type ProposalType,
  type PublicPartnerProposal,
} from "@/lib/partners-types";
import { BrandLogo } from "@/components/public/BrandLogo";

type PartnersTab = "board" | "propose" | "talents" | "recommend";

const INTEREST_STORAGE_KEY = "swei-on-partner-interest";

export function PartnersWorkspace({
  theme,
  initialTab = "board",
}: {
  theme: ThemeConfig;
  initialTab?: PartnersTab;
}) {
  const [tab, setTab] = useState<PartnersTab>(initialTab);
  const [hub, setHub] = useState<PartnersHubPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [interestedIds, setInterestedIds] = useState<Set<string>>(new Set());

  // Tab 1: Board filters
  const [boardType, setBoardType] = useState<"ALL" | ProposalType>("ALL");
  const [boardPaidOnly, setBoardPaidOnly] = useState(false);
  const [boardQuery, setBoardQuery] = useState("");
  const [detailProposal, setDetailProposal] = useState<PublicPartnerProposal | null>(null);

  // Tab 2: Proposal Form state
  const [pType, setPType] = useState<ProposalType>("INDUSTRY_PROJECT");
  const [pCompanyName, setPCompanyName] = useState("");
  const [pWebsite, setPWebsite] = useState("");
  const [pIndustry, setPIndustry] = useState<string>(PARTNER_INDUSTRIES[0]);
  const [pSize, setPSize] = useState<string>(COMPANY_SIZES[2]);
  const [pTitle, setPTitle] = useState("");
  const [pTopic, setPTopic] = useState("");
  const [pSkills, setPSkills] = useState<string[]>(["생성형AI·LLM", "Python"]);
  const [pCustomSkill, setPCustomSkill] = useState("");
  const [pHeadcount, setPHeadcount] = useState("3명 (1팀)");
  const [pDuration, setPDuration] = useState("2027.01 ~ 2027.02 (8주)");
  const [pWorkMode, setPWorkMode] = useState<string>(WORK_MODES[1]);
  const [pCompType, setPCompType] = useState<string>(PROPOSAL_COMPENSATIONS[0]);
  const [pCompDetail, setPCompDetail] = useState("");
  const [pContactName, setPContactName] = useState("");
  const [pContactEmail, setPContactEmail] = useState("");
  const [pContactPhone, setPContactPhone] = useState("");
  const [pBusy, setPBusy] = useState(false);
  const [pError, setPError] = useState("");
  const [pReceipt, setPReceipt] = useState<{
    receiptId: string;
    companyName: string;
    title: string;
  } | null>(null);

  // Tab 3: Talent Pool filters & shortlist
  const [tProgram, setTProgram] = useState("전체");
  const [tQuery, setTQuery] = useState("");
  const [shortlist, setShortlist] = useState<string[]>([]);

  // Tab 4: Recommendation Request Form state
  const [rCompanyName, setRCompanyName] = useState("");
  const [rWebsite, setRWebsite] = useState("");
  const [rIndustry, setRIndustry] = useState<string>(PARTNER_INDUSTRIES[0]);
  const [rPositionTitle, setRPositionTitle] = useState("");
  const [rTargetProgram, setRTargetProgram] = useState<string>(AI_PROGRAM_OPTIONS[0]);
  const [rRequiredSkills, setRRequiredSkills] = useState("");
  const [rHeadcount, setRHeadcount] = useState("1~2명");
  const [rDuration, setRDuration] = useState("6개월 인턴 (정규직 전환 검토)");
  const [rCompType, setRCompType] = useState<string>(TALENT_COMPENSATIONS[0]);
  const [rCompDetail, setRCompDetail] = useState("");
  const [rJobDesc, setRJobDesc] = useState("");
  const [rContactName, setRContactName] = useState("");
  const [rContactEmail, setRContactEmail] = useState("");
  const [rContactPhone, setRContactPhone] = useState("");
  const [rBusy, setRBusy] = useState(false);
  const [rError, setRError] = useState("");
  const [rReceipt, setRReceipt] = useState<{
    receiptId: string;
    companyName: string;
    positionTitle: string;
    preferredCount: number;
  } | null>(null);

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

  useEffect(() => {
    try {
      const raw = localStorage.getItem(INTEREST_STORAGE_KEY);
      if (raw) setInterestedIds(new Set(JSON.parse(raw)));
    } catch {}
  }, []);

  const loadHub = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/public/partners", { cache: "no-store" });
      if (res.ok) {
        setHub(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const filteredProposals = useMemo(() => {
    if (!hub) return [];
    const q = boardQuery.trim().toLowerCase();
    return hub.proposals.filter((p) => {
      if (boardType !== "ALL" && p.proposalType !== boardType) return false;
      if (
        boardPaidOnly &&
        !p.compensationType.includes("유급") &&
        !p.compensationType.includes("장학금") &&
        !p.compensationType.includes("지원")
      ) {
        return false;
      }
      if (!q) return true;
      return [
        p.companyName,
        p.title,
        p.topicSummary,
        p.industry,
        p.compensationDetail,
        ...p.requiredSkills,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [hub, boardType, boardPaidOnly, boardQuery]);

  const filteredTalents = useMemo(() => {
    if (!hub) return [];
    const q = tQuery.trim().toLowerCase();
    return hub.talents.filter((t) => {
      if (tProgram !== "전체" && t.completedProgram !== tProgram) return false;
      if (!q) return true;
      return [
        t.codeName,
        t.headline,
        t.completedProgram,
        t.major,
        t.desiredRole,
        t.projectSummary,
        t.awardOrCert,
        ...t.skills,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [hub, tProgram, tQuery]);

  async function toggleProposalInterest(p: PublicPartnerProposal) {
    const already = interestedIds.has(p.id);
    const next = new Set(interestedIds);
    if (already) next.delete(p.id);
    else next.add(p.id);
    setInterestedIds(next);
    try {
      localStorage.setItem(INTEREST_STORAGE_KEY, JSON.stringify([...next]));
    } catch {}

    const res = await fetch(`/api/public/partners/proposals/${p.id}/interest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delta: already ? -1 : 1 }),
    });
    if (res.ok) {
      const updated = await res.json();
      setHub((prev) =>
        prev
          ? {
              ...prev,
              proposals: prev.proposals.map((item) =>
                item.id === p.id ? { ...item, interestCount: updated.interestCount } : item
              ),
            }
          : prev
      );
      if (detailProposal?.id === p.id) {
        setDetailProposal({ ...detailProposal, interestCount: updated.interestCount });
      }
    }
  }

  function toggleSkill(skill: string) {
    setPSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  function addCustomSkill() {
    const val = pCustomSkill.trim();
    if (!val) return;
    if (!pSkills.includes(val)) setPSkills((prev) => [...prev, val]);
    setPCustomSkill("");
  }

  function toggleShortlist(codeName: string) {
    setShortlist((prev) =>
      prev.includes(codeName) ? prev.filter((c) => c !== codeName) : [...prev, codeName]
    );
  }

  async function submitProposal(e: React.FormEvent) {
    e.preventDefault();
    setPError("");
    setPBusy(true);
    try {
      const res = await fetch("/api/public/partners/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalType: pType,
          companyName: pCompanyName,
          companyWebsite: pWebsite,
          industry: pIndustry,
          companySize: pSize,
          title: pTitle,
          topicSummary: pTopic,
          requiredSkills: pSkills,
          headcount: pHeadcount,
          duration: pDuration,
          workMode: pWorkMode,
          compensationType: pCompType,
          compensationDetail: pCompDetail,
          contactName: pContactName,
          contactEmail: pContactEmail,
          contactPhone: pContactPhone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPError(json.error || "제안서 접수에 실패했습니다.");
      } else {
        setPReceipt({
          receiptId: json.receiptId,
          companyName: json.companyName,
          title: json.title,
        });
        await loadHub();
      }
    } catch {
      setPError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setPBusy(false);
    }
  }

  async function submitRecommendation(e: React.FormEvent) {
    e.preventDefault();
    setRError("");
    setRBusy(true);
    try {
      const res = await fetch("/api/public/partners/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: rCompanyName,
          companyWebsite: rWebsite,
          industry: rIndustry,
          positionTitle: rPositionTitle,
          targetProgram: rTargetProgram,
          requiredSkills: rRequiredSkills,
          headcount: rHeadcount,
          duration: rDuration,
          compensationType: rCompType,
          compensationDetail: rCompDetail,
          preferredTalentIds: shortlist,
          jobDescription: rJobDesc,
          contactName: rContactName,
          contactEmail: rContactEmail,
          contactPhone: rContactPhone,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRError(json.error || "인재 추천 요청 접수에 실패했습니다.");
      } else {
        setRReceipt({
          receiptId: json.receiptId,
          companyName: json.companyName,
          positionTitle: json.positionTitle,
          preferredCount: json.preferredCount ?? shortlist.length,
        });
        await loadHub();
      }
    } catch {
      setRError("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setRBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--ink)" }}>
      {/* Top Sticky Header */}
      <header className="site-header">
        <div className="wrap header-bar">
          <Link href="/" style={{ display: "inline-flex" }}>
            <BrandLogo theme={theme} />
          </Link>

          <div style={{ display: "flex", justifyContent: "center" }}>
            <span
              className="hide-xs"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "6px 14px",
                borderRadius: 999,
                background: "var(--panel)",
                color: "var(--dark-bg)",
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              <Handshake size={15} color="var(--accent)" />
              B2B2C 산학협력 · 기업제안 · AI인재추천
            </span>
          </div>

          <div className="header-right">
            <Link href="/" className="header-pill-btn">
              <ArrowLeft size={14} />
              <span>홈으로</span>
            </Link>
            <Link href="/kms" className="header-pill-btn">
              <BookOpen size={14} color="var(--accent)" />
              <span className="hide-xs">지식검색 KMS</span>
            </Link>
            <Link href="/admin" className="header-pill-btn header-admin-btn">
              <Settings size={14} />
              <span className="hide-xs">관리자 CMS</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="wrap" style={{ paddingTop: 22, paddingBottom: 72 }}>
        {/* Dark Navy B2B2C Hero Banner */}
        <section
          style={{
            background: "linear-gradient(135deg, #0b1c39 0%, #132c57 58%, #0f3f7a 100%)",
            color: "#fff",
            borderRadius: "var(--radius)",
            padding: "28px 26px",
            boxShadow: "0 18px 40px rgba(11, 28, 57, 0.18)",
            marginBottom: 22,
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: 24,
              alignItems: "center",
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.14)",
                  fontSize: 12,
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                <Sparkles size={14} color="#FFD166" /> SWEI-On B2B2C Industry-Academia Talent Hub
              </div>
              <h1
                style={{
                  fontSize: "clamp(22px, 3vw, 31px)",
                  fontWeight: 900,
                  lineHeight: 1.28,
                  marginBottom: 10,
                  letterSpacing: "-0.02em",
                }}
              >
                기업 문제해결 산학협력 · 인턴십 제안 및
                <br />
                검증된 AI 교육 이수생 맞춤 추천 플랫폼
              </h1>
              <p
                style={{
                  fontSize: 14,
                  color: "rgba(255,255,255,0.84)",
                  lineHeight: 1.65,
                  marginBottom: 18,
                }}
              >
                외부 기업(<strong>B</strong>)의 실무 현안과 인턴십 수요를 부산대 AI융합교육원(
                <strong>2B</strong>)이 검증·매칭하여 AI부트캠프·SW중심대학 이수생(
                <strong>2C</strong>)과 직접 연결하는 양방향 B2B2C 산학협력 창구입니다.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    setTab("propose");
                    setPReceipt(null);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    padding: "11px 18px",
                    borderRadius: "var(--btn-radius)",
                    border: "none",
                    background: "#fff",
                    color: "#0b1c39",
                    fontWeight: 800,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  <Briefcase size={16} /> 인턴십 · 산학프로젝트 제안하기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("talents");
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    padding: "11px 18px",
                    borderRadius: "var(--btn-radius)",
                    border: "1px solid rgba(255,255,255,0.34)",
                    background: "rgba(255,255,255,0.12)",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  <GraduationCap size={16} /> AI 교육 이수생 추천받기
                </button>
              </div>
            </div>

            {/* B2B2C Value Chain Visual Diagram */}
            <div
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.16)",
                borderRadius: 16,
                padding: 18,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#93C5FD",
                  marginBottom: 12,
                  letterSpacing: "0.03em",
                }}
              >
                B2B2C 산학협력 · 인재 매칭 프로세스
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                {[
                  {
                    step: "B · 외부 기업",
                    title: "인턴십 · 기업문제해결형 과제 제안 & AI 인재 추천 요청",
                    desc: "주제·필요인원·기간·인건비 조건을 온라인으로 간편 접수",
                    badgeBg: "#2563EB",
                  },
                  {
                    step: "2B · 부산대 AI융합교육원",
                    title: "과제 검토·승인 · 학점/장학 연계 · 우수 이수생 선별 추천",
                    desc: "CMS 관리자 승인 후 학생 공개 모집 및 맞춤형 후보자 추천",
                    badgeBg: "#0D9488",
                  },
                  {
                    step: "2C · AI 교육 이수생·재학생",
                    title: "실전 기업문제 해결(PBL) · 유급 인턴십 참여 · 채용 연계",
                    desc: "AI부트캠프 · SW중심대학 · 산학PBL 검증 인재 즉시 투입",
                    badgeBg: "#D97706",
                  },
                ].map((node, idx) => (
                  <div
                    key={node.step}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 11,
                      background: "rgba(11, 28, 57, 0.55)",
                      borderRadius: 12,
                      padding: "10px 12px",
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    <span
                      style={{
                        flexShrink: 0,
                        padding: "3px 8px",
                        borderRadius: 999,
                        background: node.badgeBg,
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#fff",
                        marginTop: 1,
                      }}
                    >
                      {idx + 1}. {node.step}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>
                        {node.title}
                      </div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.74)", marginTop: 2 }}>
                        {node.desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4 Live KPI Cards */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 14,
            marginBottom: 22,
          }}
        >
          {[
            {
              label: "공개 모집중 인턴십·산학프로젝트",
              value: `${hub?.stats.openProposals ?? "-"}건`,
              sub: `누적 기업 제안 ${hub?.stats.totalProposals ?? 0}건`,
              color: "#124EAA",
            },
            {
              label: "검증된 AI 교육 이수생 인재 풀",
              value: `${hub?.stats.activeTalents ?? "-"}명`,
              sub: "AI부트캠프·SW중심대학·산학PBL",
              color: "#0F766E",
            },
            {
              label: "유급·활동비 지원 과제 비율",
              value: `${hub?.stats.paidRatio ?? 100}%`,
              sub: "인건비·개발지원금·장학 연계",
              color: "#B45309",
            },
            {
              label: "기업 AI 인재 추천 요청",
              value: `${hub?.stats.totalRecommendations ?? "-"}건`,
              sub: "교육원 담당자 1:1 매칭 지원",
              color: "#4338CA",
            },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                background: "var(--panel)",
                border: "1px solid var(--line)",
                borderRadius: "var(--radius)",
                padding: "16px 18px",
                boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--sub)", marginBottom: 6 }}>
                {k.label}
              </div>
              <div style={{ fontSize: 26, fontWeight: 900, color: k.color, lineHeight: 1.15 }}>
                {k.value}
              </div>
              <div style={{ fontSize: 12, color: "var(--sub)", marginTop: 6 }}>{k.sub}</div>
            </div>
          ))}
        </section>

        {/* Main 4-Tab Bar */}
        <nav
          aria-label="B2B2C 산학협력 메뉴"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 20,
            padding: 6,
            background: "var(--panel)",
            border: "1px solid var(--line)",
            borderRadius: "var(--radius)",
          }}
        >
          {(
            [
              {
                id: "board",
                label: `진행중 인턴십·산학프로젝트 (${hub?.proposals.length ?? 0})`,
                icon: <Layers size={15} />,
              },
              {
                id: "propose",
                label: "기업 제안 등록 (인턴십·산학프로젝트)",
                icon: <Briefcase size={15} />,
              },
              {
                id: "talents",
                label: `AI 교육 이수생 인재 풀 (${hub?.talents.length ?? 0})`,
                icon: <GraduationCap size={15} />,
              },
              {
                id: "recommend",
                label: `AI 이수생 인재 추천 요청${shortlist.length > 0 ? ` · 선택 ${shortlist.length}명` : ""}`,
                icon: <UserCheck size={15} />,
              },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                style={{
                  flex: "1 1 200px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  padding: "11px 14px",
                  borderRadius: "calc(var(--radius) - 4px)",
                  border: "none",
                  background: active ? "var(--dark-bg)" : "transparent",
                  color: active ? "#fff" : "var(--ink)",
                  fontWeight: active ? 800 : 700,
                  fontSize: 13.5,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* =================================================================
            TAB 1: OPEN PROPOSALS BOARD (B -> 2B -> C)
           ================================================================= */}
        {tab === "board" && (
          <section>
            {/* Filter bar */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                background: "var(--panel)",
                border: "1px solid var(--line)",
                borderRadius: "var(--radius)",
                padding: "14px 16px",
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {(
                  [
                    { id: "ALL", label: "전체 과제" },
                    { id: "INDUSTRY_PROJECT", label: "기업문제해결형 산학프로젝트" },
                    { id: "INTERNSHIP", label: "인턴십 프로그램" },
                    { id: "HYBRID", label: "연계형 (프로젝트+인턴십)" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setBoardType(f.id)}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 999,
                      border:
                        boardType === f.id ? "1px solid var(--accent)" : "1px solid var(--line)",
                      background: boardType === f.id ? "var(--accent)" : "var(--surface)",
                      color: boardType === f.id ? "#fff" : "var(--ink)",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {f.label}
                  </button>
                ))}
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12.5,
                    fontWeight: 700,
                    padding: "6px 10px",
                    borderRadius: 999,
                    background: boardPaidOnly ? "rgba(180, 83, 9, 0.1)" : "transparent",
                    color: boardPaidOnly ? "#B45309" : "var(--sub)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={boardPaidOnly}
                    onChange={(e) => setBoardPaidOnly(e.target.checked)}
                  />
                  유급 · 지원금 과제만
                </label>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  minWidth: 240,
                  flex: "0 1 320px",
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 999,
                  padding: "6px 12px",
                }}
              >
                <Search size={15} color="var(--sub)" />
                <input
                  value={boardQuery}
                  onChange={(e) => setBoardQuery(e.target.value)}
                  placeholder="기업명, 주제, AI 기술스택 검색..."
                  style={{
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    width: "100%",
                    fontSize: 13,
                    color: "var(--ink)",
                  }}
                />
              </div>
            </div>

            {loading ? (
              <div style={{ padding: 48, textAlign: "center", color: "var(--sub)" }}>
                산학협력 과제 목록을 불러오는 중입니다...
              </div>
            ) : filteredProposals.length === 0 ? (
              <div
                style={{
                  padding: 48,
                  textAlign: "center",
                  background: "var(--panel)",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--line)",
                }}
              >
                <p style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>
                  조건에 맞는 공개 인턴십·산학협력 과제가 없습니다.
                </p>
                <button
                  type="button"
                  className="btn-fill btn-accent btn-sm"
                  onClick={() => setTab("propose")}
                >
                  새 산학협력 과제 제안하기
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                  gap: 16,
                }}
              >
                {filteredProposals.map((p) => {
                  const isInterested = interestedIds.has(p.id);
                  const typeBadgeColor =
                    p.proposalType === "INTERNSHIP"
                      ? { bg: "rgba(18, 78, 170, 0.1)", color: "#124EAA" }
                      : p.proposalType === "HYBRID"
                        ? { bg: "rgba(124, 58, 237, 0.1)", color: "#6D28D9" }
                        : { bg: "rgba(15, 118, 110, 0.1)", color: "#0F766E" };

                  return (
                    <article
                      key={p.id}
                      style={{
                        background: "var(--panel)",
                        border: "1px solid var(--line)",
                        borderRadius: "var(--radius)",
                        padding: 20,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: 14,
                        boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
                      }}
                    >
                      <div>
                        {/* Badges */}
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 6,
                            marginBottom: 10,
                          }}
                        >
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            <span
                              style={{
                                padding: "3px 9px",
                                borderRadius: 999,
                                fontSize: 11.5,
                                fontWeight: 800,
                                background: typeBadgeColor.bg,
                                color: typeBadgeColor.color,
                              }}
                            >
                              {PROPOSAL_TYPE_LABELS[p.proposalType]}
                            </span>
                            <span
                              style={{
                                padding: "3px 8px",
                                borderRadius: 999,
                                fontSize: 11.5,
                                fontWeight: 700,
                                background: "var(--surface)",
                                color: "var(--sub)",
                              }}
                            >
                              {p.industry}
                            </span>
                          </div>
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 800,
                              color: p.status === "APPROVED" ? "#059669" : "var(--sub)",
                            }}
                          >
                            ● {PROPOSAL_STATUS_LABELS[p.status]}
                          </span>
                        </div>

                        {/* Company row */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            marginBottom: 6,
                          }}
                        >
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: 13.5,
                              fontWeight: 800,
                              color: "var(--ink)",
                            }}
                          >
                            <Building2 size={15} color="var(--accent)" />
                            <span>{p.companyName}</span>
                            <span style={{ fontSize: 12, fontWeight: 500, color: "var(--sub)" }}>
                              ({p.companySize})
                            </span>
                          </div>
                          {p.companyWebsite && (
                            <a
                              href={p.companyWebsite}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 12,
                                fontWeight: 700,
                                color: "var(--accent)",
                                textDecoration: "none",
                              }}
                            >
                              기업사이트 <ExternalLink size={12} />
                            </a>
                          )}
                        </div>

                        {/* Title & Summary */}
                        <h3
                          style={{
                            fontSize: 16.5,
                            fontWeight: 800,
                            lineHeight: 1.4,
                            marginBottom: 8,
                            color: "var(--ink)",
                          }}
                        >
                          {p.title}
                        </h3>
                        <p
                          style={{
                            fontSize: 13,
                            lineHeight: 1.6,
                            color: "var(--sub)",
                            marginBottom: 12,
                            display: "-webkit-box",
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {p.topicSummary}
                        </p>

                        {/* Meta grid */}
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 8,
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: "var(--surface)",
                            fontSize: 12.5,
                            marginBottom: 10,
                          }}
                        >
                          <div>
                            <span style={{ color: "var(--sub)", display: "block", fontSize: 11 }}>
                              필요 인원
                            </span>
                            <strong>{p.headcount}</strong>
                          </div>
                          <div>
                            <span style={{ color: "var(--sub)", display: "block", fontSize: 11 }}>
                              수행 기간 · 방식
                            </span>
                            <strong>
                              {p.duration} ({p.workMode})
                            </strong>
                          </div>
                        </div>

                        {/* Compensation Highlight */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 8,
                            padding: "9px 12px",
                            borderRadius: 10,
                            background: "rgba(217, 119, 6, 0.08)",
                            border: "1px solid rgba(217, 119, 6, 0.2)",
                            fontSize: 12.5,
                            marginBottom: 12,
                          }}
                        >
                          <Coins size={15} color="#B45309" style={{ flexShrink: 0, marginTop: 1 }} />
                          <div>
                            <strong style={{ color: "#92400E" }}>{p.compensationType}</strong>
                            {p.compensationDetail && (
                              <div style={{ color: "#78350F", marginTop: 2 }}>
                                {p.compensationDetail}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Skills */}
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                          {p.requiredSkills.map((sk) => (
                            <span
                              key={sk}
                              style={{
                                padding: "3px 8px",
                                borderRadius: 6,
                                background: "rgba(15, 42, 82, 0.07)",
                                color: "#0F2A52",
                                fontSize: 11.5,
                                fontWeight: 700,
                              }}
                            >
                              #{sk}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          paddingTop: 12,
                          borderTop: "1px solid var(--line)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleProposalInterest(p)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "8px 12px",
                            borderRadius: "var(--btn-radius)",
                            border: isInterested
                              ? "1px solid #DC2626"
                              : "1px solid var(--line)",
                            background: isInterested ? "rgba(220, 38, 38, 0.08)" : "var(--panel)",
                            color: isInterested ? "#DC2626" : "var(--ink)",
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <Heart size={14} fill={isInterested ? "#DC2626" : "none"} />
                          학생 참여관심 ({p.interestCount})
                        </button>
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={() => setDetailProposal(p)}
                        >
                          과제 상세보기
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* =================================================================
            TAB 2: ENTERPRISE PROPOSAL FORM (B -> 2B)
           ================================================================= */}
        {tab === "propose" && (
          <section
            style={{
              background: "var(--panel)",
              border: "1px solid var(--line)",
              borderRadius: "var(--radius)",
              padding: "24px 24px",
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.05)",
            }}
          >
            {pReceipt ? (
              <div style={{ textAlign: "center", padding: "36px 16px", maxWidth: 560, margin: "0 auto" }}>
                <CheckCircle2 size={54} color="#059669" style={{ margin: "0 auto 14px" }} />
                <h2 style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>
                  인턴십 · 산학협력 프로젝트 제안이 접수되었습니다!
                </h2>
                <p style={{ fontSize: 14, color: "var(--sub)", lineHeight: 1.65, marginBottom: 20 }}>
                  접수번호 <strong style={{ color: "var(--accent)" }}>#{pReceipt.receiptId}</strong>
                  로 등록되었습니다. 부산대학교 AI융합교육원 산학협력 담당자가 내용 및 인건비/학점
                  연계 조건을 검토한 후, 승인 즉시 재학생·AI 교육 이수생 공개 보드에 게시하고
                  담당자께 연락드립니다.
                </p>
                <div
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    borderRadius: 12,
                    padding: 16,
                    textAlign: "left",
                    fontSize: 13.5,
                    marginBottom: 22,
                  }}
                >
                  <div>
                    <strong>제안 기업:</strong> {pReceipt.companyName}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <strong>제안 과제명:</strong> {pReceipt.title}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <strong>처리 상태:</strong> 교육원 담당자 검토 대기 (관리자 CMS 연동 완료)
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn-fill btn-accent"
                    onClick={() => {
                      setPReceipt(null);
                      setTab("board");
                    }}
                  >
                    진행중 과제 보드 보기
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => {
                      setPReceipt(null);
                      setPTitle("");
                      setPTopic("");
                    }}
                  >
                    추가 과제 제안하기
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitProposal}>
                <div style={{ marginBottom: 22 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 6 }}>
                    외부 기업 인턴십 · 산학협력 프로젝트(기업문제해결형) 제안서
                  </h2>
                  <p style={{ fontSize: 13.5, color: "var(--sub)" }}>
                    기업의 AI·SW 실무 현안을 부산대 AI융합교육원 학생팀과 함께 해결하거나, 동계·하계·학기제
                    인턴십을 제안해주세요. 교육원 검토 승인 후 B2B2C 매칭 보드에 게시됩니다.
                  </p>
                </div>

                {/* Proposal Type Selector */}
                <div style={{ marginBottom: 22 }}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
                    1. 협력 제안 유형 *
                  </label>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 10,
                    }}
                  >
                    {(
                      [
                        {
                          id: "INDUSTRY_PROJECT",
                          title: "기업문제해결형 산학프로젝트",
                          desc: "기업 실제 데이터·현안을 학생 팀(PBL/캡스톤)이 해결",
                        },
                        {
                          id: "INTERNSHIP",
                          title: "인턴십 프로그램 (현장실습)",
                          desc: "방학·학기 중 기업 현장 또는 하이브리드 실무 인턴십",
                        },
                        {
                          id: "HYBRID",
                          title: "연계형 (프로젝트 + 인턴십)",
                          desc: "산학프로젝트 수행 후 우수 참여자 인턴십·채용 연계",
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPType(opt.id)}
                        style={{
                          textAlign: "left",
                          padding: "14px 14px",
                          borderRadius: 12,
                          border:
                            pType === opt.id ? "2px solid var(--accent)" : "1px solid var(--line)",
                          background:
                            pType === opt.id ? "rgba(18, 78, 170, 0.06)" : "var(--surface)",
                          cursor: "pointer",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 800,
                            color: pType === opt.id ? "var(--accent)" : "var(--ink)",
                            marginBottom: 4,
                          }}
                        >
                          {opt.title}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--sub)", lineHeight: 1.45 }}>
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section 2: Company Info */}
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 12 }}>
                    2. 기업 기본 정보
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 12,
                    }}
                  >
                    <div>
                      <label className="field-label">기업명 *</label>
                      <input
                        className="field-input"
                        required
                        value={pCompanyName}
                        onChange={(e) => setPCompanyName(e.target.value)}
                        placeholder="예: (주)부산AI솔루션"
                      />
                    </div>
                    <div>
                      <label className="field-label">기업소개 사이트 URL</label>
                      <input
                        className="field-input"
                        value={pWebsite}
                        onChange={(e) => setPWebsite(e.target.value)}
                        placeholder="https://company.co.kr"
                      />
                    </div>
                    <div>
                      <label className="field-label">업종 · 산업 분야</label>
                      <select
                        className="field-input"
                        value={pIndustry}
                        onChange={(e) => setPIndustry(e.target.value)}
                      >
                        {PARTNER_INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label">기업 규모</label>
                      <select
                        className="field-input"
                        value={pSize}
                        onChange={(e) => setPSize(e.target.value)}
                      >
                        {COMPANY_SIZES.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Section 3: Topic, Skills, Headcount, Period, Compensation */}
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 12 }}>
                    3. 필요 주제 · 인원 · 기간 및 인건비 지급 조건
                  </div>
                  <div style={{ display: "grid", gap: 12 }}>
                    <div>
                      <label className="field-label">제안 과제명 / 인턴십 제목 *</label>
                      <input
                        className="field-input"
                        required
                        value={pTitle}
                        onChange={(e) => setPTitle(e.target.value)}
                        placeholder="예: 제조 설비 이상음향 탐지 AI 모델 개발 산학협력 프로젝트"
                      />
                    </div>
                    <div>
                      <label className="field-label">필요 주제 및 기업 현안 / 상세 업무 내용 *</label>
                      <textarea
                        className="field-input"
                        required
                        rows={4}
                        value={pTopic}
                        onChange={(e) => setPTopic(e.target.value)}
                        placeholder="해결하고자 하는 기업 문제, 제공 가능한 데이터/멘토링, 기대 산출물 또는 인턴십 수행 업무를 구체적으로 작성해주세요."
                      />
                    </div>

                    {/* Skill chips */}
                    <div>
                      <label className="field-label">요구 AI / SW 기술스택 (선택 또는 직접 추가)</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                        {AI_SKILL_PRESETS.map((sk) => {
                          const on = pSkills.includes(sk);
                          return (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => toggleSkill(sk)}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 999,
                                border: on ? "1px solid var(--accent)" : "1px solid var(--line)",
                                background: on ? "var(--accent)" : "var(--panel)",
                                color: on ? "#fff" : "var(--ink)",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {on ? "✓ " : "+ "}
                              {sk}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ display: "flex", gap: 8, maxWidth: 380 }}>
                        <input
                          className="field-input"
                          value={pCustomSkill}
                          onChange={(e) => setPCustomSkill(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomSkill();
                            }
                          }}
                          placeholder="직접 기술스택 입력 (예: ROS2, Spring)"
                        />
                        <button
                          type="button"
                          className="btn-outline btn-sm"
                          onClick={addCustomSkill}
                          style={{ whiteSpace: "nowrap" }}
                        >
                          <Plus size={14} /> 추가
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: 12,
                      }}
                    >
                      <div>
                        <label className="field-label">필요 인원 *</label>
                        <input
                          className="field-input"
                          required
                          value={pHeadcount}
                          onChange={(e) => setPHeadcount(e.target.value)}
                          placeholder="예: 3~4명 (1팀) 또는 2명"
                        />
                      </div>
                      <div>
                        <label className="field-label">수행 기간 *</label>
                        <input
                          className="field-input"
                          required
                          value={pDuration}
                          onChange={(e) => setPDuration(e.target.value)}
                          placeholder="예: 2027.01 ~ 2027.02 (8주)"
                        />
                      </div>
                      <div>
                        <label className="field-label">수행 방식</label>
                        <select
                          className="field-input"
                          value={pWorkMode}
                          onChange={(e) => setPWorkMode(e.target.value)}
                        >
                          {WORK_MODES.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: 12,
                      }}
                    >
                      <div>
                        <label className="field-label">인건비 지급 여부 *</label>
                        <select
                          className="field-input"
                          value={pCompType}
                          onChange={(e) => setPCompType(e.target.value)}
                        >
                          {PROPOSAL_COMPENSATIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="field-label">인건비 / 지원금 상세 조건</label>
                        <input
                          className="field-input"
                          value={pCompDetail}
                          onChange={(e) => setPCompDetail(e.target.value)}
                          placeholder="예: 월 220만원 / 팀당 개발지원금 300만원 + 식대 지원"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 4: Contact Info */}
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>
                    4. 기업 담당자 연락처 (교육원 내부 검토용 · 외부 비공개)
                  </div>
                  <p style={{ fontSize: 12, color: "var(--sub)", marginBottom: 12 }}>
                    담당자 연락처는 부산대 AI융합교육원 관리자만 열람하며 학생 화면에는 노출되지 않습니다.
                  </p>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: 12,
                    }}
                  >
                    <div>
                      <label className="field-label">담당자 성명 / 직급 *</label>
                      <input
                        className="field-input"
                        required
                        value={pContactName}
                        onChange={(e) => setPContactName(e.target.value)}
                        placeholder="예: 홍길동 AI개발팀장"
                      />
                    </div>
                    <div>
                      <label className="field-label">이메일 *</label>
                      <input
                        type="email"
                        className="field-input"
                        required
                        value={pContactEmail}
                        onChange={(e) => setPContactEmail(e.target.value)}
                        placeholder="name@company.co.kr"
                      />
                    </div>
                    <div>
                      <label className="field-label">연락처 (전화 / 휴대폰) *</label>
                      <input
                        className="field-input"
                        required
                        value={pContactPhone}
                        onChange={(e) => setPContactPhone(e.target.value)}
                        placeholder="051-000-0000 / 010-0000-0000"
                      />
                    </div>
                  </div>
                </div>

                {pError && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "#FEF2F2",
                      color: "#B91C1C",
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 14,
                    }}
                  >
                    {pError}
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="submit"
                    disabled={pBusy}
                    className="btn-fill btn-accent"
                    style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "12px 22px" }}
                  >
                    <Send size={15} />
                    {pBusy ? "제안서 접수 중..." : "인턴십 · 산학협력 프로젝트 제안 접수"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* =================================================================
            TAB 3: VERIFIED AI GRADUATE TALENT POOL (2C)
           ================================================================= */}
        {tab === "talents" && (
          <section>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                background: "var(--panel)",
                border: "1px solid var(--line)",
                borderRadius: "var(--radius)",
                padding: "14px 16px",
                marginBottom: 16,
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {[
                  "전체",
                  "AI부트캠프(첨단산업)",
                  "SW중심대학 AI전공 심화",
                  "산학PBL 기업문제해결 트랙",
                  "생성형AI·LLM 실무과정",
                  "온디바이스AI·임베디드 트랙",
                ].map((prog) => (
                  <button
                    key={prog}
                    type="button"
                    onClick={() => setTProgram(prog)}
                    style={{
                      padding: "7px 11px",
                      borderRadius: 999,
                      border:
                        tProgram === prog ? "1px solid var(--accent)" : "1px solid var(--line)",
                      background: tProgram === prog ? "var(--accent)" : "var(--surface)",
                      color: tProgram === prog ? "#fff" : "var(--ink)",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {prog}
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  minWidth: 230,
                  flex: "0 1 300px",
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: 999,
                  padding: "6px 12px",
                }}
              >
                <Search size={15} color="var(--sub)" />
                <input
                  value={tQuery}
                  onChange={(e) => setTQuery(e.target.value)}
                  placeholder="기술스택, 희망직무, 전공 검색..."
                  style={{
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    width: "100%",
                    fontSize: 13,
                    color: "var(--ink)",
                  }}
                />
              </div>
            </div>

            {/* Shortlist banner */}
            {shortlist.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  background: "rgba(18, 78, 170, 0.08)",
                  border: "1px solid rgba(18, 78, 170, 0.25)",
                  borderRadius: 12,
                  padding: "12px 16px",
                  marginBottom: 16,
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                  <strong style={{ fontSize: 13.5, color: "var(--accent)" }}>
                    추천 희망 후보 ({shortlist.length}명):
                  </strong>
                  {shortlist.map((code) => (
                    <span
                      key={code}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "3px 9px",
                        borderRadius: 999,
                        background: "#fff",
                        border: "1px solid rgba(18, 78, 170, 0.3)",
                        fontSize: 12,
                        fontWeight: 800,
                        color: "var(--accent)",
                      }}
                    >
                      {code}
                      <button
                        type="button"
                        onClick={() => toggleShortlist(code)}
                        style={{ border: "none", background: "none", cursor: "pointer", padding: 0, display: "flex" }}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn-fill btn-accent btn-sm"
                  onClick={() => {
                    setTab("recommend");
                    setRReceipt(null);
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  선택한 인재로 추천 요청하기 <ArrowRight size={14} />
                </button>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(330px, 1fr))",
                gap: 16,
              }}
            >
              {filteredTalents.map((t) => {
                const picked = shortlist.includes(t.codeName);
                return (
                  <article
                    key={t.id}
                    style={{
                      background: "var(--panel)",
                      border: picked ? "2px solid var(--accent)" : "1px solid var(--line)",
                      borderRadius: "var(--radius)",
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 12,
                      boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          marginBottom: 8,
                        }}
                      >
                        <span
                          style={{
                            padding: "3px 9px",
                            borderRadius: 999,
                            background: "rgba(15, 118, 110, 0.1)",
                            color: "#0F766E",
                            fontSize: 11.5,
                            fontWeight: 800,
                          }}
                        >
                          {t.completedProgram}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: "var(--sub)",
                            fontFamily: "monospace",
                          }}
                        >
                          {t.codeName}
                        </span>
                      </div>

                      <h3 style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.4, marginBottom: 6 }}>
                        {t.headline}
                      </h3>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 10,
                          fontSize: 12.5,
                          color: "var(--sub)",
                          marginBottom: 10,
                        }}
                      >
                        <span>🎓 {t.major}</span>
                        <span>💼 {t.desiredRole}</span>
                      </div>

                      <div
                        style={{
                          padding: "10px 12px",
                          borderRadius: 10,
                          background: "var(--surface)",
                          fontSize: 12.5,
                          lineHeight: 1.55,
                          color: "var(--ink)",
                          marginBottom: 10,
                        }}
                      >
                        <div style={{ fontSize: 11, fontWeight: 800, color: "var(--sub)", marginBottom: 3 }}>
                          대표 프로젝트 실적
                        </div>
                        {t.projectSummary}
                      </div>

                      {t.awardOrCert && (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#B45309",
                            marginBottom: 10,
                          }}
                        >
                          <Award size={14} /> {t.awardOrCert}
                        </div>
                      )}

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                        {t.skills.map((sk) => (
                          <span
                            key={sk}
                            style={{
                              padding: "3px 8px",
                              borderRadius: 6,
                              background: "rgba(18, 78, 170, 0.08)",
                              color: "var(--accent)",
                              fontSize: 11.5,
                              fontWeight: 700,
                            }}
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        paddingTop: 12,
                        borderTop: "1px solid var(--line)",
                      }}
                    >
                      <span style={{ fontSize: 12, color: "var(--sub)", fontWeight: 700 }}>
                        <CalendarClock size={13} style={{ display: "inline", marginRight: 4 }} />
                        {t.availableFrom}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleShortlist(t.codeName)}
                        className={picked ? "btn-fill btn-accent btn-sm" : "btn-outline btn-sm"}
                        style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                      >
                        <UserCheck size={14} />
                        {picked ? "추천 후보 담김 ✓" : "추천 후보 담기"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================
            TAB 4: AI TALENT RECOMMENDATION REQUEST FORM (B -> 2B -> 2C)
           ================================================================= */}
        {tab === "recommend" && (
          <section
            style={{
              background: "var(--panel)",
              border: "1px solid var(--line)",
              borderRadius: "var(--radius)",
              padding: "24px 24px",
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.05)",
            }}
          >
            {rReceipt ? (
              <div style={{ textAlign: "center", padding: "36px 16px", maxWidth: 560, margin: "0 auto" }}>
                <CheckCircle2 size={54} color="#059669" style={{ margin: "0 auto 14px" }} />
                <h2 style={{ fontSize: 22, fontWeight: 900, marginBottom: 8 }}>
                  AI 교육 이수생 인재 추천 요청이 접수되었습니다!
                </h2>
                <p style={{ fontSize: 14, color: "var(--sub)", lineHeight: 1.65, marginBottom: 20 }}>
                  접수번호 <strong style={{ color: "var(--accent)" }}>#{rReceipt.receiptId}</strong>
                  로 등록되었습니다. 부산대학교 AI융합교육원 산학·취업지원 담당자가 요청하신 직무와
                  역량에 부합하는 AI 교육 이수생 후보군을 선별하여, 학생 동의 확인 후 포트폴리오 및
                  면접 연계를 안내드립니다.
                </p>
                <div
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    borderRadius: 12,
                    padding: 16,
                    textAlign: "left",
                    fontSize: 13.5,
                    marginBottom: 22,
                  }}
                >
                  <div>
                    <strong>요청 기업:</strong> {rReceipt.companyName}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <strong>희망 직무:</strong> {rReceipt.positionTitle}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <strong>관심 지정 이수생:</strong>{" "}
                    {rReceipt.preferredCount > 0
                      ? `${rReceipt.preferredCount}명 지정`
                      : "교육원 최적 이수생 추천 요청"}
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                  <button
                    type="button"
                    className="btn-fill btn-accent"
                    onClick={() => {
                      setRReceipt(null);
                      setTab("talents");
                    }}
                  >
                    AI 이수생 인재 풀 보기
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => {
                      setRReceipt(null);
                      setRPositionTitle("");
                    }}
                  >
                    추가 추천 요청하기
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitRecommendation}>
                <div style={{ marginBottom: 20 }}>
                  <h2 style={{ fontSize: 20, fontWeight: 900, marginBottom: 6 }}>
                    AI 관련 교육 이수생 맞춤 추천 요청서
                  </h2>
                  <p style={{ fontSize: 13.5, color: "var(--sub)" }}>
                    AI부트캠프·SW중심대학·산학PBL 등 검증된 AI 교육 이수생 중 귀사의 직무·기술스택에
                    적합한 우수 인재를 부산대 AI융합교육원이 직접 추천해 드립니다.
                  </p>
                </div>

                {/* Selected Talent Shortlist Box */}
                <div
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    background: "rgba(18, 78, 170, 0.05)",
                    border: "1px solid rgba(18, 78, 170, 0.2)",
                    marginBottom: 18,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      marginBottom: 8,
                    }}
                  >
                    <strong style={{ fontSize: 13.5, color: "var(--accent)" }}>
                      인재 풀에서 선택한 관심 이수생 ({shortlist.length}명)
                    </strong>
                    <button
                      type="button"
                      className="btn-outline btn-sm"
                      onClick={() => setTab("talents")}
                    >
                      인재 풀에서 추가 선택
                    </button>
                  </div>
                  {shortlist.length === 0 ? (
                    <p style={{ fontSize: 12.5, color: "var(--sub)" }}>
                      특정 후보를 지정하지 않으셔도 아래 직무·역량 조건에 맞춰 교육원이 최적의 AI
                      교육 이수생을 추천해 드립니다.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {shortlist.map((code) => (
                        <span
                          key={code}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            padding: "4px 10px",
                            borderRadius: 999,
                            background: "#fff",
                            border: "1px solid rgba(18, 78, 170, 0.3)",
                            fontSize: 12.5,
                            fontWeight: 800,
                            color: "var(--accent)",
                          }}
                        >
                          {code}
                          <button
                            type="button"
                            onClick={() => toggleShortlist(code)}
                            style={{ border: "none", background: "none", cursor: "pointer", display: "flex" }}
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Company Info */}
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 12 }}>
                    1. 기업 정보
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                      gap: 12,
                    }}
                  >
                    <div>
                      <label className="field-label">기업명 *</label>
                      <input
                        className="field-input"
                        required
                        value={rCompanyName}
                        onChange={(e) => setRCompanyName(e.target.value)}
                        placeholder="예: (주)넥스트AI랩"
                      />
                    </div>
                    <div>
                      <label className="field-label">기업소개 사이트 URL</label>
                      <input
                        className="field-input"
                        value={rWebsite}
                        onChange={(e) => setRWebsite(e.target.value)}
                        placeholder="https://company.co.kr"
                      />
                    </div>
                    <div>
                      <label className="field-label">업종 · 산업 분야</label>
                      <select
                        className="field-input"
                        value={rIndustry}
                        onChange={(e) => setRIndustry(e.target.value)}
                      >
                        {PARTNER_INDUSTRIES.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Talent Conditions */}
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 12 }}>
                    2. 추천 희망 직무 · 인원 · 기간 및 인건비/급여 조건
                  </div>
                  <div style={{ display: "grid", gap: 12 }}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                        gap: 12,
                      }}
                    >
                      <div>
                        <label className="field-label">채용 / 추천 희망 직무 *</label>
                        <input
                          className="field-input"
                          required
                          value={rPositionTitle}
                          onChange={(e) => setRPositionTitle(e.target.value)}
                          placeholder="예: 생성형 AI 서비스 개발 주니어 / 비전 AI 인턴"
                        />
                      </div>
                      <div>
                        <label className="field-label">선호 AI 교육 이수 과정</label>
                        <select
                          className="field-input"
                          value={rTargetProgram}
                          onChange={(e) => setRTargetProgram(e.target.value)}
                        >
                          {AI_PROGRAM_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: 12,
                      }}
                    >
                      <div>
                        <label className="field-label">필요 기술스택 / 역량</label>
                        <input
                          className="field-input"
                          value={rRequiredSkills}
                          onChange={(e) => setRRequiredSkills(e.target.value)}
                          placeholder="예: Python, PyTorch, RAG, FastAPI"
                        />
                      </div>
                      <div>
                        <label className="field-label">추천 희망 인원 *</label>
                        <input
                          className="field-input"
                          required
                          value={rHeadcount}
                          onChange={(e) => setRHeadcount(e.target.value)}
                          placeholder="예: 2명"
                        />
                      </div>
                      <div>
                        <label className="field-label">근무 / 인턴 기간 및 형태 *</label>
                        <input
                          className="field-input"
                          required
                          value={rDuration}
                          onChange={(e) => setRDuration(e.target.value)}
                          placeholder="예: 6개월 전환형 인턴 / 정규직 신입"
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                        gap: 12,
                      }}
                    >
                      <div>
                        <label className="field-label">인건비 / 급여 지급 여부 *</label>
                        <select
                          className="field-input"
                          value={rCompType}
                          onChange={(e) => setRCompType(e.target.value)}
                        >
                          {TALENT_COMPENSATIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="field-label">급여 / 인건비 및 복리후생 상세</label>
                        <input
                          className="field-input"
                          value={rCompDetail}
                          onChange={(e) => setRCompDetail(e.target.value)}
                          placeholder="예: 월 240만원 / 정규직 전환 시 연 4,200만원~"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="field-label">세부 직무 소개 및 우대사항</label>
                      <textarea
                        className="field-input"
                        rows={4}
                        value={rJobDesc}
                        onChange={(e) => setRJobDesc(e.target.value)}
                        placeholder="합류 시 수행할 AI 프로젝트, 팀 구성, 우대 역량 등을 자유롭게 작성해주세요."
                      />
                    </div>
                  </div>
                </div>

                {/* Contact Info */}
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: "var(--surface)",
                    border: "1px solid var(--line)",
                    marginBottom: 18,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 12 }}>
                    3. 기업 담당자 연락처
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: 12,
                    }}
                  >
                    <div>
                      <label className="field-label">담당자 성명 / 직급 *</label>
                      <input
                        className="field-input"
                        required
                        value={rContactName}
                        onChange={(e) => setRContactName(e.target.value)}
                        placeholder="예: 김민지 인사팀 매니저"
                      />
                    </div>
                    <div>
                      <label className="field-label">이메일 *</label>
                      <input
                        type="email"
                        className="field-input"
                        required
                        value={rContactEmail}
                        onChange={(e) => setRContactEmail(e.target.value)}
                        placeholder="hr@company.co.kr"
                      />
                    </div>
                    <div>
                      <label className="field-label">연락처 *</label>
                      <input
                        className="field-input"
                        required
                        value={rContactPhone}
                        onChange={(e) => setRContactPhone(e.target.value)}
                        placeholder="051-000-0000 / 010-0000-0000"
                      />
                    </div>
                  </div>
                </div>

                {rError && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "#FEF2F2",
                      color: "#B91C1C",
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 14,
                    }}
                  >
                    {rError}
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    disabled={rBusy}
                    className="btn-fill btn-accent"
                    style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "12px 22px" }}
                  >
                    <Send size={15} />
                    {rBusy ? "추천 요청 접수 중..." : "AI 교육 이수생 추천 요청 접수"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>

      {/* Proposal Detail Modal */}
      {detailProposal && (
        <div
          className="modal-backdrop"
          onClick={() => setDetailProposal(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(11, 28, 57, 0.56)",
            zIndex: 80,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--panel)",
              borderRadius: "var(--radius)",
              maxWidth: 640,
              width: "100%",
              maxHeight: "88vh",
              overflowY: "auto",
              padding: 24,
              boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
              <div>
                <span
                  style={{
                    display: "inline-block",
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "rgba(18, 78, 170, 0.1)",
                    color: "var(--accent)",
                    fontSize: 12,
                    fontWeight: 800,
                    marginBottom: 8,
                  }}
                >
                  {PROPOSAL_TYPE_LABELS[detailProposal.proposalType]} · {detailProposal.industry}
                </span>
                <h3 style={{ fontSize: 20, fontWeight: 900, lineHeight: 1.35 }}>
                  {detailProposal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailProposal(null)}
                style={{
                  border: "1px solid var(--line)",
                  background: "var(--surface)",
                  borderRadius: 8,
                  width: 34,
                  height: 34,
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "12px 14px",
                borderRadius: 10,
                background: "var(--surface)",
                marginBottom: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800 }}>
                <Building2 size={16} color="var(--accent)" />
                <span>{detailProposal.companyName}</span>
                <span style={{ fontSize: 12.5, fontWeight: 500, color: "var(--sub)" }}>
                  ({detailProposal.companySize})
                </span>
              </div>
              {detailProposal.companyWebsite && (
                <a
                  href={detailProposal.companyWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline btn-sm"
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Globe size={13} /> 기업소개 사이트 열기 <ExternalLink size={12} />
                </a>
              )}
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--sub)", marginBottom: 6 }}>
                과제 주제 및 수행 내용
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.7, color: "var(--ink)", whiteSpace: "pre-wrap" }}>
                {detailProposal.topicSummary}
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div style={{ padding: 12, borderRadius: 10, background: "var(--surface)" }}>
                <div style={{ fontSize: 11.5, color: "var(--sub)" }}>필요 인원</div>
                <strong style={{ fontSize: 14 }}>{detailProposal.headcount}</strong>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: "var(--surface)" }}>
                <div style={{ fontSize: 11.5, color: "var(--sub)" }}>수행 기간</div>
                <strong style={{ fontSize: 14 }}>{detailProposal.duration}</strong>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: "var(--surface)" }}>
                <div style={{ fontSize: 11.5, color: "var(--sub)" }}>수행 방식</div>
                <strong style={{ fontSize: 14 }}>{detailProposal.workMode}</strong>
              </div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: "rgba(217, 119, 6, 0.08)",
                border: "1px solid rgba(217, 119, 6, 0.22)",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "#92400E", marginBottom: 4 }}>
                인건비 · 지원 조건
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#78350F" }}>
                {detailProposal.compensationType}
              </div>
              {detailProposal.compensationDetail && (
                <div style={{ fontSize: 13, color: "#78350F", marginTop: 4 }}>
                  {detailProposal.compensationDetail}
                </div>
              )}
            </div>

            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--sub)", marginBottom: 6 }}>
                요구 AI / SW 기술스택
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {detailProposal.requiredSkills.map((sk) => (
                  <span
                    key={sk}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      background: "rgba(18, 78, 170, 0.08)",
                      color: "var(--accent)",
                      fontSize: 12.5,
                      fontWeight: 700,
                    }}
                  >
                    #{sk}
                  </span>
                ))}
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 10,
                background: "rgba(15, 118, 110, 0.07)",
                fontSize: 12.5,
                color: "#0F766E",
                marginBottom: 18,
                lineHeight: 1.55,
              }}
            >
              <strong>참여 안내 (B2B2C 매칭):</strong> 본 과제는 부산대 AI융합교육원 승인 완료
              과제입니다. <strong>[학생 참여관심]</strong>을 눌러 두시면 산학협력 모집 공고 및
              오리엔테이션 매칭 시 우선 안내되며, 문의는 교육원 산학협력 담당(051-510-3738)으로
              연락 바랍니다.
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <button
                type="button"
                onClick={() => toggleProposalInterest(detailProposal)}
                className="btn-fill btn-accent"
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Heart
                  size={15}
                  fill={interestedIds.has(detailProposal.id) ? "#fff" : "none"}
                />
                {interestedIds.has(detailProposal.id)
                  ? `참여관심 등록됨 (${detailProposal.interestCount})`
                  : `학생 참여관심 표시 (${detailProposal.interestCount})`}
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => setDetailProposal(null)}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .field-label {
          display: block;
          font-size: 12.5px;
          font-weight: 700;
          color: var(--ink);
          margin-bottom: 5px;
        }
        .field-input {
          width: 100%;
          padding: 9px 12px;
          border-radius: 10px;
          border: 1px solid var(--line);
          background: var(--panel);
          color: var(--ink);
          font-size: 13.5px;
          outline: none;
        }
        .field-input:focus {
          border-color: var(--accent);
          box-shadow: 0 0 0 3px rgba(18, 78, 170, 0.12);
        }
      `}</style>
    </div>
  );
}
