"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, ImageIcon, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type SubmissionFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

type Submission = {
  id: string;
  title: string;
  user: string;
  status: string;
  rewardCredits: number;
  image?: string | null;
  category?: string;
  tags?: string[];
  promptSlug?: string | null;
  createdAt: string | Date;
  reviewNote?: string | null;
};

type SubmissionStats = {
  pendingSubmissions: number;
  approvedSubmissions: number;
  rejectedSubmissions: number;
  totalSubmissions: number;
};

const defaultStats: SubmissionStats = {
  pendingSubmissions: 0,
  approvedSubmissions: 0,
  rejectedSubmissions: 0,
  totalSubmissions: 0
};

const filters: Array<{
  id: SubmissionFilter;
  label: string;
  countKey: keyof SubmissionStats;
}> = [
  { id: "ALL", label: "全部投稿", countKey: "totalSubmissions" },
  { id: "PENDING", label: "未审核", countKey: "pendingSubmissions" },
  { id: "APPROVED", label: "已通过", countKey: "approvedSubmissions" },
  { id: "REJECTED", label: "不合格", countKey: "rejectedSubmissions" }
];

export default function AdminSubmissionsPage() {
  const [items, setItems] = useState<Submission[]>([]);
  const [stats, setStats] = useState<SubmissionStats>(defaultStats);
  const [filter, setFilter] = useState<SubmissionFilter>("PENDING");
  const [loading, setLoading] = useState(true);
  const visibleItems = useMemo(
    () => (filter === "ALL" ? items : items.filter((item) => item.status === filter)),
    [filter, items]
  );

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/dashboard");
      const data = await response.json();
      setItems(data.submissions ?? []);
      setStats({
        pendingSubmissions: data.stats?.pendingSubmissions ?? 0,
        approvedSubmissions: data.stats?.approvedSubmissions ?? 0,
        rejectedSubmissions: data.stats?.rejectedSubmissions ?? 0,
        totalSubmissions: data.stats?.totalSubmissions ?? 0
      });
    } catch {
      toast.error("投稿数据加载失败");
    } finally {
      setLoading(false);
    }
  }

  async function reviewSubmission(id: string, status: "APPROVED" | "REJECTED") {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));

    try {
      const response = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });

      if (!response.ok) throw new Error("审核请求失败");
      toast.success(status === "APPROVED" ? "审核通过，已发放投稿奖励" : "已拒绝投稿");
      loadDashboard();
    } catch {
      toast.error("审核失败，已恢复本地状态");
      loadDashboard();
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1280px] space-y-6 p-5 sm:p-8">
        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="mb-6 flex flex-col gap-2">
            <p className="inline-flex w-fit items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
              <ShieldCheck size={14} />
              投稿审核
            </p>
            <h2 className="text-2xl font-black text-ink">用户投稿审核</h2>
            <p className="text-sm text-slate-500">待审核优先显示。通过后会创建 Prompt 并发放投稿奖励。</p>
          </div>

          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="全部投稿" value={stats.totalSubmissions} />
            <StatCard label="未审核" value={stats.pendingSubmissions} />
            <StatCard label="已通过" value={stats.approvedSubmissions} />
            <StatCard label="不合格" value={stats.rejectedSubmissions} />
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            {filters.map((item) => {
              const active = filter === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                    active ? "premium-gradient text-white shadow-premium" : "border border-line bg-white text-slate-600 hover:text-brand-700"
                  }`}
                >
                  {item.label}
                  <span className={active ? "ml-2 text-white/80" : "ml-2 text-slate-400"}>
                    {stats[item.countKey].toLocaleString("zh-CN")}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-3">
            {loading ? (
              <div className="rounded-[20px] border border-line bg-mist p-6 text-sm text-slate-500">正在加载投稿...</div>
            ) : visibleItems.length ? (
              visibleItems.map((item) => (
                <div key={item.id} className="rounded-[20px] border border-line p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 gap-4">
                      <Link href={`/admin/submissions/${item.id}`} className="h-28 w-28 shrink-0 overflow-hidden rounded-[18px] bg-mist transition hover:opacity-90">
                        {item.image ? (
                          <img src={item.image} alt={item.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-center text-xs text-slate-400">
                            <div>
                              <ImageIcon className="mx-auto mb-1" size={20} />
                              无图
                            </div>
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0">
                        <Link href={`/admin/submissions/${item.id}`} className="line-clamp-2 font-bold text-ink hover:text-brand-700">
                          {item.title}
                        </Link>
                        <p className="mt-1 text-sm text-slate-500">
                          {item.user} · {formatTime(item.createdAt)} · 通过奖励 {item.rewardCredits} 积分
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          {item.category && <span className="rounded-full bg-brand-50 px-2.5 py-1 font-bold text-brand-700">{item.category}</span>}
                          {(item.tags ?? []).slice(0, 3).map((tag) => (
                            <span key={tag} className="rounded-full bg-mist px-2.5 py-1 text-slate-500">{tag}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <span className="w-fit rounded-full bg-mist px-3 py-1.5 text-xs font-bold text-slate-600">
                      {reviewLabel(item.status)}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/admin/submissions/${item.id}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-bold text-slate-600 hover:bg-mist"
                    >
                      <ExternalLink size={16} />
                      查看详情
                    </Link>
                    {item.promptSlug && (
                      <Link
                        href={`/prompts/${item.promptSlug}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-bold text-brand-700 hover:bg-brand-50"
                      >
                        <ExternalLink size={16} />
                        查看模板
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => reviewSubmission(item.id, "APPROVED")}
                      disabled={item.status !== "PENDING"}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full premium-gradient px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Check size={16} />
                      通过
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewSubmission(item.id, "REJECTED")}
                      disabled={item.status !== "PENDING"}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-bold text-slate-600 hover:bg-mist disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <X size={16} />
                      拒绝
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[20px] border border-dashed border-line bg-mist p-6 text-sm text-slate-500">
                当前分类暂无投稿。
              </div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function StatCard({ label, value, suffix }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-mist p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-black text-ink">
        {value.toLocaleString("zh-CN")}
        {suffix && <span className="ml-1 text-sm text-slate-500">{suffix}</span>}
      </p>
    </div>
  );
}

function reviewLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "待审核",
    APPROVED: "已通过",
    REJECTED: "已拒绝"
  };

  return labels[status] ?? status;
}

function formatTime(value: string | Date) {
  if (value instanceof Date) return value.toLocaleString("zh-CN");
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN");
}
