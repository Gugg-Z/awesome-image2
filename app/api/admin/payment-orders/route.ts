import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { listAdminPaymentOrders } from "@/lib/recharge-service";

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const data = await listAdminPaymentOrders({
    page: Number(url.searchParams.get("page") ?? 1),
    pageSize: Number(url.searchParams.get("pageSize") ?? 20),
    query: url.searchParams.get("q") ?? "",
    status: url.searchParams.get("status") ?? "ALL",
    packageId: url.searchParams.get("packageId") ?? "ALL"
  });

  return NextResponse.json(data);
}
