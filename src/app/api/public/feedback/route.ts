import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const feedbackSchema = z.object({
  kind: z.enum(["wrong-info", "missing", "idea", "bug", "praise", "other"]),
  message: z.string().trim().min(2, "내용을 2자 이상 입력해 주세요.").max(1000),
  noticeTitle: z.string().max(200).optional().nullable(),
  device: z.string().max(20).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = feedbackSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const created = await prisma.feedback.create({
      data: {
        kind: parsed.data.kind,
        message: parsed.data.message,
        noticeTitle: parsed.data.noticeTitle || null,
        device: parsed.data.device || "desktop",
      },
    });

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/public/feedback]", err);
    return NextResponse.json({ error: "의견 전송에 실패했습니다." }, { status: 500 });
  }
}
