import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const type = body.type === "interest" ? "interest" : "view";
    const delta = body.delta === -1 ? -1 : 1;

    const existing = await prisma.notice.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "공고를 찾을 수 없습니다." }, { status: 404 });
    }

    const updated =
      type === "interest"
        ? await prisma.notice.update({
            where: { id },
            data: { interestCount: Math.max(0, existing.interestCount + delta) },
            select: { id: true, viewCount: true, interestCount: true },
          })
        : await prisma.notice.update({
            where: { id },
            data: { viewCount: { increment: 1 } },
            select: { id: true, viewCount: true, interestCount: true },
          });

    return NextResponse.json({ ok: true, ...updated });
  } catch (err) {
    console.error("[POST /api/public/notices/[id]/engage]", err);
    return NextResponse.json({ error: "처리에 실패했습니다." }, { status: 500 });
  }
}
