import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const items = await prisma.feedback.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ items });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(["SUPER_ADMIN", "APPROVER", "EDITOR"]);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json();
  const id = String(body.id || "");
  const status = body.status === "RESOLVED" ? "RESOLVED" : "OPEN";

  const updated = await prisma.feedback.update({
    where: { id },
    data: { status },
  });
  return NextResponse.json({ ok: true, item: updated });
}
