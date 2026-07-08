"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type Generation = {
  id: string;
  promptTitle: string;
  promptSlug: string;
  user: string;
  status: string;
  costCredits: number;
  creatorShareCredits: number;
  providerModel: string;
  createdAt: string | Date;
};

export default function AdminGenerationsPage() {
  const [items, setItems] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/dashboard");
      const data = await response.json();
      setItems(data.generations ?? []);
    } catch {
      toast.error("生成记录加载失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1400px] p-5 sm:p-8">
        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="mb-6">
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
              <BarChart3 size={14} />
              生成记录
            </p>
            <h2 className="text-2xl font-black text-ink">生成任务流水</h2>
            <p className="mt-2 text-sm text-slate-500">点击 Prompt 标题可以打开对应模板详情。</p>
          </div>

          <div className="grid gap-3">
            {loading ? (
              <div className="rounded-[20px] border border-line bg-mist p-6 text-sm text-slate-500">正在加载生成记录...</div>
            ) : items.length ? (
              items.map((item) => (
                <div key={item.id} className="grid gap-3 rounded-[20px] border border-line p-4 lg:grid-cols-[minmax(0,1fr)_180px_120px_120px_140px] lg:items-center">
                  <div className="min-w-0">
                    {item.promptSlug ? (
                      <Link href={`/prompts/${item.promptSlug}`} className="line-clamp-2 font-bold text-ink hover:text-brand-600">
                        {item.promptTitle}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 font-bold text-ink">{item.promptTitle}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-500">{item.providerModel}</p>
                  </div>
                  <p className="text-sm text-slate-600">{item.user}</p>
                  <p className="text-sm text-slate-600">{item.costCredits} 积分</p>
                  <p className="text-sm text-slate-600">{item.creatorShareCredits} 积分</p>
                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                      {generationLabel(item.status)}
                    </span>
                    <span className="text-xs text-slate-400">{formatTime(item.createdAt)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[20px] border border-dashed border-line bg-mist p-6 text-sm text-slate-500">暂无生成记录。</div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function generationLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "待处理",
    PROCESSING: "生成中",
    SUCCEEDED: "成功",
    FAILED: "失败",
    REFUNDED: "已退款"
  };

  return labels[status] ?? status;
}

function formatTime(value: string | Date) {
  if (value instanceof Date) return value.toLocaleString("zh-CN");
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN");
}
