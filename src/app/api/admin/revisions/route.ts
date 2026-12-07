import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { safeJsonParse, type SiteConfig } from "@/lib/cms-types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const revisions = await prisma.configRevision.findMany({
    orderBy: { version: "desc" },
    take: 50,
  });

  return NextResponse.json({
    revisions: revisions.map((r) => ({
      id: r.id,
      version: r.version,
      summary: r.summary,
      actorName: r.actorName || "시스템",
      createdAt: r.createdAt,
      snapshot: safeJsonParse<SiteConfig | null>(r.snapshotJson, null),
    })),
  });
}
