"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ExternalLink, ImageIcon, Loader2, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type SubmissionDetail = {
  id: string;
  title: string;
  description?: string | null;
  positivePrompt: string;
  negativePrompt: string;
  category: string;
  tags: string[];
  model: string;
  ratio: string;
  user: string;
  reviewer?: string | null;
  status: string;
  rewardCredits: number;
  image?: string | null;
  imageMeta?: {
    originalName?: string | null;
    mimeType?: string;
    sizeBytes?: number;
  } | null;
  promptSlug?: string | null;
  createdAt: string | Date;
  reviewedAt?: string | Date | null;
  reviewNote?: string | null;
};

export default function AdminSubmissionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/admin/submissions/${encodeURIComponent(params.id)}`, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("投稿详情加载失败");
        return response.json();
      })
      .then((data) => {
        if (!cancelled) setSubmission(data.submission);
      })
      .catch(() => {
        if (!cancelled) toast.error("投稿详情加载失败");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function review(status: "APPROVED" | "REJECTED") {
    if (!submission || busy) return;

    setBusy(true);

    try {
      const response = await fetch(`/api/admin/submissions/${encodeURIComponent(submission.id)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });

      if (!response.ok) throw new Error("审核失败");
      toast.success(status === "APPROVED" ? "审核通过，已创建 Prompt" : "已拒绝投稿");
      router.push("/admin/submissions");
    } catch {
      toast.error("审核失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1480px] space-y-6 p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/admin/submissions" className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold text-slate-600 hover:bg-mist">
            <ArrowLeft size={17} />
            返回投稿审核
          </Link>
          {submission?.promptSlug && (
            <Link href={`/prompts/${submission.promptSlug}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold text-brand-700 hover:bg-brand-50">
              <ExternalLink size={17} />
              查看已发布模板
            </Link>
          )}
        </div>

        {loading ? (
          <section className="rounded-[28px] border border-line bg-white p-8 text-sm text-slate-500 shadow-soft">
            正在加载投稿详情...
          </section>
        ) : submission ? (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(480px,1.15fr)]">
            <section className="h-fit rounded-[28px] border border-line bg-white p-5 shadow-soft">
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                  <ShieldCheck size={14} />
                  {reviewLabel(submission.status)}
                </p>
                <span className="text-xs text-slate-500">{formatTime(submission.createdAt)}</span>
              </div>
              <div className="relative flex min-h-[360px] items-center justify-center overflow-hidden rounded-[24px] bg-mist">
                {submission.image ? (
                  submission.image.startsWith("http") ? (
                    <img src={submission.image} alt={submission.title} className="h-auto max-h-[760px] w-auto max-w-full object-contain" />
                  ) : (
                    <Image
                      src={submission.image}
                      alt={submission.title}
                      width={1200}
                      height={1400}
                      className="h-auto max-h-[760px] w-auto max-w-full object-contain"
                    />
                  )
                ) : (
                  <div className="grid min-h-[360px] w-full place-items-center text-center text-slate-400">
                    <div>
                      <ImageIcon className="mx-auto" size={34} />
                      <p className="mt-3 text-sm font-medium">这条投稿没有保存预览图</p>
                      <p className="mt-1 text-xs">旧记录可能是在修复前提交，图片没有进入表单数据。</p>
                    </div>
                  </div>
                )}
              </div>
              {submission.imageMeta && (
                <div className="mt-4 rounded-[20px] bg-mist p-4 text-xs leading-6 text-slate-500">
                  <p>文件：{submission.imageMeta.originalName ?? "未命名图片"}</p>
                  <p>类型：{submission.imageMeta.mimeType ?? "未知"} · 大小：{formatBytes(submission.imageMeta.sizeBytes ?? 0)}</p>
                </div>
              )}
            </section>

            <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
              <h1 className="text-3xl font-black text-ink">{submission.title}</h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                投稿人 {submission.user} · 分类 {submission.category} · 奖励 {submission.rewardCredits} 积分
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {[
                  ["模型", submission.model],
                  ["比例", submission.ratio],
                  ["状态", reviewLabel(submission.status)]
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[18px] bg-mist p-4">
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 truncate text-sm font-black text-ink">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                {submission.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                    {tag}
                  </span>
                ))}
              </div>

              {submission.description && (
                <div className="mt-6">
                  <p className="mb-2 text-sm font-black text-ink">描述</p>
                  <div className="rounded-[20px] border border-line bg-mist p-4 text-sm leading-6 text-slate-700">
                    {submission.description}
                  </div>
                </div>
              )}

              <div className="mt-6 space-y-4">
                <div>
                  <p className="mb-2 text-sm font-black text-ink">正向 Prompt</p>
                  <div className="max-h-80 overflow-auto rounded-[20px] border border-line bg-mist p-4 text-sm leading-6 text-slate-700">
                    {submission.positivePrompt}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-sm font-black text-ink">负向 Prompt</p>
                  <div className="rounded-[20px] border border-line bg-mist p-4 text-sm leading-6 text-slate-700">
                    {submission.negativePrompt || "暂无"}
                  </div>
                </div>
              </div>

              {submission.status === "PENDING" && (
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => review("APPROVED")}
                    disabled={busy}
                    className="inline-flex h-11 items-center gap-2 rounded-full premium-gradient px-5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
                    通过审核
                  </button>
                  <button
                    type="button"
                    onClick={() => review("REJECTED")}
                    disabled={busy}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-bold text-slate-600 hover:bg-mist disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <X size={17} />
                    拒绝投稿
                  </button>
                </div>
              )}
            </section>
          </div>
        ) : (
          <section className="rounded-[28px] border border-line bg-white p-8 text-sm text-slate-500 shadow-soft">
            投稿不存在或已被删除。
          </section>
        )}
      </div>
    </AdminShell>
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

function formatBytes(value: number) {
  if (!value) return "未知";
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}
