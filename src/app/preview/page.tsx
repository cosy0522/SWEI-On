import React from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { loadBootstrapData } from "@/lib/public-data";
import { PublicApp } from "@/components/public/PublicApp";

export const dynamic = "force-dynamic";

export default async function PreviewPage() {
  const admin = await getAdminSession();
  if (!admin) {
    redirect("/admin/login");
  }
  const draftData = await loadBootstrapData(true);
  return <PublicApp initialData={draftData} previewViewportBar={true} />;
}
