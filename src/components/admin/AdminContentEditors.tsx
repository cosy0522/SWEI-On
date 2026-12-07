"use client";

import React, { useEffect, useState } from "react";
import { Check, Edit3, FileSpreadsheet, Plus, RefreshCw, Send, Trash2, Upload, XCircle } from "lucide-react";
import {
  AI_TRACKS,
  BOARD_LABELS,
  BOARD_TYPES,
  PROGRAM_TYPES,
  SUBCATEGORIES,
  type AdminRole,
  type BoardType,
} from "@/lib/cms-types";
import { todayKST } from "@/lib/matching";

async function uploadAdminFile(file: File, kind: "image" | "attachment" = "image") {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "업로드 실패");
  return data as { url: string; fileName: string; size: number };
}

/* ==================== 1. NOTICES MANAGER ==================== */
export function NoticesManager({
  userRole,
  onMutated,
}: {
  userRole: AdminRole;
  onMutated: () => void;
}) {
  const [notices, setNotices] = useState<any[]>([]);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [editing, setEditing] = useState<any | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    "title,subcategory,programType,org,target,endDate,benefit,url\n2026 동계 AI 에이전트 실전 워크숍,교육·부트캠프,AI부트캠프,부산대 AI융합교육원,부산대 재학생 전체,2026-12-28,교육비 무료·수료증 발급,https://swedu.pusan.ac.kr/swedu/index.do"
  );
  const [msg, setMsg] = useState("");
  const [syncingRss, setSyncingRss] = useState(false);
  const canApprove = userRole === "SUPER_ADMIN" || userRole === "APPROVER";

  async function handleRssSync() {
    setSyncingRss(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/notices/sync-rss", { method: "POST" });
      const d = await res.json();
      if (!res.ok) alert(d.error || "RSS 동기화 실패");
      else {
        await load();
        onMutated();
        setMsg(`AI융합교육원 RSS 동기화 완료: 신규 공고 ${d.added}건(직통 원문 URL 포함)을 초안으로 가져왔습니다 (중복 ${d.skipped}건 제외).`);
      }
    } finally {
      setSyncingRss(false);
    }
  }

  async function load() {
    const res = await fetch("/api/admin/notices", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setNotices(d.notices || []);
    }
  }
  useEffect(() => {
    load();
  }, []);

  const emptyNotice = () => ({
    id: "",
    postedOn: todayKST(),
    title: "",
    category: "교육·부트캠프",
    subcategory: "교육·부트캠프",
    programType: "SW중심대학",
    origin: "교내",
    org: "부산대 AI융합교육원",
    target: "부산대학교 재학생 전체",
    applyPeriod: "",
    schedule: "",
    scale: "",
    benefit: "",
    howToApply: "AI역량지원시스템 신청",
    statusLabel: "접수중",
    endDate: "",
    url: "https://swedu.pusan.ac.kr/swedu/16156/subview.do",
    posterUrl: "",
    colleges: [] as string[],
    depts: [] as string[],
    grades: [] as number[],
    course: "전체",
    trackTags: [] as string[],
    memo: "",
    isFeatured: false,
  });

  async function saveNotice(submit: boolean) {
    if (!editing) return;
    setMsg("");
    const method = editing.id ? "PUT" : "POST";
    const res = await fetch("/api/admin/notices", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editing,
        submit,
        workflowStatus: submit ? "PENDING_REVIEW" : "DRAFT",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg(d.error || "저장 실패");
    } else {
      setEditing(null);
      await load();
      onMutated();
      setMsg(submit ? "승인 요청이 제출되었습니다." : "초안이 저장되었습니다.");
    }
  }

  async function runWorkflow(id: string, action: "submit" | "approve" | "reject") {
    let reason = "";
    if (action === "reject") {
      reason = window.prompt("반려 사유를 입력하세요:", "세부 마감일 확인 필요") || "";
      if (!reason) return;
    }
    const res = await fetch("/api/admin/notices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason }),
    });
    const d = await res.json();
    if (!res.ok) alert(d.error || "처리 실패");
    await load();
    onMutated();
  }

  async function deleteNotice(id: string) {
    if (!confirm("이 공고를 영구 삭제할까요?")) return;
    const res = await fetch(`/api/admin/notices?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      alert(d.error || "삭제 실패");
    }
    await load();
    onMutated();
  }

  async function handleCsvImport() {
    const res = await fetch("/api/admin/notices/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv: csvText }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "CSV 가져오기 실패");
    } else {
      setCsvOpen(false);
      await load();
      onMutated();
      setMsg(`CSV 공고 ${d.imported}건이 초안(DRAFT)으로 등록되었습니다.`);
    }
  }

  const shown =
    filterStatus === "ALL"
      ? notices
      : notices.filter((n) => n.workflowStatus === filterStatus);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>공고 · 프로그램 통합 관리 ({notices.length}건)</h3>
          <p style={{ margin: "3px 0 0", fontSize: 13, color: "#64748b" }}>
            신규 등록·수정은 초안(DRAFT)으로 저장되며, 승인자 검토 후 홈페이지에 즉시 게시됩니다.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn-outline btn-sm" onClick={handleRssSync} disabled={syncingRss}>
            <RefreshCw size={15} /> {syncingRss ? "불러오는 중..." : "AI융합교육원 RSS 불러오기"}
          </button>
          <button type="button" className="btn-outline btn-sm" onClick={() => setCsvOpen((v) => !v)}>
            <FileSpreadsheet size={15} /> CSV 일괄 등록
          </button>
          <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => setEditing(emptyNotice())}>
            <Plus size={15} /> 새 공고 등록
          </button>
        </div>
      </div>

      {msg ? <div className="admin-card" style={{ background: "#eff6ff", color: "#1e40af", padding: "10px 14px", fontSize: 13.5, fontWeight: 700 }}>{msg}</div> : null}

      {csvOpen ? (
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h4 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>CSV 일괄 공고 등록 (초안 생성)</h4>
          <textarea className="field-textarea" style={{ fontFamily: "monospace", fontSize: 12.5 }} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setCsvOpen(false)}>닫기</button>
            <button type="button" className="btn-fill btn-sm" onClick={handleCsvImport}>일괄 가져오기</button>
          </div>
        </div>
      ) : null}

      {editing ? (
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{editing.id ? "공고 수정 (초안 저장)" : "새 공고 작성"}</h4>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>공고명 *</label>
              <input className="field-input" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>사업 구분</label>
              <select className="field-select" value={editing.programType} onChange={(e) => setEditing({ ...editing, programType: e.target.value })}>
                {PROGRAM_TYPES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>하위 분류</label>
              <select className="field-select" value={editing.subcategory} onChange={(e) => setEditing({ ...editing, subcategory: e.target.value, category: e.target.value })}>
                {SUBCATEGORIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>주관 기관 *</label>
              <input className="field-input" value={editing.org} onChange={(e) => setEditing({ ...editing, org: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>교내/교외</label>
              <select className="field-select" value={editing.origin} onChange={(e) => setEditing({ ...editing, origin: e.target.value })}>
                <option value="교내">교내</option>
                <option value="교외">교외</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>대상 과정</label>
              <select className="field-select" value={editing.course} onChange={(e) => setEditing({ ...editing, course: e.target.value })}>
                <option value="전체">전체</option>
                <option value="학부">학부</option>
                <option value="대학원">대학원</option>
                <option value="일반·지역">일반·지역</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>마감일 (YYYY-MM-DD)</label>
              <input type="date" className="field-input" value={editing.endDate} onChange={(e) => setEditing({ ...editing, endDate: e.target.value })} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>지원 대상 요약 *</label>
              <input className="field-input" value={editing.target} onChange={(e) => setEditing({ ...editing, target: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>혜택 · 장학 · 상금</label>
              <input className="field-input" value={editing.benefit} onChange={(e) => setEditing({ ...editing, benefit: e.target.value })} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>접수 기간</label>
              <input className="field-input" value={editing.applyPeriod} onChange={(e) => setEditing({ ...editing, applyPeriod: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>신청 방법</label>
              <input className="field-input" value={editing.howToApply} onChange={(e) => setEditing({ ...editing, howToApply: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>원문 / 신청 링크</label>
              <input className="field-input" value={editing.url} onChange={(e) => setEditing({ ...editing, url: e.target.value })} />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 6 }}>관련 AI·SW 트랙 태그</label>
            <div className="chips-row" style={{ marginBottom: 0 }}>
              {AI_TRACKS.map((t) => {
                const on = (editing.trackTags || []).includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    className={`chip-btn ${on ? "active" : ""}`}
                    onClick={() =>
                      setEditing({
                        ...editing,
                        trackTags: on
                          ? editing.trackTags.filter((x: string) => x !== t)
                          : [...(editing.trackTags || []), t],
                      })
                    }
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <input
              className="field-input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="포스터 이미지 URL 또는 우측 업로드"
              value={editing.posterUrl}
              onChange={(e) => setEditing({ ...editing, posterUrl: e.target.value })}
            />
            <label className="btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={14} /> 포스터 업로드
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const up = await uploadAdminFile(f, "image");
                    setEditing({ ...editing, posterUrl: up.url });
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
              />
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(null)}>취소</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => saveNotice(false)}>초안 저장</button>
            <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => saveNotice(true)}>
              <Send size={14} /> 저장 후 승인 요청
            </button>
          </div>
        </div>
      ) : null}

      <div className="chips-row" style={{ marginBottom: 0 }}>
        {["ALL", "PUBLISHED", "PENDING_REVIEW", "DRAFT", "REJECTED"].map((st) => (
          <button key={st} type="button" className={`chip-btn ${filterStatus === st ? "active" : ""}`} onClick={() => setFilterStatus(st)}>
            {st === "ALL" ? "전체" : st}
          </button>
        ))}
      </div>

      <div className="admin-card" style={{ padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
              <th style={{ padding: "12px 14px" }}>상태</th>
              <th style={{ padding: "12px 14px" }}>공고명</th>
              <th style={{ padding: "12px 14px" }}>사업/분류</th>
              <th style={{ padding: "12px 14px" }}>마감일</th>
              <th style={{ padding: "12px 14px", textAlign: "right" }}>작업</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((n) => (
              <tr key={n.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                  <span className={`status-pill status-${n.workflowStatus}`}>{n.workflowStatus}</span>
                </td>
                <td style={{ padding: "12px 14px", fontWeight: 700 }}>
                  {n.title}
                  {n.rejectReason ? <div style={{ fontSize: 11.5, color: "#991b1b" }}>반려: {n.rejectReason}</div> : null}
                </td>
                <td style={{ padding: "12px 14px", color: "#475569", whiteSpace: "nowrap" }}>
                  {n.programType} · {n.subcategory}
                </td>
                <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>{n.endDate || "상시"}</td>
                <td style={{ padding: "12px 14px", textAlign: "right", whiteSpace: "nowrap" }}>
                  <div style={{ display: "inline-flex", gap: 6 }}>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(n.draftPayload ? { ...n, ...n.draftPayload, id: n.id } : n)}>
                      <Edit3 size={13} /> 수정
                    </button>
                    {n.workflowStatus === "DRAFT" || n.workflowStatus === "REJECTED" ? (
                      <button type="button" className="btn-fill btn-sm" onClick={() => runWorkflow(n.id, "submit")}>
                        승인요청
                      </button>
                    ) : null}
                    {canApprove && n.workflowStatus === "PENDING_REVIEW" ? (
                      <>
                        <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => runWorkflow(n.id, "approve")}>
                          <Check size={13} /> 승인
                        </button>
                        <button type="button" className="btn-outline btn-sm" onClick={() => runWorkflow(n.id, "reject")}>
                          <XCircle size={13} /> 반려
                        </button>
                      </>
                    ) : null}
                    {canApprove ? (
                      <button type="button" className="btn-outline btn-sm" onClick={() => deleteNotice(n.id)} title="삭제">
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== 2. BANNERS MANAGER ==================== */
export function BannersManager({
  userRole,
  onMutated,
}: {
  userRole: AdminRole;
  onMutated: () => void;
}) {
  const [banners, setBanners] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const canApprove = userRole === "SUPER_ADMIN" || userRole === "APPROVER";

  async function load() {
    const res = await fetch("/api/admin/banners", { cache: "no-store" });
    if (res.ok) setBanners((await res.json()).banners || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function save(submit: boolean) {
    if (!editing) return;
    const res = await fetch("/api/admin/banners", {
      method: editing.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...editing, submit, workflowStatus: submit ? "PENDING_REVIEW" : "DRAFT" }),
    });
    if (!res.ok) {
      alert((await res.json()).error || "저장 실패");
    } else {
      setEditing(null);
      await load();
      onMutated();
    }
  }

  async function workflow(id: string, action: "submit" | "approve" | "reject") {
    const reason = action === "reject" ? window.prompt("반려 사유:") || "보완 필요" : "";
    const res = await fetch("/api/admin/banners", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason }),
    });
    if (!res.ok) alert((await res.json()).error || "실패");
    await load();
    onMutated();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>배너 · 프로모션 관리</h3>
          <p style={{ margin: "3px 0 0", fontSize: 13, color: "#64748b" }}>메인 프로모션 배너의 문구, 이미지, 링크 및 게시 기간을 관리합니다.</p>
        </div>
        <button
          type="button"
          className="btn-fill btn-accent btn-sm"
          onClick={() =>
            setEditing({
              id: "",
              eyebrow: "AI4AX",
              title: "",
              subtitle: "",
              ctaText: "자세히 보기",
              ctaLink: "#all",
              imageUrl: "",
              placement: "HERO_PROMO",
              startDate: todayKST(),
              endDate: "",
              sortOrder: banners.length,
              isVisible: true,
            })
          }
        >
          <Plus size={14} /> 배너 추가
        </button>
      </div>

      {editing ? (
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
            <input className="field-input" placeholder="상단 꼬리표 (Eyebrow)" value={editing.eyebrow} onChange={(e) => setEditing({ ...editing, eyebrow: e.target.value })} />
            <input className="field-input" placeholder="배너 메인 제목 *" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
          </div>
          <input className="field-input" placeholder="배너 보조 설명" value={editing.subtitle} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10 }}>
            <input className="field-input" placeholder="버튼 문구" value={editing.ctaText} onChange={(e) => setEditing({ ...editing, ctaText: e.target.value })} />
            <input className="field-input" placeholder="링크 (#programs 등)" value={editing.ctaLink} onChange={(e) => setEditing({ ...editing, ctaLink: e.target.value })} />
            <input type="date" className="field-input" value={editing.startDate} onChange={(e) => setEditing({ ...editing, startDate: e.target.value })} />
            <input type="date" className="field-input" value={editing.endDate} onChange={(e) => setEditing({ ...editing, endDate: e.target.value })} />
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <input className="field-input" placeholder="배너 이미지 URL (비워두면 기본 카드 그래픽)" value={editing.imageUrl} onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })} />
            <label className="btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={14} /> 이미지 업로드
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const up = await uploadAdminFile(f, "image");
                    setEditing({ ...editing, imageUrl: up.url });
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
              />
            </label>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(null)}>취소</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => save(false)}>초안 저장</button>
            <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => save(true)}>승인 요청</button>
          </div>
        </div>
      ) : null}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {banners.map((b) => (
          <div key={b.id} className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className={`status-pill status-${b.workflowStatus}`}>{b.workflowStatus}</span>
                <b>{b.title}</b>
              </div>
              <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 4 }}>
                {b.eyebrow} · 링크: {b.ctaLink} · 기간: {b.startDate || "상시"} ~ {b.endDate || "상시"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(b)}>수정</button>
              {b.workflowStatus === "DRAFT" ? <button type="button" className="btn-fill btn-sm" onClick={() => workflow(b.id, "submit")}>승인요청</button> : null}
              {canApprove && b.workflowStatus === "PENDING_REVIEW" ? (
                <>
                  <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => workflow(b.id, "approve")}>승인</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => workflow(b.id, "reject")}>반려</button>
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 3. COMMUNITY BOARDS MANAGER ==================== */
export function CommunityManager({
  userRole,
  onMutated,
}: {
  userRole: AdminRole;
  onMutated: () => void;
}) {
  const [posts, setPosts] = useState<any[]>([]);
  const [boardFilter, setBoardFilter] = useState<string>("ALL");
  const [editing, setEditing] = useState<any | null>(null);
  const canApprove = userRole === "SUPER_ADMIN" || userRole === "APPROVER";

  async function load() {
    const res = await fetch("/api/admin/community", { cache: "no-store" });
    if (res.ok) setPosts((await res.json()).posts || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function save(submit: boolean) {
    if (!editing) return;
    const res = await fetch("/api/admin/community", {
      method: editing.id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...editing, submit, workflowStatus: submit ? "PENDING_REVIEW" : "DRAFT" }),
    });
    if (!res.ok) alert((await res.json()).error || "저장 실패");
    else {
      setEditing(null);
      await load();
      onMutated();
    }
  }

  async function workflow(id: string, action: "submit" | "approve" | "reject") {
    const reason = action === "reject" ? window.prompt("반려 사유:") || "보완 필요" : "";
    await fetch("/api/admin/community", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, reason }),
    });
    await load();
    onMutated();
  }

  const shown = boardFilter === "ALL" ? posts : posts.filter((p) => p.boardType === boardFilter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>커뮤니티 · 자료실 · Q&A · 갤러리 관리</h3>
          <p style={{ margin: "3px 0 0", fontSize: 13, color: "#64748b" }}>게시글 작성, 자료실 파일 첨부, Q&A 공식 답변 작성, 갤러리 사진 업로드를 지원합니다.</p>
        </div>
        <button
          type="button"
          className="btn-fill btn-accent btn-sm"
          onClick={() =>
            setEditing({
              id: "",
              boardType: "NOTICE",
              title: "",
              content: "",
              authorName: "AI융합교육원",
              isPinned: false,
              thumbnailUrl: "",
              attachments: [],
              answerContent: "",
            })
          }
        >
          <Plus size={14} /> 새 게시글 작성
        </button>
      </div>

      {editing ? (
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "180px 1fr 160px", gap: 10 }}>
            <select className="field-select" value={editing.boardType} onChange={(e) => setEditing({ ...editing, boardType: e.target.value })}>
              {BOARD_TYPES.map((b) => <option key={b} value={b}>{BOARD_LABELS[b]}</option>)}
            </select>
            <input className="field-input" placeholder="제목 *" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            <input className="field-input" placeholder="작성자" value={editing.authorName} onChange={(e) => setEditing({ ...editing, authorName: e.target.value })} />
          </div>
          <textarea className="field-textarea" placeholder="본문 내용 *" value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />

          {editing.boardType === "QNA" ? (
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 700, color: "#124eaa" }}>Q&A 공식 답변</label>
              <textarea className="field-textarea" style={{ minHeight: 80, marginTop: 4 }} placeholder="학생 질문에 대한 교육원 공식 답변을 작성하세요" value={editing.answerContent} onChange={(e) => setEditing({ ...editing, answerContent: e.target.value })} />
            </div>
          ) : null}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={editing.isPinned} onChange={(e) => setEditing({ ...editing, isPinned: e.target.checked })} />
              상단 고정
            </label>
            <label className="btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={14} /> 대표 이미지 업로드
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const up = await uploadAdminFile(f, "image");
                    setEditing({ ...editing, thumbnailUrl: up.url });
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
              />
            </label>
            <label className="btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={14} /> 첨부파일 추가
              <input
                type="file"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const up = await uploadAdminFile(f, "attachment");
                    setEditing({
                      ...editing,
                      attachments: [...(editing.attachments || []), { name: up.fileName, url: up.url }],
                    });
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
              />
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(null)}>취소</button>
            <button type="button" className="btn-outline btn-sm" onClick={() => save(false)}>저장</button>
            <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => save(true)}>승인 요청</button>
          </div>
        </div>
      ) : null}

      <div className="chips-row" style={{ marginBottom: 0 }}>
        <button type="button" className={`chip-btn ${boardFilter === "ALL" ? "active" : ""}`} onClick={() => setBoardFilter("ALL")}>전체</button>
        {BOARD_TYPES.map((b) => (
          <button key={b} type="button" className={`chip-btn ${boardFilter === b ? "active" : ""}`} onClick={() => setBoardFilter(b)}>
            {BOARD_LABELS[b]}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {shown.map((p) => (
          <div key={p.id} className="admin-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "14px 16px" }}>
            <div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                <span className="tag-pill">{BOARD_LABELS[p.boardType as BoardType]}</span>
                <span className={`status-pill status-${p.workflowStatus}`}>{p.workflowStatus}</span>
                {p.boardType === "QNA" ? (
                  <span className={`status-pill ${p.answerContent ? "status-PUBLISHED" : "status-REJECTED"}`}>
                    {p.answerContent ? "답변완료" : "미답변"}
                  </span>
                ) : null}
                <b>{p.title}</b>
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>{p.authorName} · {String(p.createdAt).slice(0, 10)}</div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(p)}>
                {p.boardType === "QNA" ? "답변/수정" : "수정"}
              </button>
              {canApprove && p.workflowStatus === "PENDING_REVIEW" ? (
                <button type="button" className="btn-fill btn-accent btn-sm" onClick={() => workflow(p.id, "approve")}>승인</button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
