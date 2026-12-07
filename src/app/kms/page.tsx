import React from "react";
import { loadBootstrapData } from "@/lib/public-data";
import { KmsWorkspace } from "@/components/kms/KmsWorkspace";

export const dynamic = "force-dynamic";

export default async function KmsPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  const data = await loadBootstrapData(false);
  const resolved = searchParams ? await searchParams : {};
  const initialQuery = typeof resolved?.q === "string" ? resolved.q : "";
  return <KmsWorkspace theme={data.config.theme} initialQuery={initialQuery} />;
}
