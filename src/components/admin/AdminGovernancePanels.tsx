"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  DatabaseBackup,
  Download,
  Eye,
  History,
  RotateCcw,
  Shield,
  Upload,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { AdminRole } from "@/lib/cms-types";

/* ==================== 1. APPROVALS QUEUE ==================== */
export function ApprovalsPanel({
  pendingQueue,
  userRole,
  onApproveConfig,
  onRejectConfig,
  onRefresh,
}: {
  pendingQueue: any;
  userRole: AdminRole;
  onApproveConfig: () => Promise<void>;
  onRejectConfig: () => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const canApprove = userRole === "SUPER_ADMIN" || userRole === "APPROVER";

  async function decideItem(endpoint: string, id: string, action: "approve" | "reject") {
    const reason = action === "reject" ? window.prompt("반려 사유를 입력하세요:") || "내용 보완 필요" : "";
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason }),
    });
    if (!res.ok) alert((await res.json()).error || "처리에 실패했습니다.");
    await onRefresh();
  }

  const total =
    (pendingQueue?.siteConfig ? 1 : 0) +
    (pendingQueue?.notices?.length || 0) +
    (pendingQueue?.banners?.length || 0) +
    (pendingQueue?.posts?.length || 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>게시 승인함 ({total}건 대기 중)</h3>
          <p style={{ margin: "3px 0 0", fontSize: 13, color: "#64748b" }}>
            편집자가 요청한 변경사항을 미리보기로 확인한 뒤 승인하면 실제 홈페이지에 즉시 반영됩니다.
          </p>
        </div>
        <a href="/preview" target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
          <Eye size={14} /> 초안 전체 미리보기
        </a>
      </div>

      {!canApprove ? (
        <div className="admin-card" style={{ background: "#fffbeb", color: "#92400e", fontSize: 13.5, fontWeight: 600 }}>
          현재 계정({userRole})은 조회만 가능합니다. 게시 승인·반려는 APPROVER 또는 SUPER_ADMIN 계정으로 로그인하세요.
        </div>
      ) : null}

      {total === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", padding: 36, color: "#64748b" }}>
          승인 대기 중인 항목이 없습니다.
        </div>
      ) : null}

      {pendingQueue?.siteConfig ? (
        <div className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <span className="status-pill status-PENDING_REVIEW">사이트 설정</span>
            <h4 style={{ margin: "6px 0 2px", fontSize: 16, fontWeight: 800 }}>
              테마 · 메뉴 · 홈 섹션 · 페이지 구성 변경 요청 (현재 v{pendingQueue.siteConfig.version})
            </h4>
            <div style={{ fontSize: 12.5, color: "#64748b" }}>
              요청자: {pendingQueue.siteConfig.submittedBy || "담당자"}
            </div>
          </div>
          {canApprove ? (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-fill btn-accent btn-sm" onClick={onApproveConfig}>
                <Check size={14} /> 게시 승인
              </button>
              <button type="button" className="btn-outline btn-sm" onClick={onRejectConfig}>
                <XCircle size={14} /> 반려
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {(pendingQueue?.notices || []).map((n: any) => (
        <div key={n.id} className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <span className="status-pill status-PENDING_REVIEW">공고 · 프로그램</span>
            <h4 style={{ margin: "6px 0 2px", fontSize: 15.5, fontWeight: 700 }}>{n.title}</h4>
            <div style={{ fontSize: 12.5, color: "#64748b" }}>요청자: {n.updatedByName || "편집자"}</div>
          </div>
          {canApprove ? (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => decideItem("/api/admin/notices", n.id, "approve")}>
                <Check size={14} /> 승인
              </button>
              <button type="button" className="btn-outline btn-sm" onClick={() => decideItem("/api/admin/notices", n.id, "reject")}>
                <XCircle size={14} /> 반려
              </button>
            </div>
          ) : null}
        </div>
      ))}

      {(pendingQueue?.banners || []).map((b: any) => (
        <div key={b.id} className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <span className="status-pill status-PENDING_REVIEW">배너</span>
            <h4 style={{ margin: "6px 0 2px", fontSize: 15.5, fontWeight: 700 }}>{b.title}</h4>
          </div>
          {canApprove ? (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => decideItem("/api/admin/banners", b.id, "approve")}>승인</button>
              <button type="button" className="btn-outline btn-sm" onClick={() => decideItem("/api/admin/banners", b.id, "reject")}>반려</button>
            </div>
          ) : null}
        </div>
      ))}

      {(pendingQueue?.posts || []).map((p: any) => (
        <div key={p.id} className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <div>
            <span className="status-pill status-PENDING_REVIEW">커뮤니티 ({p.boardType})</span>
            <h4 style={{ margin: "6px 0 2px", fontSize: 15.5, fontWeight: 700 }}>{p.title}</h4>
          </div>
          {canApprove ? (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => decideItem("/api/admin/community", p.id, "approve")}>승인</button>
              <button type="button" className="btn-outline btn-sm" onClick={() => decideItem("/api/admin/community", p.id, "reject")}>반려</button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/* ==================== 2. REVISIONS & AUDIT LOG ==================== */
export function RevisionsAndAuditPanel({
  userRole,
  onRestored,
}: {
  userRole: AdminRole;
  onRestored: () => Promise<void>;
}) {
  const [revisions, setRevisions] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const canRollback = userRole === "SUPER_ADMIN" || userRole === "APPROVER";

  async function load() {
    const [r1, r2] = await Promise.all([
      fetch("/api/admin/revisions", { cache: "no-store" }),
      fetch("/api/admin/audit", { cache: "no-store" }),
    ]);
    if (r1.ok) setRevisions((await r1.json()).revisions || []);
    if (r2.ok) setLogs((await r2.json()).logs || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function rollback(id: string, version: number, mode: "draft" | "publish") {
    const ok = confirm(
      mode === "publish"
        ? `v${version} 스냅샷으로 실제 홈페이지를 즉시 복원할까요?`
        : `v${version} 스냅샷을 초안(Draft)으로 불러올까요?`
    );
    if (!ok) return;
    const res = await fetch(`/api/admin/revisions/${id}/rollback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    const d = await res.json();
    if (!res.ok) alert(d.error || "복원 실패");
    else {
      setMsg(mode === "publish" ? `v${version}으로 즉시 복원 완료 (신규 v${d.version})` : `v${version}을 초안으로 복원했습니다. 미리보기 후 승인하세요.`);
      await load();
      await onRestored();
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {msg ? <div className="admin-card" style={{ background: "#dcfce7", color: "#166534", fontWeight: 700, padding: "12px 16px" }}>{msg}</div> : null}

      <div className="admin-card">
        <h3 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
          <History size={18} /> 사이트 설정 버전 이력 & 원클릭 복원 ({revisions.length}개 스냅샷)
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {revisions.map((r) => (
            <div key={r.id} style={{ border: "1px solid #e2e8f0", borderRadius: 10, padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="tag-pill">v{r.version}</span>
                  <b>{r.summary}</b>
                </div>
                <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 4 }}>
                  승인자: {r.actorName} · {new Date(r.createdAt).toLocaleString("ko-KR")}
                  {r.snapshot?.theme ? ` · 테마 배경 ${r.snapshot.theme.bg} / 포인트 ${r.snapshot.theme.accent}` : ""}
                </div>
              </div>
              {canRollback ? (
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="btn-outline btn-sm" onClick={() => rollback(r.id, r.version, "draft")}>
                    <RotateCcw size={13} /> 초안으로 불러오기
                  </button>
                  {userRole === "SUPER_ADMIN" ? (
                    <button type="button" className="btn-fill btn-sm" onClick={() => rollback(r.id, r.version, "publish")}>
                      즉시 라이브 복원
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className="admin-card">
        <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>전체 변경 감사 로그 (Audit Log)</h3>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                <th style={{ padding: "8px 10px" }}>시각</th>
                <th style={{ padding: "8px 10px" }}>작업자</th>
                <th style={{ padding: "8px 10px" }}>액션</th>
                <th style={{ padding: "8px 10px" }}>대상</th>
                <th style={{ padding: "8px 10px" }}>요약</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                  <td style={{ padding: "8px 10px", whiteSpace: "nowrap", color: "#64748b" }}>
                    {new Date(l.createdAt).toLocaleString("ko-KR")}
                  </td>
                  <td style={{ padding: "8px 10px", whiteSpace: "nowrap" }}>
                    {l.actorName} <small style={{ color: "#64748b" }}>({l.actorRole})</small>
                  </td>
                  <td style={{ padding: "8px 10px" }}><span className="tag-pill">{l.action}</span></td>
                  <td style={{ padding: "8px 10px" }}>{l.targetType}</td>
                  <td style={{ padding: "8px 10px" }}>{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. BACKUP & RESTORE ==================== */
export function BackupRestorePanel({
  userRole,
  onRestored,
}: {
  userRole: AdminRole;
  onRestored: () => Promise<void>;
}) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  if (userRole !== "SUPER_ADMIN") {
    return (
      <div className="admin-card" style={{ color: "#991b1b" }}>
        데이터 백업 및 복원은 최고관리자(SUPER_ADMIN) 권한이 필요합니다.
      </div>
    );
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm("업로드한 백업 JSON으로 현재 CMS 데이터를 복원할까요? (복원 직전 상태는 자동 안전 스냅샷으로 저장됩니다)")) {
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const txt = await file.text();
      const json = JSON.parse(txt);
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      const d = await res.json();
      if (!res.ok) setStatus(`복원 실패: ${d.error}`);
      else {
        setStatus("백업 파일로부터 전체 CMS 데이터가 성공적으로 복원되었습니다!");
        await onRestored();
      }
    } catch {
      setStatus("유효한 JSON 백업 파일이 아닙니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
          <DatabaseBackup size={19} /> 전체 데이터 백업 내보내기
        </h3>
        <p style={{ margin: 0, fontSize: 13.5, color: "#64748b", lineHeight: 1.6 }}>
          사이트 디자인·메뉴·홈 섹션·기관 소개 설정, 모든 공고, 배너, 커뮤니티 게시글, 학사일정, 버전 스냅샷을 단일 JSON 파일로 다운로드합니다.
        </p>
        <a href="/api/admin/backup" className="btn-fill btn-accent" style={{ alignSelf: "flex-start" }}>
          <Download size={16} /> JSON 백업 파일 다운로드
        </a>
      </div>

      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
          <Upload size={19} /> 백업 파일로 전체 복원
        </h3>
        <p style={{ margin: 0, fontSize: 13.5, color: "#64748b", lineHeight: 1.6 }}>
          이전에 다운로드한 SWEI-On 백업 JSON 파일을 업로드하면 스키마 검증 후 트랜잭션으로 안전하게 복원합니다. 복원 직전 상태는 자동 안전 스냅샷으로 보존됩니다.
        </p>
        <label className="btn-outline" style={{ alignSelf: "flex-start", cursor: "pointer" }}>
          <Upload size={16} /> {busy ? "복원 중..." : "JSON 백업 파일 선택하여 복원"}
          <input type="file" accept="application/json,.json" hidden onChange={handleRestoreFile} disabled={busy} />
        </label>
        {status ? <p style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: "#124eaa" }}>{status}</p> : null}
      </div>
    </div>
  );
}

/* ==================== 4. USERS & RBAC ==================== */
export function UsersRbacPanel({ userRole }: { userRole: AdminRole }) {
  const [users, setUsers] = useState<any[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("EDITOR");
  const [msg, setMsg] = useState("");

  async function load() {
    if (userRole !== "SUPER_ADMIN") return;
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (res.ok) setUsers((await res.json()).users || []);
  }
  useEffect(() => {
    load();
  }, [userRole]);

  if (userRole !== "SUPER_ADMIN") {
    return <div className="admin-card" style={{ color: "#991b1b" }}>관리자 계정·권한 관리는 최고관리자(SUPER_ADMIN) 전용 메뉴입니다.</div>;
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, password, role }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error || "생성 실패");
    else {
      setEmail("");
      setName("");
      setPassword("");
      setMsg("새 관리자 계정이 생성되었습니다.");
      await load();
    }
  }

  async function updateUser(id: string, patch: Record<string, unknown>) {
    const res = await fetch("/api/admin/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    if (!res.ok) alert((await res.json()).error || "변경 실패");
    await load();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <form onSubmit={handleCreate} className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
          <UserPlus size={18} /> 새 관리자 계정 추가
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 160px auto", gap: 8 }}>
          <input type="email" className="field-input" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="field-input" placeholder="이름 / 담당 부서" value={name} onChange={(e) => setName(e.target.value)} required />
          <input type="password" className="field-input" placeholder="초기 비밀번호 (8자+)" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <select className="field-select" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
            <option value="EDITOR">EDITOR (편집자)</option>
            <option value="APPROVER">APPROVER (승인자)</option>
            <option value="SUPER_ADMIN">SUPER_ADMIN (최고)</option>
          </select>
          <button type="submit" className="btn-fill btn-accent">계정 생성</button>
        </div>
        {msg ? <div style={{ fontSize: 13, fontWeight: 700, color: "#124eaa" }}>{msg}</div> : null}
      </form>

      <div className="admin-card">
        <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
          <Shield size={18} /> 등록된 관리자 계정 ({users.length}명)
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {users.map((u) => (
            <div key={u.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 12, border: "1px solid #e2e8f0", borderRadius: 8, flexWrap: "wrap", gap: 10 }}>
              <div>
                <b>{u.name}</b> <span style={{ color: "#64748b", fontSize: 13 }}>({u.email})</span>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                  최근 로그인: {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("ko-KR") : "기록 없음"}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select
                  className="field-select"
                  style={{ width: 160, minHeight: 36 }}
                  value={u.role}
                  onChange={(e) => updateUser(u.id, { role: e.target.value })}
                >
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  <option value="APPROVER">APPROVER</option>
                  <option value="EDITOR">EDITOR</option>
                </select>
                <button
                  type="button"
                  className={`btn-sm ${u.isActive ? "btn-fill" : "btn-outline"}`}
                  onClick={() => updateUser(u.id, { isActive: !u.isActive })}
                >
                  {u.isActive ? "활성" : "비활성"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================== 5. FEEDBACK PANEL ==================== */
export function FeedbackAdminPanel() {
  const [items, setItems] = useState<any[]>([]);
  async function load() {
    const res = await fetch("/api/admin/feedback", { cache: "no-store" });
    if (res.ok) setItems((await res.json()).items || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function toggleStatus(id: string, cur: string) {
    await fetch("/api/admin/feedback", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: cur === "OPEN" ? "RESOLVED" : "OPEN" }),
    });
    await load();
  }

  return (
    <div className="admin-card">
      <h3 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 800 }}>사용자 의견 · 오류 제보 ({items.length}건)</h3>
      {items.length === 0 ? (
        <p style={{ color: "#64748b" }}>접수된 의견이나 제보가 없습니다.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {items.map((it) => (
            <div key={it.id} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 12, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
                  <span className="tag-pill">{it.kind}</span>
                  <span className={`status-pill ${it.status === "RESOLVED" ? "status-PUBLISHED" : "status-PENDING_REVIEW"}`}>
                    {it.status === "RESOLVED" ? "처리 완료" : "미처리"}
                  </span>
                  {it.noticeTitle ? <b style={{ fontSize: 13 }}>[{it.noticeTitle}]</b> : null}
                </div>
                <p style={{ margin: 0, fontSize: 14 }}>{it.message}</p>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={() => toggleStatus(it.id, it.status)}>
                {it.status === "OPEN" ? "처리 완료 표시" : "다시 열기"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
