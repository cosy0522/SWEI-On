import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeJsonParse, BOARD_LABELS, type BoardType } from "@/lib/cms-types";
import { daysLeft, isNoticeActive } from "@/lib/matching";
import { buildWordCloudData } from "@/lib/text-analytics";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const scope = req.nextUrl.searchParams.get("scope") || "all"; // all | notices | community
    const programFilter = req.nextUrl.searchParams.get("program") || "전체";
    const cohortFilter = req.nextUrl.searchParams.get("cohort") || "전체";
    const studentProgramFilter = req.nextUrl.searchParams.get("studentProgram") || "전체";

    const [notices, posts, feedbacks, allStudents, syncConfig] = await Promise.all([
      prisma.notice.findMany({
        where: { workflowStatus: "PUBLISHED" },
        orderBy: [{ viewCount: "desc" }],
      }),
      prisma.communityPost.findMany({
        where: { workflowStatus: "PUBLISHED" },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.feedback.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.studentRecord.findMany({ orderBy: [{ cohort: "asc" }, { score: "desc" }] }),
      prisma.googleSheetsSyncConfig.findUnique({ where: { key: "students" } }),
    ]);

    const filteredNotices =
      programFilter === "전체"
        ? notices
        : notices.filter((n) => n.programType === programFilter);

    // 1. KPIs
    const activeNotices = filteredNotices.filter((n) => isNoticeActive({ endDate: n.endDate }));
    const soon7 = activeNotices.filter((n) => {
      const d = daysLeft(n.endDate);
      return d !== null && d >= 0 && d <= 7;
    }).length;

    const totalViews = filteredNotices.reduce((s, n) => s + n.viewCount, 0);
    const totalInterests = filteredNotices.reduce((s, n) => s + n.interestCount, 0);
    const interestRate = totalViews > 0 ? Number(((totalInterests / totalViews) * 100).toFixed(1)) : 0;

    const qnaPosts = posts.filter((p) => p.boardType === "QNA");
    const answeredQna = qnaPosts.filter((p) => p.answerContent.trim().length > 0).length;
    const qnaAnswerRate = qnaPosts.length > 0 ? Math.round((answeredQna / qnaPosts.length) * 100) : 100;

    // 2. Word Cloud Documents
    const docs: { id: string; text: string }[] = [];
    if (scope === "all" || scope === "notices") {
      for (const n of filteredNotices) {
        const tracks = safeJsonParse<string[]>(n.trackTagsJson, []).join(" ");
        docs.push({
          id: `notice:${n.id}`,
          text: `${n.title} ${n.title} ${n.category} ${n.subcategory} ${n.programType} ${n.benefit} ${n.target} ${tracks}`,
        });
      }
    }
    if (scope === "all" || scope === "community") {
      for (const p of posts) {
        docs.push({
          id: `post:${p.id}`,
          text: `${p.title} ${p.title} ${p.content}`,
        });
      }
    }

    const wordCloud = buildWordCloudData(docs, 48);

    // 3. Distributions
    const groupCount = <T,>(items: T[], getKey: (x: T) => string) => {
      const map = new Map<string, number>();
      items.forEach((it) => {
        const k = getKey(it) || "기타";
        map.set(k, (map.get(k) || 0) + 1);
      });
      return Array.from(map.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    };

    const byProgram = Array.from(
      filteredNotices.reduce((map, n) => {
        const cur = map.get(n.programType) || { label: n.programType, count: 0, views: 0, interests: 0 };
        cur.count += 1;
        cur.views += n.viewCount;
        cur.interests += n.interestCount;
        map.set(n.programType, cur);
        return map;
      }, new Map<string, { label: string; count: number; views: number; interests: number }>()).values()
    ).sort((a, b) => b.count - a.count);

    const bySubcategory = groupCount(filteredNotices, (n) => n.subcategory);
    const byOrigin = groupCount(filteredNotices, (n) => n.origin);
    const byCourse = groupCount(filteredNotices, (n) => n.course);

    // 4. AI Track Matrix (count, views, interests)
    const trackMap = new Map<string, { track: string; count: number; views: number; interests: number }>();
    for (const n of filteredNotices) {
      const tracks = safeJsonParse<string[]>(n.trackTagsJson, []);
      for (const t of tracks) {
        const cur = trackMap.get(t) || { track: t, count: 0, views: 0, interests: 0 };
        cur.count += 1;
        cur.views += n.viewCount;
        cur.interests += n.interestCount;
        trackMap.set(t, cur);
      }
    }
    const byTrack = Array.from(trackMap.values()).sort((a, b) => b.views - a.views);

    // 5. Deadline Urgency Buckets
    const deadlineBuckets = [
      { label: "오늘~3일 이내", count: 0, tone: "signal" },
      { label: "4~7일 이내", count: 0, tone: "accent" },
      { label: "8~14일 이내", count: 0, tone: "dark" },
      { label: "15일 이상 / 상시", count: 0, tone: "sub" },
    ];
    for (const n of activeNotices) {
      const d = daysLeft(n.endDate);
      if (d !== null && d >= 0 && d <= 3) deadlineBuckets[0].count++;
      else if (d !== null && d <= 7) deadlineBuckets[1].count++;
      else if (d !== null && d <= 14) deadlineBuckets[2].count++;
      else deadlineBuckets[3].count++;
    }

    // 6. Board Breakdown
    const byBoard = groupCount(posts, (p) => BOARD_LABELS[p.boardType as BoardType] || p.boardType);

    // 7. Top 10 Notices by Engagement Score
    const topNotices = filteredNotices
      .slice()
      .sort((a, b) => b.interestCount * 3 + b.viewCount - (a.interestCount * 3 + a.viewCount))
      .slice(0, 10)
      .map((n) => ({
        id: n.id,
        title: n.title,
        programType: n.programType,
        subcategory: n.subcategory,
        endDate: n.endDate,
        viewCount: n.viewCount,
        interestCount: n.interestCount,
        conversionRate: n.viewCount > 0 ? Number(((n.interestCount / n.viewCount) * 100).toFixed(1)) : 0,
      }));

    // Lookup maps for keyword drill-down
    const docLookup: Record<string, { id: string; type: "notice" | "post"; title: string; meta: string }> = {};
    for (const n of filteredNotices) {
      docLookup[`notice:${n.id}`] = {
        id: n.id,
        type: "notice",
        title: n.title,
        meta: `${n.programType} · ${n.subcategory}${n.endDate ? ` · ${n.endDate} 마감` : ""}`,
      };
    }
    for (const p of posts) {
      docLookup[`post:${p.id}`] = {
        id: p.id,
        type: "post",
        title: p.title,
        meta: `${BOARD_LABELS[p.boardType as BoardType] || p.boardType} · ${p.authorName}`,
      };
    }

    // 8. Student History Management DB Analytics (Privacy-safe Aggregated Stats)
    const availableCohorts = Array.from(new Set(allStudents.map((s) => s.cohort))).sort();
    const availableStudentPrograms = Array.from(new Set(allStudents.map((s) => s.programName))).sort();

    const filteredStudents = allStudents.filter((s) => {
      if (cohortFilter !== "전체" && s.cohort !== cohortFilter) return false;
      if (studentProgramFilter !== "전체" && s.programName !== studentProgramFilter) return false;
      return true;
    });

    const totalStudents = filteredStudents.length;
    const completedStudents = filteredStudents.filter(
      (s) => s.completionStatus === "이수완료" || s.completionStatus === "우수수료"
    ).length;
    const honorsStudents = filteredStudents.filter((s) => s.completionStatus === "우수수료").length;
    const careerOutcomeCount = filteredStudents.filter((s) =>
      ["취업완료", "인턴십참여", "창업", "대학원진학"].includes(s.careerStatus)
    ).length;
    const consentStudents = filteredStudents.filter((s) => s.talentRecommendConsent).length;
    const avgStudentScore =
      totalStudents > 0
        ? Number((filteredStudents.reduce((acc, s) => acc + s.score, 0) / totalStudents).toFixed(1))
        : 0;
    const avgMilestone =
      totalStudents > 0
        ? Math.round(filteredStudents.reduce((acc, s) => acc + s.milestonePoints, 0) / totalStudents)
        : 0;

    // Cohort trend
    const cohortMap = new Map<
      string,
      { cohort: string; total: number; completed: number; honors: number; avgScore: number; scoreSum: number }
    >();
    for (const s of filteredStudents) {
      const cur = cohortMap.get(s.cohort) || {
        cohort: s.cohort,
        total: 0,
        completed: 0,
        honors: 0,
        avgScore: 0,
        scoreSum: 0,
      };
      cur.total += 1;
      if (s.completionStatus === "이수완료" || s.completionStatus === "우수수료") cur.completed += 1;
      if (s.completionStatus === "우수수료") cur.honors += 1;
      cur.scoreSum += s.score;
      cohortMap.set(s.cohort, cur);
    }
    const cohortTrend = Array.from(cohortMap.values())
      .sort((a, b) => a.cohort.localeCompare(b.cohort))
      .map((c) => ({
        cohort: c.cohort,
        total: c.total,
        completed: c.completed,
        honors: c.honors,
        avgScore: c.total > 0 ? Number((c.scoreSum / c.total).toFixed(1)) : 0,
      }));

    // Program performance
    const stuProgMap = new Map<
      string,
      { label: string; count: number; completed: number; scoreSum: number; careerCount: number }
    >();
    for (const s of filteredStudents) {
      const cur = stuProgMap.get(s.programName) || {
        label: s.programName,
        count: 0,
        completed: 0,
        scoreSum: 0,
        careerCount: 0,
      };
      cur.count += 1;
      if (s.completionStatus === "이수완료" || s.completionStatus === "우수수료") cur.completed += 1;
      if (["취업완료", "인턴십참여", "창업", "대학원진학"].includes(s.careerStatus)) cur.careerCount += 1;
      cur.scoreSum += s.score;
      stuProgMap.set(s.programName, cur);
    }
    const studentByProgram = Array.from(stuProgMap.values())
      .map((p) => ({
        label: p.label,
        count: p.count,
        completionRate: p.count > 0 ? Math.round((p.completed / p.count) * 100) : 0,
        avgScore: p.count > 0 ? Number((p.scoreSum / p.count).toFixed(1)) : 0,
        careerRate: p.count > 0 ? Math.round((p.careerCount / p.count) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const studentByCareer = groupCount(filteredStudents, (s) => s.careerStatus);
    const studentByCollege = groupCount(filteredStudents, (s) => s.college);
    const studentByDepartment = groupCount(filteredStudents, (s) => s.department).slice(0, 8);
    const studentByCompletion = groupCount(filteredStudents, (s) => s.completionStatus);
    const studentByTopcit = groupCount(filteredStudents, (s) => s.topcitLevel);

    // Skill Word Cloud (from skillsJson across StudentRecord)
    const skillCountMap = new Map<string, number>();
    for (const s of filteredStudents) {
      const skills = safeJsonParse<string[]>(s.skillsJson, []);
      for (const sk of skills) {
        const key = sk.trim();
        if (!key) continue;
        skillCountMap.set(key, (skillCountMap.get(key) || 0) + 1);
      }
    }
    const maxSkillCount = Math.max(1, ...Array.from(skillCountMap.values()));
    const skillWordCloud = Array.from(skillCountMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 36)
      .map(([word, count]) => ({
        word,
        count,
        weight: Number((count / maxSkillCount).toFixed(3)),
      }));

    // Top hiring companies / labs (non-empty)
    const topOrganizations = groupCount(
      filteredStudents.filter((s) => s.companyOrLab.trim().length > 0),
      (s) => s.companyOrLab.trim()
    ).slice(0, 10);

    // Project keywords word cloud
    const projectWordCloud = buildWordCloudData(
      filteredStudents
        .filter((s) => s.projectTitle.trim().length > 0)
        .map((s) => ({ id: s.id, text: `${s.projectTitle} ${s.programName}` })),
      24
    );

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      scope,
      programFilter,
      kpis: {
        totalNotices: filteredNotices.length,
        activeNotices: activeNotices.length,
        soon7,
        totalViews,
        totalInterests,
        interestRate,
        totalPosts: posts.length,
        qnaAnswerRate,
        totalFeedback: feedbacks.length,
        uniqueKeywords: wordCloud.length,
      },
      wordCloud,
      byProgram,
      bySubcategory,
      byOrigin,
      byCourse,
      byTrack,
      deadlineBuckets,
      byBoard,
      topNotices,
      docLookup,
      studentAnalytics: {
        cohortFilter,
        studentProgramFilter,
        availableCohorts,
        availableStudentPrograms,
        syncMeta: {
          ownerEmail: syncConfig?.ownerEmail || "cosy0522jdh@gmail.com",
          sheetName: syncConfig?.sheetName || "교육이수생_이력DB",
          connected: Boolean(syncConfig?.spreadsheetUrl || syncConfig?.appsScriptWebhookUrl),
          lastSyncAt: syncConfig?.lastSyncAt ? syncConfig.lastSyncAt.toISOString() : null,
          lastSyncStatus: syncConfig?.lastSyncStatus || "READY",
          lastSyncSummary: syncConfig?.lastSyncSummary || "",
        },
        kpis: {
          totalStudents,
          completedStudents,
          honorsStudents,
          completionRate: totalStudents > 0 ? Math.round((completedStudents / totalStudents) * 100) : 0,
          careerOutcomeCount,
          careerOutcomeRate:
            totalStudents > 0 ? Math.round((careerOutcomeCount / totalStudents) * 100) : 0,
          consentStudents,
          avgScore: avgStudentScore,
          avgMilestone,
        },
        cohortTrend,
        byProgram: studentByProgram,
        byCareer: studentByCareer,
        byCollege: studentByCollege,
        byDepartment: studentByDepartment,
        byCompletion: studentByCompletion,
        byTopcit: studentByTopcit,
        skillWordCloud,
        projectWordCloud,
        topOrganizations,
      },
    });
  } catch (err) {
    console.error("[GET /api/public/analytics]", err);
    return NextResponse.json({ error: "통계 분석 데이터를 불러오지 못했습니다." }, { status: 500 });
  }
}
