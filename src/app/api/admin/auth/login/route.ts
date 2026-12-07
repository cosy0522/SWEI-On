import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAdminSession, verifyPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import type { AdminRole } from "@/lib/cms-types";

const loginSchema = z.object({
  email: z.string().email("올바른 이메일을 입력해 주세요."),
  password: z.string().min(4, "비밀번호를 입력해 주세요."),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = loginSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "로그인 정보를 확인해 주세요." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.adminUser.findUnique({ where: { email } });

    if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "이메일 또는 비밀번호가 올바르지 않거나 비활성화된 계정입니다." },
        { status: 401 }
      );
    }

    await createAdminSession(user.id);
    await recordAuditLog({
      actor: { id: user.id, email: user.email, name: user.name, role: user.role as AdminRole },
      action: "LOGIN",
      targetType: "USER",
      targetId: user.id,
      summary: `${user.name} (${user.role}) 관리자 로그인`,
    });

    return NextResponse.json({
      ok: true,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    console.error("[POST /api/admin/auth/login]", err);
    return NextResponse.json({ error: "로그인 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
