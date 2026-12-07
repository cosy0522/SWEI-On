"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  Bookmark,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  ExternalLink,
  FolderKanban,
  Handshake,
  Info,
  LayoutGrid,
  Menu,
  MessageSquare,
  Monitor,
  PlayCircle,
  Search,
  Server,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  X,
  Youtube,
} from "lucide-react";
import {
  AI_TRACKS,
  PNU_COLLEGES,
  PROGRAM_TYPES,
  SUBCATEGORIES,
  fontFamilyCss,
  type BoardType,
} from "@/lib/cms-types";
import {
  compareEndDate,
  daysLeft,
  formatDdayBadge,
  isNoticeActive,
  matchNotice,
  type PublicNotice,
  type StudentProfile,
} from "@/lib/matching";
import type { BootstrapPayload } from "@/lib/public-data";
import { BrandLogo } from "./BrandLogo";
import { NoticeCard } from "./NoticeCard";
import { NoticeDetailModal } from "./NoticeDetailModal";
import { CalendarPanel } from "./CalendarPanel";
import { CommunityPanel } from "./CommunityPanel";
import { AboutPanel, FeedbackModal, ProgramsPanel } from "./ProgramsAndAbout";
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";

const PROFILE_KEY = "swei-on-profile";
const SAVED_KEY = "swei-on-saved";
const INTEREST_KEY = "swei-on-interest";

function QuickIcon({ name }: { name: string }) {
  switch (name) {
    case "folder":
      return <FolderKanban size={19} />;
    case "server":
      return <Server size={19} />;
    case "sparkles":
      return <Sparkles size={19} />;
    case "award":
      return <Award size={19} />;
    case "code":
      return <Code2 size={19} />;
    case "calendar":
      return <Calendar size={19} />;
    case "youtube":
      return <Youtube size={19} />;
    default:
      return <PlayCircle size={19} />;
  }
}

function NoticeRailSection({
  title,
  subtitle,
  items,
  alt,
  savedIds,
  interestedIds,
  onSelect,
  onToggleSave,
  onToggleInterest,
  onSeeAll,
}: {
  title: string;
  subtitle: string;
  items: { notice: PublicNotice; why?: string }[];
  alt?: boolean;
  savedIds: Set<string>;
  interestedIds: Set<string>;
  onSelect: (n: PublicNotice) => void;
  onToggleSave: (n: PublicNotice) => void;
  onToggleInterest: (n: PublicNotice) => void;
  onSeeAll: () => void;
}) {
  const railRef = useRef<HTMLUListElement>(null);
  if (items.length === 0) return null;

  const scrollRail = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(320, el.clientWidth * 0.72), behavior: "smooth" });
  };

  return (
    <section className={`rail-band ${alt ? "alt" : ""}`}>
      <div className="wrap">
        <div className="sec-head">
          <div className="sec-title-bar">
            <h2>{title}</h2>
            <span>{subtitle}</span>
          </div>
          <div className="sec-actions">
            <button
              type="button"
              className="rail-arrow"
              aria-label="이전 목록"
              onClick={() => scrollRail(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className="rail-arrow"
              aria-label="다음 목록"
              onClick={() => scrollRail(1)}
            >
              <ChevronRight size={17} />
            </button>
            <button type="button" className="btn-outline btn-sm" onClick={onSeeAll}>
              전체 보기
            </button>
          </div>
        </div>
        <ul className="rail-list" ref={railRef}>
          {items.map(({ notice, why }) => (
            <li key={notice.id}>
              <NoticeCard
                notice={notice}
                whyText={why}
                isSaved={savedIds.has(notice.id)}
                isInterested={interestedIds.has(notice.id)}
                onSelect={onSelect}
                onToggleSave={onToggleSave}
                onToggleInterest={onToggleInterest}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PublicApp({
  initialData,
  previewViewportBar = false,
}: {
  initialData: BootstrapPayload;
  previewViewportBar?: boolean;
}) {
  const [data, setData] = useState<BootstrapPayload>(initialData);
  const [activeTab, setActiveTab] = useState<string>("mine");
  const [communityInitBoard, setCommunityInitBoard] = useState<BoardType>("NOTICE");
  const [selectedNotice, setSelectedNotice] = useState<PublicNotice | null>(null);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [feedbackState, setFeedbackState] = useState<{ open: boolean; noticeTitle?: string }>({
    open: false,
  });
  const [viewportMode, setViewportMode] = useState<"desktop" | "tablet" | "mobile">("desktop");

  // Fit Profile State
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(true);
  const [mobileFitExpanded, setMobileFitExpanded] = useState(false);
  const [formCourse, setFormCourse] = useState("학부");
  const [formCollege, setFormCollege] = useState("");
  const [formDept, setFormDept] = useState("");
  const [formGrade, setFormGrade] = useState("");
  const [formTracks, setFormTracks] = useState<string[]>([]);

  // Saved & Interested
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [interestedIds, setInterestedIds] = useState<Set<string>>(new Set());

  // All Tab Filters
  const [searchQ, setSearchQ] = useState("");
  const [sortBy, setSortBy] = useState<"end" | "new" | "popular">("end");
  const [progFilter, setProgFilter] = useState<string>("전체");
  const [subFilter, setSubFilter] = useState<string>("");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [dueLimit, setDueLimit] = useState<string>("");
  const [originFilter, setOriginFilter] = useState<string>("전체");

  const { config } = data;
  const { theme } = config;

  // Apply CMS CSS variables dynamically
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

  // Restore profile / saved / interested from localStorage & sync URL hash
  useEffect(() => {
    try {
      const pRaw = localStorage.getItem(PROFILE_KEY);
      if (pRaw) {
        const p = JSON.parse(pRaw) as StudentProfile;
        if (p && p.college) {
          setProfile(p);
          setEditingProfile(false);
          setFormCourse(p.course || "학부");
          setFormCollege(p.college || "");
          setFormDept(p.dept || "");
          setFormGrade(p.grade || "");
          setFormTracks(Array.isArray(p.tracks) ? p.tracks : []);
        }
      }
      const sRaw = localStorage.getItem(SAVED_KEY);
      if (sRaw) setSavedIds(new Set(JSON.parse(sRaw)));
      const iRaw = localStorage.getItem(INTEREST_KEY);
      if (iRaw) setInterestedIds(new Set(JSON.parse(iRaw)));
    } catch {
      // ignore
    }

    const syncHash = () => {
      const h = window.location.hash.replace(/^#/, "");
      if (!h) return;
      if (h.startsWith("notice-")) {
        const id = h.slice(7);
        const found = data.notices.find((n) => n.id === id);
        if (found) setSelectedNotice(found);
        return;
      }
      if (["mine", "all", "calendar", "programs", "community", "saved", "about"].includes(h)) {
        setActiveTab(h);
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [data.notices]);

  async function refreshBootstrap() {
    try {
      const res = await fetch(
        `/api/public/bootstrap${data.previewMode ? "?preview=1" : ""}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const next = (await res.json()) as BootstrapPayload;
        setData(next);
      }
    } catch {
      // ignore
    }
  }

  function navigateTab(target: string) {
    if (/^https?:\/\//.test(target)) {
      window.open(target, "_blank", "noopener,noreferrer");
      return;
    }
    const clean = target.replace(/^#/, "");
    setActiveTab(clean);
    setMoreSheetOpen(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${clean}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const next: StudentProfile = {
      course: formCourse,
      college: formCollege || "전체",
      dept: formDept,
      grade: formCourse === "학부" ? formGrade : "",
      tracks: formTracks,
    };
    setProfile(next);
    setEditingProfile(false);
    setMobileFitExpanded(false);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function toggleSaveNotice(n: PublicNotice) {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(n.id)) next.delete(n.id);
      else next.add(n.id);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function toggleInterestNotice(n: PublicNotice) {
    const already = interestedIds.has(n.id);
    const delta = already ? -1 : 1;
    setInterestedIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(n.id);
      else next.add(n.id);
      try {
        localStorage.setItem(INTEREST_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
    setData((prev) => ({
      ...prev,
      notices: prev.notices.map((item) =>
        item.id === n.id
          ? { ...item, interestCount: Math.max(0, item.interestCount + delta) }
          : item
      ),
    }));
    fetch(`/api/public/notices/${n.id}/engage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "interest", delta }),
    }).catch(() => {});
  }

  function handleSelectNotice(n: PublicNotice) {
    setSelectedNotice(n);
    fetch(`/api/public/notices/${n.id}/engage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "view" }),
    }).catch(() => {});
  }

  const visibleMenus = useMemo(
    () => [...config.menus].filter((m) => m.visible).sort((a, b) => a.order - b.order),
    [config.menus]
  );

  const visibleSections = useMemo(
    () => [...config.sections].filter((s) => s.visible).sort((a, b) => a.order - b.order),
    [config.sections]
  );

  const activeNotices = useMemo(() => data.notices.filter(isNoticeActive), [data.notices]);

  const matchedResults = useMemo(() => {
    if (!profile) {
      return activeNotices
        .slice()
        .sort(compareEndDate)
        .map((notice) => ({ notice, score: 0, why: undefined as string | undefined }));
    }
    return activeNotices
      .map((notice) => {
        const m = matchNotice(notice, profile);
        if (!m) return null;
        return { notice, score: m.score, why: m.why.join(" · ") };
      })
      .filter((x): x is { notice: PublicNotice; score: number; why: string } => Boolean(x))
      .sort((a, b) => b.score - a.score || compareEndDate(a.notice, b.notice));
  }, [activeNotices, profile]);

  const stats = useMemo(() => {
    const todayCnt = matchedResults.filter((x) => daysLeft(x.notice.endDate) === 0).length;
    const weekCnt = matchedResults.filter((x) => {
      const d = daysLeft(x.notice.endDate);
      return d !== null && d >= 0 && d <= 7;
    }).length;
    const fitCnt = matchedResults.filter((x) => x.score >= 2).length;
    return { total: matchedResults.length, fit: fitCnt, today: todayCnt, week: weekCnt };
  }, [matchedResults]);

  const popularNotices = useMemo(
    () =>
      activeNotices
        .slice()
        .sort(
          (a, b) =>
            b.interestCount * 3 + b.viewCount - (a.interestCount * 3 + a.viewCount)
        )
        .slice(0, 10)
        .map((notice) => ({ notice })),
    [activeNotices]
  );

  const soonNotices = useMemo(
    () =>
      activeNotices
        .filter((n) => {
          const d = daysLeft(n.endDate);
          return d !== null && d >= 0 && d <= 7;
        })
        .sort(compareEndDate)
        .slice(0, 10)
        .map((notice) => ({ notice })),
    [activeNotices]
  );

  const bootcampNotices = useMemo(
    () =>
      activeNotices
        .filter(
          (n) =>
            n.programType === "AI부트캠프" ||
            n.subcategory === "교육·부트캠프" ||
            n.subcategory === "특강·세미나"
        )
        .sort(compareEndDate)
        .slice(0, 10)
        .map((notice) => ({ notice })),
    [activeNotices]
  );

  const careerNotices = useMemo(
    () =>
      activeNotices
        .filter((n) =>
          ["취업·인턴십", "공모전·해커톤", "창업·사업화"].includes(n.subcategory)
        )
        .sort(compareEndDate)
        .slice(0, 10)
        .map((notice) => ({ notice })),
    [activeNotices]
  );

  const filteredAllNotices = useMemo(() => {
    const terms = searchQ.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return activeNotices
      .filter((n) => {
        if (progFilter !== "전체" && n.programType !== progFilter) return false;
        if (originFilter !== "전체" && n.origin !== originFilter) return false;
        if (subFilter && n.subcategory !== subFilter) return false;
        if (dueLimit) {
          const d = daysLeft(n.endDate);
          if (d === null || d < 0 || d > Number(dueLimit)) return false;
        }
        if (terms.length > 0) {
          const hay = [
            n.title,
            n.org,
            n.target,
            n.benefit,
            n.subcategory,
            n.programType,
            ...n.trackTags,
          ]
            .join(" ")
            .toLowerCase();
          if (!terms.every((t) => hay.includes(t))) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "new") return b.postedOn.localeCompare(a.postedOn);
        if (sortBy === "popular") {
          return b.interestCount * 3 + b.viewCount - (a.interestCount * 3 + a.viewCount);
        }
        return compareEndDate(a, b);
      });
  }, [activeNotices, progFilter, originFilter, subFilter, dueLimit, searchQ, sortBy]);

  const savedNotices = useMemo(
    () => data.notices.filter((n) => savedIds.has(n.id)),
    [data.notices, savedIds]
  );

  const selectedCollegeDepts = useMemo(
    () => PNU_COLLEGES.find((c) => c.name === formCollege)?.depts || [],
    [formCollege]
  );

  const relatedForModal = useMemo(() => {
    if (!selectedNotice) return [];
    return activeNotices
      .filter((n) => n.id !== selectedNotice.id)
      .sort((a, b) => {
        const scA =
          (a.subcategory === selectedNotice.subcategory ? 3 : 0) +
          (a.programType === selectedNotice.programType ? 2 : 0);
        const scB =
          (b.subcategory === selectedNotice.subcategory ? 3 : 0) +
          (b.programType === selectedNotice.programType ? 2 : 0);
        return scB - scA || compareEndDate(a, b);
      })
      .slice(0, 4);
  }, [selectedNotice, activeNotices]);

  const heroBanner = data.banners.find((b) => b.placement === "HERO_PROMO") || data.banners[0];
  const newsPosts = data.communityPosts.filter((p) => p.boardType === "PRESS").slice(0, 3);
  const galleryPosts = data.communityPosts.filter((p) => p.boardType === "GALLERY").slice(0, 3);

  const previewFrameStyle: React.CSSProperties =
    previewViewportBar && viewportMode !== "desktop"
      ? {
          maxWidth: viewportMode === "mobile" ? 390 : 780,
          margin: "18px auto",
          borderRadius: 16,
          overflow: "hidden",
          boxShadow: "0 18px 50px rgba(15, 31, 58, 0.25)",
          border: "6px solid #1e293b",
          background: "var(--bg)",
        }
      : {};

  return (
    <div>
      {previewViewportBar ? (
        <div className="preview-top-bar">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                background: "#f59e0b",
                color: "#0f172a",
                padding: "2px 8px",
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 800,
              }}
            >
              PREVIEW MODE (초안 미리보기)
            </span>
            <span>
              현재 상태: <b>{data.draftStatus}</b> · 게시 버전 v{data.configVersion}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              className="btn-outline btn-sm"
              style={{
                color: "#fff",
                borderColor: viewportMode === "desktop" ? "#f59e0b" : "rgba(255,255,255,0.28)",
              }}
              onClick={() => setViewportMode("desktop")}
            >
              <Monitor size={14} /> PC
            </button>
            <button
              type="button"
              className="btn-outline btn-sm"
              style={{
                color: "#fff",
                borderColor: viewportMode === "tablet" ? "#f59e0b" : "rgba(255,255,255,0.28)",
              }}
              onClick={() => setViewportMode("tablet")}
            >
              <Tablet size={14} /> 태블릿
            </button>
            <button
              type="button"
              className="btn-outline btn-sm"
              style={{
                color: "#fff",
                borderColor: viewportMode === "mobile" ? "#f59e0b" : "rgba(255,255,255,0.28)",
              }}
              onClick={() => setViewportMode("mobile")}
            >
              <Smartphone size={14} /> 모바일
            </button>
            <Link
              href="/admin"
              className="btn-fill btn-sm"
              style={{ background: "#fff", color: "#0f172a", borderColor: "#fff" }}
            >
              관리자 대시보드로 돌아가기
            </Link>
          </div>
        </div>
      ) : null}

      <div style={previewFrameStyle}>
        <a className="skip-link" href="#main-content">
          본문으로 건너뛰기
        </a>

        {/* Sticky Responsive Header */}
        <header className="site-header">
          <div className="wrap header-bar">
            <BrandLogo theme={theme} onClick={() => navigateTab("mine")} />

            <nav className="nav-tabs-wrap" aria-label="주요 메뉴">
              <div className="nav-tabs" role="tablist">
                {visibleMenus.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    className="nav-tab"
                    aria-selected={activeTab === m.target}
                    onClick={() => navigateTab(m.target)}
                  >
                    <span>{m.label}</span>
                    {m.badge ? <span className="nav-badge">{m.badge}</span> : null}
                    {m.target === "saved" && savedIds.size > 0 ? (
                      <span className="nav-count-badge">{savedIds.size}</span>
                    ) : null}
                  </button>
                ))}
              </div>
            </nav>

            <div className="header-right">
              <Link
                href="/partners"
                className="header-pill-btn"
                title="B2B2C 기업 인턴십·산학프로젝트 제안 및 AI 이수생 인재추천"
              >
                <Handshake size={14} color="var(--accent)" />
                <span className="hide-xs">산학·인재 B2B2C</span>
              </Link>
              <Link
                href="/kms"
                className="header-pill-btn"
                title="검색 지식정보제공(KMS) · 보고서 작성 페이지로 이동"
              >
                <BookOpen size={14} color="var(--accent)" />
                <span className="hide-xs">지식검색 KMS</span>
              </Link>
              <button
                type="button"
                className="header-pill-btn"
                onClick={() => setAnalyticsOpen(true)}
                title="통계 분석 · 워드클라우드 열기"
              >
                <BarChart3 size={14} color="var(--accent)" />
                <span className="hide-xs">통계 분석</span>
              </button>
              <button
                type="button"
                className="header-pill-btn"
                onClick={() => {
                  setEditingProfile(true);
                  setMobileFitExpanded(true);
                  navigateTab("mine");
                }}
              >
                <SlidersHorizontal size={14} />
                <span>
                  {profile
                    ? `${profile.dept || profile.college}`
                    : "내 맞춤"}
                </span>
              </button>
              <Link href="/admin" className="header-pill-btn header-admin-btn">
                <Settings size={14} />
                <span className="hide-xs">관리자 CMS</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Main Panel Area */}
        <main id="main-content" tabIndex={-1}>
          {/* ==================== TAB 1: MINE (HOME) ==================== */}
          {activeTab === "mine" ? (
            <div>
              {visibleSections.map((sec, sIdx) => {
                if (sec.type === "fit_hero") {
                  const collapsedOnMobile = !profile && !mobileFitExpanded;
                  return (
                    <section className="fit-sec" key={sec.id}>
                      <div className="wrap">
                        <div
                          className={`fit-panel dark-surface ${
                            collapsedOnMobile ? "mobile-collapsed" : ""
                          }`}
                        >
                          {/* Smartphone compact banner on first visit */}
                          {!profile ? (
                            <div className="mobile-fit-cta">
                              <div>
                                <div style={{ fontSize: 15, fontWeight: 800 }}>
                                  내게 맞는 AI·SW 공고만 골라보기
                                </div>
                                <div style={{ fontSize: 12.5, color: "var(--dark-sub)" }}>
                                  단과대·학년·트랙 선택 (5초)
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn-fill btn-sm"
                                onClick={() => setMobileFitExpanded(true)}
                              >
                                맞춤 설정
                              </button>
                            </div>
                          ) : null}

                          {editingProfile || !profile ? (
                            <div className="fit-form-body">
                              <span className="fit-eyebrow">
                                <Sparkles size={14} />
                                {theme.slogan}
                              </span>
                              <h1 className="fit-title">{sec.title}</h1>
                              <p className="fit-sub">{sec.subtitle}</p>

                              <form onSubmit={handleSaveProfile}>
                                <div className="fit-form-grid">
                                  <div className="fit-field">
                                    <label>과정 · 구분</label>
                                    <div className="fit-seg">
                                      {["학부", "대학원", "일반·지역"].map((c) => (
                                        <button
                                          key={c}
                                          type="button"
                                          className={formCourse === c ? "active" : ""}
                                          onClick={() => setFormCourse(c)}
                                        >
                                          {c}
                                        </button>
                                      ))}
                                    </div>
                                  </div>

                                  <div className="fit-field">
                                    <label htmlFor="fit-college">단과대학</label>
                                    <select
                                      id="fit-college"
                                      className="fit-select"
                                      value={formCollege}
                                      onChange={(e) => {
                                        setFormCollege(e.target.value);
                                        setFormDept("");
                                      }}
                                    >
                                      <option value="">전체 단과대학</option>
                                      {PNU_COLLEGES.map((c) => (
                                        <option key={c.name} value={c.name}>
                                          {c.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="fit-field">
                                    <label htmlFor="fit-dept">학과 · 전공</label>
                                    <select
                                      id="fit-dept"
                                      className="fit-select"
                                      value={formDept}
                                      disabled={selectedCollegeDepts.length === 0}
                                      onChange={(e) => setFormDept(e.target.value)}
                                    >
                                      <option value="">학과 선택 안 함</option>
                                      {selectedCollegeDepts.map((d) => (
                                        <option key={d} value={d}>
                                          {d}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="fit-field">
                                    <label htmlFor="fit-grade">학년</label>
                                    <select
                                      id="fit-grade"
                                      className="fit-select"
                                      value={formGrade}
                                      disabled={formCourse !== "학부"}
                                      onChange={(e) => setFormGrade(e.target.value)}
                                    >
                                      <option value="">전체 학년</option>
                                      {[1, 2, 3, 4].map((g) => (
                                        <option key={g} value={String(g)}>
                                          {g}학년
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <button type="submit" className="btn-fill" style={{ height: 46 }}>
                                    공고 찾기
                                  </button>
                                </div>

                                <div className="fit-tracks-wrap">
                                  <div className="fit-tracks-label">
                                    관심 AI·SW 트랙 (복수 선택 시 우선 추천)
                                  </div>
                                  <div className="fit-tracks">
                                    {AI_TRACKS.map((t) => {
                                      const on = formTracks.includes(t);
                                      return (
                                        <button
                                          key={t}
                                          type="button"
                                          className={`fit-track-chip ${on ? "active" : ""}`}
                                          onClick={() =>
                                            setFormTracks((prev) =>
                                              prev.includes(t)
                                                ? prev.filter((x) => x !== t)
                                                : [...prev, t]
                                            )
                                          }
                                        >
                                          {t}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </form>
                            </div>
                          ) : (
                            <div className="fit-summary-grid">
                              <div>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                                  <div>
                                    <span className="fit-eyebrow">내 맞춤 설정 적용 중</span>
                                    <h1 className="fit-title" style={{ fontSize: 22 }}>
                                      {[
                                        profile.course,
                                        profile.college,
                                        profile.dept,
                                        profile.grade ? `${profile.grade}학년` : "",
                                      ]
                                        .filter(Boolean)
                                        .join(" · ")}
                                    </h1>
                                    {profile.tracks.length > 0 ? (
                                      <p className="fit-sub" style={{ margin: "4px 0 0" }}>
                                        관심 트랙: {profile.tracks.join(", ")}
                                      </p>
                                    ) : null}
                                  </div>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => setEditingProfile(true)}
                                  >
                                    수정
                                  </button>
                                </div>

                                <div className="fit-stats-row">
                                  <div className="fit-stat-box">
                                    <span className="fit-stat-num">
                                      {stats.total}
                                      <small>건</small>
                                    </span>
                                    <span className="fit-stat-label">지원 가능</span>
                                  </div>
                                  <div className="fit-stat-box">
                                    <span className="fit-stat-num">
                                      {stats.fit}
                                      <small>건</small>
                                    </span>
                                    <span className="fit-stat-label">내 트랙·소속 맞춤</span>
                                  </div>
                                  <div className="fit-stat-box">
                                    <span className="fit-stat-num" style={{ color: "var(--spark)" }}>
                                      {stats.today}
                                      <small>건</small>
                                    </span>
                                    <span className="fit-stat-label">오늘 마감</span>
                                  </div>
                                  <div className="fit-stat-box">
                                    <span className="fit-stat-num">
                                      {stats.week}
                                      <small>건</small>
                                    </span>
                                    <span className="fit-stat-label">7일 이내 마감</span>
                                  </div>
                                </div>

                                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => navigateTab("all")}
                                  >
                                    전체 공고 보기
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => navigateTab("calendar")}
                                  >
                                    마감 달력 보기
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => navigateTab("saved")}
                                  >
                                    저장한 공고 {savedIds.size}건
                                  </button>
                                </div>
                              </div>

                              {/* TOP3 Recommended Card */}
                              <div className="fit-top3-card">
                                <div className="top3-head">
                                  <h3>TOP3 추천 프로그램</h3>
                                  <span>내게 맞는 순</span>
                                </div>
                                <ol className="top3-list">
                                  {matchedResults.slice(0, 3).map(({ notice }, idx) => {
                                    const b = formatDdayBadge(notice.endDate);
                                    return (
                                      <li key={notice.id}>
                                        <button
                                          type="button"
                                          className="top3-btn"
                                          onClick={() => handleSelectNotice(notice)}
                                        >
                                          <span className="top3-rank">{idx + 1}</span>
                                          <span style={{ minWidth: 0, flex: 1 }}>
                                            <span className="top3-title">{notice.title}</span>
                                            <span className="top3-meta">
                                              <b style={{ color: b.tone === "soon" ? "var(--signal)" : "var(--accent)" }}>
                                                {b.label}
                                              </b>
                                              <span>· {notice.org}</span>
                                            </span>
                                          </span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ol>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </section>
                  );
                }

                if (sec.type === "promo_banner" && heroBanner) {
                  return (
                    <section key={sec.id} className="wrap">
                      <aside className="promo-banner" aria-label={heroBanner.title}>
                        <div className="promo-copy">
                          {heroBanner.eyebrow ? (
                            <span className="promo-eyebrow">{heroBanner.eyebrow}</span>
                          ) : null}
                          <h3>{heroBanner.title}</h3>
                          <p>{heroBanner.subtitle}</p>
                          <button
                            type="button"
                            className="btn-fill btn-accent"
                            style={{ marginTop: 6, borderRadius: 999 }}
                            onClick={() => navigateTab(heroBanner.ctaLink)}
                          >
                            {heroBanner.ctaText}
                          </button>
                        </div>
                        <div className="promo-visual" aria-hidden="true">
                          {heroBanner.imageUrl ? (
                            <img src={heroBanner.imageUrl} alt="" />
                          ) : (
                            <div className="promo-cards-deco">
                              <div className="promo-mini-card" style={{ transform: "rotate(-6deg)" }}>
                                <i />
                                <i className="short" />
                                <span>AI4AX</span>
                              </div>
                              <div className="promo-mini-card" style={{ transform: "translateY(-6px)" }}>
                                <i />
                                <i className="short" />
                                <span className="hot">D-2</span>
                              </div>
                              <div className="promo-mini-card" style={{ transform: "rotate(6deg)" }}>
                                <i />
                                <i className="short" />
                                <span>TOP3</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </aside>
                    </section>
                  );
                }

                if (sec.type === "quick_menu") {
                  return (
                    <section key={sec.id} className="quick-sec">
                      <div className="wrap">
                        <div className="sec-head" style={{ marginBottom: 12 }}>
                          <div className="sec-title-bar">
                            <h2>{sec.title}</h2>
                            <span>{sec.subtitle}</span>
                          </div>
                        </div>
                        <div className="quick-grid">
                          {config.quickMenus.map((q) =>
                            q.url.startsWith("#") ? (
                              <button
                                key={q.id}
                                type="button"
                                className="quick-item"
                                onClick={() => navigateTab(q.url)}
                              >
                                <span className="quick-icon">
                                  <QuickIcon name={q.icon} />
                                </span>
                                <span className="quick-title">{q.title}</span>
                                <span className="quick-desc">{q.desc}</span>
                              </button>
                            ) : (
                              <a
                                key={q.id}
                                href={q.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="quick-item"
                              >
                                <span className="quick-icon">
                                  <QuickIcon name={q.icon} />
                                </span>
                                <span className="quick-title">{q.title}</span>
                                <span className="quick-desc">{q.desc}</span>
                              </a>
                            )
                          )}
                        </div>
                      </div>
                    </section>
                  );
                }

                if (sec.type === "popular_rail") {
                  return (
                    <NoticeRailSection
                      key={sec.id}
                      title={sec.title}
                      subtitle={sec.subtitle}
                      items={popularNotices}
                      alt={sIdx % 2 === 1}
                      savedIds={savedIds}
                      interestedIds={interestedIds}
                      onSelect={handleSelectNotice}
                      onToggleSave={toggleSaveNotice}
                      onToggleInterest={toggleInterestNotice}
                      onSeeAll={() => {
                        setSortBy("popular");
                        navigateTab("all");
                      }}
                    />
                  );
                }

                if (sec.type === "recommended_rail") {
                  return (
                    <NoticeRailSection
                      key={sec.id}
                      title={sec.title}
                      subtitle={
                        profile
                          ? `${matchedResults.length}건 · ${sec.subtitle}`
                          : "맞춤 설정을 선택하면 소속별 우선 추천이 활성화돼요"
                      }
                      items={matchedResults.slice(0, 10)}
                      alt={sIdx % 2 === 1}
                      savedIds={savedIds}
                      interestedIds={interestedIds}
                      onSelect={handleSelectNotice}
                      onToggleSave={toggleSaveNotice}
                      onToggleInterest={toggleInterestNotice}
                      onSeeAll={() => navigateTab("all")}
                    />
                  );
                }

                if (sec.type === "soon_rail") {
                  return (
                    <NoticeRailSection
                      key={sec.id}
                      title={sec.title}
                      subtitle={`${soonNotices.length}건 · ${sec.subtitle}`}
                      items={soonNotices}
                      alt={sIdx % 2 === 1}
                      savedIds={savedIds}
                      interestedIds={interestedIds}
                      onSelect={handleSelectNotice}
                      onToggleSave={toggleSaveNotice}
                      onToggleInterest={toggleInterestNotice}
                      onSeeAll={() => {
                        setDueLimit("7");
                        navigateTab("all");
                      }}
                    />
                  );
                }

                if (sec.type === "bootcamp_rail") {
                  return (
                    <NoticeRailSection
                      key={sec.id}
                      title={sec.title}
                      subtitle={`${bootcampNotices.length}건 · ${sec.subtitle}`}
                      items={bootcampNotices}
                      alt={sIdx % 2 === 1}
                      savedIds={savedIds}
                      interestedIds={interestedIds}
                      onSelect={handleSelectNotice}
                      onToggleSave={toggleSaveNotice}
                      onToggleInterest={toggleInterestNotice}
                      onSeeAll={() => {
                        setProgFilter("AI부트캠프");
                        navigateTab("all");
                      }}
                    />
                  );
                }

                if (sec.type === "career_rail") {
                  return (
                    <NoticeRailSection
                      key={sec.id}
                      title={sec.title}
                      subtitle={`${careerNotices.length}건 · ${sec.subtitle}`}
                      items={careerNotices}
                      alt={sIdx % 2 === 1}
                      savedIds={savedIds}
                      interestedIds={interestedIds}
                      onSelect={handleSelectNotice}
                      onToggleSave={toggleSaveNotice}
                      onToggleInterest={toggleInterestNotice}
                      onSeeAll={() => navigateTab("all")}
                    />
                  );
                }

                if (sec.type === "gallery_news") {
                  return (
                    <section key={sec.id} className={`rail-band ${sIdx % 2 === 1 ? "alt" : ""}`}>
                      <div className="wrap">
                        <div className="sec-head">
                          <div className="sec-title-bar">
                            <h2>{sec.title}</h2>
                            <span>{sec.subtitle}</span>
                          </div>
                          <button
                            type="button"
                            className="btn-outline btn-sm"
                            onClick={() => {
                              setCommunityInitBoard("PRESS");
                              navigateTab("community");
                            }}
                          >
                            더보기
                          </button>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                          {[...newsPosts, ...galleryPosts].slice(0, 6).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              className="admin-card"
                              style={{ textAlign: "left", display: "flex", flexDirection: "column", gap: 6 }}
                              onClick={() => {
                                setCommunityInitBoard(p.boardType as BoardType);
                                navigateTab("community");
                              }}
                            >
                              <span className="tag-pill" style={{ alignSelf: "flex-start" }}>
                                {p.boardType === "GALLERY" ? "Photo Gallery" : "News · 홍보자료"}
                              </span>
                              <h3 style={{ margin: "2px 0 0", fontSize: 15.5, fontWeight: 700, lineHeight: 1.4 }}>
                                {p.title}
                              </h3>
                              <p style={{ margin: 0, fontSize: 13, color: "var(--sub)", lineHeight: 1.5 }}>
                                {p.content.slice(0, 88)}…
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    </section>
                  );
                }

                return null;
              })}
            </div>
          ) : null}

          {/* ==================== TAB 2: ALL NOTICES ==================== */}
          {activeTab === "all" ? (
            <div className="wrap panel-page">
              <div className="tools-bar">
                <div className="search-grow">
                  <label htmlFor="all-search" style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "var(--sub)", marginBottom: 5 }}>
                    공고 · 프로그램 검색
                  </label>
                  <div style={{ position: "relative" }}>
                    <Search size={17} style={{ position: "absolute", left: 12, top: 13, color: "var(--sub)" }} />
                    <input
                      id="all-search"
                      type="search"
                      className="field-input"
                      style={{ paddingLeft: 38 }}
                      placeholder="제목, 기관, 부트캠프, 장학금, 해커톤 등 키워드 입력"
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ width: 160 }}>
                  <label htmlFor="all-sort" style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "var(--sub)", marginBottom: 5 }}>
                    정렬
                  </label>
                  <select
                    id="all-sort"
                    className="field-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "end" | "new" | "popular")}
                  >
                    <option value="end">마감 임박순</option>
                    <option value="new">최신 게시순</option>
                    <option value="popular">인기순</option>
                  </select>
                </div>

                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setFilterSheetOpen(true)}
                >
                  <SlidersHorizontal size={16} />
                  상세 필터
                  {dueLimit || originFilter !== "전체" ? (
                    <span className="nav-badge">적용</span>
                  ) : null}
                </button>
              </div>

              {/* Program Type Segment */}
              <div className="seg-bar">
                <span style={{ fontSize: 13, fontWeight: 700, color: "var(--sub)" }}>사업 구분</span>
                <div className="seg-group">
                  {["전체", ...PROGRAM_TYPES].map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      className={`seg-btn ${progFilter === pt ? "active" : ""}`}
                      onClick={() => setProgFilter(pt)}
                    >
                      {pt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subcategory Chips */}
              <div className="chips-row">
                <button
                  type="button"
                  className={`chip-btn ${subFilter === "" ? "active" : ""}`}
                  onClick={() => setSubFilter("")}
                >
                  전체 <b>{activeNotices.length}</b>
                </button>
                {SUBCATEGORIES.map((s) => {
                  const cnt = activeNotices.filter((n) => n.subcategory === s).length;
                  if (cnt === 0) return null;
                  return (
                    <button
                      key={s}
                      type="button"
                      className={`chip-btn ${subFilter === s ? "active" : ""}`}
                      onClick={() => setSubFilter(s)}
                    >
                      {s} <b>{cnt}</b>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  {subFilter || progFilter} {filteredAllNotices.length}건
                </h2>
                {searchQ || subFilter || progFilter !== "전체" || dueLimit || originFilter !== "전체" ? (
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => {
                      setSearchQ("");
                      setSubFilter("");
                      setProgFilter("전체");
                      setDueLimit("");
                      setOriginFilter("전체");
                    }}
                  >
                    필터 초기화
                  </button>
                ) : null}
              </div>

              {filteredAllNotices.length === 0 ? (
                <div className="admin-card" style={{ textAlign: "center", padding: 40, color: "var(--sub)" }}>
                  조건에 맞는 진행 중인 공고가 없습니다. 검색어나 필터를 조정해 보세요.
                </div>
              ) : (
                <ul className="notice-grid">
                  {filteredAllNotices.map((n) => (
                    <li key={n.id}>
                      <NoticeCard
                        notice={n}
                        isSaved={savedIds.has(n.id)}
                        isInterested={interestedIds.has(n.id)}
                        onSelect={handleSelectNotice}
                        onToggleSave={toggleSaveNotice}
                        onToggleInterest={toggleInterestNotice}
                      />
                    </li>
                  ))}
                </ul>
              )}

              {/* Filter Modal Sheet */}
              {filterSheetOpen ? (
                <div
                  className="modal-backdrop"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setFilterSheetOpen(false);
                  }}
                >
                  <div className="modal-box" style={{ maxWidth: 480, background: "var(--surface)", padding: 24 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>상세 필터</h3>
                      <button type="button" className="rail-arrow" onClick={() => setFilterSheetOpen(false)}>
                        <X size={18} />
                      </button>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>주최 구분</div>
                      <div className="chips-row">
                        {["전체", "교내", "교외"].map((o) => (
                          <button
                            key={o}
                            type="button"
                            className={`chip-btn ${originFilter === o ? "active" : ""}`}
                            onClick={() => setOriginFilter(o)}
                          >
                            {o}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>마감 기한</div>
                      <div className="chips-row">
                        {[
                          ["", "전체 기간"],
                          ["3", "3일 이내"],
                          ["7", "7일 이내"],
                          ["14", "14일 이내"],
                        ].map(([v, label]) => (
                          <button
                            key={label}
                            type="button"
                            className={`chip-btn ${dueLimit === v ? "active" : ""}`}
                            onClick={() => setDueLimit(v)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => {
                          setOriginFilter("전체");
                          setDueLimit("");
                        }}
                      >
                        초기화
                      </button>
                      <button
                        type="button"
                        className="btn-fill btn-sm"
                        onClick={() => setFilterSheetOpen(false)}
                      >
                        결과 {filteredAllNotices.length}건 보기
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* ==================== TAB 3: CALENDAR ==================== */}
          {activeTab === "calendar" ? (
            <CalendarPanel
              notices={data.notices}
              academicEvents={data.academicEvents}
              savedIds={savedIds}
              onSelectNotice={handleSelectNotice}
            />
          ) : null}

          {/* ==================== TAB 4: PROGRAMS ==================== */}
          {activeTab === "programs" ? <ProgramsPanel config={config} /> : null}

          {/* ==================== TAB 5: COMMUNITY ==================== */}
          {activeTab === "community" ? (
            <CommunityPanel
              posts={data.communityPosts}
              initialBoard={communityInitBoard}
              onPostCreated={refreshBootstrap}
            />
          ) : null}

          {/* ==================== TAB 6: SAVED ==================== */}
          {activeTab === "saved" ? (
            <div className="wrap panel-page">
              <div style={{ marginBottom: 18 }}>
                <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>저장한 공고</h2>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--sub)" }}>
                  총 {savedNotices.length}건 저장됨 · 이 브라우저에 안전하게 보관됩니다.
                </p>
              </div>
              {savedNotices.length === 0 ? (
                <div className="admin-card" style={{ textAlign: "center", padding: 40 }}>
                  <p style={{ margin: "0 0 14px", color: "var(--sub)" }}>
                    아직 저장한 공고가 없어요. 관심 있는 카드의 책갈피 아이콘을 눌러 보세요.
                  </p>
                  <button
                    type="button"
                    className="btn-fill"
                    onClick={() => navigateTab("all")}
                  >
                    전체 공고 둘러보기
                  </button>
                </div>
              ) : (
                <ul className="notice-grid">
                  {savedNotices.map((n) => (
                    <li key={n.id}>
                      <NoticeCard
                        notice={n}
                        isSaved={true}
                        isInterested={interestedIds.has(n.id)}
                        onSelect={handleSelectNotice}
                        onToggleSave={toggleSaveNotice}
                        onToggleInterest={toggleInterestNotice}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {/* ==================== TAB 7: ABOUT ==================== */}
          {activeTab === "about" ? <AboutPanel config={config} /> : null}
        </main>

        {/* Footer */}
        <footer className="site-footer">
          <div className="wrap">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 14,
                paddingBottom: 18,
                borderBottom: "1px solid var(--line)",
                marginBottom: 16,
              }}
            >
              <BrandLogo theme={theme} onClick={() => navigateTab("mine")} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setFeedbackState({ open: true })}
                >
                  의견 보내기 · 오류 제보
                </button>
                <Link href="/admin" className="btn-outline btn-sm">
                  관리자 CMS 로그인
                </Link>
              </div>
            </div>

            <p style={{ margin: "0 0 8px", lineHeight: 1.65 }}>{config.about.footerNotice}</p>
            <p style={{ margin: "0 0 10px", fontSize: 12.5 }}>
              {config.about.address} · TEL: {config.about.tel} · {config.about.email}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: 12.5 }}>
              {config.about.relatedSites.slice(0, 6).map((s, i) => (
                <a
                  key={i}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: "inline-flex", alignItems: "center", gap: 3, color: "var(--accent)", fontWeight: 600 }}
                >
                  {s.name} <ExternalLink size={11} />
                </a>
              ))}
            </div>
          </div>
        </footer>

        {/* Mobile Fixed Bottom 5-Tab Bar */}
        <nav className="mobile-bnav" aria-label="모바일 하단 메뉴">
          <button
            type="button"
            className={`mobile-bnav-btn ${activeTab === "mine" ? "active" : ""}`}
            onClick={() => navigateTab("mine")}
          >
            <Compass size={20} />
            <span>내게 맞는</span>
          </button>
          <button
            type="button"
            className={`mobile-bnav-btn ${activeTab === "all" ? "active" : ""}`}
            onClick={() => navigateTab("all")}
          >
            <LayoutGrid size={20} />
            <span>전체</span>
          </button>
          <button
            type="button"
            className={`mobile-bnav-btn ${activeTab === "calendar" ? "active" : ""}`}
            onClick={() => navigateTab("calendar")}
          >
            <Calendar size={20} />
            <span>달력</span>
          </button>
          <button
            type="button"
            className={`mobile-bnav-btn ${activeTab === "saved" ? "active" : ""}`}
            onClick={() => navigateTab("saved")}
          >
            <Bookmark size={20} />
            <span>저장{savedIds.size ? `(${savedIds.size})` : ""}</span>
          </button>
          <button
            type="button"
            className={`mobile-bnav-btn ${
              ["programs", "community", "about"].includes(activeTab) ? "active" : ""
            }`}
            onClick={() => setMoreSheetOpen(true)}
          >
            <Menu size={20} />
            <span>더보기</span>
          </button>
        </nav>

        {/* Mobile More Bottom Sheet */}
        {moreSheetOpen ? (
          <div
            className="modal-backdrop"
            style={{ alignItems: "flex-end", padding: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setMoreSheetOpen(false);
            }}
          >
            <div
              style={{
                width: "100%",
                background: "var(--surface)",
                borderRadius: "18px 18px 0 0",
                padding: "16px 20px 28px",
              }}
            >
              <div style={{ width: 42, height: 4, borderRadius: 99, background: "var(--line)", margin: "0 auto 14px" }} />
              <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>전체 메뉴</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <Link href="/partners" className="btn-outline" style={{ justifyContent: "flex-start" }}>
                  <Handshake size={17} /> 산학협력 · 인턴십 제안 & AI 인재추천 (B2B2C)
                </Link>
                <Link href="/kms" className="btn-outline" style={{ justifyContent: "flex-start" }}>
                  <BookOpen size={17} /> 지식검색 KMS · 주제별 보고서 작성
                </Link>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ justifyContent: "flex-start" }}
                  onClick={() => {
                    setMoreSheetOpen(false);
                    setAnalyticsOpen(true);
                  }}
                >
                  <BarChart3 size={17} /> 통계 분석 · 키워드 워드클라우드
                </button>
                <button type="button" className="btn-outline" style={{ justifyContent: "flex-start" }} onClick={() => navigateTab("programs")}>
                  <Sparkles size={17} /> 교육 · 사업 안내 (AI교육·부트캠프·산학·가치확산)
                </button>
                <button type="button" className="btn-outline" style={{ justifyContent: "flex-start" }} onClick={() => navigateTab("community")}>
                  <MessageSquare size={17} /> 커뮤니티 (공지·자료실·Q&A·갤러리)
                </button>
                <button type="button" className="btn-outline" style={{ justifyContent: "flex-start" }} onClick={() => navigateTab("about")}>
                  <Info size={17} /> AI융합교육원 소개 · 오시는 길
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  style={{ justifyContent: "flex-start" }}
                  onClick={() => {
                    setMoreSheetOpen(false);
                    setFeedbackState({ open: true });
                  }}
                >
                  의견 보내기 · 정보 오류 제보
                </button>
                <Link href="/admin" className="btn-fill" style={{ justifyContent: "flex-start" }}>
                  <Settings size={17} /> 관리자 CMS 대시보드
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        {/* Analytics & Word Cloud Window Modal */}
        {analyticsOpen ? (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="통계 분석 및 워드클라우드"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAnalyticsOpen(false);
            }}
          >
            <div
              className="modal-box"
              style={{
                maxWidth: 1240,
                maxHeight: "92vh",
                padding: "20px 22px 28px",
                background: "var(--bg)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginBottom: 10,
                }}
              >
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  style={{ background: "var(--surface)" }}
                  onClick={() => setAnalyticsOpen(false)}
                >
                  <X size={15} /> 통계 창 닫기
                </button>
              </div>
              <AnalyticsWorkspace
                compactHeader={true}
                onOpenNotice={(noticeId) => {
                  const found = data.notices.find((n) => n.id === noticeId);
                  if (found) {
                    setAnalyticsOpen(false);
                    handleSelectNotice(found);
                  }
                }}
              />
            </div>
          </div>
        ) : null}

        {/* Notice Detail Modal */}
        {selectedNotice ? (
          <NoticeDetailModal
            notice={selectedNotice}
            relatedNotices={relatedForModal}
            isSaved={savedIds.has(selectedNotice.id)}
            isInterested={interestedIds.has(selectedNotice.id)}
            onClose={() => setSelectedNotice(null)}
            onSelectRelated={(n) => handleSelectNotice(n)}
            onToggleSave={toggleSaveNotice}
            onToggleInterest={toggleInterestNotice}
            onReportError={(title) => {
              setSelectedNotice(null);
              setFeedbackState({ open: true, noticeTitle: title });
            }}
          />
        ) : null}

        {/* Feedback Modal */}
        {feedbackState.open ? (
          <FeedbackModal
            initialNoticeTitle={feedbackState.noticeTitle}
            onClose={() => setFeedbackState({ open: false })}
          />
        ) : null}
      </div>
    </div>
  );
}
