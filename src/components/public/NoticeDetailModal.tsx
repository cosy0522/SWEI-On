"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  CalendarPlus,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Heart,
  Loader2,
  Share2,
  X,
} from "lucide-react";
import {
  buildGoogleCalendarUrl,
  extractAwards,
  formatDdayBadge,
  type PublicNotice,
} from "@/lib/matching";

interface OriginalArticleData {
  ok: boolean;
  directUrl: string;
  html?: string;
  attachments?: { name: string; url: string }[];
  meta?: { postedAt?: string; author?: string };
  error?: string;
  note?: string;
}

interface NoticeDetailModalProps {
  notice: PublicNotice;
  relatedNotices: PublicNotice[];
  isSaved: boolean;
  isInterested: boolean;
  onClose: () => void;
  onSelectRelated: (notice: PublicNotice) => void;
  onToggleSave: (notice: PublicNotice) => void;
  onToggleInterest: (notice: PublicNotice) => void;
  onReportError: (noticeTitle: string) => void;
}

export function NoticeDetailModal({
  notice,
  relatedNotices,
  isSaved,
  isInterested,
  onClose,
  onSelectRelated,
  onToggleSave,
  onToggleInterest,
  onReportError,
}: NoticeDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [origLoading, setOrigLoading] = useState(false);
  const [origData, setOrigData] = useState<OriginalArticleData | null>(null);
  const [origExpanded, setOrigExpanded] = useState(true);
  const originalSecRef = useRef<HTMLDivElement>(null);

  const badge = formatDdayBadge(notice.endDate);
  const awards = extractAwards(notice);
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/#notice-${notice.id}`
      : "";
  const gcalUrl = buildGoogleCalendarUrl(notice, shareUrl);

  // Automatically fetch the real original notice body & attachments directly on open
  useEffect(() => {
    let active = true;
    setOrigData(null);
    setOrigExpanded(true);
    if (!notice.url) return;

    setOrigLoading(true);
    fetch(`/api/public/notices/${notice.id}/original`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: OriginalArticleData) => {
        if (active) setOrigData(d);
      })
      .catch(() => {
        if (active) {
          setOrigData({
            ok: false,
            directUrl: notice.url,
            error: "원문 내용을 불러오지 못했습니다. 아래 직통 링크를 이용해 주세요.",
          });
        }
      })
      .finally(() => {
        if (active) setOrigLoading(false);
      });

    return () => {
      active = false;
    };
  }, [notice.id, notice.url]);

  async function handleShare() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // ignore
    }
  }

  function scrollToOriginal() {
    setOrigExpanded(true);
    setTimeout(() => {
      originalSecRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  const infoRows: [string, string][] = [
    ["지원 대상 요약", notice.target || "원문 확인"],
    ["접수 기간", notice.applyPeriod || "원문 확인"],
    ["진행 일정", notice.schedule || "원문 확인"],
    ["모집 규모", notice.scale || "원문 확인"],
    ["혜택·지원 내용", notice.benefit || "원문 확인"],
    ["신청 방법", notice.howToApply || "원문 참조"],
  ];

  const directUrl = origData?.directUrl || notice.url;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={notice.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box">
        {/* Top Dark Hero */}
        <div
          className="dark-surface"
          style={{
            background: "var(--dark-bg)",
            color: "#fff",
            padding: "26px 28px",
            position: "relative",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            style={{
              position: "absolute",
              top: 16,
              right: 16,
              width: 38,
              height: 38,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.12)",
              color: "#fff",
              display: "grid",
              placeItems: "center",
            }}
          >
            <X size={20} />
          </button>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.14)",
                fontSize: 12,
                fontWeight: 700,
                color: "var(--spark)",
              }}
            >
              {notice.subcategory}
            </span>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "var(--accent)",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {notice.programType}
            </span>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: badge.tone === "soon" ? "var(--signal)" : "rgba(255,255,255,0.18)",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {badge.label}
              {notice.endDate ? ` · ${notice.endDate} 마감` : ""}
            </span>
          </div>

          <h2
            style={{
              margin: "0 36px 8px 0",
              fontSize: "clamp(20px, 2.4vw, 26px)",
              lineHeight: 1.32,
              fontWeight: 800,
            }}
          >
            {notice.title}
          </h2>
          <p style={{ margin: "0 0 18px", fontSize: 14, color: "var(--dark-sub)" }}>
            {notice.org} · 게시일 {notice.postedOn} · 조회 {notice.viewCount} · 관심{" "}
            {notice.interestCount}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {directUrl ? (
              <a
                href={directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-fill"
              >
                <ExternalLink size={16} />
                원문 보기 · 신청 (직통)
              </a>
            ) : null}
            <button
              type="button"
              className="btn-outline"
              onClick={scrollToOriginal}
            >
              <FileText size={16} />
              공지 원문 바로보기
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => onToggleSave(notice)}
            >
              <Bookmark size={16} fill={isSaved ? "currentColor" : "none"} />
              {isSaved ? "저장됨" : "저장"}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => onToggleInterest(notice)}
            >
              <Heart size={16} fill={isInterested ? "currentColor" : "none"} />
              {isInterested ? "관심 취소" : "관심"}
            </button>
            <button type="button" className="btn-outline" onClick={handleShare}>
              <Share2 size={16} />
              {copied ? "링크 복사됨" : "공유"}
            </button>
            {gcalUrl ? (
              <a
                href={gcalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline"
              >
                <CalendarPlus size={16} />
                구글 캘린더
              </a>
            ) : null}
          </div>
        </div>

        {/* Body Content */}
        <div style={{ padding: "22px 26px 28px" }}>
          {/* Quick Summary Strip */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 10,
              marginBottom: 16,
            }}
          >
            <div className="admin-card" style={{ padding: "12px 14px" }}>
              <div style={{ fontSize: 11.5, color: "var(--sub)", fontWeight: 700 }}>주관·구분</div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}>
                {notice.org} ({notice.origin})
              </div>
            </div>
            <div className="admin-card" style={{ padding: "12px 14px" }}>
              <div style={{ fontSize: 11.5, color: "var(--sub)", fontWeight: 700 }}>마감 일정</div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}>
                {notice.endDate ? `${badge.label} (${notice.endDate})` : "원문 확인"}
              </div>
            </div>
            <div className="admin-card" style={{ padding: "12px 14px" }}>
              <div style={{ fontSize: 11.5, color: "var(--sub)", fontWeight: 700 }}>핵심 혜택</div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}>
                {awards.length
                  ? awards.map(([k, v]) => `${k} ${v}`).slice(0, 2).join(" · ")
                  : notice.benefit.slice(0, 40) || "원문 확인"}
              </div>
            </div>
          </div>

          {notice.posterUrl ? (
            <div
              style={{
                marginBottom: 18,
                borderRadius: "var(--radius)",
                overflow: "hidden",
                border: "1px solid var(--line)",
                background: "#fff",
                textAlign: "center",
              }}
            >
              <img
                src={notice.posterUrl}
                alt={`${notice.title} 포스터`}
                style={{ maxWidth: "100%", maxHeight: 460, objectFit: "contain" }}
              />
            </div>
          ) : null}

          {/* Detail Info Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 12,
              marginBottom: 18,
            }}
          >
            {infoRows.map(([label, val]) => (
              <div
                key={label}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderRadius: "var(--radius)",
                  padding: "13px 15px",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)", marginBottom: 4 }}>
                  {label}
                </div>
                <div style={{ fontSize: 14, color: "var(--ink)", lineHeight: 1.55 }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Embedded Real Original Notice Content Viewer */}
          <div ref={originalSecRef} className="original-article-box">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                paddingBottom: 12,
                marginBottom: 14,
                borderBottom: "1px solid var(--line)",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                  <FileText size={17} color="var(--accent)" />
                  공지 원문 상세 내용 (실시간 연동)
                </h3>
                {origData?.meta?.postedAt ? (
                  <div style={{ fontSize: 12, color: "var(--sub)", marginTop: 2 }}>
                    원문 작성일: {origData.meta.postedAt}
                    {origData.meta.author ? ` · 작성자: ${origData.meta.author}` : ""}
                  </div>
                ) : null}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setOrigExpanded((v) => !v)}
                >
                  {origExpanded ? "원문 접기" : "원문 펼치기"}
                </button>
                {directUrl ? (
                  <a
                    href={directUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-fill btn-accent btn-sm"
                  >
                    <ExternalLink size={13} /> 원문 새 창 열기
                  </a>
                ) : null}
              </div>
            </div>

            {origExpanded ? (
              origLoading ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "20px 0", color: "var(--sub)", fontSize: 14 }}>
                  <Loader2 size={18} className="animate-spin" />
                  부산대학교 AI융합교육원 공지 원문을 직접 불러오고 있습니다...
                </div>
              ) : origData?.html ? (
                <>
                  {/* Direct Attachments from Original Notice */}
                  {origData.attachments && origData.attachments.length > 0 ? (
                    <div
                      style={{
                        background: "var(--bg)",
                        borderRadius: 8,
                        padding: "12px 14px",
                        marginBottom: 16,
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--dark-bg)", marginBottom: 6 }}>
                        원문 첨부파일 ({origData.attachments.length}건)
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {origData.attachments.map((att, i) => (
                          <a
                            key={i}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: 13.5,
                              fontWeight: 600,
                              color: "var(--accent)",
                            }}
                          >
                            <Download size={14} />
                            {att.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div
                    className="original-article-body"
                    dangerouslySetInnerHTML={{ __html: origData.html }}
                  />
                </>
              ) : (
                <div style={{ fontSize: 13.5, color: "var(--sub)", padding: "8px 0" }}>
                  {origData?.error || origData?.note || "원문 본문 미리보기를 불러올 수 없습니다. 상단 '원문 새 창 열기' 버튼으로 바로 이동해 주세요."}
                </div>
              )
            ) : null}
          </div>

          {notice.trackTags.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 14, marginBottom: 14 }}>
              {notice.trackTags.map((t) => (
                <span key={t} className="tag-pill">
                  #{t}
                </span>
              ))}
            </div>
          ) : null}

          {notice.memo ? (
            <div
              style={{
                background: "var(--panel)",
                borderRadius: "var(--radius)",
                padding: "12px 15px",
                fontSize: 13.5,
                color: "var(--ink)",
                marginBottom: 16,
              }}
            >
              <b>안내 메모:</b> {notice.memo}
            </div>
          ) : null}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              paddingTop: 12,
              borderTop: "1px solid var(--line)",
            }}
          >
            <span style={{ fontSize: 12.5, color: "var(--sub)" }}>
              세부 자격·일정은 변동될 수 있으므로 신청 전 원문을 꼭 확인해 주세요.
            </span>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => onReportError(notice.title)}
            >
              <Flag size={14} />이 공고 정보 오류 제보
            </button>
          </div>

          {/* Related Notices */}
          {relatedNotices.length > 0 ? (
            <div style={{ marginTop: 24 }}>
              <h3 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 800 }}>
                함께 보면 좋은 관련 프로그램
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 10,
                }}
              >
                {relatedNotices.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectRelated(r)}
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--line)",
                      borderRadius: "var(--radius)",
                      padding: 12,
                      textAlign: "left",
                    }}
                  >
                    <div style={{ fontSize: 11.5, color: "var(--accent)", fontWeight: 700 }}>
                      {r.programType} · {r.endDate || "상시"}
                    </div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 700,
                        marginTop: 4,
                        color: "var(--ink)",
                        lineHeight: 1.35,
                      }}
                    >
                      {r.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
