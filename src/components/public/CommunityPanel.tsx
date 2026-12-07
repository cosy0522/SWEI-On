"use client";

import React, { useMemo, useState } from "react";
import { Download, MessageSquarePlus, Pin, X } from "lucide-react";
import { BOARD_LABELS, BOARD_TYPES, type BoardType } from "@/lib/cms-types";
import type { PublicCommunityPost } from "@/lib/public-data";

interface CommunityPanelProps {
  posts: PublicCommunityPost[];
  initialBoard?: BoardType;
  onPostCreated: () => void;
}

export function CommunityPanel({
  posts,
  initialBoard = "NOTICE",
  onPostCreated,
}: CommunityPanelProps) {
  const [board, setBoard] = useState<BoardType>(initialBoard);
  const [selected, setSelected] = useState<PublicCommunityPost | null>(null);
  const [writeOpen, setWriteOpen] = useState(false);
  const [formTitle, setFormTitle] = useState("");
  const [formAuthor, setFormAuthor] = useState("");
  const [formContent, setFormContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");

  const filtered = useMemo(
    () => posts.filter((p) => p.boardType === board),
    [posts, board]
  );

  const canUserWrite = board === "QNA" || board === "FREE";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canUserWrite) return;
    setSubmitting(true);
    setMsg("");
    try {
      const res = await fetch("/api/public/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          boardType: board,
          title: formTitle,
          authorName: formAuthor,
          content: formContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "등록하지 못했습니다.");
      } else {
        setFormTitle("");
        setFormAuthor("");
        setFormContent("");
        setWriteOpen(false);
        onPostCreated();
      }
    } catch {
      setMsg("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="wrap panel-page">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>커뮤니티 · 자료실 · 갤러리</h2>
          <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--sub)" }}>
            부산대학교 AI융합교육원 공지, 서식 자료실, Q&A 질문·답변, 홍보자료와 현장 갤러리를 한곳에서 확인하세요.
          </p>
        </div>

        {canUserWrite ? (
          <button
            type="button"
            className="btn-fill btn-accent"
            onClick={() => setWriteOpen((v) => !v)}
          >
            <MessageSquarePlus size={16} />
            {board === "QNA" ? "질문 작성하기" : "자유글 작성하기"}
          </button>
        ) : null}
      </div>

      {/* Board Tabs */}
      <div className="chips-row">
        {BOARD_TYPES.map((b) => {
          const count = posts.filter((p) => p.boardType === b).length;
          return (
            <button
              key={b}
              type="button"
              className={`chip-btn ${board === b ? "active" : ""}`}
              onClick={() => {
                setBoard(b);
                setWriteOpen(false);
              }}
            >
              {BOARD_LABELS[b]} <b>{count}</b>
            </button>
          );
        })}
      </div>

      {/* User Write Form for Q&A / Free */}
      {writeOpen && canUserWrite ? (
        <form
          onSubmit={handleSubmit}
          className="admin-card"
          style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
            {board === "QNA" ? "AI융합교육원 Q&A 질문 남기기" : "자유게시판 글 작성"}
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 220px", gap: 10 }}>
            <input
              className="field-input"
              placeholder="제목을 입력하세요"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              required
            />
            <input
              className="field-input"
              placeholder="작성자 닉네임 (예: 컴공3학년)"
              value={formAuthor}
              onChange={(e) => setFormAuthor(e.target.value)}
              required
            />
          </div>
          <textarea
            className="field-textarea"
            placeholder="내용을 입력하세요. 개인정보(학번·전화번호)는 적지 말아 주세요."
            value={formContent}
            onChange={(e) => setFormContent(e.target.value)}
            required
          />
          {msg ? <p style={{ margin: 0, color: "var(--signal)", fontSize: 13 }}>{msg}</p> : null}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="btn-outline btn-sm" onClick={() => setWriteOpen(false)}>
              취소
            </button>
            <button type="submit" className="btn-fill btn-sm" disabled={submitting}>
              {submitting ? "등록 중..." : "등록하기"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Card Grid for GALLERY / PRESS, List for others */}
      {filtered.length === 0 ? (
        <div className="admin-card" style={{ textAlign: "center", color: "var(--sub)", padding: 36 }}>
          등록된 게시글이 없습니다.
        </div>
      ) : board === "GALLERY" || board === "PRESS" ? (
        <div className="notice-grid">
          {filtered.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p)}
              className="card-wrap"
              style={{ textAlign: "left" }}
            >
              <div className="poster-box">
                <div className="ph-ticket" data-tone={idx % 8}>
                  <div className="ph-head">
                    <span>{BOARD_LABELS[board]}</span>
                    <span>{p.createdAt.slice(0, 10)}</span>
                  </div>
                  <div className="ph-cut" />
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 700, lineHeight: 1.45 }}>
                    {p.title}
                  </p>
                  <div className="ph-foot">
                    <span>{p.authorName}</span>
                    <b>VIEW →</b>
                  </div>
                </div>
                {p.thumbnailUrl ? (
                  <img src={p.thumbnailUrl} alt={p.title} className="poster-img" loading="lazy" />
                ) : null}
              </div>
              <div className="card-body">
                <h3 className="card-title">{p.title}</h3>
                <p style={{ margin: 0, fontSize: 13, color: "var(--sub)", lineHeight: 1.5 }}>
                  {p.content.slice(0, 90)}
                  {p.content.length > 90 ? "…" : ""}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p)}
              className="admin-card"
              style={{
                textAlign: "left",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 14,
                padding: "16px 18px",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                  {p.isPinned ? (
                    <span className="tag-pill">
                      <Pin size={11} style={{ marginRight: 3 }} />
                      고정
                    </span>
                  ) : null}
                  {p.boardType === "QNA" ? (
                    <span
                      className={`status-pill ${
                        p.answerContent ? "status-PUBLISHED" : "status-PENDING_REVIEW"
                      }`}
                    >
                      {p.answerContent ? "답변 완료" : "답변 대기"}
                    </span>
                  ) : null}
                  {p.attachments.length > 0 ? (
                    <span className="tag-pill prog">첨부 {p.attachments.length}</span>
                  ) : null}
                </div>
                <div style={{ fontSize: 15.5, fontWeight: 700, color: "var(--ink)" }}>{p.title}</div>
                <div style={{ fontSize: 12.5, color: "var(--sub)", marginTop: 4 }}>
                  {p.authorName} · {p.createdAt.slice(0, 10)} · 조회 {p.viewCount}
                </div>
              </div>
              <span className="btn-outline btn-sm">보기</span>
            </button>
          ))}
        </div>
      )}

      {/* Post Reader Modal */}
      {selected ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="modal-box" style={{ maxWidth: 740, background: "var(--surface)", padding: 26 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
              <div>
                <span className="tag-pill">{BOARD_LABELS[selected.boardType as BoardType] || selected.boardType}</span>
                <h3 style={{ margin: "8px 0 4px", fontSize: 21, fontWeight: 800 }}>{selected.title}</h3>
                <p style={{ margin: 0, fontSize: 13, color: "var(--sub)" }}>
                  {selected.authorName} · {selected.createdAt.slice(0, 10)}
                </p>
              </div>
              <button
                type="button"
                aria-label="닫기"
                onClick={() => setSelected(null)}
                className="rail-arrow"
              >
                <X size={18} />
              </button>
            </div>

            {selected.thumbnailUrl ? (
              <img
                src={selected.thumbnailUrl}
                alt={selected.title}
                style={{ width: "100%", maxHeight: 360, objectFit: "cover", borderRadius: 10, marginTop: 16 }}
              />
            ) : null}

            <div
              style={{
                marginTop: 18,
                padding: "16px 0",
                borderTop: "1px solid var(--line)",
                whiteSpace: "pre-wrap",
                fontSize: 15,
                lineHeight: 1.7,
              }}
            >
              {selected.content}
            </div>

            {selected.attachments.length > 0 ? (
              <div
                style={{
                  background: "var(--bg)",
                  borderRadius: 10,
                  padding: 14,
                  marginTop: 12,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>첨부파일</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {selected.attachments.map((a, i) => (
                    <a
                      key={i}
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        color: "var(--accent)",
                        fontSize: 13.5,
                        fontWeight: 600,
                      }}
                    >
                      <Download size={15} />
                      {a.name}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            {selected.answerContent ? (
              <div
                style={{
                  marginTop: 16,
                  background: "#eef5ff",
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  padding: 16,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--accent)", marginBottom: 6 }}>
                  AI융합교육원 공식 답변
                </div>
                <div style={{ whiteSpace: "pre-wrap", fontSize: 14.5, lineHeight: 1.65 }}>
                  {selected.answerContent}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
