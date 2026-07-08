"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  ImageIcon,
  Layers3,
  Loader2,
  RotateCcw,
  Sparkles,
  WandSparkles
} from "lucide-react";
import { toast } from "sonner";
import { PromptCard } from "@/components/prompt-card";
import { PromptPreviewDialog } from "@/components/prompt-preview-dialog";
import { SiteHeader } from "@/components/site-header";
import { getImageDisplayMeta } from "@/lib/image-display";
import { prompts } from "@/lib/mock-data";
import type { PromptItem } from "@/lib/mock-data";
import { fetchPrompt, fetchPrompts } from "@/lib/prompt-client";

type GenerationResult = {
  id: string;
  status: "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED" | "REFUNDED";
  costCredits: number;
  creatorShareCredits: number;
  balanceAfter: number;
  resultImageUrl?: string;
  provider: string;
  providerModel: string;
  errorMessage?: string;
  channelMessages?: string[];
};

type GenerationProvider = "image2" | "banana";

const recommendationPageSize = 24;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const sectionMotion = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0 }
};

export default function PromptDetailPage() {
  const params = useParams<{ id: string }>();
  const [prompt, setPrompt] = useState<PromptItem | null | undefined>(() => prompts.find((item) => item.id === params.id));
  const [relatedPrompts, setRelatedPrompts] = useState<PromptItem[]>([]);
  const [relatedHasMore, setRelatedHasMore] = useState(false);
  const [relatedOffset, setRelatedOffset] = useState(0);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState<PromptItem | null>(null);
  const [generationState, setGenerationState] = useState<"idle" | "loading" | "done" | "refunded">("idle");
  const [generationResult, setGenerationResult] = useState<GenerationResult | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<GenerationProvider>("image2");
  const [liked, setLiked] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const pollingRef = useRef(0);
  const recommendationSentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchPrompt(params.id)
      .then((data) => {
        if (!cancelled) setPrompt(data.prompt);
      })
      .catch(() => {
        if (!cancelled) setPrompt(prompts.find((item) => item.id === params.id) ?? null);
      });

    return () => {
      cancelled = true;
      pollingRef.current += 1;
    };
  }, [params.id]);

  useEffect(() => {
    if (prompt?.model?.toLowerCase().includes("banana")) {
      setSelectedProvider("banana");
    }
  }, [prompt?.model]);

  useEffect(() => {
    pollingRef.current += 1;
    setGenerationState("idle");
    setGenerationResult(null);
  }, [params.id]);

  useEffect(() => {
    setLiked(Boolean(prompt?.favorited));
  }, [prompt?.favorited, prompt?.id]);

  useEffect(() => {
    if (!prompt) return;
    let cancelled = false;

    setRelatedLoading(true);
    setRelatedPrompts([]);
    setRelatedHasMore(false);
    setRelatedOffset(0);

    fetchPrompts({ category: prompt.category, limit: recommendationPageSize, offset: 0, sort: "hot" })
      .then((data) => {
        if (cancelled) return;
        setRelatedPrompts(data.prompts.filter((item) => item.id !== prompt.id));
        setRelatedHasMore(Boolean(data.hasMore));
        setRelatedOffset((data.offset ?? 0) + (data.limit ?? recommendationPageSize));
      })
      .catch(() => {
        if (cancelled) return;
        setRelatedPrompts(prompts.filter((item) => item.id !== prompt.id).slice(0, recommendationPageSize));
        setRelatedHasMore(false);
      })
      .finally(() => {
        if (!cancelled) setRelatedLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [prompt?.category, prompt?.id]);

  const loadMoreRelated = useCallback(async () => {
    if (!prompt || relatedLoading || !relatedHasMore) return;

    setRelatedLoading(true);

    try {
      const data = await fetchPrompts({
        category: prompt.category,
        limit: recommendationPageSize,
        offset: relatedOffset,
        sort: "hot"
      });

      setRelatedPrompts((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        const nextItems = data.prompts.filter((item) => item.id !== prompt.id && !existingIds.has(item.id));
        return [...current, ...nextItems];
      });
      setRelatedHasMore(Boolean(data.hasMore));
      setRelatedOffset((data.offset ?? relatedOffset) + (data.limit ?? recommendationPageSize));
    } catch {
      toast.error("相关推荐加载失败，请稍后重试");
    } finally {
      setRelatedLoading(false);
    }
  }, [prompt, relatedHasMore, relatedLoading, relatedOffset]);

  useEffect(() => {
    const sentinel = recommendationSentinelRef.current;
    if (!sentinel || !relatedHasMore || relatedLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadMoreRelated();
        }
      },
      { rootMargin: "900px 0px 900px 0px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMoreRelated, relatedHasMore, relatedLoading]);

  const resultImage = useMemo(() => {
    if (!prompt) return "";
    const index = relatedPrompts.findIndex((item) => item.id === prompt.id);
    return relatedPrompts[(index + 1 + relatedPrompts.length) % relatedPrompts.length]?.image ?? prompt.image;
  }, [prompt, relatedPrompts]);

  if (prompt === null) {
    return (
      <div className="min-h-screen bg-mist">
        <SiteHeader />
        <main className="mx-auto max-w-[1760px] px-5 py-10 sm:px-8">
          <div className="rounded-[28px] border border-line bg-white p-8 text-sm text-slate-500 shadow-soft">
            这个 Prompt 不存在，或尚未发布。
          </div>
        </main>
      </div>
    );
  }

  if (!prompt) {
    return (
      <div className="min-h-screen bg-mist">
        <SiteHeader />
        <main className="mx-auto max-w-[1760px] px-5 py-10 sm:px-8">
          <div className="rounded-[28px] border border-line bg-white p-8 text-sm text-slate-500 shadow-soft">正在加载 Prompt...</div>
        </main>
      </div>
    );
  }

  const display = getImageDisplayMeta(prompt);
  const generatedImage = generationResult?.resultImageUrl;

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt.prompt);
      toast.success("Prompt 已复制，可直接用于 AI 生图");
    } catch {
      toast.success("已模拟复制 Prompt");
    }
  };

  const toggleFavorite = async () => {
    if (favoriteBusy || !prompt) return;

    const nextLiked = !liked;
    const previousPrompt = prompt;
    setLiked(nextLiked);
    setPrompt({
      ...prompt,
      favorited: nextLiked,
      likes: Math.max(0, prompt.likes + (nextLiked ? 1 : -1))
    });
    setFavoriteBusy(true);

    try {
      const response = await fetch(`/api/prompts/${encodeURIComponent(prompt.id)}/favorite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorited: nextLiked })
      });

      if (response.status === 401) {
        throw new Error("UNAUTHORIZED");
      }

      if (!response.ok) {
        throw new Error("Favorite failed");
      }

      const data = await response.json();
      setLiked(Boolean(data.favorited));
      setPrompt((current) =>
        current
          ? {
              ...current,
              favorited: Boolean(data.favorited),
              likes: Number.isFinite(data.favoriteCount) ? data.favoriteCount : current.likes
            }
          : current
      );
      toast.success(data.favorited ? "已加入收藏" : "已取消收藏");
    } catch (error) {
      setLiked(!nextLiked);
      setPrompt(previousPrompt);
      toast.error(error instanceof Error && error.message === "UNAUTHORIZED" ? "请先登录后再收藏" : "收藏状态更新失败");
    } finally {
      setFavoriteBusy(false);
    }
  };

  const generate = async () => {
    if (generationState === "loading") return;

    const pollToken = pollingRef.current + 1;
    pollingRef.current = pollToken;
    setGenerationState("loading");
    setGenerationResult(null);

    try {
      const response = await fetch(`/api/prompts/${encodeURIComponent(params.id)}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: selectedProvider })
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401 || data.error === "UNAUTHORIZED") {
          toast.error("请先登录后再生成图片");
          setGenerationState("idle");
          return;
        }

        if (data.error === "INSUFFICIENT_CREDITS") {
          toast.error(`积分不足：当前 ${data.balance}，需要 ${data.required}`);
          setGenerationState("idle");
          return;
        }

        throw new Error(data.error ?? "生成失败");
      }

      setGenerationResult(data.generation);
      dispatchCredits(data.generation.balanceAfter);

      if (data.generation.status === "PROCESSING" || data.generation.status === "PENDING") {
        toast.info(`生成任务已提交，成功后扣除 ${prompt.cost} 积分`);
        await pollGeneration(data.generation.id, pollToken);
        return;
      }

      applyTerminalGeneration(data.generation);
    } catch (error) {
      if (pollingRef.current !== pollToken) return;
      setGenerationState("idle");
      toast.error(error instanceof Error ? error.message : "生成失败，请稍后重试");
    }
  };

  const pollGeneration = async (generationId: string, pollToken: number) => {
    const maxAttempts = 40;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await wait(3000);
      if (pollingRef.current !== pollToken) return;

      const response = await fetch(`/api/generations/${encodeURIComponent(generationId)}`, {
        cache: "no-store"
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "生成状态查询失败");
      }

      setGenerationResult(data.generation);
      dispatchCredits(data.generation.balanceAfter);

      if (data.generation.status === "SUCCEEDED" || data.generation.status === "REFUNDED" || data.generation.status === "FAILED") {
        applyTerminalGeneration(data.generation);
        return;
      }
    }

    toast.info("生成仍在进行中，可以稍后在账户生成记录里查看结果");
  };

  const applyTerminalGeneration = (generation: GenerationResult) => {
    if (generation.status === "SUCCEEDED" && generation.resultImageUrl) {
      setGenerationState("done");
      showChannelMessages(generation);
      toast.success(`同款图片生成完成，余额 ${generation.balanceAfter} 积分`);
      return;
    }

    setGenerationState("refunded");
    toast.error("生成失败，未扣除积分");
  };

  const showChannelMessages = (generation: GenerationResult) => {
    generation.channelMessages?.forEach((message) => {
      toast.info(message);
    });
  };

  return (
    <div className="min-h-screen overflow-hidden bg-mist">
      <SiteHeader />
      <main className="mx-auto max-w-[1760px] px-5 py-8 sm:px-8">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={sectionMotion}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mb-7 flex flex-wrap items-center justify-between gap-3"
        >
          <Link
            href="/explore?sort=hot"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white/82 px-4 text-sm font-bold text-slate-600 shadow-sm backdrop-blur-xl transition hover:text-brand-600"
          >
            <ArrowLeft size={17} />
            返回图库
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white/82 px-4 py-2 text-sm font-bold text-brand-600 shadow-sm backdrop-blur-xl">
            <Sparkles size={16} />
            Prompt 工作台
          </div>
        </motion.div>

        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_430px]">
          <section className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              <motion.div
                initial="hidden"
                animate="visible"
                variants={sectionMotion}
                transition={{ duration: 0.6, delay: 0.06, ease: "easeOut" }}
                className="relative overflow-hidden rounded-[32px] border border-white/72 bg-white/82 p-3 shadow-soft backdrop-blur-2xl"
              >
                <div className="premium-mesh absolute inset-0 -z-10 opacity-50" />
                <div className="mb-3 flex items-center justify-between px-2 pt-1">
                  <p className="text-sm font-black text-ink">参考图</p>
                  {display.badge && <span className="rounded-full bg-ink/82 px-3 py-1.5 text-xs font-bold text-white">{display.badge}</span>}
                </div>
                <div className="relative flex max-h-[82vh] min-h-[420px] w-full items-center justify-center overflow-auto rounded-[26px] bg-white/72 p-3">
                  <Image
                    src={prompt.image}
                    alt={prompt.title}
                    width={1400}
                    height={1800}
                    priority
                    className="h-auto max-h-[78vh] w-auto max-w-full rounded-[24px] object-contain shadow-soft"
                  />
                </div>
              </motion.div>

              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                variants={sectionMotion}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="rounded-[28px] border border-line bg-white/86 p-5 shadow-soft backdrop-blur-xl"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-black text-brand-700">
                    {generationState === "idle" && <ImageIcon size={18} />}
                    {generationState === "loading" && <Loader2 size={18} className="animate-spin" />}
                    {generationState === "done" && <CheckCircle2 size={18} />}
                    {generationState === "refunded" && <RotateCcw size={18} />}
                    {generationState === "idle" && "生成结果"}
                    {generationState === "loading" && "正在生成同款"}
                    {generationState === "done" && "生成结果"}
                    {generationState === "refunded" && "生成失败，未扣费"}
                  </div>
                  <span className="text-xs font-medium text-slate-500">与参考图左右对比</span>
                </div>

              {generationState === "idle" && (
                <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[24px] border border-dashed border-line bg-mist px-4 py-8 text-center">
                  <ImageIcon size={30} className="text-slate-400" />
                  <p className="mt-3 text-sm font-bold text-ink">点击“生成同款”后，图片会在这里出现。</p>
                  <p className="mt-1 text-xs text-slate-500">复制免费；站内生成按配置扣除积分。</p>
                </div>
              )}

              {generationState === "loading" && (
                <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[24px] bg-brand-50 px-4 py-10 text-center">
                  <Loader2 size={32} className="animate-spin text-brand-600" />
                  <p className="mt-3 text-sm font-bold text-ink">生成任务已提交</p>
                  <p className="mt-1 text-xs text-slate-500">正在等待上游返回结果，完成后会自动展示。</p>
                </div>
              )}

              {generationState === "done" && generatedImage && (
                <>
                  <div className="flex max-h-[720px] min-h-[420px] items-center justify-center overflow-auto rounded-[24px] bg-slate-100 p-3">
                    {generatedImage.startsWith("http") ? (
                      <img src={generatedImage} alt="生成结果" className="h-auto max-h-[680px] w-auto max-w-full rounded-[20px] object-contain" />
                    ) : (
                      <Image
                        src={generatedImage}
                        alt="生成结果"
                        width={1200}
                        height={1200}
                        className="h-auto max-h-[680px] w-auto max-w-full rounded-[20px] object-contain"
                      />
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <motion.button
                      type="button"
                      onClick={generate}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ type: "spring", stiffness: 420, damping: 22 }}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-xs font-bold text-slate-700 transition hover:text-brand-600"
                    >
                      <WandSparkles size={15} />
                      再次生成
                    </motion.button>
                    <a
                      href={generatedImage}
                      download
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-xs font-bold text-slate-700 transition hover:text-brand-600"
                    >
                      <Download size={15} />
                      下载结果
                    </a>
                  </div>
                </>
              )}

              {generationState === "refunded" && (
                <div className="rounded-[24px] border border-dashed border-line bg-mist p-5 text-sm leading-6 text-slate-600">
                  本次生成没有成功，未扣除积分。你可以稍后再次尝试，或先复制 Prompt 到其他工具里使用。
                  {generationResult?.errorMessage && <p className="mt-2 text-xs text-slate-500">失败原因：{generationResult.errorMessage}</p>}
                </div>
              )}

              {generationResult && (
                <div className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
                  <span>模型：{generationResult.providerModel}</span>
                  <span>消耗：{generationResult.costCredits} 积分</span>
                  <span>作者分成：{generationResult.creatorShareCredits} 积分</span>
                  <span>余额：{generationResult.balanceAfter} 积分</span>
                </div>
              )}
              </motion.div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {[prompt.image, resultImage, relatedPrompts[2]?.image, relatedPrompts[4]?.image].filter(Boolean).map((image) => (
                <div key={image} className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-line bg-white shadow-sm">
                  <Image src={image} alt="示例缩略图" fill className="object-cover" />
                </div>
              ))}
            </div>
          </section>

          <motion.aside
            initial="hidden"
            animate="visible"
            variants={sectionMotion}
            transition={{ duration: 0.6, delay: 0.12, ease: "easeOut" }}
            className="h-fit rounded-[32px] border border-line bg-white/88 p-5 shadow-soft backdrop-blur-xl sm:p-6 xl:sticky xl:top-28"
          >
            <div className="mb-5 flex flex-wrap gap-2">
              {prompt.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                  {tag}
                </span>
              ))}
            </div>

            <h1 className="text-3xl font-black leading-tight text-ink">{prompt.title}</h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              作者 {prompt.author} · 已被生成 {prompt.uses.toLocaleString()} 次 · {prompt.likes} 收藏
            </p>

            <div className="mt-6 grid grid-cols-3 gap-2">
              {[
                ["模型", prompt.model],
                ["比例", prompt.ratio],
                ["消耗", `${prompt.cost} 积分`]
              ].map(([label, value]) => (
                <div key={label} className="rounded-[18px] border border-line bg-mist p-3">
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 truncate text-sm font-black text-ink">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <p className="mb-2 text-sm font-black text-ink">正向 Prompt</p>
                <div className="max-h-96 overflow-auto rounded-[20px] border border-line bg-mist p-4 text-sm leading-6 text-slate-700 scrollbar-clean">
                  {prompt.prompt}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-black text-ink">负向 Prompt</p>
                <div className="rounded-[20px] border border-line bg-mist p-4 text-sm leading-6 text-slate-700">
                  {prompt.negativePrompt || "暂无"}
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-[20px] border border-brand-100 bg-brand-50 p-4 text-sm leading-6 text-brand-700">
              <Layers3 size={18} className="mt-0.5 shrink-0" />
              <p>复制 Prompt 免费。生成同款成功后扣除 {prompt.cost} 积分；生成失败不扣费。</p>
            </div>

            <label className="mt-4 block">
              <span className="mb-2 block text-sm font-black text-ink">生图服务</span>
              <select
                value={selectedProvider}
                onChange={(event) => setSelectedProvider(event.target.value as GenerationProvider)}
                className="h-12 w-full rounded-[18px] border border-line bg-white px-4 text-sm font-bold text-slate-700 outline-none transition focus:border-brand-500"
              >
                <option value="image2">Image2 生图</option>
                <option value="banana">Banana 生图</option>
              </select>
            </label>

            <div className="mt-6 grid grid-cols-[1fr_1fr_44px] gap-2">
              <motion.button
                type="button"
                onClick={copyPrompt}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-white text-sm font-bold text-slate-700 transition hover:text-brand-600"
              >
                <Copy size={17} />
                复制
              </motion.button>
              <motion.button
                type="button"
                onClick={generate}
                disabled={generationState === "loading"}
                whileHover={{ scale: generationState === "loading" ? 1 : 1.03 }}
                whileTap={{ scale: generationState === "loading" ? 1 : 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full premium-gradient text-sm font-bold text-white shadow-premium disabled:cursor-not-allowed disabled:opacity-70"
              >
                {generationState === "loading" ? <Loader2 size={17} className="animate-spin" /> : <WandSparkles size={17} />}
                {generationState === "loading" ? "生成中" : "生成"}
              </motion.button>
              <motion.button
                type="button"
                onClick={toggleFavorite}
                disabled={favoriteBusy}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className={`grid h-12 w-12 place-items-center rounded-full border border-line bg-white transition ${
                  liked ? "text-rose-500" : "text-slate-500 hover:text-rose-500"
                } disabled:cursor-not-allowed disabled:opacity-60`}
                aria-label="喜欢"
                title="喜欢"
              >
                <Heart size={18} fill={liked ? "currentColor" : "none"} />
              </motion.button>
            </div>
          </motion.aside>
        </div>

        <motion.section
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.16 }}
          variants={sectionMotion}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mt-12"
        >
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-line bg-white/82 px-3 py-1.5 text-xs font-bold text-brand-600 shadow-sm">
                <Sparkles size={14} />
                Related prompts
              </p>
              <h2 className="text-3xl font-black text-ink">相关推荐</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">同类 Prompt 会随着滚动继续加载，方便快速找到下一张可复用的图。</p>
            </div>
            <Link href={`/explore?category=${encodeURIComponent(prompt.category)}&sort=hot`} className="text-sm font-bold text-brand-600 hover:text-brand-700">
              查看该分类全部
            </Link>
          </div>

          {relatedPrompts.length ? (
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.08 }}
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.035 } } }}
              className="masonry columns-2 md:columns-4 2xl:columns-6"
            >
              {relatedPrompts.map((item) => (
                <PromptCard key={item.id} prompt={item} onOpen={setSelectedPrompt} />
              ))}
            </motion.div>
          ) : !relatedLoading ? (
            <div className="rounded-[24px] border border-dashed border-line bg-white p-8 text-sm text-slate-500 shadow-soft">暂无相关推荐。</div>
          ) : null}

          <div ref={recommendationSentinelRef} className="h-12" />
          {(relatedLoading || relatedHasMore) && (
            <div className="mt-3 flex justify-center pb-10">
              <div className="inline-flex h-12 items-center gap-2 rounded-full border border-line bg-white/84 px-5 text-sm font-bold text-slate-600 shadow-soft backdrop-blur-xl">
                {relatedLoading ? <Loader2 size={17} className="animate-spin text-brand-500" /> : <Sparkles size={17} className="text-brand-500" />}
                {relatedLoading ? "正在加载推荐..." : "继续滚动加载更多推荐"}
              </div>
            </div>
          )}
        </motion.section>
      </main>
      <PromptPreviewDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} />
    </div>
  );
}

function dispatchCredits(credits: unknown) {
  if (typeof credits === "number") {
    window.dispatchEvent(new CustomEvent("promptbay:credits-changed", { detail: { credits } }));
  }
}
