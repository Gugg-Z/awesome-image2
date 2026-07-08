"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Copy, Heart, Search, Sparkles, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { PromptPreviewDialog } from "@/components/prompt-preview-dialog";
import { SiteHeader } from "@/components/site-header";
import { getImageDisplayMeta, homepageImageClass } from "@/lib/image-display";
import { popularTags, prompts, type PromptItem } from "@/lib/mock-data";
import { fetchHomeCuration, fetchHomeOverview, fetchPrompts, type HomeOverview } from "@/lib/prompt-client";

const sectionMotion = {
  hidden: { opacity: 0, y: 40 },
  visible: { opacity: 1, y: 0 }
};

export default function HomePage() {
  const [items, setItems] = useState<PromptItem[]>([]);
  const [heroItems, setHeroItems] = useState<PromptItem[]>([]);
  const [featuredItems, setFeaturedItems] = useState<PromptItem[]>([]);
  const [latestItems, setLatestItems] = useState<PromptItem[]>([]);
  const [overview, setOverview] = useState<HomeOverview | null>(null);
  const [loadingPrompts, setLoadingPrompts] = useState(true);
  const [overviewFailed, setOverviewFailed] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState<PromptItem | null>(null);
  const fallbackFeaturedPrompts = useMemo(() => [...items].sort((a, b) => b.uses - a.uses).slice(0, 6), [items]);
  const featuredPrompts = featuredItems.length ? featuredItems : fallbackFeaturedPrompts;
  const heroPrompts = heroItems.length ? heroItems : featuredPrompts;
  const latestPrompts = latestItems.length ? latestItems : items.slice(0, 6);

  useEffect(() => {
    let cancelled = false;

    fetchPrompts({ limit: 48 })
      .then((data) => {
        if (!cancelled) setItems(data.prompts);
      })
      .catch(() => {
        if (!cancelled) setItems(prompts);
      })
      .finally(() => {
        if (!cancelled) setLoadingPrompts(false);
      });

    fetchHomeCuration()
      .then((data) => {
        if (!cancelled) {
          setHeroItems(data.heroPrompts);
          setFeaturedItems(data.featuredPrompts);
        }
      })
      .catch(() => undefined);

    fetchPrompts({ limit: 6, sort: "latest" })
      .then((data) => {
        if (!cancelled) setLatestItems(data.prompts);
      })
      .catch(() => undefined);

    fetchHomeOverview()
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch(() => {
        if (!cancelled) setOverviewFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const copyPrompt = async (prompt: PromptItem) => {
    try {
      await navigator.clipboard.writeText(prompt.prompt);
      toast.success("Prompt 已复制");
    } catch {
      toast.success("已模拟复制 Prompt");
    }
  };

  return (
    <div className="min-h-screen overflow-hidden bg-mist">
      <SiteHeader />
      <main>
        <HeroSection
          prompts={heroPrompts.length ? heroPrompts : prompts.slice(0, 8)}
          overview={overview}
          overviewFailed={overviewFailed}
        />

        <section className="mx-auto max-w-[1760px] space-y-10 px-5 pb-16 pt-4 sm:px-8">
          <HomePromptSection
            title="热门精选"
            description="按真实使用热度排序，让高确定性的图像工作流先浮上来。"
            prompts={featuredPrompts}
            moreHref="/explore?sort=hot"
            copyPrompt={copyPrompt}
            openPrompt={setSelectedPrompt}
            loading={loadingPrompts}
          />
          <HomePromptSection
            title="最新上架"
            description="持续补充来自社区与自动采集的视觉灵感，适合快速寻找新风格。"
            prompts={latestPrompts}
            moreHref="/explore?sort=latest"
            copyPrompt={copyPrompt}
            openPrompt={setSelectedPrompt}
            loading={loadingPrompts}
          />
        </section>
      </main>
      <PromptPreviewDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} />
    </div>
  );
}

function HeroSection({
  prompts,
  overview,
  overviewFailed
}: {
  prompts: PromptItem[];
  overview: HomeOverview | null;
  overviewFailed: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const [heroQuery, setHeroQuery] = useState("");

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextQuery = heroQuery.trim();
    router.push(nextQuery ? `/explore?sort=hot&q=${encodeURIComponent(nextQuery)}` : "/explore?sort=hot");
  };

  return (
    <section className="relative px-5 py-10 sm:px-8 lg:py-14">
      <div className="premium-mesh absolute inset-x-0 top-0 -z-10 h-[760px] opacity-90" />
      <motion.div
        initial="hidden"
        animate="visible"
        variants={sectionMotion}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="mx-auto grid max-w-[1760px] items-center gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(520px,1.1fr)]"
      >
        <div className="max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/76 px-4 py-2 text-sm font-bold text-brand-600 shadow-sm backdrop-blur-xl"
          >
            <Sparkles size={16} />
            4,000+ AI 图像 Prompt 工作流
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.14 }}
            className="text-5xl font-black leading-[0.98] text-ink sm:text-6xl lg:text-7xl xl:text-8xl"
          >
            Premium AI image prompts for creators.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl"
          >
            浏览精选视觉案例，复制 Prompt，或直接生成同款。把图片灵感、提示词和生成记录整理成一套明亮顺手的创作空间。
          </motion.p>

          <motion.form
            onSubmit={search}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.26 }}
            className="mt-8 flex max-w-2xl items-center rounded-full border border-line bg-white/82 p-2 shadow-soft backdrop-blur-xl"
          >
            <Search size={20} className="ml-4 text-slate-400" />
            <input
              value={heroQuery}
              onChange={(event) => setHeroQuery(event.target.value)}
              className="ml-3 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              placeholder="搜索 prompt、风格、场景..."
            />
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
              <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-full premium-gradient px-5 text-sm font-bold text-white shadow-premium">
                探索图库
                <ArrowRight size={17} />
              </button>
            </motion.div>
          </motion.form>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.32 }}
            className="mt-5 flex flex-wrap gap-2"
          >
            {popularTags.map((item) => (
              <Link
                key={item}
                href={`/explore?tag=${encodeURIComponent(item)}`}
                className="rounded-full border border-line bg-white/72 px-4 py-2 text-sm font-medium text-slate-600 shadow-sm backdrop-blur-xl transition hover:border-brand-100 hover:text-brand-600"
              >
                {item}
              </Link>
            ))}
          </motion.div>

          <HomeOverviewCard overview={overview} failed={overviewFailed} />
        </div>

        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, delay: 0.18, ease: "easeOut" }}
          className="relative min-h-[620px]"
        >
          <HeroGallery prompts={prompts} reduceMotion={Boolean(reduceMotion)} />
        </motion.div>
      </motion.div>
    </section>
  );
}

function HeroGallery({ prompts, reduceMotion }: { prompts: PromptItem[]; reduceMotion: boolean }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const visible = prompts.slice(0, 7);

  useEffect(() => {
    if (reduceMotion || !visible.length) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % visible.length);
    }, 2600);

    return () => window.clearInterval(timer);
  }, [reduceMotion, visible.length]);

  return (
    <div className="relative h-[620px]">
      {visible.map((prompt, index) => {
        const active = index === activeIndex;
        const positions = [
          "left-[4%] top-[8%] h-[360px] w-[280px] rotate-[-7deg]",
          "left-[36%] top-[0%] h-[420px] w-[320px] rotate-[4deg]",
          "right-[0%] top-[16%] h-[330px] w-[250px] rotate-[9deg]",
          "left-[12%] bottom-[4%] h-[310px] w-[260px] rotate-[5deg]",
          "left-[46%] bottom-[0%] h-[300px] w-[300px] rotate-[-4deg]",
          "right-[6%] bottom-[10%] h-[260px] w-[220px] rotate-[6deg]",
          "left-[28%] top-[32%] h-[300px] w-[240px] rotate-[-2deg]"
        ];

        return (
          <motion.div
            key={prompt.id}
            animate={reduceMotion ? undefined : { y: active ? [-8, 8, -8] : [6, -6, 6], scale: active ? 1.04 : 1 }}
            transition={{ duration: active ? 5 : 6, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute ${positions[index]} overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-premium transition hover:shadow-[0_28px_80px_rgba(0,0,0,.16)]`}
            style={{ zIndex: active ? 20 : 10 + index }}
          >
            <Link
              href={`/prompts/${prompt.id}`}
              className="relative block h-full w-full cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200"
              aria-label={`打开 ${prompt.title} 详情页`}
            >
              <Image src={prompt.image} alt={prompt.title} fill sizes="320px" className="object-cover" priority={index < 3} />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/58 via-transparent to-transparent opacity-80" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                <p className="line-clamp-2 text-sm font-bold leading-5">{prompt.title}</p>
                <p className="mt-1 text-xs text-white/76">{prompt.category}</p>
              </div>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}

function HomeOverviewCard({
  overview,
  failed
}: {
  overview: HomeOverview | null;
  failed: boolean;
}) {
  const loading = !overview && !failed;
  const stats = overview
    ? [
        [String(overview.categoryCount), "精选分类"],
        [formatCompactNumber(overview.generationCount), "生成次数"],
        [String(overview.submissionRewardCredits), "投稿奖励"]
      ]
    : [
        ["...", "精选分类"],
        ["...", "生成次数"],
        ["...", "投稿奖励"]
      ];
  const hotCategories = overview?.hotCategories.filter(Boolean).slice(0, 4) ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.38 }}
      className="mt-8 grid max-w-3xl gap-3 rounded-[26px] border border-white/72 bg-white/70 p-3 shadow-soft backdrop-blur-2xl"
    >
      <div className="grid grid-cols-3 gap-3">
        {stats.map(([value, label]) => (
          <div key={label} className="rounded-[20px] border border-line bg-white/86 p-4">
            <p className={`text-2xl font-black text-ink ${loading ? "animate-pulse text-slate-300" : ""}`}>{value}</p>
            <p className="mt-1 text-xs font-medium text-slate-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="rounded-[20px] border border-line bg-white/86 p-4 text-sm leading-6 text-slate-600">
        {failed
          ? "概览数据读取失败，请稍后刷新重试。"
          : loading
            ? "正在读取本地数据库概览..."
            : `热门：${hotCategories.length ? hotCategories.join("、") : "暂无分类"}。复制免费，站内生成按配置扣积分。`}
      </div>
    </motion.div>
  );
}

function HomePromptSection({
  title,
  description,
  prompts,
  moreHref,
  copyPrompt,
  openPrompt,
  loading
}: {
  title: string;
  description: string;
  prompts: PromptItem[];
  moreHref: string;
  copyPrompt: (prompt: PromptItem) => void;
  openPrompt: (prompt: PromptItem) => void;
  loading: boolean;
}) {
  return (
    <motion.section
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.18 }}
      variants={sectionMotion}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="rounded-[30px] border border-line bg-white/86 p-5 shadow-soft backdrop-blur-xl sm:p-7"
    >
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl font-black text-ink">{title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
        </div>
        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
          <Link href={moreHref} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-sm font-bold text-brand-600 shadow-sm hover:shadow-soft">
            浏览更多
            <ArrowRight size={16} />
          </Link>
        </motion.div>
      </div>
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.055 } }
        }}
        className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      >
        {loading
          ? Array.from({ length: 6 }).map((_, index) => <HomePromptSkeleton key={index} />)
          : prompts.map((prompt) => (
              <HomePromptCard key={prompt.id} prompt={prompt} copyPrompt={copyPrompt} openPrompt={openPrompt} />
            ))}
      </motion.div>
    </motion.section>
  );
}

function HomePromptSkeleton() {
  return (
    <article className="overflow-hidden rounded-[24px] border border-line bg-white">
      <div className="aspect-[4/5] animate-pulse bg-slate-100" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="h-9 w-full animate-pulse rounded-full bg-slate-100" />
      </div>
    </article>
  );
}

function HomePromptCard({
  prompt,
  copyPrompt,
  openPrompt
}: {
  prompt: PromptItem;
  copyPrompt: (prompt: PromptItem) => void;
  openPrompt: (prompt: PromptItem) => void;
}) {
  const display = getImageDisplayMeta(prompt);
  const [liked, setLiked] = useState(Boolean(prompt.favorited));
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  useEffect(() => {
    setLiked(Boolean(prompt.favorited));
  }, [prompt.favorited, prompt.id]);

  const toggleFavorite = async () => {
    if (favoriteBusy) return;

    const nextLiked = !liked;
    setLiked(nextLiked);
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
      toast.success(data.favorited ? "已加入收藏" : "已取消收藏");
    } catch (error) {
      setLiked(!nextLiked);
      toast.error(error instanceof Error && error.message === "UNAUTHORIZED" ? "请先登录后再收藏" : "收藏状态更新失败");
    } finally {
      setFavoriteBusy(false);
    }
  };

  return (
    <motion.article
      variants={sectionMotion}
      whileHover={{ y: -8, scale: 1.03, boxShadow: "0 28px 80px rgba(0,0,0,.14)" }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="group overflow-hidden rounded-[24px] border border-line bg-white shadow-soft"
    >
      <button type="button" onClick={() => openPrompt(prompt)} className="block w-full text-left" aria-label={`查看 ${prompt.title}`}>
        <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
          <Image
            src={prompt.image}
            alt={prompt.title}
            fill
            sizes="(max-width: 768px) 50vw, 16vw"
            className={`${homepageImageClass(prompt)} transition duration-500 group-hover:scale-105`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/72 via-ink/10 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-brand-600 backdrop-blur">
            可生成同款
          </span>
          {display.badge && (
            <span className="absolute right-3 top-3 rounded-full bg-ink/82 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
              {display.badge}
            </span>
          )}
          <div className="absolute inset-x-0 bottom-0 translate-y-3 p-4 text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <p className="line-clamp-2 text-sm font-black leading-5">{prompt.title}</p>
            <p className="mt-1 text-xs text-white/76">{prompt.category}</p>
          </div>
        </div>
      </button>
      <div className="space-y-3 p-4">
        <button
          type="button"
          onClick={() => openPrompt(prompt)}
          className="line-clamp-2 min-h-10 text-left text-sm font-black leading-5 text-ink hover:text-brand-600"
        >
          {prompt.title}
        </button>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => copyPrompt(prompt)}
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-slate-500 transition hover:text-brand-600 hover:shadow-sm"
            aria-label="复制 Prompt"
            title="复制 Prompt"
          >
            <Copy size={16} />
          </button>
          <Link
            href={`/prompts/${prompt.id}`}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full premium-gradient px-3 text-xs font-bold text-white shadow-sm"
            aria-label="生成同款"
            title="生成同款"
          >
            <WandSparkles size={15} />
            Generate
          </Link>
          <button
            type="button"
            onClick={toggleFavorite}
            disabled={favoriteBusy}
            className={`grid h-9 w-9 place-items-center rounded-full border border-line bg-white transition hover:shadow-sm ${
              liked ? "text-rose-500" : "text-slate-500 hover:text-rose-500"
            } disabled:cursor-not-allowed disabled:opacity-60`}
            aria-label="喜欢"
            title="喜欢"
          >
            <Heart size={16} fill={liked ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

function formatCompactNumber(value: number) {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1).replace(/\.0$/, "")}万`;
  }

  if (value >= 1000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }

  return value.toLocaleString("zh-CN");
}
