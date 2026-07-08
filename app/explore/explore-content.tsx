"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Filter, Loader2, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { PromptCard } from "@/components/prompt-card";
import { PromptPreviewDialog } from "@/components/prompt-preview-dialog";
import type { PromptItem } from "@/lib/mock-data";
import { fetchPrompts } from "@/lib/prompt-client";
import type { PromptSort } from "@/lib/prompt-service";

const pageSize = 120;

const sectionMotion = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0 }
};

const sortOptions: Array<{ id: PromptSort; label: string; summary: string }> = [
  { id: "hot", label: "使用最多", summary: "按使用次数排序" },
  { id: "favorites", label: "收藏最多", summary: "按收藏数排序" },
  { id: "latest", label: "最新上传", summary: "按上传时间排序" }
];

export function ExploreContent() {
  const searchParams = useSearchParams();
  const [draftQuery, setDraftQuery] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("全部");
  const [sort, setSort] = useState<PromptSort>(() => normalizeExploreSort(searchParams.get("sort")));
  const [items, setItems] = useState<PromptItem[]>([]);
  const [availableCategories, setAvailableCategories] = useState(["全部"]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState<PromptItem | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const urlCategory = searchParams.get("category") ?? "全部";
    const urlQuery = searchParams.get("q") ?? searchParams.get("tag") ?? "";

    setCategory(urlCategory);
    setDraftQuery(urlQuery);
    setQuery(urlQuery);
    setSort(normalizeExploreSort(searchParams.get("sort")));
  }, [searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(draftQuery.trim());
    }, 280);

    return () => window.clearTimeout(timer);
  }, [draftQuery]);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setLoadFailed(false);
    setLoadMoreFailed(false);
    setItems([]);

    fetchPrompts({
      category: category === "全部" ? undefined : category,
      query: query || undefined,
      sort,
      limit: pageSize,
      offset: 0
    })
      .then((data) => {
        if (cancelled) return;
        setItems(data.prompts);
        setTotalCount(data.total ?? data.prompts.length);
        setHasMore(Boolean(data.hasMore));
        if (data.categories?.length) {
          setAvailableCategories(data.categories);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setItems([]);
        setLoadFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, query, sort]);

  const loadMore = useCallback(async () => {
    if (loadingMore || loading || !hasMore) return;

    setLoadingMore(true);
    setLoadMoreFailed(false);

    try {
      const data = await fetchPrompts({
        category: category === "全部" ? undefined : category,
        query: query || undefined,
        sort,
        limit: pageSize,
        offset: items.length
      });

      setItems((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        const nextItems = data.prompts.filter((item) => !existingIds.has(item.id));
        return [...current, ...nextItems];
      });
      setTotalCount(data.total ?? totalCount);
      setHasMore(Boolean(data.hasMore));
      if (data.categories?.length) {
        setAvailableCategories(data.categories);
      }
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }, [category, hasMore, items.length, loading, loadingMore, query, sort, totalCount]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || loading || loadingMore || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMore();
        }
      },
      { rootMargin: "900px 0px 900px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore, loading, loadingMore]);

  function switchSort(nextSort: PromptSort) {
    setSort(nextSort);
    const params = new URLSearchParams(window.location.search);
    params.set("sort", nextSort);
    window.history.replaceState(null, "", `/explore?${params.toString()}`);
  }

  return (
    <div className="min-h-screen bg-mist">
      <SiteHeader />
      <main className="mx-auto max-w-[1760px] px-5 py-8 sm:px-8">
        <motion.section
          initial="hidden"
          animate="visible"
          variants={sectionMotion}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="relative mb-8 overflow-hidden rounded-[32px] border border-white/72 bg-white/82 p-6 shadow-soft backdrop-blur-2xl sm:p-8 lg:p-10"
        >
          <div className="premium-mesh absolute inset-0 -z-10 opacity-60" />
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-end">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/76 bg-white/78 px-4 py-2 text-sm font-bold text-brand-600 shadow-sm backdrop-blur-xl">
                <Sparkles size={16} />
                完整图库
              </div>
              <h1 className="max-w-4xl text-4xl font-black leading-tight text-ink sm:text-5xl lg:text-6xl">
                浏览全部 Prompt
              </h1>
              <p className="mt-4 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
                按真实数据库分类、关键词和热度继续探索。复杂长图会优先完整预览，详情页可查看完整原图并生成同款。
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex h-14 items-center rounded-full border border-line bg-white/86 px-4 shadow-sm backdrop-blur-xl">
                <Search size={20} className="text-slate-400" />
                <input
                  value={draftQuery}
                  onChange={(event) => setDraftQuery(event.target.value)}
                  className="ml-3 w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                  placeholder="搜索 prompt、风格、场景..."
                />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-full border border-line bg-white/70 p-1 shadow-sm backdrop-blur-xl">
                {sortOptions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchSort(item.id)}
                    className={`flex-1 rounded-full px-4 py-2.5 text-center text-sm font-bold transition ${
                      sort === item.id ? "premium-gradient text-white shadow-premium" : "text-slate-600 hover:bg-white"
                    }`}
                    title={item.summary}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        <motion.section
          initial="hidden"
          animate="visible"
          variants={sectionMotion}
          transition={{ duration: 0.6, delay: 0.08, ease: "easeOut" }}
          className="mb-6 rounded-[28px] border border-line bg-white/78 p-4 shadow-soft backdrop-blur-xl"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-black text-ink">
              <SlidersHorizontal size={18} className="text-brand-500" />
              分类筛选
            </div>
            <p className="text-sm text-slate-500">
              {loading
                ? "正在加载 Prompt"
                : `共 ${totalCount.toLocaleString("zh-CN")} 个，已展示 ${items.length.toLocaleString("zh-CN")} 个，按${
                    sortOptions.find((item) => item.id === sort)?.label ?? "使用最多"
                  }排序`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Filter size={17} className="shrink-0 text-slate-400" />
            {availableCategories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
                  category === item
                    ? "premium-gradient text-white shadow-premium"
                    : "border border-line bg-white text-slate-600 hover:border-brand-100 hover:text-brand-600 hover:shadow-sm"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </motion.section>

        {loading ? (
          <div className="masonry columns-2 md:columns-4 2xl:columns-6">
            {Array.from({ length: 18 }).map((_, index) => (
              <ExplorePromptSkeleton key={index} index={index} />
            ))}
          </div>
        ) : loadFailed ? (
          <div className="rounded-[24px] border border-dashed border-line bg-white p-8 text-sm text-slate-500 shadow-soft">
            Prompt 加载失败，请稍后重试。
          </div>
        ) : (
          <>
            {items.length ? (
              <motion.div
                initial="hidden"
                animate="visible"
                variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
                className="masonry columns-2 md:columns-4 2xl:columns-6"
              >
                {items.map((prompt) => (
                  <PromptCard key={prompt.id} prompt={prompt} onOpen={setSelectedPrompt} />
                ))}
              </motion.div>
            ) : (
              <div className="rounded-[24px] border border-dashed border-line bg-white p-8 text-sm text-slate-500 shadow-soft">
                没有找到符合条件的 Prompt。
              </div>
            )}

            <div ref={sentinelRef} className="h-12" />

            {hasMore && (
              <div className="mt-3 flex flex-col items-center gap-3 pb-10">
                <div className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-white/84 px-5 text-sm font-bold text-slate-600 shadow-soft backdrop-blur-xl">
                  {loadingMore ? <Loader2 size={17} className="animate-spin text-brand-500" /> : <Sparkles size={17} className="text-brand-500" />}
                  {loadingMore
                    ? "正在加载更多..."
                    : `继续滚动加载，剩余 ${(totalCount - items.length).toLocaleString("zh-CN")} 个`}
                </div>
                {loadMoreFailed && (
                  <button
                    type="button"
                    onClick={() => void loadMore()}
                    className="rounded-full border border-line bg-white px-4 py-2 text-sm font-bold text-brand-600 shadow-sm"
                  >
                    自动加载失败，点击重试
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>
      <PromptPreviewDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} />
    </div>
  );
}

function normalizeExploreSort(value: string | null): PromptSort {
  if (value === "uses") return "hot";
  if (value === "latest" || value === "favorites") return value;
  return "hot";
}

function ExplorePromptSkeleton({ index }: { index: number }) {
  const aspectRatios = [0.78, 0.68, 1, 0.58, 0.82, 0.72];

  return (
    <article className="masonry-item overflow-hidden rounded-[24px] border border-line bg-white shadow-soft">
      <div className="animate-pulse bg-slate-100" style={{ aspectRatio: aspectRatios[index % aspectRatios.length], maxHeight: 520 }} />
      <div className="space-y-3 p-4">
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="flex gap-2">
          <div className="h-6 w-16 animate-pulse rounded-full bg-slate-100" />
          <div className="h-6 w-14 animate-pulse rounded-full bg-slate-100" />
        </div>
        <div className="h-px bg-line" />
        <div className="h-9 w-full animate-pulse rounded-full bg-slate-100" />
      </div>
    </article>
  );
}
