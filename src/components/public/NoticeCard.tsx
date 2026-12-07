"use client";

import React, { useState } from "react";
import { Bookmark, Heart } from "lucide-react";
import {
  formatDdayBadge,
  toneIndexOf,
  type PublicNotice,
} from "@/lib/matching";

interface NoticeCardProps {
  notice: PublicNotice;
  whyText?: string;
  isSaved: boolean;
  isInterested: boolean;
  onSelect: (notice: PublicNotice) => void;
  onToggleSave: (notice: PublicNotice) => void;
  onToggleInterest: (notice: PublicNotice) => void;
}

export function NoticeCard({
  notice,
  whyText,
  isSaved,
  isInterested,
  onSelect,
  onToggleSave,
  onToggleInterest,
}: NoticeCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const badge = formatDdayBadge(notice.endDate);
  const tone = toneIndexOf(notice.subcategory);

  const facts: [string, string][] = [
    ["대상", notice.target],
    ["혜택", notice.benefit],
    ["기간", notice.applyPeriod],
  ].filter((x): x is [string, string] => Boolean(x[1] && x[1].trim()));

  const endShort = notice.endDate
    ? notice.endDate.slice(5).replace("-", ".")
    : "";

  const targetSummary =
    whyText ||
    [
      notice.course !== "전체" ? notice.course : "전체 대상",
      ...notice.depts.slice(0, 1),
      ...notice.colleges.slice(0, 1),
      ...notice.grades.map((g) => `${g}학년`),
    ]
      .filter(Boolean)
      .slice(0, 3)
      .join(" · ");

  return (
    <div className="card-wrap">
      <div className="card-actions-overlay">
        <button
          type="button"
          className={`icon-circle-btn ${isSaved ? "active-bm" : ""}`}
          aria-pressed={isSaved}
          aria-label={isSaved ? "저장 해제" : "공고 저장"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(notice);
          }}
        >
          <Bookmark size={15} fill={isSaved ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className={`icon-circle-btn ${isInterested ? "active-int" : ""}`}
          aria-pressed={isInterested}
          aria-label={isInterested ? "관심 취소" : "공고 관심"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleInterest(notice);
          }}
        >
          <Heart size={15} fill={isInterested ? "currentColor" : "none"} />
        </button>
      </div>

      <button
        type="button"
        className="card-link"
        onClick={() => onSelect(notice)}
      >
        <div className="poster-box">
          <span className={`dday-badge ${badge.tone}`}>
            {badge.label}
            {badge.dateShort ? <small>· {badge.dateShort}</small> : null}
          </span>

          <div className="ph-ticket" data-tone={tone} aria-hidden="true">
            <div className="ph-head">
              <span>{notice.subcategory || "프로그램"}</span>
              <span className="ph-org">{notice.org}</span>
            </div>
            <div className="ph-cut" />
            <dl className="ph-facts">
              {facts.slice(0, 3).map(([k, v]) => (
                <div className="ph-fact-row" key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="ph-foot">
              <span>{endShort ? "마감일" : "일정 확인"}</span>
              <b>{endShort || notice.statusLabel}</b>
            </div>
          </div>

          {notice.posterUrl && !imgFailed ? (
            <img
              src={notice.posterUrl}
              alt={`${notice.title} 포스터`}
              className="poster-img"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
            />
          ) : null}
        </div>

        <div className="card-body">
          <div className="card-tags">
            <span className={`tag-pill ${notice.origin === "교외" ? "out" : ""}`}>
              {notice.origin}
            </span>
            <span className="tag-pill prog">{notice.programType}</span>
            {notice.workflowStatus && notice.workflowStatus !== "PUBLISHED" ? (
              <span className={`status-pill status-${notice.workflowStatus}`}>
                {notice.workflowStatus}
              </span>
            ) : null}
          </div>
          <h3 className="card-title">{notice.title}</h3>
          <p className="card-org">{notice.org}</p>
          <div className="card-target">{targetSummary}</div>
        </div>
      </button>
    </div>
  );
}
