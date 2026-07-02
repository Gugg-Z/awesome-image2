import { NextResponse } from "next/server";
import { getLocalDataCategories } from "@/lib/data-prompts";
import { listPromptsPage } from "@/lib/prompt-service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = await listPromptsPage({
    query: searchParams.get("q") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    tag: searchParams.get("tag") ?? undefined,
    sort: searchParams.get("sort") === "latest" ? "latest" : "hot",
    limit: Number(searchParams.get("limit") ?? 24),
    cursor: searchParams.get("cursor") ?? undefined
  });

  return NextResponse.json({
    prompts: page.prompts,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
    categories: getLocalDataCategories()
  });
}
