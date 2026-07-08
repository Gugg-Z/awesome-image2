"use client";

import Image from "next/image";
import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Eye, EyeOff, Loader2, Pin, Search, Sparkles, Star, Upload } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type PromptView = "all" | "hero" | "featured" | "published" | "draft" | "archived";
type PromptSort = "latest" | "uses" | "favorites";

type AdminPrompt = {
  id: string;
  slug: string;
  title: string;
  category: string;
  author: string;
  image: string;
  costCredits: number;
  usageCount: number;
  likeCount: number;
  reviewStatus: string;
  publishStatus: string;
  isHeroPinned: boolean;
  isFeatured: boolean;
};

type PromptResponse = {
  prompts: AdminPrompt[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  stats: {
    published: number;
    draft: number;
    archived: number;
    heroPinned: number;
    featured: number;
  };
};

const pageSize = 24;

const emptyResponse: PromptResponse = {
  prompts: [],
  pagination: { page: 1, pageSize, total: 0, totalPages: 1 },
  stats: { published: 0, draft: 0, archived: 0, heroPinned: 0, featured: 0 }
};

const views: Array<{ id: PromptView; label: string; getCount: (stats: PromptResponse["stats"]) => number }> = [
  { id: "all", label: "全部模板", getCount: (stats) => stats.published + stats.draft + stats.archived },
  { id: "hero", label: "首页右侧置顶", getCount: (stats) => stats.heroPinned },
  { id: "featured", label: "热门精选", getCount: (stats) => stats.featured },
  { id: "published", label: "已上架", getCount: (stats) => stats.published },
  { id: "draft", label: "待上架", getCount: (stats) => stats.draft },
  { id: "archived", label: "已下架", getCount: (stats) => stats.archived }
];

const sortOptions: Array<{ id: PromptSort; label: string; description: string }> = [
  { id: "latest", label: "上传时间", description: "最新上传在前" },
  { id: "uses", label: "使用次数", description: "生成最多在前" },
  { id: "favorites", label: "收藏数", description: "收藏最多在前" }
];

export default function AdminPromptPage() {
  const [data, setData] = useState<PromptResponse>(emptyResponse);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [view, setView] = useState<PromptView>("all");
  const [sort, setSort] = useState<PromptSort>("latest");
  const [page, setPage] = useState(1);
  const [jumpPage, setJumpPage] = useState("1");
  const [loading, setLoading] = useState(true);
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [busyPromptId, setBusyPromptId] = useState<string | null>(null);

  useEffect(() => {
    loadPrompts();
  }, [page, submittedQuery, view, sort]);

  useEffect(() => {
    setJumpPage(String(data.pagination.page));
  }, [data.pagination.page]);

  const pageNumbers = useMemo(() => paginationWindow(data.pagination.page, data.pagination.totalPages), [data.pagination.page, data.pagination.totalPages]);

  async function loadPrompts() {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        view,
        sort
      });
      if (submittedQuery) params.set("q", submittedQuery);

      const response = await fetch(`/api/admin/prompts?${params.toString()}`);
      if (!response.ok) throw new Error("模板加载失败");
      setData(await response.json());
      setHasLoadedData(true);
    } catch {
      toast.error("模板加载失败");
    } finally {
      setLoading(false);
    }
  }

  async function updatePrompt(
    promptId: string,
    payload: { publishStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED"; heroPinned?: boolean; featured?: boolean },
    successMessage: string
  ) {
    setBusyPromptId(promptId);
    try {
      const response = await fetch(`/api/admin/prompts/${encodeURIComponent(promptId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error("更新失败");
      toast.success(successMessage);
      await loadPrompts();
    } catch {
      toast.error("模板状态更新失败");
    } finally {
      setBusyPromptId(null);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedQuery(query.trim());
  }

  function switchView(nextView: PromptView) {
    setView(nextView);
    setPage(1);
  }

  function switchSort(nextSort: PromptSort) {
    setSort(nextSort);
    setPage(1);
  }

  function jump(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextPage = Math.min(data.pagination.totalPages, Math.max(1, Number(jumpPage) || 1));
    setPage(nextPage);
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1760px] space-y-6 p-5 sm:p-8">
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["已上架", data.stats.published, "前台可见"],
            ["待上架", data.stats.draft, "草稿模板"],
            ["已下架", data.stats.archived, "前台隐藏"],
            ["首页右侧", data.stats.heroPinned, "最多 6 张"],
            ["热门精选", data.stats.featured, "最多 6 张"]
          ].map(([label, value, hint]) => (
            <div key={label} className="rounded-[22px] border border-line bg-white p-5 shadow-soft">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <p className="mt-3 text-3xl font-black text-ink">{hasLoadedData ? Number(value).toLocaleString("zh-CN") : "..."}</p>
              <p className="mt-2 text-xs text-slate-400">{hint}</p>
            </div>
          ))}
        </section>

        <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                <Sparkles size={14} />
                模板管理
              </p>
              <h2 className="text-2xl font-black text-ink">Prompt 模板 Grid View</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                支持按上传时间、使用次数和收藏数排序。可筛选查看首页右侧置顶和热门精选，方便管理运营位。
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex h-12 items-center gap-2 rounded-full border border-line bg-mist px-4">
                <span className="shrink-0 text-xs font-bold text-slate-500">排序</span>
                <select
                  value={sort}
                  onChange={(event) => switchSort(event.target.value as PromptSort)}
                  className="min-w-28 bg-transparent text-sm font-bold text-slate-700 outline-none"
                  title="模板排序"
                >
                  {sortOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <form onSubmit={submitSearch} className="flex h-12 min-w-0 items-center gap-2 rounded-full border border-line bg-mist px-4 sm:w-80">
                <Search size={17} className="text-slate-400" />
                <input
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                  placeholder="搜索标题、分类、作者"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </form>
              <button className="inline-flex h-12 items-center justify-center gap-2 rounded-full premium-gradient px-5 text-sm font-bold text-white shadow-premium">
                <Upload size={17} />
                批量上传
              </button>
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {views.map((item) => {
              const active = view === item.id;
              const count = item.getCount(data.stats);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchView(item.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                    active ? "premium-gradient text-white shadow-premium" : "border border-line bg-white text-slate-600 hover:text-brand-600"
                  }`}
                >
                  {item.label}
                  <span className={active ? "ml-2 text-white/80" : "ml-2 text-slate-400"}>{count.toLocaleString("zh-CN")}</span>
                </button>
              );
            })}
          </div>

          <div className="mb-6 flex flex-wrap gap-2">
            {sortOptions.map((item) => {
              const active = sort === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchSort(item.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                    active ? "premium-gradient text-white shadow-premium" : "border border-line bg-white text-slate-600 hover:text-brand-600"
                  }`}
                  title={item.description}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-[24px] border border-line bg-white shadow-sm">
                  <div className="aspect-[4/3] animate-pulse bg-slate-100" />
                  <div className="space-y-3 p-4">
                    <div className="h-5 w-4/5 animate-pulse rounded bg-slate-100" />
                    <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
                    <div className="h-10 w-full animate-pulse rounded-full bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : data.prompts.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {data.prompts.map((item) => (
                <PromptAdminCard key={item.id} item={item} busy={busyPromptId === item.id} updatePrompt={updatePrompt} />
              ))}
            </div>
          ) : (
            <div className="rounded-[22px] border border-dashed border-line bg-mist p-8 text-center text-sm text-slate-500">
              没有符合条件的模板。
            </div>
          )}

          <div className="mt-8 flex flex-col gap-4 border-t border-line pt-5 xl:flex-row xl:items-center xl:justify-between">
            <p className="text-sm text-slate-500">
              共 {data.pagination.total.toLocaleString("zh-CN")} 个模板，第 {data.pagination.page.toLocaleString("zh-CN")} / {data.pagination.totalPages.toLocaleString("zh-CN")} 页
              ，按{sortOptions.find((item) => item.id === sort)?.label ?? "上传时间"}排序
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={data.pagination.page <= 1}
                className="h-10 rounded-full border border-line bg-white px-4 text-sm font-bold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                上一页
              </button>
              {pageNumbers.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPage(item)}
                  className={`grid h-10 w-10 place-items-center rounded-full text-sm font-bold ${
                    item === data.pagination.page ? "premium-gradient text-white shadow-premium" : "border border-line bg-white text-slate-600"
                  }`}
                >
                  {item}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(data.pagination.totalPages, current + 1))}
                disabled={data.pagination.page >= data.pagination.totalPages}
                className="h-10 rounded-full border border-line bg-white px-4 text-sm font-bold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                下一页
              </button>
              <form onSubmit={jump} className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={data.pagination.totalPages}
                  value={jumpPage}
                  onChange={(event) => setJumpPage(event.target.value)}
                  className="h-10 w-20 rounded-full border border-line px-3 text-center text-sm outline-none focus:border-brand-500"
                />
                <button type="submit" className="h-10 rounded-full border border-line bg-white px-4 text-sm font-bold text-brand-700">
                  跳转
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function PromptAdminCard({
  item,
  busy,
  updatePrompt
}: {
  item: AdminPrompt;
  busy: boolean;
  updatePrompt: (
    promptId: string,
    payload: { publishStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED"; heroPinned?: boolean; featured?: boolean },
    successMessage: string
  ) => void;
}) {
  const published = item.publishStatus === "PUBLISHED";

  return (
    <article className="overflow-hidden rounded-[24px] border border-line bg-white shadow-sm">
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
        <Image src={item.image} alt={item.title} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1.5 text-xs font-bold backdrop-blur ${published ? "bg-success-500 text-white" : "bg-white/90 text-slate-600"}`}>
            {publishLabel(item.publishStatus)}
          </span>
          {item.isHeroPinned && <span className="rounded-full bg-ink/82 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">首页右侧</span>}
          {item.isFeatured && <span className="rounded-full bg-brand-500 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">热门精选</span>}
        </div>
      </div>
      <div className="space-y-4 p-4">
        <div>
          <h3 className="line-clamp-2 min-h-12 text-base font-black leading-6 text-ink">{item.title}</h3>
          <p className="mt-2 text-sm text-slate-500">{item.author} · {item.category}</p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="rounded-[16px] bg-mist p-3">
            <p className="text-slate-400">消耗</p>
            <p className="mt-1 font-bold text-ink">{item.costCredits}</p>
          </div>
          <div className="rounded-[16px] bg-mist p-3">
            <p className="text-slate-400">使用</p>
            <p className="mt-1 font-bold text-ink">{item.usageCount.toLocaleString("zh-CN")}</p>
          </div>
          <div className="rounded-[16px] bg-mist p-3">
            <p className="text-slate-400">收藏</p>
            <p className="mt-1 font-bold text-ink">{item.likeCount.toLocaleString("zh-CN")}</p>
          </div>
          <div className="rounded-[16px] bg-mist p-3">
            <p className="text-slate-400">审核</p>
            <p className="mt-1 font-bold text-ink">{reviewLabel(item.reviewStatus)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              updatePrompt(
                item.id,
                { publishStatus: published ? "ARCHIVED" : "PUBLISHED" },
                published ? "模板已下架" : "模板已上架"
              )
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-bold text-slate-700 transition hover:text-brand-600 disabled:opacity-60"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : published ? <EyeOff size={15} /> : <Eye size={15} />}
            {published ? "下架" : "上架"}
          </button>
          <Link
            href={`/prompts/${item.slug}`}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-bold text-slate-700 transition hover:text-brand-600"
          >
            <ExternalLink size={15} />
            查看
          </Link>
          <button
            type="button"
            disabled={busy || !published}
            onClick={() =>
              updatePrompt(
                item.id,
                { heroPinned: !item.isHeroPinned },
                item.isHeroPinned ? "已取消首页右侧置顶" : "已加入首页右侧大图"
              )
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-bold text-slate-700 transition hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Pin size={15} />
            {item.isHeroPinned ? "取消置顶" : "置顶首页"}
          </button>
          <button
            type="button"
            disabled={busy || !published}
            onClick={() =>
              updatePrompt(
                item.id,
                { featured: !item.isFeatured },
                item.isFeatured ? "已取消热门精选" : "已加入热门精选"
              )
            }
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white text-xs font-bold text-slate-700 transition hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Star size={15} />
            {item.isFeatured ? "取消精选" : "热门精选"}
          </button>
        </div>
      </div>
    </article>
  );
}

function paginationWindow(page: number, totalPages: number) {
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function publishLabel(status: string) {
  const labels: Record<string, string> = {
    DRAFT: "待上架",
    PUBLISHED: "已上架",
    ARCHIVED: "已下架"
  };

  return labels[status] ?? status;
}

function reviewLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "待审核",
    APPROVED: "已通过",
    REJECTED: "已拒绝"
  };

  return labels[status] ?? status;
}
