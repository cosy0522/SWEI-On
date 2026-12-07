import React from "react";
import { loadBootstrapData } from "@/lib/public-data";
import { PartnersWorkspace } from "@/components/partners/PartnersWorkspace";

export const dynamic = "force-dynamic";

export default async function PartnersPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const data = await loadBootstrapData(false);
  const resolved = searchParams ? await searchParams : {};
  const rawTab = typeof resolved?.tab === "string" ? resolved.tab : "board";
  const initialTab = ["board", "propose", "talents", "recommend"].includes(rawTab)
    ? (rawTab as "board" | "propose" | "talents" | "recommend")
    : "board";

  return <PartnersWorkspace theme={data.config.theme} initialTab={initialTab} />;
}
