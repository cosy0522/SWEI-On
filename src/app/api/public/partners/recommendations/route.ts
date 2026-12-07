import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeWebsiteUrl } from "@/lib/partners-types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const companyName = String(body.companyName || "").trim();
    const positionTitle = String(body.positionTitle || "").trim();
    const contactName = String(body.contactName || "").trim();
    const contactEmail = String(body.contactEmail || "").trim();
    const contactPhone = String(body.contactPhone || "").trim();

    if (!companyName || !positionTitle) {
      return NextResponse.json(
        { error: "기업명과 채용/추천 희망 직무를 입력해주세요." },
        { status: 400 }
      );
    }
    if (!contactName || !contactEmail || !contactPhone) {
      return NextResponse.json(
        { error: "기업 담당자 성명, 이메일, 연락처를 모두 입력해주세요." },
        { status: 400 }
      );
    }

    const preferredTalentIds: string[] = Array.isArray(body.preferredTalentIds)
      ? body.preferredTalentIds.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];

    const created = await prisma.talentRecommendationRequest.create({
      data: {
        companyName,
        companyWebsite: normalizeWebsiteUrl(String(body.companyWebsite || "")),
        industry: String(body.industry || "AI·SW·클라우드").trim(),
        positionTitle,
        targetProgram: String(body.targetProgram || "무관 (전체 AI 교육 이수생)").trim(),
        requiredSkills: String(body.requiredSkills || "").trim(),
        headcount: String(body.headcount || "1~2명").trim(),
        duration: String(body.duration || "협의 후 결정").trim(),
        compensationType: String(body.compensationType || "유급(인건비·급여 지급)").trim(),
        compensationDetail: String(body.compensationDetail || "").trim(),
        preferredTalentIdsJson: JSON.stringify(preferredTalentIds.slice(0, 10)),
        jobDescription: String(body.jobDescription || "").trim(),
        contactName,
        contactEmail,
        contactPhone,
        status: "PENDING",
      },
    });

    return NextResponse.json(
      {
        ok: true,
        receiptId: created.id.slice(-8).toUpperCase(),
        id: created.id,
        companyName: created.companyName,
        positionTitle: created.positionTitle,
        preferredCount: preferredTalentIds.length,
        status: created.status,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("TalentRecommendationRequest create error:", err);
    return NextResponse.json(
      { error: "인재 추천 요청 접수 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
