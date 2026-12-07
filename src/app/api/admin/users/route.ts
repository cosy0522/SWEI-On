import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { ADMIN_ROLES } from "@/lib/cms-types";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin(["SUPER_ADMIN"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const users = await prisma.adminUser.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });
  return NextResponse.json({ users });
}

const createUserSchema = z.object({
  email: z.string().email("올바른 이메일을 입력해 주세요."),
  name: z.string().min(2, "이름은 2자 이상 입력해 주세요.").max(40),
  password: z.string().min(8, "비밀번호는 8자 이상 입력해 주세요.").max(80),
  role: z.enum(ADMIN_ROLES),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "입력값을 확인해 주세요." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const dup = await prisma.adminUser.findUnique({ where: { email } });
  if (dup) {
    return NextResponse.json({ error: "이미 등록된 이메일입니다." }, { status: 409 });
  }

  const created = await prisma.adminUser.create({
    data: {
      email,
      name: parsed.data.name.trim(),
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
    },
    select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
  });

  await recordAuditLog({
    actor: auth.user,
    action: "USER_CHANGE",
    targetType: "USER",
    targetId: created.id,
    summary: `관리자 계정 생성: ${created.name} (${created.email}, ${created.role})`,
  });

  return NextResponse.json({ ok: true, user: created }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) return NextResponse.json({ error: "사용자 ID가 필요합니다." }, { status: 400 });

  if (id === auth.user.id && body.isActive === false) {
    return NextResponse.json({ error: "본인 계정은 비활성화할 수 없습니다." }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (typeof body.role === "string" && (ADMIN_ROLES as readonly string[]).includes(body.role)) {
    data.role = body.role;
  }
  if (typeof body.isActive === "boolean") data.isActive = body.isActive;
  if (typeof body.password === "string" && body.password.length >= 8) {
    data.passwordHash = hashPassword(body.password);
  }

  const updated = await prisma.adminUser.update({
    where: { id },
    data,
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  await recordAuditLog({
    actor: auth.user,
    action: "USER_CHANGE",
    targetType: "USER",
    targetId: id,
    summary: `관리자 권한/상태 변경: ${updated.name} → ${updated.role} (${updated.isActive ? "활성" : "비활성"})`,
  });

  return NextResponse.json({ ok: true, user: updated });
}
