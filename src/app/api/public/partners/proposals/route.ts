import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeWebsiteUrl } from "@/lib/partners-types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const companyName = String(body.companyName || "").trim();
    const title = String(body.title || "").trim();
    const topicSummary = String(body.topicSummary || "").trim();
    const contactName = String(body.contactName || "").trim();
    const contactEmail = String(body.contactEmail || "").trim();
    const contactPhone = String(body.contactPhone || "").trim();

    if (!companyName || !title || !topicSummary) {
      return NextResponse.json(
        { error: "기업명, 제안 제목, 필요 주제 및 내용을 모두 입력해주세요." },
        { status: 400 }
      );
    }

    if (!contactName || !contactEmail || !contactPhone) {
      return NextResponse.json(
        { error: "기업 담당자 성명, 이메일, 연락처를 모두 입력해주세요." },
        { status: 400 }
      );
    }

    const proposalType = ["INTERNSHIP", "INDUSTRY_PROJECT", "HYBRID"].includes(
      body.proposalType
    )
      ? String(body.proposalType)
      : "INDUSTRY_PROJECT";

    const rawSkills: string[] = Array.isArray(body.requiredSkills)
      ? body.requiredSkills.map((s: unknown) => String(s).trim()).filter(Boolean)
      : String(body.requiredSkills || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    const created = await prisma.partnerProposal.create({
      data: {
        proposalType,
        companyName,
        companyWebsite: normalizeWebsiteUrl(String(body.companyWebsite || "")),
        industry: String(body.industry || "AI·SW·클라우드").trim(),
        companySize: String(body.companySize || "중소·벤처기업").trim(),
        title,
        topicSummary,
        requiredSkillsJson: JSON.stringify(rawSkills.slice(0, 12)),
        headcount: String(body.headcount || "2~3명").trim(),
        duration: String(body.duration || "8주").trim(),
        workMode: String(body.workMode || "하이브리드").trim(),
        compensationType: String(body.compensationType || "유급(인건비 지급)").trim(),
        compensationDetail: String(body.compensationDetail || "").trim(),
        contactName,
        contactEmail,
        contactPhone,
        status: "PENDING",
        isPublic: false,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        receiptId: created.id.slice(-8).toUpperCase(),
        id: created.id,
        companyName: created.companyName,
        title: created.title,
        status: created.status,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("PartnerProposal create error:", err);
    return NextResponse.json(
      { error: "제안서 접수 중 오류가 발생했습니다. 입력 내용을 확인해주세요." },
      { status: 500 }
    );
  }
}
