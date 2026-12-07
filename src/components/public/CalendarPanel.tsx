"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatDdayBadge, todayKST, type PublicNotice } from "@/lib/matching";
import type { PublicAcademicEvent } from "@/lib/public-data";

interface CalendarPanelProps {
  notices: PublicNotice[];
  academicEvents: PublicAcademicEvent[];
  savedIds: Set<string>;
  onSelectNotice: (n: PublicNotice) => void;
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

export function CalendarPanel({
  notices,
  academicEvents,
  savedIds,
  onSelectNotice,
}: CalendarPanelProps) {
  const today = todayKST();
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));
  const [month, setMonth] = useState(() => Number(today.slice(5, 7)));
  const [selectedDate, setSelectedDate] = useState(today);
  const [filterMode, setFilterMode] = useState<"all" | "saved">("all");

  const pool = useMemo(() => {
    return notices.filter((n) => {
      if (!n.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(n.endDate)) return false;
      if (filterMode === "saved") return savedIds.has(n.id);
      return true;
    });
  }, [notices, filterMode, savedIds]);

  const byDate = useMemo(() => {
    const map = new Map<string, PublicNotice[]>();
    pool.forEach((n) => {
      const list = map.get(n.endDate) || [];
      list.push(n);
      map.set(n.endDate, list);
    });
    return map;
  }, [pool]);

  const cells = useMemo(() => {
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const prevDt = new Date(Date.UTC(year, month - 2, 1));
    const prevY = prevDt.getUTCFullYear();
    const prevM = prevDt.getUTCMonth() + 1;
    const prevDim = new Date(Date.UTC(prevY, prevM, 0)).getUTCDate();
    const nextDt = new Date(Date.UTC(year, month, 1));
    const nextY = nextDt.getUTCFullYear();
    const nextM = nextDt.getUTCMonth() + 1;
    const total = Math.ceil((firstDow + dim) / 7) * 7;

    const arr: { dateStr: string; day: number; out: boolean }[] = [];
    for (let i = 0; i < total; i++) {
      let y = year;
      let m = month;
      let d = 1;
      let out = false;
      if (i < firstDow) {
        d = prevDim - firstDow + 1 + i;
        y = prevY;
        m = prevM;
        out = true;
      } else if (i >= firstDow + dim) {
        d = i - (firstDow + dim) + 1;
        y = nextY;
        m = nextM;
        out = true;
      } else {
        d = i - firstDow + 1;
      }
      arr.push({
        dateStr: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        day: d,
        out,
      });
    }
    return arr;
  }, [year, month]);

  const moveMonth = (delta: number) => {
    const dt = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(dt.getUTCFullYear());
    setMonth(dt.getUTCMonth() + 1);
  };

  const ymPrefix = `${year}-${String(month).padStart(2, "0")}-`;
  const dayNotices = byDate.get(selectedDate) || [];
  const dayAcad = academicEvents.filter(
    (e) => selectedDate >= e.startDate && selectedDate <= e.endDate
  );
  const monthNotices = pool
    .filter((n) => n.endDate.startsWith(ymPrefix))
    .sort((a, b) => a.endDate.localeCompare(b.endDate));

  return (
    <div className="wrap panel-page">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>마감 달력</h2>
          <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--sub)" }}>
            날짜를 누르면 그날 마감되는 AI융합교육원 프로그램과 학사일정을 함께 확인할 수 있어요.
          </p>
        </div>

        <div className="seg-group">
          <button
            type="button"
            className={`seg-btn ${filterMode === "all" ? "active" : ""}`}
            onClick={() => setFilterMode("all")}
          >
            전체 공고 ({notices.filter((n) => n.endDate).length})
          </button>
          <button
            type="button"
            className={`seg-btn ${filterMode === "saved" ? "active" : ""}`}
            onClick={() => setFilterMode("saved")}
          >
            저장한 공고 ({savedIds.size})
          </button>
        </div>
      </div>

      {/* Month Controls */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            className="rail-arrow"
            aria-label="이전 달"
            onClick={() => moveMonth(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
            {year}년 {month}월
          </h3>
          <button
            type="button"
            className="rail-arrow"
            aria-label="다음 달"
            onClick={() => moveMonth(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => {
            setYear(Number(today.slice(0, 4)));
            setMonth(Number(today.slice(5, 7)));
            setSelectedDate(today);
          }}
        >
          오늘로 이동
        </button>
      </div>

      {/* Calendar Grid */}
      <div className="cal-board">
        <div className="cal-dow">
          {DOW.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="cal-cells">
          {cells.map((c) => {
            const list = byDate.get(c.dateStr) || [];
            const acad = academicEvents.filter(
              (e) => c.dateStr >= e.startDate && c.dateStr <= e.endDate
            );
            return (
              <button
                key={c.dateStr}
                type="button"
                className={`cal-cell ${c.out ? "out" : ""} ${
                  c.dateStr === today ? "today" : ""
                } ${c.dateStr === selectedDate ? "selected" : ""}`}
                onClick={() => setSelectedDate(c.dateStr)}
              >
                <span className="cal-day-num">{c.day}</span>
                {acad[0] ? (
                  <span className="cal-acad-pill">{acad[0].shortLabel}</span>
                ) : null}
                {list.length > 0 ? (
                  <span className="cal-dots">
                    {list.slice(0, 3).map((n) => {
                      const b = formatDdayBadge(n.endDate);
                      return (
                        <span
                          key={n.id}
                          className={`cal-dot ${b.tone === "soon" ? "soon" : ""}`}
                        />
                      );
                    })}
                    {list.length > 3 ? (
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--accent)" }}>
                        +{list.length - 3}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Panel */}
      <div style={{ marginTop: 22 }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 17, fontWeight: 800 }}>
          {selectedDate} 마감 공고 ({dayNotices.length}건)
        </h3>
        {dayAcad.length > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {dayAcad.map((a) => (
              <span
                key={a.id}
                style={{
                  background: "#fef3c7",
                  color: "#92400e",
                  padding: "6px 12px",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                [{a.category}일정] {a.title} ({a.startDate} ~ {a.endDate})
              </span>
            ))}
          </div>
        ) : null}

        {dayNotices.length === 0 ? (
          <div className="admin-card" style={{ textAlign: "center", color: "var(--sub)" }}>
            선택한 날짜에 마감되는 공고가 없습니다.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {dayNotices.map((n) => {
              const b = formatDdayBadge(n.endDate);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onSelectNotice(n)}
                  className="admin-card"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    textAlign: "left",
                    padding: "14px 16px",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, color: "var(--accent)", fontWeight: 700 }}>
                      {b.label} · {n.programType} · {n.org}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, marginTop: 3 }}>{n.title}</div>
                  </div>
                  <span className="btn-outline btn-sm">상세 보기</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Monthly Summary */}
      <div style={{ marginTop: 26 }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 17, fontWeight: 800 }}>
          {month}월 전체 마감 목록 ({monthNotices.length}건)
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10 }}>
          {monthNotices.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelectNotice(n)}
              className="admin-card"
              style={{ textAlign: "left", padding: "12px 15px" }}
            >
              <div style={{ fontSize: 12, color: "var(--signal)", fontWeight: 700 }}>
                {n.endDate} 마감 · {n.subcategory}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{n.title}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
