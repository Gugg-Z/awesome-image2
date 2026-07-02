"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Copy,
  Facebook,
  ImageIcon,
  Instagram,
  Layers,
  Linkedin,
  Moon,
  Search,
  Send,
  Sparkles,
  Sun,
  TrendingUp,
  Twitter,
  WandSparkles
} from "lucide-react";
import { toast } from "sonner";
import { PromptPreviewDialog } from "@/components/prompt-preview-dialog";
import { SiteHeader } from "@/components/site-header";
import { getImageDisplayMeta, homepageImageClass } from "@/lib/image-display";
import type { PromptItem } from "@/lib/prompt-types";
import { fetchPrompts } from "@/lib/prompt-client";

const homePopularTags = ["写实", "人像", "海报", "插画", "3D", "角色", "商业", "社交"];

export default function HomePage() {
  const [featuredPrompts, setFeaturedPrompts] = useState<PromptItem[]>([]);
  const [latestPrompts, setLatestPrompts] = useState<PromptItem[]>([]);
  const [loadingPrompts, setLoadingPrompts] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [selectedPrompt, setSelectedPrompt] = useState<PromptItem | null>(null);
  const heroPrompts = useMemo(() => featuredPrompts.slice(0, 3), [featuredPrompts]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchPrompts({ limit: 5, sort: "hot" }), fetchPrompts({ limit: 5, sort: "latest" })])
      .then(([hotData, latestData]) => {
        if (cancelled) return;
        setFeaturedPrompts(hotData.prompts);
        setLatestPrompts(latestData.prompts);
        setLoadError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setFeaturedPrompts([]);
        setLatestPrompts([]);
        setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingPrompts(false);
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
    <div className="min-h-screen bg-mist">
      <SiteHeader />
      <main>
        <HomeHero prompts={heroPrompts} loading={loadingPrompts} hasError={loadError} openPrompt={setSelectedPrompt} />

        <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
          {loadError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              数据库数据暂时加载失败，请稍后刷新页面。
            </div>
          )}
          <HomePromptSection
            title="热门精选"
            description="优先展示使用量和收藏表现更好的 Prompt，帮助新用户快速找到高确定性的案例。"
            prompts={featuredPrompts}
            moreHref="/explore?sort=hot"
            copyPrompt={copyPrompt}
            openPrompt={setSelectedPrompt}
            loading={loadingPrompts}
          />
          <HomePromptSection
            title="最新上架"
            description="展示最近补充的 Prompt，让常回来的用户有新鲜感，也给新投稿更多曝光。"
            prompts={latestPrompts}
            moreHref="/explore?sort=latest"
            copyPrompt={copyPrompt}
            openPrompt={setSelectedPrompt}
            loading={loadingPrompts}
          />
        </section>
      </main>
      <HomeFooter />
      <PromptPreviewDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} />
    </div>
  );
}

function HomeHero({
  prompts: heroPrompts,
  loading,
  hasError,
  openPrompt
}: {
  prompts: PromptItem[];
  loading: boolean;
  hasError: boolean;
  openPrompt: (prompt: PromptItem) => void;
}) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-[linear-gradient(180deg,#ffffff_0%,#E9FBF8_55%,#F5F8FA_100%)] text-ink">
      {/* Atmospheric backdrop: soft brand tint + grid */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -right-32 -top-40 h-[520px] w-[520px] rounded-full bg-brand-500/15 blur-[120px]" />
        <div className="absolute -left-24 bottom-0 h-[380px] w-[380px] rounded-full bg-ocean-500/10 blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #17202A 1px, transparent 1px), linear-gradient(to bottom, #17202A 1px, transparent 1px)",
            backgroundSize: "56px 56px"
          }}
        />
      </div>

      {/* Local keyframes (scoped, with reduced-motion fallback) */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes heroFadeUp {
              0% { opacity: 0; transform: translate3d(0, 18px, 0); }
              100% { opacity: 1; transform: translate3d(0, 0, 0); }
            }
            @keyframes heroImageIn {
              0% { opacity: 0; transform: scale(1.08); }
              100% { opacity: 1; transform: scale(1); }
            }
            @keyframes heroFloat {
              0%, 100% { transform: translateY(0); }
              50% { transform: translateY(-6px); }
            }
            .hero-fade-up { opacity: 0; animation: heroFadeUp 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .hero-image-in { opacity: 0; animation: heroImageIn 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
            .hero-float { animation: heroFloat 5s ease-in-out infinite; }
            @media (prefers-reduced-motion: reduce) {
              .hero-fade-up, .hero-image-in { opacity: 1 !important; animation: none !important; transform: none !important; }
              .hero-float { animation: none !important; }
            }
          `
        }}
      />

      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_540px] lg:py-20">
        {/* Left: copy column */}
        <div className="flex min-w-0 flex-col justify-center">
          <div
            className="hero-fade-up mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3.5 py-1.5 text-sm font-semibold text-brand-700 shadow-sm"
            style={{ animationDelay: "60ms" }}
          >
            <TrendingUp size={16} />
            精选可复用 Prompt · 一键生成同款
          </div>

          <h1
            className="hero-fade-up max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-7xl"
            style={{ animationDelay: "140ms" }}
          >
            AI 生图
            <br />
            <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-brand-600 bg-clip-text text-transparent">
              Prompt 灵感库
            </span>
          </h1>

          <p
            className="hero-fade-up mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg"
            style={{ animationDelay: "220ms" }}
          >
            浏览真实生成案例，复制高质量提示词，快速复刻人像、海报、电商图、角色设定和品牌视觉。灵感、参数与生成入口放在同一个地方。
          </p>

          <div
            className="hero-fade-up mt-8 flex max-w-2xl items-center rounded-2xl border border-line bg-white p-2 shadow-[0_18px_60px_rgba(15,23,42,0.08)] transition focus-within:border-brand-200 focus-within:shadow-[0_22px_70px_rgba(20,184,166,0.16)]"
            style={{ animationDelay: "300ms" }}
          >
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-slate-400">
              <Search size={19} />
            </div>
            <input
              className="ml-3 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400"
              placeholder="搜索 prompt、风格、场景..."
            />
            <Link
              href="/explore"
              className="ml-3 inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-ink px-4 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-brand-700"
            >
              开始探索
              <ArrowRight size={15} />
            </Link>
          </div>

          <div
            className="hero-fade-up mt-4 flex flex-wrap gap-2"
            style={{ animationDelay: "380ms" }}
          >
            {homePopularTags.map((item) => (
              <Link
                key={item}
                href={`/explore?tag=${encodeURIComponent(item)}`}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-100 hover:bg-brand-50 hover:text-brand-700"
              >
                {item}
              </Link>
            ))}
          </div>

          <div
            className="hero-fade-up mt-9 grid max-w-2xl grid-cols-3 overflow-hidden rounded-2xl border border-line bg-white/70 backdrop-blur"
            style={{ animationDelay: "460ms" }}
          >
            {[
              ["500+", "精选案例"],
              ["12.8k", "生成复刻"],
              ["10 积分", "单次起用"]
            ].map(([value, label], index) => (
              <div key={label} className={`p-4 ${index > 0 ? "border-l border-line" : ""}`}>
                <p className="text-xl font-semibold text-ink sm:text-3xl">{value}</p>
                <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: cinematic image grid + floating accents */}
        <div className="relative min-h-[420px] lg:min-h-[540px]">
          <div
            className="hero-fade-up absolute right-4 top-3 z-20 hidden rounded-full border border-line bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur sm:inline-flex"
            style={{ animationDelay: "200ms" }}
          >
            今日热门案例
          </div>

          <div className="grid h-full grid-cols-[1fr_0.78fr] gap-3 sm:gap-4">
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => <HomeHeroSkeletonCard key={index} index={index} />)
            ) : heroPrompts.length > 0 ? (
              heroPrompts.map((prompt, index) => (
                <button
                  key={prompt.id}
                  type="button"
                  onClick={() => openPrompt(prompt)}
                  className={`hero-image-in group relative overflow-hidden rounded-[20px] border border-line bg-white text-left shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_70px_rgba(15,23,42,0.16)] ${
                    index === 0 ? "row-span-2 min-h-[420px]" : "min-h-[200px]"
                  }`}
                  style={{ animationDelay: `${300 + index * 120}ms` }}
                >
                  <Image
                    src={prompt.image}
                    alt={prompt.title}
                    fill
                    sizes={index === 0 ? "(max-width: 1024px) 55vw, 330px" : "(max-width: 1024px) 35vw, 180px"}
                    className="object-cover transition duration-[1200ms] ease-out group-hover:scale-[1.06]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/82 via-ink/16 to-transparent" />
                  <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/92 px-2.5 py-1 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur">
                    <Sparkles size={13} />
                    可生成同款
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <p className="line-clamp-2 text-base font-semibold leading-6">{prompt.title}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {prompt.tags.slice(0, index === 0 ? 3 : 2).map((tag) => (
                        <span key={tag} className="rounded-full bg-white/18 px-2 py-1 text-xs font-medium backdrop-blur">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <HomeHeroEmptyState hasError={hasError} />
            )}
          </div>

          <div
            className="hero-float hero-fade-up absolute -bottom-4 left-5 hidden max-w-[260px] rounded-2xl border border-line bg-white/95 p-3 shadow-[0_18px_60px_rgba(15,23,42,0.18)] backdrop-blur md:block"
            style={{ animationDelay: "560ms" }}
          >
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <ImageIcon size={18} />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">复制、收藏、生成</p>
                <p className="mt-0.5 text-xs text-slate-500">从案例进入完整 Prompt 工作流</p>
              </div>
            </div>
          </div>

          <div
            className="hero-float hero-fade-up absolute -right-2 bottom-14 hidden rounded-2xl border border-line bg-white/95 p-3 shadow-[0_18px_60px_rgba(15,23,42,0.14)] backdrop-blur lg:block"
            style={{ animationDelay: "640ms", animationDuration: "5.5s" }}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Layers size={17} className="text-brand-600" />
              多风格模板持续更新
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HomeHeroSkeletonCard({ index }: { index: number }) {
  return (
    <div
      className={`hero-image-in relative overflow-hidden rounded-[20px] border border-line bg-white shadow-soft ${
        index === 0 ? "row-span-2 min-h-[420px]" : "min-h-[200px]"
      }`}
      style={{ animationDelay: `${260 + index * 100}ms` }}
    >
      <div className="absolute inset-0 animate-pulse bg-slate-100" />
      <div className="absolute left-3 top-3 h-7 w-24 animate-pulse rounded-full bg-white/80" />
      <div className="absolute inset-x-0 bottom-0 space-y-3 p-4">
        <div className="h-4 w-3/4 animate-pulse rounded bg-white/80" />
        <div className="flex gap-2">
          <div className="h-6 w-16 animate-pulse rounded-full bg-white/65" />
          <div className="h-6 w-14 animate-pulse rounded-full bg-white/65" />
        </div>
      </div>
    </div>
  );
}

function HomeHeroEmptyState({ hasError }: { hasError: boolean }) {
  return (
    <div className="col-span-2 grid min-h-[420px] place-items-center rounded-[20px] border border-dashed border-line bg-white/75 p-8 text-center shadow-soft backdrop-blur">
      <div>
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <ImageIcon size={22} />
        </div>
        <p className="mt-4 text-base font-semibold text-ink">{hasError ? "数据库加载失败" : "暂无可展示 Prompt"}</p>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {hasError ? "请检查服务器数据库连接，恢复后首页会自动展示真实数据。" : "数据库发布内容后，这里会展示热门生成案例。"}
        </p>
      </div>
    </div>
  );
}

function HomeFooter() {
  const [themePreviewOn, setThemePreviewOn] = useState(true);

  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1.1fr_1.1fr]">
          <section>
            <h2 className="text-3xl font-bold leading-tight text-ink">
              Stay
              <br />
              Connected
            </h2>
            <p className="mt-5 max-w-xs text-base leading-7 text-slate-500">
              订阅 PromptBay，获取最新提示词案例、热门生图风格和积分活动。
            </p>
            <form className="mt-6 flex h-10 max-w-xs items-center rounded-lg border border-line bg-white pl-3 shadow-sm">
              <label htmlFor="footer-email" className="sr-only">
                邮箱地址
              </label>
              <input
                id="footer-email"
                type="email"
                placeholder="Enter your email"
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                aria-label="订阅邮件"
                className="mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-white transition hover:bg-brand-700"
              >
                <Send size={16} />
              </button>
            </form>
          </section>

          <section>
            <h3 className="text-xl font-bold text-ink">Quick Links</h3>
            <nav className="mt-5 grid gap-3 text-sm text-ink">
              <Link href="/" className="transition hover:text-brand-700">
                Home
              </Link>
              <Link href="/explore" className="transition hover:text-brand-700">
                提示词广场
              </Link>
              <Link href="/submit" className="transition hover:text-brand-700">
                提交作品
              </Link>
              <Link href="/account#recharge" className="transition hover:text-brand-700">
                积分套餐
              </Link>
              <a href="#community" className="transition hover:text-brand-700">
                交流群
              </a>
            </nav>
          </section>

          <section>
            <h3 className="text-xl font-bold text-ink">Contact Us</h3>
            <div className="mt-5 space-y-3 text-sm leading-6 text-ink">
              <p>PromptBay AI Studio</p>
              <p>面向创作者、电商和设计团队</p>
              <p>WeChat: PromptBay</p>
              <p>Email: hello@promptbay.com</p>
            </div>
          </section>

          <section>
            <h3 className="text-xl font-bold text-ink">Follow Us</h3>
            <div className="mt-5 flex items-center gap-3">
              {[
                { label: "Facebook", icon: Facebook },
                { label: "Twitter", icon: Twitter },
                { label: "Instagram", icon: Instagram },
                { label: "LinkedIn", icon: Linkedin }
              ].map((item) => (
                <a
                  key={item.label}
                  href="#"
                  aria-label={item.label}
                  className="grid h-10 w-10 place-items-center rounded-full border border-line text-ink transition hover:border-brand-100 hover:bg-brand-50 hover:text-brand-700"
                >
                  <item.icon size={17} />
                </a>
              ))}
            </div>
            <div className="mt-6 flex items-center gap-2">
              <Sun size={17} className="text-ink" />
              <button
                type="button"
                aria-label="切换主题"
                aria-pressed={themePreviewOn}
                onClick={() => setThemePreviewOn((current) => !current)}
                className={`relative h-6 w-12 rounded-full shadow-inner transition ${
                  themePreviewOn ? "bg-ink" : "bg-slate-200"
                }`}
              >
                <span
                  className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                    themePreviewOn ? "translate-x-7" : "translate-x-1"
                  }`}
                />
              </button>
              <Moon size={17} className="text-ink" />
            </div>
          </section>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
          <p>© 2026 PromptBay. All rights reserved.</p>
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-ink">
            <Link href="/privacy" className="transition hover:text-brand-700">
              Privacy Policy
            </Link>
            <Link href="/terms" className="transition hover:text-brand-700">
              Terms of Service
            </Link>
            <button type="button" className="transition hover:text-brand-700">
              Cookie Settings
            </button>
          </nav>
        </div>
      </div>
    </footer>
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
    <section className="rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
        </div>
        <Link href={moreHref} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-600">
          浏览更多
          <ArrowRight size={16} />
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, index) => <HomePromptSkeleton key={index} />)
          : prompts.map((prompt) => (
              <HomePromptCard key={prompt.id} prompt={prompt} copyPrompt={copyPrompt} openPrompt={openPrompt} />
            ))}
      </div>
    </section>
  );
}

function HomePromptSkeleton() {
  return (
    <article className="overflow-hidden rounded-lg border border-line bg-white">
      <div className="aspect-[4/5] animate-pulse bg-slate-100" />
      <div className="space-y-3 p-3">
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="flex gap-2">
          <div className="h-6 w-16 animate-pulse rounded-full bg-slate-100" />
          <div className="h-6 w-14 animate-pulse rounded-full bg-slate-100" />
        </div>
        <div className="h-px bg-line" />
        <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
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

  return (
    <article className="overflow-hidden rounded-lg border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-soft">
      <button type="button" onClick={() => openPrompt(prompt)} className="block w-full text-left" aria-label={`查看 ${prompt.title}`}>
        <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
          <Image
            src={prompt.image}
            alt={prompt.title}
            fill
            sizes="(max-width: 768px) 50vw, 20vw"
            className={homepageImageClass(prompt)}
          />
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-1 text-xs font-medium text-brand-700 backdrop-blur">
            可生成同款
          </span>
          {display.badge && (
            <span className="absolute right-2 top-2 rounded-full bg-ink/80 px-2 py-1 text-xs font-medium text-white backdrop-blur">
              {display.badge}
            </span>
          )}
          {display.isComplex && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-100 to-transparent" />
          )}
        </div>
      </button>
      <div className="space-y-3 p-3">
        <button
          type="button"
          onClick={() => openPrompt(prompt)}
          className="line-clamp-2 min-h-10 text-left text-sm font-semibold leading-5 text-ink hover:text-brand-700"
        >
          {prompt.title}
        </button>
        <div className="flex flex-wrap gap-1.5">
          {prompt.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="rounded-full bg-mist px-2 py-1 text-xs text-slate-600">
              {tag}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-line pt-3">
          <span className="text-xs text-slate-500">{prompt.cost} 积分/次</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => copyPrompt(prompt)}
              className="grid h-8 w-8 place-items-center rounded-full text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"
              aria-label="复制 Prompt"
              title="复制 Prompt"
            >
              <Copy size={16} />
            </button>
            <Link
              href={`/prompts/${prompt.id}`}
              className="grid h-8 w-8 place-items-center rounded-full bg-brand-500 text-white transition hover:bg-brand-600"
              aria-label="编辑 / 工作台"
              title="编辑 / 工作台"
            >
              <WandSparkles size={16} />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
