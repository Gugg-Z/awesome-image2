import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/authz";
import { countPrompts, listPromptCategories, listPrompts } from "@/lib/prompt-service";

const promptSorts = new Set(["hot", "uses", "favorites", "latest"]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const auth = await getAuthContext();
  const limit = clampNumber(Number(searchParams.get("limit") ?? 50), 1, 200);
  const offset = Math.max(0, Number(searchParams.get("offset") ?? 0) || 0);
  const options = {
    query: searchParams.get("q") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    tag: searchParams.get("tag") ?? undefined,
    sort: normalizePromptSort(searchParams.get("sort")),
    limit,
    offset,
    userId: auth.userId
  } as const;
  const [prompts, total, categories] = await Promise.all([
    listPrompts(options),
    countPrompts(options),
    listPromptCategories()
  ]);

  return NextResponse.json({
    prompts,
    categories,
    total,
    limit,
    offset,
    hasMore: offset + prompts.length < total
  });
}

function normalizePromptSort(value: string | null) {
  return promptSorts.has(value ?? "") ? (value as "hot" | "uses" | "favorites" | "latest") : "hot";
}

function clampNumber(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}
