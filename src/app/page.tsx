import React from "react";
import { loadBootstrapData } from "@/lib/public-data";
import { PublicApp } from "@/components/public/PublicApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await loadBootstrapData(false);
  return <PublicApp initialData={initialData} />;
}
