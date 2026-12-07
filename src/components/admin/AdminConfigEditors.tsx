"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import type { AdminRole, SiteConfig, ThemeConfig } from "@/lib/cms-types";

interface ConfigEditorProps {
  draft: SiteConfig;
  draftStatus: string;
  version: number;
  rejectReason: string | null;
  hasPendingChanges: boolean;
  userRole: AdminRole;
  onChangeDraft: (next: SiteConfig) => void;
  onSaveDraft: (summary?: string) => Promise<void>;
  onWorkflow: (action: "submit" | "approve" | "reject" | "discard", summary?: string, reason?: string) => Promise<void>;
  busy: boolean;
}

const THEME_PRESETS: { name: string; patch: Partial<ThemeConfig> }[] = [
  {
    name: "효온 클래식 블루 (기본)",
    patch: {
      bg: "#EAF2FC",
      panel: "#DCE9F8",
      surface: "#FFFFFF",
      ink: "#0F1F3A",
      sub: "#4A5A75",
      line: "#C5D6EC",
      darkBg: "#0F2A52",
      accent: "#124EAA",
      spark: "#F5B942",
      signal: "#C4361F",
    },
  },
  {
    name: "PNU AI 딥 인디고",
    patch: {
      bg: "#EEF2FF",
      panel: "#E0E7FF",
      surface: "#FFFFFF",
      ink: "#1E1B4B",
      sub: "#475569",
      line: "#C7D2FE",
      darkBg: "#1E1B4B",
      accent: "#3730A3",
      spark: "#FBBF24",
      signal: "#DC2626",
    },
  },
  {
    name: "AX 에메랄드 슬레이트",
    patch: {
      bg: "#ECFDF5",
      panel: "#D1FAE5",
      surface: "#FFFFFF",
      ink: "#064E3B",
      sub: "#475569",
      line: "#A7F3D0",
      darkBg: "#064E3B",
      accent: "#047857",
      spark: "#F59E0B",
      signal: "#DC2626",
    },
  },
];

export function ConfigWorkflowBar({
  draftStatus,
  version,
  rejectReason,
  hasPendingChanges,
  userRole,
  onSaveDraft,
  onWorkflow,
  busy,
}: Omit<ConfigEditorProps, "draft" | "onChangeDraft">) {
  const [summary, setSummary] = useState("");
  const canApprove = userRole === "SUPER_ADMIN" || userRole === "APPROVER";

  return (
    <div
      className="admin-card"
      style={{
        marginBottom: 18,
        background: "#f8fafc",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 800, fontSize: 15 }}>사이트 설정 워크플로우</span>
          <span className={`status-pill status-${draftStatus}`}>{draftStatus}</span>
          <span style={{ fontSize: 12.5, color: "#64748b" }}>현재 라이브: v{version}</span>
          {hasPendingChanges ? (
            <span style={{ fontSize: 12, color: "#b45309", fontWeight: 700 }}>
              ● 미반영 초안 변경사항 있음
            </span>
          ) : null}
        </div>
        {rejectReason ? (
          <div style={{ fontSize: 12.5, color: "#991b1b", marginTop: 4 }}>
            반려 사유: {rejectReason}
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <input
          className="field-input"
          style={{ width: 220, minHeight: 36, fontSize: 13 }}
          placeholder="변경 요약 메모 (선택)"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
        <button
          type="button"
          className="btn-outline btn-sm"
          disabled={busy}
          onClick={() => onSaveDraft(summary)}
        >
          <Save size={14} /> 초안 저장
        </button>
        <a
          href="/preview"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-outline btn-sm"
        >
          <Eye size={14} /> 미리보기
        </a>
        <button
          type="button"
          className="btn-fill btn-sm"
          disabled={busy}
          onClick={() => onWorkflow("submit", summary)}
        >
          <Send size={14} /> 승인 요청
        </button>
        {canApprove ? (
          <button
            type="button"
            className="btn-fill btn-accent btn-sm"
            disabled={busy}
            onClick={() => onWorkflow("approve", summary)}
          >
            <Check size={14} /> 즉시 게시 승인
          </button>
        ) : null}
        {hasPendingChanges ? (
          <button
            type="button"
            className="btn-outline btn-sm"
            disabled={busy}
            onClick={() => onWorkflow("discard")}
            title="초안을 버리고 현재 게시본으로 되돌림"
          >
            <RotateCcw size={14} /> 초안 취소
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function DesignThemeEditor(props: ConfigEditorProps) {
  const { draft, onChangeDraft } = props;
  const { theme } = draft;
  const [uploading, setUploading] = useState(false);

  const patchTheme = (patch: Partial<ThemeConfig>) => {
    onChangeDraft({ ...draft, theme: { ...theme, ...patch } });
  };

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        patchTheme({ logoUrl: data.url });
      } else {
        alert(data.error || "이미지 업로드에 실패했습니다.");
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <ConfigWorkflowBar {...props} />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.3fr) minmax(0, 0.9fr)", gap: 18 }}>
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>브랜드 · 로고 · 색상 · 글꼴 편집</h3>

          {/* Brand & Logo */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>서비스명</label>
              <input className="field-input" value={theme.brandName} onChange={(e) => patchTheme({ brandName: e.target.value })} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>보조 기관명</label>
              <input className="field-input" value={theme.brandSub} onChange={(e) => patchTheme({ brandSub: e.target.value })} />
            </div>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>대표 슬로건</label>
            <input className="field-input" value={theme.slogan} onChange={(e) => patchTheme({ slogan: e.target.value })} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", background: "#f8fafc", padding: 12, borderRadius: 10 }}>
            <img
              src={theme.logoUrl || "/brand/ai4ax-logo.png"}
              alt="현재 로고"
              style={{ height: 48, width: "auto", objectFit: "contain", background: "#fff", padding: 6, borderRadius: 8, border: "1px solid #e2e8f0" }}
            />
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>반응형 로고 이미지 (PC·스마트폰 자동 크기 대응)</div>
              <div style={{ fontSize: 12, color: "#64748b" }}>{theme.logoUrl}</div>
            </div>
            <label className="btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={14} /> {uploading ? "업로드 중..." : "로고 변경"}
              <input type="file" accept="image/*" hidden onChange={handleLogoUpload} />
            </label>
          </div>

          {/* Presets */}
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>원클릭 테마 프리셋</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {THEME_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => patchTheme(p.patch)}
                >
                  <span style={{ width: 12, height: 12, borderRadius: "50%", background: p.patch.darkBg, display: "inline-block" }} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Color Pickers */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
            {(
              [
                ["bg", "페이지 배경"],
                ["panel", "보조 패널"],
                ["surface", "카드 표면"],
                ["darkBg", "히어로·네이비"],
                ["accent", "포인트 블루"],
                ["spark", "ON 스파크 강조"],
                ["signal", "마감 경고색"],
                ["ink", "본문 텍스트"],
              ] as [keyof ThemeConfig, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 10px",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                <input
                  type="color"
                  value={String(theme[key])}
                  onChange={(e) => patchTheme({ [key]: e.target.value })}
                  style={{ width: 28, height: 28, border: 0, padding: 0, cursor: "pointer" }}
                />
                <span>
                  {label}
                  <br />
                  <small style={{ color: "#64748b", fontWeight: 500 }}>{String(theme[key])}</small>
                </span>
              </label>
            ))}
          </div>

          {/* Typography & Radius */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>기본 글꼴</label>
              <select
                className="field-select"
                value={theme.fontFamily}
                onChange={(e) => patchTheme({ fontFamily: e.target.value as ThemeConfig["fontFamily"] })}
              >
                <option value="pretendard">Pretendard (권장)</option>
                <option value="noto">Noto Sans KR</option>
                <option value="nanum">나눔고딕</option>
                <option value="system">시스템 기본 글꼴</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                카드 모서리 ({theme.radius}px)
              </label>
              <input
                type="range"
                min={0}
                max={20}
                value={theme.radius}
                onChange={(e) => patchTheme({ radius: Number(e.target.value) })}
                style={{ width: "100%", marginTop: 10 }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                버튼 모서리 ({theme.btnRadius}px)
              </label>
              <input
                type="range"
                min={0}
                max={16}
                value={theme.btnRadius}
                onChange={(e) => patchTheme({ btnRadius: Number(e.target.value) })}
                style={{ width: "100%", marginTop: 10 }}
              />
            </div>
          </div>
        </div>

        {/* Live Mini Preview */}
        <div className="admin-card" style={{ background: theme.bg, color: theme.ink }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: theme.sub, marginBottom: 10 }}>
            실시간 디자인 미리보기 (저장 전 확인)
          </div>
          <div
            style={{
              background: theme.surface,
              border: `1px solid ${theme.line}`,
              borderRadius: theme.radius,
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <img src={theme.logoUrl || "/brand/ai4ax-logo.png"} alt="" style={{ height: 28, width: "auto" }} />
              <strong style={{ color: theme.darkBg }}>{theme.brandName}</strong>
              <span style={{ fontSize: 11, color: theme.sub }}>{theme.brandSub}</span>
            </div>
            <span
              style={{
                background: theme.accent,
                color: "#fff",
                padding: "4px 10px",
                borderRadius: theme.btnRadius,
                fontSize: 11.5,
                fontWeight: 700,
              }}
            >
              내 맞춤
            </span>
          </div>

          <div
            style={{
              background: theme.darkBg,
              color: "#fff",
              borderRadius: theme.radius,
              padding: 18,
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 11.5, color: theme.spark, fontWeight: 700 }}>{theme.slogan}</div>
            <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>내게 맞는 AI·SW 기회</div>
            <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
              <span style={{ background: "#fff", color: theme.darkBg, padding: "5px 12px", borderRadius: theme.btnRadius, fontSize: 12, fontWeight: 700 }}>
                공고 찾기
              </span>
              <span style={{ background: theme.signal, color: "#fff", padding: "5px 10px", borderRadius: theme.btnRadius, fontSize: 12, fontWeight: 700 }}>
                D-2 마감
              </span>
            </div>
          </div>

          <div
            style={{
              background: theme.surface,
              border: `1px solid ${theme.line}`,
              borderRadius: theme.radius,
              padding: 14,
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>[장학] 첨단산업 인재양성 AI부트캠프</div>
            <div style={{ fontSize: 12, color: theme.sub, marginTop: 4 }}>부산대 AI융합교육원 · 학부 3~4학년</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SectionsEditor(props: ConfigEditorProps) {
  const { draft, onChangeDraft } = props;
  const sorted = [...draft.sections].sort((a, b) => a.order - b.order);

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...sorted];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeDraft({
      ...draft,
      sections: next.map((s, i) => ({ ...s, order: i })),
    });
  };

  const updateSec = (id: string, patch: Partial<(typeof sorted)[number]>) => {
    onChangeDraft({
      ...draft,
      sections: draft.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  return (
    <div>
      <ConfigWorkflowBar {...props} />
      <div className="admin-card">
        <h3 style={{ margin: "0 0 6px", fontSize: 17, fontWeight: 800 }}>홈 화면 섹션 표시 및 순서 관리</h3>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>
          각 섹션의 노출 여부(표시/숨김), 순서, 제목·부제목을 변경한 뒤 [초안 저장] → [미리보기] → [승인]으로 반영하세요.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {sorted.map((s, idx) => (
            <div
              key={s.id}
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr auto",
                gap: 12,
                alignItems: "center",
                padding: 14,
                border: "1px solid #e2e8f0",
                borderRadius: 10,
                background: s.visible ? "#fff" : "#f8fafc",
                opacity: s.visible ? 1 : 0.68,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="위로">
                  <ArrowUp size={14} />
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={() => move(idx, 1)} disabled={idx === sorted.length - 1} aria-label="아래로">
                  <ArrowDown size={14} />
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10 }}>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#124eaa" }}>{s.type}</span>
                  <input
                    className="field-input"
                    style={{ marginTop: 4 }}
                    value={s.title}
                    onChange={(e) => updateSec(s.id, { title: e.target.value })}
                  />
                </div>
                <div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b" }}>보조 설명</span>
                  <input
                    className="field-input"
                    style={{ marginTop: 4 }}
                    value={s.subtitle}
                    onChange={(e) => updateSec(s.id, { subtitle: e.target.value })}
                  />
                </div>
              </div>

              <button
                type="button"
                className={`btn-sm ${s.visible ? "btn-fill btn-accent" : "btn-outline"}`}
                onClick={() => updateSec(s.id, { visible: !s.visible })}
              >
                {s.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                {s.visible ? "표시 중" : "숨김"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MenusEditor(props: ConfigEditorProps) {
  const { draft, onChangeDraft } = props;
  const sorted = [...draft.menus].sort((a, b) => a.order - b.order);

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...sorted];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeDraft({
      ...draft,
      menus: next.map((m, i) => ({ ...m, order: i })),
    });
  };

  const updateMenu = (id: string, patch: Partial<(typeof sorted)[number]>) => {
    onChangeDraft({
      ...draft,
      menus: draft.menus.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  };

  const addMenu = () => {
    const id = `menu-${Date.now().toString(36)}`;
    onChangeDraft({
      ...draft,
      menus: [
        ...draft.menus,
        {
          id,
          label: "새 메뉴",
          target: "https://swedu.pusan.ac.kr/swedu/index.do",
          visible: true,
          order: draft.menus.length,
          badge: "",
        },
      ],
    });
  };

  const removeMenu = (id: string) => {
    onChangeDraft({
      ...draft,
      menus: draft.menus.filter((m) => m.id !== id).map((m, i) => ({ ...m, order: i })),
    });
  };

  return (
    <div>
      <ConfigWorkflowBar {...props} />
      <div className="admin-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>상단 · 모바일 메뉴 관리</h3>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
              내부 탭(`mine`, `all`, `calendar`, `programs`, `community`, `saved`, `about`) 또는 외부 URL(`https://...`)을 연결할 수 있습니다.
            </p>
          </div>
          <button type="button" className="btn-fill btn-sm" onClick={addMenu}>
            <Plus size={14} /> 메뉴 추가
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {sorted.map((m, idx) => (
            <div
              key={m.id}
              style={{
                display: "grid",
                gridTemplateColumns: "auto 160px 1fr 110px auto auto",
                gap: 8,
                alignItems: "center",
                padding: 10,
                border: "1px solid #e2e8f0",
                borderRadius: 8,
              }}
            >
              <div style={{ display: "flex", gap: 4 }}>
                <button type="button" className="btn-outline btn-sm" onClick={() => move(idx, -1)} disabled={idx === 0}>
                  <ArrowUp size={13} />
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={() => move(idx, 1)} disabled={idx === sorted.length - 1}>
                  <ArrowDown size={13} />
                </button>
              </div>
              <input
                className="field-input"
                value={m.label}
                onChange={(e) => updateMenu(m.id, { label: e.target.value })}
                placeholder="메뉴명"
              />
              <input
                className="field-input"
                value={m.target}
                onChange={(e) => updateMenu(m.id, { target: e.target.value })}
                placeholder="mine / all / https://..."
              />
              <input
                className="field-input"
                value={m.badge || ""}
                onChange={(e) => updateMenu(m.id, { badge: e.target.value })}
                placeholder="배지 (예: NEW)"
              />
              <button
                type="button"
                className={`btn-sm ${m.visible ? "btn-fill btn-accent" : "btn-outline"}`}
                onClick={() => updateMenu(m.id, { visible: !m.visible })}
              >
                {m.visible ? "노출" : "숨김"}
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => removeMenu(m.id)}
                title="메뉴 삭제"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PagesAndQuickMenuEditor(props: ConfigEditorProps) {
  const { draft, onChangeDraft } = props;
  const { about } = draft;

  const patchAbout = (patch: Partial<typeof about>) => {
    onChangeDraft({ ...draft, about: { ...about, ...patch } });
  };

  return (
    <div>
      <ConfigWorkflowBar {...props} />
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {/* About / Footer Text */}
        <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>AI융합교육원 소개 · 연락처 · 푸터 텍스트</h3>
          <div>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>기관 소개 제목</label>
            <input className="field-input" value={about.introTitle} onChange={(e) => patchAbout({ introTitle: e.target.value })} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>기관 소개 본문</label>
            <textarea className="field-textarea" value={about.introBody} onChange={(e) => patchAbout({ introBody: e.target.value })} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>핵심 비전 문구</label>
            <input className="field-input" value={about.vision} onChange={(e) => patchAbout({ vision: e.target.value })} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr", gap: 10 }}>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>주소</label>
              <input className="field-input" value={about.address} onChange={(e) => patchAbout({ address: e.target.value })} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>대표 전화</label>
              <input className="field-input" value={about.tel} onChange={(e) => patchAbout({ tel: e.target.value })} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>대표 이메일</label>
              <input className="field-input" value={about.email} onChange={(e) => patchAbout({ email: e.target.value })} />
            </div>
          </div>
          <div>
            <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>푸터 안내 문구</label>
            <textarea className="field-textarea" style={{ minHeight: 74 }} value={about.footerNotice} onChange={(e) => patchAbout({ footerNotice: e.target.value })} />
          </div>
        </div>

        {/* Quick Menu 8종 */}
        <div className="admin-card">
          <h3 style={{ margin: "0 0 12px", fontSize: 17, fontWeight: 800 }}>Quick Menu 바로가기 편집</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
            {draft.quickMenus.map((q, idx) => (
              <div key={q.id} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                <input
                  className="field-input"
                  value={q.title}
                  onChange={(e) => {
                    const next = [...draft.quickMenus];
                    next[idx] = { ...q, title: e.target.value };
                    onChangeDraft({ ...draft, quickMenus: next });
                  }}
                  placeholder="메뉴명"
                />
                <input
                  className="field-input"
                  value={q.desc}
                  onChange={(e) => {
                    const next = [...draft.quickMenus];
                    next[idx] = { ...q, desc: e.target.value };
                    onChangeDraft({ ...draft, quickMenus: next });
                  }}
                  placeholder="한 줄 설명"
                />
                <input
                  className="field-input"
                  value={q.url}
                  onChange={(e) => {
                    const next = [...draft.quickMenus];
                    next[idx] = { ...q, url: e.target.value };
                    onChangeDraft({ ...draft, quickMenus: next });
                  }}
                  placeholder="연결 URL 또는 #calendar"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
