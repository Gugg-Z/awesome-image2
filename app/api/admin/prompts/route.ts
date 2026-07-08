import { NextResponse } from "next/server";
import { listAdminPrompts } from "@/lib/admin-service";
import { requireAdmin } from "@/lib/authz";

const views = new Set(["all", "hero", "featured", "published", "draft", "archived"]);
const sorts = new Set(["latest", "uses", "favorites"]);

export async function GET(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.max(1, Number(searchParams.get("pageSize") ?? 24) || 24);
  const view = searchParams.get("view") ?? "all";
  const sort = searchParams.get("sort") ?? "latest";

  const data = await listAdminPrompts({
    page,
    pageSize,
    query: searchParams.get("q") ?? undefined,
    view: views.has(view) ? (view as "all" | "hero" | "featured" | "published" | "draft" | "archived") : "all",
    sort: sorts.has(sort) ? (sort as "latest" | "uses" | "favorites") : "latest"
  });

  return NextResponse.json(data);
}
