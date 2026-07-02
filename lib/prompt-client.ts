import type { PromptItem } from "@/lib/prompt-types";

export async function fetchPrompts(params: {
  query?: string;
  category?: string;
  tag?: string;
  sort?: "hot" | "latest";
  limit?: number;
  cursor?: string | null;
} = {}) {
  const searchParams = new URLSearchParams();

  if (params.query) searchParams.set("q", params.query);
  if (params.category) searchParams.set("category", params.category);
  if (params.tag) searchParams.set("tag", params.tag);
  if (params.sort) searchParams.set("sort", params.sort);
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.cursor) searchParams.set("cursor", params.cursor);

  const response = await fetch(`/api/prompts?${searchParams.toString()}`);

  if (!response.ok) {
    throw new Error("Failed to fetch prompts");
  }

  return (await response.json()) as {
    prompts: PromptItem[];
    nextCursor?: string | null;
    hasMore?: boolean;
    categories?: string[];
  };
}

export async function fetchPrompt(id: string) {
  const response = await fetch(`/api/prompts/${encodeURIComponent(id)}`);

  if (!response.ok) {
    throw new Error("Failed to fetch prompt");
  }

  return (await response.json()) as {
    prompt: PromptItem;
  };
}
