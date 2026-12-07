import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import type { AdminRole } from "./cms-types";

export const SESSION_COOKIE_NAME = "swei_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return process.env.SESSION_SECRET || "swei-on-local-dev-secret-change-in-production-2026";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashToken(rawToken: string): string {
  return crypto.createHmac("sha256", getSecret()).update(rawToken).digest("hex");
}

export async function createAdminSession(userId: string) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.adminSession.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
    },
  });

  await prisma.adminUser.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { expiresAt };
}

export async function destroyAdminSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.adminSession.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface SessionAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
}

export async function getAdminSession(): Promise<SessionAdmin | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now() || !session.user.isActive) {
    await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role as AdminRole,
  };
}

export function canApprove(role: AdminRole): boolean {
  return role === "SUPER_ADMIN" || role === "APPROVER";
}

export function canManageUsersOrBackup(role: AdminRole): boolean {
  return role === "SUPER_ADMIN";
}

export function canEditDraft(role: AdminRole): boolean {
  return role === "SUPER_ADMIN" || role === "APPROVER" || role === "EDITOR";
}

export async function requireAdmin(allowedRoles?: AdminRole[]): Promise<
  | { ok: true; user: SessionAdmin }
  | { ok: false; status: 401 | 403; error: string }
> {
  const user = await getAdminSession();
  if (!user) {
    return { ok: false, status: 401, error: "관리자 로그인이 필요합니다." };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      error: `현재 권한(${user.role})으로는 이 작업을 수행할 수 없습니다.`,
    };
  }
  return { ok: true, user };
}
