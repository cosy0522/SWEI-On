import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  safeJsonArray,
  type PartnersHubPayload,
  type ProposalStatus,
  type ProposalType,
} from "@/lib/partners-types";

export const dynamic = "force-dynamic";

export async function GET() {
  const [publicProposals, totalProposals, activeTalents, totalRecommendations] =
    await Promise.all([
      prisma.partnerProposal.findMany({
        where: { isPublic: true, status: { in: ["APPROVED", "MATCHED", "CLOSED"] } },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      }),
      prisma.partnerProposal.count(),
      prisma.talentProfile.findMany({
        where: { isActive: true },
        orderBy: { codeName: "asc" },
      }),
      prisma.talentRecommendationRequest.count(),
    ]);

  const paidCount = publicProposals.filter(
    (p) =>
      p.compensationType.includes("유급") ||
      p.compensationType.includes("장학금") ||
      p.compensationType.includes("지원")
  ).length;

  const payload: PartnersHubPayload = {
    proposals: publicProposals.map((p) => ({
      id: p.id,
      proposalType: p.proposalType as ProposalType,
      companyName: p.companyName,
      companyWebsite: p.companyWebsite,
      industry: p.industry,
      companySize: p.companySize,
      title: p.title,
      topicSummary: p.topicSummary,
      requiredSkills: safeJsonArray(p.requiredSkillsJson),
      headcount: p.headcount,
      duration: p.duration,
      workMode: p.workMode,
      compensationType: p.compensationType,
      compensationDetail: p.compensationDetail,
      status: p.status as ProposalStatus,
      interestCount: p.interestCount,
      createdAt: p.createdAt.toISOString(),
    })),
    talents: activeTalents.map((t) => ({
      id: t.id,
      codeName: t.codeName,
      headline: t.headline,
      completedProgram: t.completedProgram,
      major: t.major,
      skills: safeJsonArray(t.skillsJson),
      projectSummary: t.projectSummary,
      awardOrCert: t.awardOrCert,
      availableFrom: t.availableFrom,
      desiredRole: t.desiredRole,
      isActive: t.isActive,
    })),
    stats: {
      openProposals: publicProposals.filter((p) => p.status === "APPROVED").length,
      totalProposals,
      activeTalents: activeTalents.length,
      totalRecommendations,
      paidRatio:
        publicProposals.length > 0
          ? Math.round((paidCount / publicProposals.length) * 100)
          : 100,
    },
  };

  return NextResponse.json(payload);
}
