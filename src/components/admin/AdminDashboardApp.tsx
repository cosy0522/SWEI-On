"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  DatabaseBackup,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Flag,
  Handshake,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutList,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Palette,
  Users,
} from "lucide-react";
import type { AdminRole, SiteConfig } from "@/lib/cms-types";
import type { SessionAdmin } from "@/lib/auth";
import { DEFAULT_SITE_CONFIG } from "@/lib/default-config";
import {
  DesignThemeEditor,
  MenusEditor,
  PagesAndQuickMenuEditor,
  SectionsEditor,
} from "./AdminConfigEditors";
import {
  BannersManager,
  CommunityManager,
  NoticesManager,
} from "./AdminContentEditors";
import {
  ApprovalsPanel,
  BackupRestorePanel,
  FeedbackAdminPanel,
  RevisionsAndAuditPanel,
  UsersRbacPanel,
} from "./AdminGovernancePanels";
import { AnalyticsWorkspace } from "@/components/analytics/AnalyticsWorkspace";
import { AdminPartnersPanel } from "./AdminPartnersPanel";
import { AdminStudentsPanel } from "./AdminStudentsPanel";

type AdminTab =
  | "dashboard"
  | "analytics"
  | "students"
  | "partners"
  | "design"
  | "sections"
  | "menus"
  | "pages"
  | "notices"
  | "banners"
  | "community"
  | "approvals"
  | "revisions"
  | "backup"
  | "users"
  | "feedback";

export function AdminDashboardApp({ user }: { user: SessionAdmin }) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [analyticsInitMode, setAnalyticsInitMode] = useState<"live" | "students" | "custom">("live");
  const [dash, setDash] = useState<any>(null);
  const [cfgState, setCfgState] = useState<{
    version: number;
    draftStatus: string;
    rejectReason: string | null;
    hasPendingChanges: boolean;
    draft: SiteConfig;
  }>({
    version: 1,
    draftStatus: "PUBLISHED",
    rejectReason: null,
    hasPendingChanges: false,
    draft: DEFAULT_SITE_CONFIG,
  });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const loadAll = useCallback(async () => {
    const [dRes, cRes] = await Promise.all([
      fetch("/api/admin/dashboard", { cache: "no-store" }),
      fetch("/api/admin/config", { cache: "no-store" }),
    ]);
    if (dRes.status === 401 || cRes.status === 401) {
      router.push("/admin/login");
      return;
    }
    if (dRes.ok) setDash(await dRes.json());
    if (cRes.ok) {
      const c = await cRes.json();
      setCfgState({
        version: c.version,
        draftStatus: c.draftStatus,
        rejectReason: c.rejectReason,
        hasPendingChanges: c.hasPendingChanges,
        draft: c.draft,
      });
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveDraft(summary?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft: cfgState.draft, summary }),
      });
      const d = await res.json();
      if (!res.ok) alert(d.error || "초안 저장 실패");
      else {
        showToast("초안이 저장되었습니다. [미리보기]에서 변경 결과를 확인하세요.");
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  }

  async function runConfigWorkflow(
    action: "submit" | "approve" | "reject" | "discard",
    summary?: string,
    reason?: string
  ) {
    setBusy(true);
    try {
      // Save latest draft before submit/approve
      if (action === "submit" || action === "approve") {
        await fetch("/api/admin/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ draft: cfgState.draft, summary }),
        });
      }
      const res = await fetch("/api/admin/config/workflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, summary, reason }),
      });
      const d = await res.json();
      if (!res.ok) alert(d.error || "워크플로우 처리 실패");
      else {
        const map: Record<string, string> = {
          submit: "게시 승인 요청이 제출되었습니다.",
          approve: `v${d.version} 라이브 홈페이지에 게시 승인되었습니다!`,
          reject: "초안이 반려되었습니다.",
          discard: "초안을 취소하고 현재 게시본으로 복구했습니다.",
        };
        showToast(map[action] || "처리 완료");
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const pendingCount = dash?.kpis?.pendingTotal ?? 0;

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number; superOnly?: boolean }[] = [
    { id: "dashboard", label: "대시보드 홈", icon: <LayoutDashboard size={17} /> },
    { id: "analytics", label: "통계 분석 · 워드클라우드", icon: <BarChart3 size={17} /> },
    { id: "students", label: "학생이력 DB · 구글시트", icon: <FileSpreadsheet size={17} /> },
    {
      id: "partners",
      label: "산학협력 · B2B2C 인재추천",
      icon: <Handshake size={17} />,
      badge: dash?.kpis?.pendingPartners,
    },
    { id: "approvals", label: "게시 승인함", icon: <CheckSquare size={17} />, badge: pendingCount },
    { id: "design", label: "디자인 · 테마 · 로고", icon: <Palette size={17} /> },
    { id: "sections", label: "홈 화면 구성", icon: <LayoutList size={17} /> },
    { id: "menus", label: "메뉴 관리", icon: <Menu size={17} /> },
    { id: "notices", label: "공고 · 프로그램", icon: <Megaphone size={17} /> },
    { id: "banners", label: "배너 · 프로모션", icon: <ImageIcon size={17} /> },
    { id: "community", label: "커뮤니티 게시판", icon: <MessageSquare size={17} /> },
    { id: "pages", label: "교육원 소개 · QuickMenu", icon: <FileText size={17} /> },
    { id: "feedback", label: "의견 · 오류 제보", icon: <Flag size={17} />, badge: dash?.kpis?.openFeedback },
    { id: "revisions", label: "변경 이력 · 버전 복원", icon: <History size={17} /> },
    { id: "backup", label: "데이터 백업 · 복원", icon: <DatabaseBackup size={17} />, superOnly: true },
    { id: "users", label: "관리자 계정 · 권한", icon: <Users size={17} />, superOnly: true },
  ];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 6px 14px", borderBottom: "1px solid rgba(255,255,255,0.1)", marginBottom: 6 }}>
          <img
            src="/brand/ai4ax-logo.png"
            alt="SWEI-On"
            style={{ height: 34, width: "auto", background: "#fff", borderRadius: 8, padding: 3 }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: "#fff" }}>SWEI-On CMS</div>
            <div style={{ fontSize: 11.5, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {user.name} ({user.role})
            </div>
          </div>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1 }}>
          {navItems
            .filter((it) => !it.superOnly || user.role === "SUPER_ADMIN")
            .map((it) => (
              <button
                key={it.id}
                type="button"
                className={`admin-nav-btn ${tab === it.id ? "active" : ""}`}
                onClick={() => setTab(it.id)}
              >
                {it.icon}
                <span style={{ flex: 1 }}>{it.label}</span>
                {it.badge && it.badge > 0 ? (
                  <span
                    style={{
                      background: "#f59e0b",
                      color: "#0f172a",
                      borderRadius: 999,
                      padding: "1px 7px",
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {it.badge}
                  </span>
                ) : null}
              </button>
            ))}
        </nav>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.1)" }}>
          <Link href="/partners" target="_blank" className="admin-nav-btn">
            <Handshake size={16} /> B2B2C 산학협력 페이지
          </Link>
          <Link href="/kms" target="_blank" className="admin-nav-btn">
            <BookOpen size={16} /> 지식검색 · 보고서 (KMS)
          </Link>
          <a href="/preview" target="_blank" rel="noopener noreferrer" className="admin-nav-btn">
            <Eye size={16} /> 초안 미리보기
          </a>
          <Link href="/" target="_blank" className="admin-nav-btn">
            <ExternalLink size={16} /> 라이브 홈페이지 열기
          </Link>
          <button type="button" className="admin-nav-btn" onClick={handleLogout}>
            <LogOut size={16} /> 로그아웃
          </button>
        </div>
      </aside>

      <main className="admin-main">
        {toast ? (
          <div
            style={{
              position: "fixed",
              bottom: 24,
              right: 24,
              zIndex: 150,
              background: "#0f2a52",
              color: "#fff",
              padding: "12px 18px",
              borderRadius: 10,
              fontSize: 13.5,
              fontWeight: 700,
              boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
            }}
          >
            {toast}
          </div>
        ) : null}

        {tab === "dashboard" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>SWEI-On 관리자 대시보드</h1>
                <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
                  현재 권한: <b>{user.role}</b> · 라이브 설정 버전: <b>v{cfgState.version}</b> ({cfgState.draftStatus})
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <a href="/preview" target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                  <Eye size={14} /> 미리보기
                </a>
                <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => setTab("notices")}>
                  공고 관리 바로가기
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
              <div className="admin-card">
                <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 700 }}>게시 중인 공고</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#0f2a52", marginTop: 4 }}>
                  {dash?.kpis?.publishedNotices ?? "-"}건
                </div>
              </div>
              <div className="admin-card">
                <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 700 }}>7일 이내 마감</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#c4361f", marginTop: 4 }}>
                  {dash?.kpis?.soonNotices ?? "-"}건
                </div>
              </div>
              <button type="button" className="admin-card" style={{ textAlign: "left" }} onClick={() => setTab("approvals")}>
                <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 700 }}>게시 승인 대기</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#d97706", marginTop: 4 }}>
                  {pendingCount}건
                </div>
              </button>
              <button type="button" className="admin-card" style={{ textAlign: "left" }} onClick={() => setTab("community")}>
                <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 700 }}>미답변 Q&A</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#124eaa", marginTop: 4 }}>
                  {dash?.kpis?.unansweredQna ?? "-"}건
                </div>
              </button>
              <button type="button" className="admin-card" style={{ textAlign: "left" }} onClick={() => setTab("feedback")}>
                <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 700 }}>미처리 제보·의견</div>
                <div style={{ fontSize: 28, fontWeight: 800, color: "#475569", marginTop: 4 }}>
                  {dash?.kpis?.openFeedback ?? "-"}건
                </div>
              </button>
            </div>

            {/* Quick Workflow Guide */}
            <div className="admin-card">
              <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 800 }}>안전한 홈페이지 편집 워크플로우</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, fontSize: 13 }}>
                <div style={{ padding: 12, background: "#f8fafc", borderRadius: 8 }}>
                  <b>1. 초안 편집 (DRAFT)</b>
                  <p style={{ margin: "4px 0 0", color: "#64748b" }}>디자인·메뉴·섹션·공고를 수정해도 라이브 화면은 안전하게 유지됩니다.</p>
                </div>
                <div style={{ padding: 12, background: "#f8fafc", borderRadius: 8 }}>
                  <b>2. 실시간 미리보기</b>
                  <p style={{ margin: "4px 0 0", color: "#64748b" }}>PC·태블릿·스마트폰 화면에서 초안 결과를 사전에 검증합니다.</p>
                </div>
                <div style={{ padding: 12, background: "#f8fafc", borderRadius: 8 }}>
                  <b>3. 승인 게시 (PUBLISHED)</b>
                  <p style={{ margin: "4px 0 0", color: "#64748b" }}>승인자(APPROVER+)가 승인하면 라이브에 반영되고 버전 스냅샷이 자동 기록됩니다.</p>
                </div>
                <div style={{ padding: 12, background: "#f8fafc", borderRadius: 8 }}>
                  <b>4. 이력 복원 & 백업</b>
                  <p style={{ margin: "4px 0 0", color: "#64748b" }}>언제든 과거 버전으로 원클릭 복원하거나 전체 JSON 백업을 보관할 수 있습니다.</p>
                </div>
              </div>
            </div>

            {/* Recent Audit Logs */}
            <div className="admin-card">
              <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 800 }}>최근 관리자 활동 이력</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {(dash?.recentLogs || []).map((l: any) => (
                  <div key={l.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, paddingBottom: 8, borderBottom: "1px solid #f1f5f9", gap: 10 }}>
                    <span>
                      <span className="tag-pill" style={{ marginRight: 6 }}>{l.action}</span>
                      <b>{l.actorName}</b> · {l.summary}
                    </span>
                    <span style={{ color: "#64748b", whiteSpace: "nowrap" }}>
                      {new Date(l.createdAt).toLocaleString("ko-KR")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {tab === "analytics" ? <AnalyticsWorkspace initialMode={analyticsInitMode} /> : null}

        {tab === "students" ? (
          <AdminStudentsPanel
            onToast={showToast}
            onOpenStudentAnalytics={() => {
              setAnalyticsInitMode("students");
              setTab("analytics");
            }}
          />
        ) : null}

        {tab === "design" ? (
          <DesignThemeEditor
            draft={cfgState.draft}
            draftStatus={cfgState.draftStatus}
            version={cfgState.version}
            rejectReason={cfgState.rejectReason}
            hasPendingChanges={cfgState.hasPendingChanges}
            userRole={user.role as AdminRole}
            onChangeDraft={(draft) => setCfgState((s) => ({ ...s, draft, hasPendingChanges: true }))}
            onSaveDraft={saveDraft}
            onWorkflow={runConfigWorkflow}
            busy={busy}
          />
        ) : null}

        {tab === "sections" ? (
          <SectionsEditor
            draft={cfgState.draft}
            draftStatus={cfgState.draftStatus}
            version={cfgState.version}
            rejectReason={cfgState.rejectReason}
            hasPendingChanges={cfgState.hasPendingChanges}
            userRole={user.role as AdminRole}
            onChangeDraft={(draft) => setCfgState((s) => ({ ...s, draft, hasPendingChanges: true }))}
            onSaveDraft={saveDraft}
            onWorkflow={runConfigWorkflow}
            busy={busy}
          />
        ) : null}

        {tab === "menus" ? (
          <MenusEditor
            draft={cfgState.draft}
            draftStatus={cfgState.draftStatus}
            version={cfgState.version}
            rejectReason={cfgState.rejectReason}
            hasPendingChanges={cfgState.hasPendingChanges}
            userRole={user.role as AdminRole}
            onChangeDraft={(draft) => setCfgState((s) => ({ ...s, draft, hasPendingChanges: true }))}
            onSaveDraft={saveDraft}
            onWorkflow={runConfigWorkflow}
            busy={busy}
          />
        ) : null}

        {tab === "pages" ? (
          <PagesAndQuickMenuEditor
            draft={cfgState.draft}
            draftStatus={cfgState.draftStatus}
            version={cfgState.version}
            rejectReason={cfgState.rejectReason}
            hasPendingChanges={cfgState.hasPendingChanges}
            userRole={user.role as AdminRole}
            onChangeDraft={(draft) => setCfgState((s) => ({ ...s, draft, hasPendingChanges: true }))}
            onSaveDraft={saveDraft}
            onWorkflow={runConfigWorkflow}
            busy={busy}
          />
        ) : null}

        {tab === "notices" ? (
          <NoticesManager userRole={user.role as AdminRole} onMutated={loadAll} />
        ) : null}

        {tab === "banners" ? (
          <BannersManager userRole={user.role as AdminRole} onMutated={loadAll} />
        ) : null}

        {tab === "community" ? (
          <CommunityManager userRole={user.role as AdminRole} onMutated={loadAll} />
        ) : null}

        {tab === "partners" ? (
          <AdminPartnersPanel onToast={showToast} onChanged={loadAll} />
        ) : null}

        {tab === "approvals" ? (
          <ApprovalsPanel
            pendingQueue={dash?.pendingQueue}
            userRole={user.role as AdminRole}
            onApproveConfig={() => runConfigWorkflow("approve", "승인함에서 사이트 설정 게시 승인")}
            onRejectConfig={async () => {
              const r = window.prompt("반려 사유를 입력하세요:", "디자인·문구 보완 필요") || "";
              if (r) await runConfigWorkflow("reject", "", r);
            }}
            onRefresh={loadAll}
          />
        ) : null}

        {tab === "revisions" ? (
          <RevisionsAndAuditPanel userRole={user.role as AdminRole} onRestored={loadAll} />
        ) : null}

        {tab === "backup" ? (
          <BackupRestorePanel userRole={user.role as AdminRole} onRestored={loadAll} />
        ) : null}

        {tab === "users" ? <UsersRbacPanel userRole={user.role as AdminRole} /> : null}

        {tab === "feedback" ? <FeedbackAdminPanel /> : null}
      </main>
    </div>
  );
}
