import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const publicPostSchema = z.object({
  boardType: z.enum(["QNA", "FREE"]),
  title: z.string().trim().min(2, "제목은 2자 이상 입력해 주세요.").max(160),
  content: z.string().trim().min(5, "내용은 5자 이상 입력해 주세요.").max(4000),
  authorName: z.string().trim().min(1, "작성자 닉네임을 입력해 주세요.").max(40),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = publicPostSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const created = await prisma.communityPost.create({
      data: {
        boardType: parsed.data.boardType,
        title: parsed.data.title,
        content: parsed.data.content,
        authorName: parsed.data.authorName,
        workflowStatus: "PUBLISHED",
        publishedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, post: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/public/community]", err);
    return NextResponse.json({ error: "게시글 등록에 실패했습니다." }, { status: 500 });
  }
}
