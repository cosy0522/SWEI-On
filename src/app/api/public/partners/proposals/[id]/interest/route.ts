import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const delta = body?.delta === -1 ? -1 : 1;

    const existing = await prisma.partnerProposal.findUnique({ where: { id } });
    if (!existing || !existing.isPublic) {
      return NextResponse.json({ error: "공개된 산학협력 과제를 찾을 수 없습니다." }, { status: 404 });
    }

    const nextCount = Math.max(0, existing.interestCount + delta);
    const updated = await prisma.partnerProposal.update({
      where: { id },
      data: { interestCount: nextCount },
      select: { id: true, interestCount: true },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "관심 표시 처리 실패" }, { status: 500 });
  }
}
