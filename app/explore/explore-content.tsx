"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronDown, Filter, Search, UserCircle } from "lucide-react";
import { Masonry } from "masonic";
import { SiteHeader } from "@/components/site-header";
import { PromptCard } from "@/components/prompt-card";
import { PromptPreviewDialog } from "@/components/prompt-preview-dialog";
import { categories, prompts, type PromptItem } from "@/lib/mock-data";
import { fetchPrompts } from "@/lib/prompt-client";

const EXPLORE_PAGE_SIZE = 24;
const EXPLORE_SKELETON_COUNT = 12;
const COLLAPSED_CATEGORY_COUNT = 8;
const skeletonHeights = [280, 360, 320, 420, 300, 380];

export function ExploreContent() {
  const searchParams = useSearchParams();
  const sort = searchParams.get("sort") === "latest" ? "latest" : "hot";
  const [query, setQuery] = useState(() => searchParams.get("tag") ?? "");
  const [category, setCategory] = useState(() => searchParams.get("category") ?? "全部");
  const [items, setItems] = useState<PromptItem[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>(["全部"]);
  const [loadingPrompts, setLoadingPrompts] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedPrompt, setSelectedPrompt] = useState<PromptItem | null>(null);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [categoryBarStuck, setCategoryBarStuck] = useState(false);
  const categoryBarWasStuckRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    setCategory(searchParams.get("category") ?? "全部");
    setQuery(searchParams.get("tag") ?? "");
  }, [searchParams]);

  const loadPrompts = useCallback(
    async (cursor: string | null, mode: "reset" | "append") => {
      const requestId = mode === "reset" ? requestIdRef.current + 1 : requestIdRef.current;
      requestIdRef.current = requestId;

      if (mode === "reset") {
        setLoadingPrompts(true);
        setLoadingMore(false);
        setItems([]);
        setNextCursor(null);
        setHasMore(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const data = await fetchPrompts({
          category: category === "全部" ? undefined : category,
          query: query || undefined,
          sort,
          limit: EXPLORE_PAGE_SIZE,
          cursor
        });

        if (requestIdRef.current !== requestId) return;

        setItems((current) => (mode === "reset" ? data.prompts : mergePrompts(current, data.prompts)));
        setNextCursor(data.nextCursor ?? null);
        setHasMore(Boolean(data.hasMore));

        if (data.categories?.length) {
          setAvailableCategories(data.categories);
        }
      } catch {
        if (requestIdRef.current !== requestId) return;

        setItems((current) => (mode === "reset" ? prompts.slice(0, EXPLORE_PAGE_SIZE) : current));
        setAvailableCategories(categories);
        setNextCursor(null);
        setHasMore(false);
      } finally {
        if (requestIdRef.current !== requestId) return;
        setLoadingPrompts(false);
        setLoadingMore(false);
      }
    },
    [category, query, sort]
  );

  useEffect(() => {
    loadPrompts(null, "reset");
  }, [loadPrompts]);

  useEffect(() => {
    const updateCategoryBar = () => {
      const nextStuck = window.scrollY > 170;
      setCategoryBarStuck(nextStuck);

      if (nextStuck && !categoryBarWasStuckRef.current) {
        setCategoriesExpanded(false);
      }

      categoryBarWasStuckRef.current = nextStuck;
    };

    updateCategoryBar();
    window.addEventListener("scroll", updateCategoryBar, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateCategoryBar);
    };
  }, []);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || loadingPrompts || loadingMore || !hasMore || !nextCursor) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadPrompts(nextCursor, "append");
        }
      },
      { rootMargin: "720px 0px" }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, loadPrompts, loadingMore, loadingPrompts, nextCursor]);

  const renderPromptCard = useCallback(
    ({ data }: { data: PromptItem }) => (
      <div className="pb-4">
        <PromptCard prompt={data} onOpen={setSelectedPrompt} />
      </div>
    ),
    []
  );

  const itemKey = useCallback((prompt: PromptItem) => prompt.id, []);
  const isEmpty = !loadingPrompts && items.length === 0;
  const hasHiddenCategories = availableCategories.length > COLLAPSED_CATEGORY_COUNT;
  const collapsedCategories = availableCategories.slice(0, COLLAPSED_CATEGORY_COUNT);
  const visibleCategories =
    categoriesExpanded || !hasHiddenCategories
      ? availableCategories
      : collapsedCategories.includes(category)
        ? collapsedCategories
        : [...collapsedCategories.slice(0, COLLAPSED_CATEGORY_COUNT - 1), category];

  return (
    <div className="min-h-screen bg-mist">
      <SiteHeader hidden={categoryBarStuck} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <section className="mb-5 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-medium text-brand-700">完整图库</p>
              <h1 className="mt-1 text-2xl font-semibold text-ink">浏览全部 Prompt</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                按分类、关键词和热门程度继续探索。复杂长图会优先完整预览，详情页可查看完整原图。
              </p>
            </div>
            <div className="flex h-11 w-full items-center rounded-lg border border-line bg-mist px-3 lg:w-96">
              <Search size={18} className="text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="ml-2 w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                placeholder="搜索 prompt、风格、场景..."
              />
            </div>
          </div>
        </section>

        <section>
          <div
            className={`sticky z-30 mb-5 transition-all duration-300 ${
              categoryBarStuck ? "top-3" : "top-16"
            }`}
          >
            <div className="flex items-start gap-2 transition-all duration-300">
              <div
                className={`min-w-0 flex-1 border border-line bg-white/95 backdrop-blur transition-all duration-300 ${
                  categoryBarStuck
                    ? "rounded-full px-2.5 py-2 shadow-lg"
                    : "rounded-2xl px-3 py-3 shadow-sm"
                } ${categoriesExpanded ? "rounded-2xl" : ""}`}
              >
                <div
                  className={`flex flex-wrap items-center gap-2 overflow-hidden transition-[max-height] duration-300 ${
                    categoriesExpanded ? "max-h-80 overflow-y-auto pr-1 scrollbar-clean" : "max-h-9"
                  }`}
                >
                  <span
                    className={`grid shrink-0 place-items-center rounded-full bg-mist text-brand-700 transition-all ${
                      categoryBarStuck ? "h-7 w-7" : "h-8 w-8"
                    }`}
                  >
                    <Filter size={16} />
                  </span>
                  {visibleCategories.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCategory(item)}
                      className={`shrink-0 rounded-full border text-sm font-medium transition ${
                        category === item
                          ? "border-ink bg-ink text-white shadow-sm"
                          : "border-line bg-mist/70 text-slate-600 hover:border-brand-100 hover:bg-brand-50 hover:text-brand-700"
                      } ${categoryBarStuck ? "px-3 py-1.5" : "px-3.5 py-2"}`}
                    >
                      {item}
                    </button>
                  ))}
                  {hasHiddenCategories && (
                    <button
                      type="button"
                      onClick={() => setCategoriesExpanded((current) => !current)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-100 bg-brand-50 text-sm font-semibold text-brand-700 transition hover:bg-brand-100 ${
                        categoryBarStuck ? "px-3 py-1.5" : "px-3.5 py-2"
                      }`}
                      aria-expanded={categoriesExpanded}
                    >
                      {categoriesExpanded ? "收起" : "展开"}
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${categoriesExpanded ? "rotate-180" : ""}`}
                      />
                    </button>
                  )}
                </div>
              </div>

              <Link
                href="/account"
                aria-label="个人中心"
                className={`grid shrink-0 place-items-center rounded-full border border-line bg-white/95 text-ink shadow-lg backdrop-blur transition-all duration-300 hover:border-brand-100 hover:bg-brand-50 hover:text-brand-700 ${
                  categoryBarStuck
                    ? "h-12 w-12 translate-x-0 opacity-100"
                    : "h-12 w-0 translate-x-4 overflow-hidden border-transparent opacity-0"
                }`}
              >
                <UserCircle size={22} />
              </Link>
            </div>
          </div>

          {loadingPrompts ? (
            <div className="masonry columns-2 md:columns-3 xl:columns-4">
              {Array.from({ length: EXPLORE_SKELETON_COUNT }).map((_, index) => (
                <ExplorePromptSkeleton key={index} height={skeletonHeights[index % skeletonHeights.length]} />
              ))}
            </div>
          ) : isEmpty ? (
            <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center text-sm text-slate-500">
              没有找到匹配的 Prompt
            </div>
          ) : (
            <>
              <Masonry
                items={items}
                render={renderPromptCard}
                itemKey={itemKey}
                columnGutter={16}
                columnWidth={260}
                overscanBy={2}
              />
              <div ref={sentinelRef} className="h-12" aria-hidden="true" />
              <div className="flex min-h-12 items-center justify-center pb-2 text-sm text-slate-500">
                {loadingMore ? "正在加载更多 Prompt..." : hasMore ? "继续下滑加载更多" : "已经到底了"}
              </div>
            </>
          )}
        </section>
      </main>
      <PromptPreviewDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} />
    </div>
  );
}

function mergePrompts(current: PromptItem[], incoming: PromptItem[]) {
  const seen = new Set(current.map((item) => item.id));
  const merged = [...current];

  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }

  return merged;
}

function ExplorePromptSkeleton({ height }: { height: number }) {
  return (
    <article className="masonry-item overflow-hidden rounded-lg border border-line bg-white shadow-sm">
      <div className="animate-pulse">
        <div className="bg-slate-100" style={{ height }} />
        <div className="space-y-3 p-4">
          <div className="h-4 w-3/4 rounded bg-slate-100" />
          <div className="flex gap-2">
            <div className="h-6 w-14 rounded-full bg-slate-100" />
            <div className="h-6 w-16 rounded-full bg-slate-100" />
          </div>
          <div className="h-px bg-line" />
          <div className="h-4 w-20 rounded bg-slate-100" />
        </div>
      </div>
    </article>
  );
}
