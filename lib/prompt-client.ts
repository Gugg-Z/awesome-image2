import type { PromptItem } from "@/lib/mock-data";
import type { PromptSort } from "@/lib/prompt-service";

export type HomeOverview = {
  categoryCount: number;
  generationCount: number;
  submissionRewardCredits: number;
  hotCategories: string[];
};

export type HomeCuration = {
  heroPrompts: PromptItem[];
  featuredPrompts: PromptItem[];
};

export async function fetchPrompts(params: {
  query?: string;
  category?: string;
  tag?: string;
  sort?: PromptSort;
  limit?: number;
  offset?: number;
} = {}) {
  const searchParams = new URLSearchParams();

  if (params.query) searchParams.set("q", params.query);
  if (params.category) searchParams.set("category", params.category);
  if (params.tag) searchParams.set("tag", params.tag);
  if (params.sort) searchParams.set("sort", params.sort);
  if (params.limit) searchParams.set("limit", String(params.limit));
  if (params.offset) searchParams.set("offset", String(params.offset));

  const response = await fetch(`/api/prompts?${searchParams.toString()}`);

  if (!response.ok) {
    throw new Error("Failed to fetch prompts");
  }

  return (await response.json()) as {
    prompts: PromptItem[];
    categories?: string[];
    total?: number;
    limit?: number;
    offset?: number;
    hasMore?: boolean;
  };
}

export async function fetchHomeOverview() {
  const response = await fetch("/api/home/overview");

  if (!response.ok) {
    throw new Error("Failed to fetch home overview");
  }

  return (await response.json()) as HomeOverview;
}

export async function fetchHomeCuration() {
  const response = await fetch("/api/home/curation");

  if (!response.ok) {
    throw new Error("Failed to fetch home curation");
  }

  return (await response.json()) as HomeCuration;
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
