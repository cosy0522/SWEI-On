"use client";

import React, { useState } from "react";
import { Building2, ExternalLink, MapPin, Phone, Mail, CheckCircle2, X } from "lucide-react";
import type { SiteConfig } from "@/lib/cms-types";

export function ProgramsPanel({ config }: { config: SiteConfig }) {
  const groups = ["전체", "AI교육", "AI부트캠프", "산학협력", "가치확산"] as const;
  const [group, setGroup] = useState<(typeof groups)[number]>("전체");

  const list =
    group === "전체"
      ? config.programTracks
      : config.programTracks.filter((t) => t.group === group);

  return (
    <div className="wrap panel-page">
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>AI융합교육원 교육 · 사업 안내</h2>
        <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--sub)" }}>
          SW중심대학사업과 첨단산업 인재양성 AI부트캠프의 4대 핵심 교육·산학·가치확산 트랙을 한눈에 살펴보세요.
        </p>
      </div>

      <div className="chips-row">
        {groups.map((g) => (
          <button
            key={g}
            type="button"
            className={`chip-btn ${group === g ? "active" : ""}`}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
          gap: 16,
        }}
      >
        {list.map((track) => (
          <article
            key={track.id}
            className="admin-card"
            style={{ display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="tag-pill">{track.group}</span>
              {track.link ? (
                <a
                  href={track.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12.5, color: "var(--accent)", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 4 }}
                >
                  상세 안내 <ExternalLink size={13} />
                </a>
              ) : null}
            </div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "var(--dark-bg)" }}>
              {track.title}
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: "var(--sub)", lineHeight: 1.55 }}>
              {track.summary}
            </p>
            <ul style={{ margin: "4px 0", paddingLeft: 18, fontSize: 13.5, color: "var(--ink)", display: "flex", flexDirection: "column", gap: 5 }}>
              {track.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
            <div
              style={{
                marginTop: "auto",
                paddingTop: 10,
                borderTop: "1px solid var(--line)",
                fontSize: 12.5,
                color: "var(--sub)",
              }}
            >
              <b>대상:</b> {track.target}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AboutPanel({ config }: { config: SiteConfig }) {
  const { about } = config;
  return (
    <div className="wrap panel-page">
      <div
        className="dark-surface"
        style={{
          background: "var(--dark-bg)",
          color: "#fff",
          borderRadius: "calc(var(--radius) + 4px)",
          padding: "28px 30px",
          marginBottom: 22,
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto",
          gap: 20,
          alignItems: "center",
        }}
      >
        <div>
          <span style={{ color: "var(--spark)", fontSize: 13, fontWeight: 700 }}>
            ACEI · Pusan National University
          </span>
          <h2 style={{ margin: "6px 0 10px", fontSize: "clamp(22px, 2.5vw, 30px)", fontWeight: 800 }}>
            {about.introTitle}
          </h2>
          <p style={{ margin: 0, fontSize: 15, color: "var(--dark-sub)", lineHeight: 1.7 }}>
            {about.introBody}
          </p>
          <div
            style={{
              marginTop: 14,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "var(--dark-field)",
              border: "1px solid var(--dark-line)",
              borderRadius: 999,
              padding: "8px 16px",
              fontSize: 13.5,
              fontWeight: 700,
              color: "#fff",
            }}
          >
            <CheckCircle2 size={16} color="var(--spark)" />
            {about.vision}
          </div>
        </div>
        {config.theme.logoUrl ? (
          <img
            src={config.theme.logoUrl}
            alt={config.theme.logoAlt}
            style={{ width: 112, height: "auto", objectFit: "contain", background: "rgba(255,255,255,0.95)", padding: 12, borderRadius: 16 }}
          />
        ) : null}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 }}>
        {/* History */}
        <section className="admin-card">
          <h3 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 800 }}>연혁</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {about.history.map((h, i) => (
              <div key={i} style={{ display: "flex", gap: 14, alignItems: "baseline" }}>
                <span style={{ fontWeight: 800, color: "var(--accent)", minWidth: 48 }}>{h.year}</span>
                <span style={{ fontSize: 14, color: "var(--ink)" }}>{h.detail}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Organization Chart */}
        <section className="admin-card">
          <h3 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 800 }}>조직 및 담당 업무</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {about.orgChart.map((o, i) => (
              <div
                key={i}
                style={{
                  padding: "10px 12px",
                  background: "var(--bg)",
                  borderRadius: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 14 }}>
                  <span><Building2 size={14} style={{ verticalAlign: "-2px", marginRight: 5 }} />{o.team}</span>
                  <span style={{ color: "var(--accent)" }}>{o.tel}</span>
                </div>
                <div style={{ fontSize: 13, color: "var(--sub)", marginTop: 3 }}>{o.role}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Location & Contact */}
        <section className="admin-card">
          <h3 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 800 }}>오시는 길 · 문의처</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <MapPin size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{about.address}</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Phone size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>TEL: {about.tel}</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Mail size={18} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{about.email}</span>
            </div>
          </div>

          <h4 style={{ margin: "18px 0 8px", fontSize: 14, fontWeight: 800 }}>관련 사이트</h4>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {about.relatedSites.map((s, i) => (
              <a
                key={i}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline btn-sm"
              >
                {s.name} <ExternalLink size={12} />
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function FeedbackModal({
  initialNoticeTitle,
  onClose,
}: {
  initialNoticeTitle?: string;
  onClose: () => void;
}) {
  const [kind, setKind] = useState(initialNoticeTitle ? "wrong-info" : "idea");
  const [message, setMessage] = useState("");
  const [noticeTitle, setNoticeTitle] = useState(initialNoticeTitle || "");
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch("/api/public/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          message,
          noticeTitle: noticeTitle || null,
          device: typeof window !== "undefined" && window.innerWidth < 720 ? "mobile" : "desktop",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", text: data.error || "전송에 실패했습니다." });
      } else {
        setStatus({ type: "ok", text: "의견이 정상 접수되었습니다. 확인 후 반영하겠습니다!" });
        setMessage("");
      }
    } catch {
      setStatus({ type: "err", text: "네트워크 오류가 발생했습니다." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box" style={{ maxWidth: 560, background: "var(--surface)", padding: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>의견 보내기 · 정보 오류 제보</h3>
          <button type="button" className="rail-arrow" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="chips-row" style={{ marginBottom: 0 }}>
            {[
              ["wrong-info", "정보가 틀렸어요"],
              ["missing", "빠진 공고 제보"],
              ["idea", "기능 제안"],
              ["bug", "오류 신고"],
              ["other", "기타/정정 요청"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`chip-btn ${kind === val ? "active" : ""}`}
                onClick={() => setKind(val)}
              >
                {label}
              </button>
            ))}
          </div>

          {noticeTitle ? (
            <div style={{ background: "var(--bg)", padding: "8px 12px", borderRadius: 8, fontSize: 13, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>관련 공고: <b>{noticeTitle}</b></span>
              <button type="button" onClick={() => setNoticeTitle("")} style={{ color: "var(--sub)", fontSize: 12 }}>지우기</button>
            </div>
          ) : null}

          <textarea
            className="field-textarea"
            placeholder="틀린 마감일, 추가 희망 공고, 개선 아이디어를 자유롭게 적어 주세요."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />

          {status ? (
            <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: status.type === "ok" ? "#15803d" : "var(--signal)" }}>
              {status.text}
            </p>
          ) : null}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-outline btn-sm" onClick={onClose}>
              닫기
            </button>
            <button type="submit" className="btn-fill btn-sm" disabled={sending}>
              {sending ? "전송 중..." : "의견 보내기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
