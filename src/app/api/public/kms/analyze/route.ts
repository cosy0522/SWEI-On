import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { BOARD_LABELS, safeJsonParse, type BoardType, type SiteConfig } from "@/lib/cms-types";
import { DEFAULT_SITE_CONFIG } from "@/lib/default-config";
import { daysLeft, isNoticeActive } from "@/lib/matching";
import { buildWordCloudData } from "@/lib/text-analytics";
import type {
  KmsAnalysisResponse,
  KmsNoticeItem,
  KmsPostItem,
  KmsTimelineGroup,
  KmsTopicCluster,
  KmsTrackItem,
} from "@/lib/kms-report";

export const dynamic = "force-dynamic";

function weekBucketOf(ymd: string): { key: string; label: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return { key: "0000-00", label: "날짜 미상" };
  const y = ymd.slice(0, 4);
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const weekNo = Math.min(5, Math.ceil(d / 7));
  return {
    key: `${y}-${String(m).padStart(2, "0")}-W${weekNo}`,
    label: `${y}년 ${m}월 ${weekNo}주차`,
  };
}

function monthBucketOf(ymd: string): { key: string; label: string } {
  if (!/^\d{4}-\d{2}/.test(ymd)) return { key: "0000-00", label: "날짜 미상" };
  const y = ymd.slice(0, 4);
  const m = Number(ymd.slice(5, 7));
  return {
    key: `${y}-${String(m).padStart(2, "0")}`,
    label: `${y}년 ${m}월`,
  };
}

function statusBucketOf(endDate: string): { key: string; label: string } {
  const d = daysLeft(endDate);
  if (d !== null && d < 0) return { key: "3-ended", label: "마감 종료 공고" };
  if (d !== null && d <= 7) return { key: "1-soon", label: "마감 임박 (7일 이내)" };
  if (d !== null) return { key: "2-active", label: "진행 중 (8일 이상 여유)" };
  return { key: "2-ongoing", label: "상시 / 일정 확인 필요" };
}

function scoreMatch(haystack: string, title: string, terms: string[]): number {
  if (terms.length === 0) return 1;
  const lowHay = haystack.toLowerCase();
  const lowTitle = title.toLowerCase();
  let score = 0;
  let hits = 0;
  for (const t of terms) {
    if (lowHay.includes(t)) {
      hits++;
      score += lowTitle.includes(t) ? 5 : 2;
    }
  }
  // Support OR matching when multiple terms are entered, boosting full-AND matches strongly
  if (hits === 0) return 0;
  if (hits === terms.length) score += 6;
  return score;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = String(body.query || "").trim();
    const dateFrom = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateFrom || ""))
      ? String(body.dateFrom)
      : "";
    const dateTo = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateTo || ""))
      ? String(body.dateTo)
      : "";
    const periodGroup: "month" | "week" | "status" =
      body.periodGroup === "week" || body.periodGroup === "status"
        ? body.periodGroup
        : "month";
    const programFilter = String(body.programFilter || "전체");
    const includeCommunity = body.includeCommunity !== false;

    const terms = query
      .toLowerCase()
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 1);

    const [cfgRow, noticeRows, postRows] = await Promise.all([
      prisma.siteConfigState.findUnique({ where: { key: "main" } }),
      prisma.notice.findMany({
        where: { workflowStatus: "PUBLISHED" },
        orderBy: [{ postedOn: "desc" }, { createdAt: "desc" }],
      }),
      includeCommunity
        ? prisma.communityPost.findMany({
            where: { workflowStatus: "PUBLISHED" },
            orderBy: [{ createdAt: "desc" }],
          })
        : Promise.resolve([]),
    ]);

    const config = safeJsonParse<SiteConfig>(cfgRow?.publishedJson, DEFAULT_SITE_CONFIG);

    // 1. Filter & score Notices
    const matchedNotices: KmsNoticeItem[] = [];
    for (const n of noticeRows) {
      if (programFilter !== "전체" && n.programType !== programFilter) continue;
      if (dateFrom && n.postedOn && n.postedOn < dateFrom) continue;
      if (dateTo && n.postedOn && n.postedOn > dateTo) continue;

      const trackTags = safeJsonParse<string[]>(n.trackTagsJson, []);
      const hay = [
        n.title,
        n.category,
        n.subcategory,
        n.programType,
        n.org,
        n.target,
        n.benefit,
        n.schedule,
        n.howToApply,
        n.memo,
        ...trackTags,
      ].join(" ");

      const relevanceScore = scoreMatch(hay, n.title, terms);
      if (relevanceScore === 0) continue;

      matchedNotices.push({
        id: n.id,
        title: n.title,
        postedOn: n.postedOn,
        endDate: n.endDate,
        programType: n.programType,
        subcategory: n.subcategory,
        origin: n.origin,
        org: n.org,
        target: n.target,
        applyPeriod: n.applyPeriod,
        benefit: n.benefit,
        howToApply: n.howToApply,
        url: n.url,
        trackTags,
        viewCount: n.viewCount,
        interestCount: n.interestCount,
        relevanceScore,
      });
    }

    matchedNotices.sort(
      (a, b) =>
        b.relevanceScore - a.relevanceScore ||
        b.postedOn.localeCompare(a.postedOn) ||
        b.viewCount - a.viewCount
    );

    // 2. Filter & score Community Posts
    const matchedPosts: KmsPostItem[] = [];
    for (const p of postRows) {
      const createdDate = p.createdAt.toISOString().slice(0, 10);
      if (dateFrom && createdDate < dateFrom) continue;
      if (dateTo && createdDate > dateTo) continue;

      const hay = `${p.title} ${p.content} ${p.answerContent} ${p.authorName}`;
      const relevanceScore = scoreMatch(hay, p.title, terms);
      if (relevanceScore === 0) continue;

      matchedPosts.push({
        id: p.id,
        boardType: p.boardType,
        boardLabel: BOARD_LABELS[p.boardType as BoardType] || p.boardType,
        title: p.title,
        content: p.content,
        authorName: p.authorName,
        answerContent: p.answerContent,
        createdAt: p.createdAt.toISOString(),
        attachments: safeJsonParse<{ name: string; url: string }[]>(p.attachmentsJson, []),
      });
    }

    // 3. Filter matching Educational Program Tracks
    const matchedTracks: KmsTrackItem[] = (config.programTracks || []).filter((t) => {
      if (terms.length === 0) return true;
      const hay = `${t.group} ${t.title} ${t.summary} ${t.target} ${t.bullets.join(" ")}`;
      return scoreMatch(hay, t.title, terms) > 0;
    });

    // 4. Keyword Analysis on Matched Corpus
    const corpus: { id: string; text: string }[] = [
      ...matchedNotices.map((n) => ({
        id: `notice:${n.id}`,
        text: `${n.title} ${n.title} ${n.subcategory} ${n.programType} ${n.benefit} ${n.target} ${n.trackTags.join(" ")}`,
      })),
      ...matchedPosts.map((p) => ({
        id: `post:${p.id}`,
        text: `${p.title} ${p.content} ${p.answerContent}`,
      })),
    ];
    const keywords = buildWordCloudData(corpus, 42);

    // 5. Period-based Timeline Grouping
    const groupMap = new Map<string, KmsTimelineGroup>();
    const getGroup = (key: string, label: string) => {
      let g = groupMap.get(key);
      if (!g) {
        g = { key, label, noticeCount: 0, postCount: 0, notices: [], posts: [] };
        groupMap.set(key, g);
      }
      return g;
    };

    for (const n of matchedNotices) {
      const b =
        periodGroup === "week"
          ? weekBucketOf(n.postedOn)
          : periodGroup === "status"
          ? statusBucketOf(n.endDate)
          : monthBucketOf(n.postedOn);
      const g = getGroup(b.key, b.label);
      g.notices.push(n);
      g.noticeCount++;
    }

    for (const p of matchedPosts) {
      const ymd = p.createdAt.slice(0, 10);
      const b =
        periodGroup === "week"
          ? weekBucketOf(ymd)
          : periodGroup === "status"
          ? { key: "4-knowledge", label: "연계 커뮤니티 · 자료실 · Q&A" }
          : monthBucketOf(ymd);
      const g = getGroup(b.key, b.label);
      g.posts.push(p);
      g.postCount++;
    }

    const timelineGroups = Array.from(groupMap.values()).sort((a, b) =>
      periodGroup === "status" ? a.key.localeCompare(b.key) : b.key.localeCompare(a.key)
    );

    // 6. Topic Clustering (by subcategory)
    const clusterMap = new Map<string, KmsNoticeItem[]>();
    for (const n of matchedNotices) {
      const list = clusterMap.get(n.subcategory) || [];
      list.push(n);
      clusterMap.set(n.subcategory, list);
    }

    const topicClusters: KmsTopicCluster[] = Array.from(clusterMap.entries())
      .map(([topic, list]) => {
        const totalViews = list.reduce((s, x) => s + x.viewCount, 0);
        const totalInterests = list.reduce((s, x) => s + x.interestCount, 0);
        const clusterWords = buildWordCloudData(
          list.map((x) => ({ id: x.id, text: `${x.title} ${x.benefit} ${x.trackTags.join(" ")}` })),
          6
        ).map((w) => w.word);
        const keyBenefits = Array.from(
          new Set(list.map((x) => x.benefit.trim()).filter(Boolean))
        ).slice(0, 4);
        const targets = Array.from(
          new Set(list.map((x) => x.target.trim()).filter(Boolean))
        ).slice(0, 3);
        return {
          topic,
          count: list.length,
          totalViews,
          totalInterests,
          avgViews: list.length ? Math.round(totalViews / list.length) : 0,
          keyBenefits,
          targets,
          topKeywords: clusterWords,
          notices: list,
        };
      })
      .sort((a, b) => b.count - a.count || b.totalViews - a.totalViews);

    // 7. Auto-generated Insights
    const activeNotices = matchedNotices.filter((n) => isNoticeActive({ endDate: n.endDate }));
    const soon7Notices = activeNotices.filter((n) => {
      const d = daysLeft(n.endDate);
      return d !== null && d >= 0 && d <= 7;
    });
    const totalViews = matchedNotices.reduce((s, n) => s + n.viewCount, 0);
    const totalInterests = matchedNotices.reduce((s, n) => s + n.interestCount, 0);

    const insights: string[] = [];
    if (matchedNotices.length > 0) {
      const topTopic = topicClusters[0];
      insights.push(
        `${query ? `"${query}" 키워드` : "전체 SWEI-On"} 기준 총 ${matchedNotices.length}건의 공고와 ${matchedPosts.length}건의 커뮤니티 지식 문서가 검색되었습니다.`
      );
      if (topTopic) {
        insights.push(
          `가장 비중이 큰 주제는 「${topTopic.topic}」(${topTopic.count}건, 평균 조회 ${topTopic.avgViews}회)입니다.`
        );
      }
      if (soon7Notices.length > 0) {
        insights.push(
          `7일 이내 마감 예정인 시급 공고가 ${soon7Notices.length}건 있어 우선 검토가 필요합니다.`
        );
      }
      if (keywords.length >= 3) {
        insights.push(
          `핵심 연관 키워드는 ${keywords
            .slice(0, 5)
            .map((k) => `${k.word}(${k.count}회)`)
            .join(", ")} 순으로 집중되어 있습니다.`
        );
      }
    } else {
      insights.push("입력하신 조건과 일치하는 공고가 없습니다. 키워드를 줄이거나 기간 필터를 넓혀 보세요.");
    }

    const response: KmsAnalysisResponse = {
      generatedAt: new Date().toISOString(),
      query,
      terms,
      dateFrom,
      dateTo,
      periodGroup,
      programFilter,
      summary: {
        matchedNotices: matchedNotices.length,
        matchedPosts: matchedPosts.length,
        matchedTracks: matchedTracks.length,
        activeNotices: activeNotices.length,
        soon7Notices: soon7Notices.length,
        totalViews,
        totalInterests,
        topKeywords: keywords.slice(0, 8).map((k) => k.word),
        insights,
      },
      keywords,
      topicClusters,
      timelineGroups,
      notices: matchedNotices,
      posts: matchedPosts,
      tracks: matchedTracks,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("[POST /api/public/kms/analyze]", err);
    return NextResponse.json(
      { error: "KMS 지식 검색 및 보고서 분석 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
