import React from "react";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminDashboardApp } from "@/components/admin/AdminDashboardApp";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getAdminSession();
  if (!user) {
    redirect("/admin/login");
  }
  return <AdminDashboardApp user={user} />;
}
