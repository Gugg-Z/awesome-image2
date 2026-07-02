"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getSession, signOut } from "next-auth/react";
import { Bookmark, Check, Coins, CreditCard, History, LogOut, Pencil, ReceiptText, Search, Sparkles, Star, Upload, UserCircle, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { label: "首页", href: "/" },
  { label: "Pricing", href: "#pricing" },
  { label: "交流群", href: "#community" },
  {
    label: "API",
    href: "https://useaifor.me/register?aff=CUULWNH2T8YJ",
    external: true
  }
];

const pricingTiers = [
  {
    name: "体验小包",
    icon: Pencil,
    price: 9.9,
    description: "新手尝鲜专用，适合偶尔做头像、壁纸、少量小红书配图，低成本体验全部付费生图功能。",
    features: ["1000 积分", "无使用期限","新手入门、日常娱乐"],
    color: "text-blue-500"
  },
  {
    name: "日常轻量包",
    icon: Sparkles,
    price: 19.9,
    description: "个人博主日常刚需，小红书、抖音图文、网文配图高频使用，单张出图成本更低。",
    features: ["2200 积分", "无使用期限", "性价比首选"],
    popular: true,
    color: "text-amber-500"
  },
  {
    name: "商用批量包",
    icon: Zap,
    price: 49.9,
    description: "电商小店、线下门店专用，批量做商品主图、活动海报。",
    features: ["5600 积分", "无使用期限", "批量生图提速"],
    color: "text-brand-600"
  }
];

export function SiteHeader({ hidden = false }: { hidden?: boolean } = {}) {
  const [role, setRole] = useState<"USER" | "DEVELOPER" | "ADMIN" | null>(null);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getSession()
      .then((session) => {
        if (!cancelled) setRole(session?.user?.role ?? null);
      })
      .catch(() => {
        if (!cancelled) setRole(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const updateScrolled = () => {
      setScrolled(window.scrollY > 8);
    };

    updateScrolled();
    window.addEventListener("scroll", updateScrolled, { passive: true });

    return () => {
      window.removeEventListener("scroll", updateScrolled);
    };
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-[60] border-b border-line backdrop-blur transition-all duration-300",
        hidden ? "pointer-events-none -translate-y-full opacity-0" : "translate-y-0 opacity-100",
        scrolled ? "bg-white/98 shadow-sm" : "bg-white/94"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg bg-white shadow-sm">
            <img
              src="/brand/favicon-192.png"
              alt=""
              width={32}
              height={32}
              onError={(event) => {
                event.currentTarget.src = "/favicon.ico";
              }}
              className="h-8 w-8 object-contain"
            />
          </span>
          <span className="text-lg font-semibold tracking-normal text-ink">PromptBay</span>
        </Link>

        <div className="hidden min-w-0 flex-1 items-center rounded-full border border-line bg-mist px-4 py-2 md:flex">
          <Search size={18} className="text-slate-400" />
          <input
            className="ml-2 w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            placeholder="搜索人像、产品海报、室内设计、国风包装..."
          />
        </div>

        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) =>
            item.href === "#pricing" ? (
              <button
                key={item.label}
                type="button"
                onClick={() => setPricingOpen(true)}
                className="rounded-full px-3 py-2 text-sm text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
              >
                {item.label}
              </button>
            ) : (
              <Link
                key={item.label}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
                className="rounded-full px-3 py-2 text-sm text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        <Link
          href="/submit"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-white px-3 text-sm font-medium text-slate-700 transition hover:border-brand-100 hover:bg-brand-50 hover:text-brand-700"
        >
          <Upload size={17} />
          <span className="hidden sm:inline">投稿</span>
        </Link>

        {role === "ADMIN" && (
          <Link
            href="/admin"
            className="hidden h-10 items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-3 text-sm font-medium text-brand-700 transition hover:bg-brand-100 lg:inline-flex"
          >
            <Sparkles size={17} />
            管理后台
          </Link>
        )}

        <AccountMenu />
      </div>
      <PricingSectionsDialog open={pricingOpen} onClose={() => setPricingOpen(false)} />
    </header>
  );
}

function PricingSectionsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] overflow-y-auto bg-ink/45 px-4 py-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pricing-sections-title"
    >
      <button type="button" aria-label="关闭订阅套餐" className="fixed inset-0 h-full w-full cursor-default" onClick={onClose} />
      <div className="relative mx-auto w-full max-w-6xl">
        <div className="absolute inset-0 rotate-[-0.7deg] rounded-lg border-2 border-ink bg-white shadow-[8px_8px_0px_0px_#17202A]" />
        <section className="relative overflow-hidden rounded-lg border-2 border-ink bg-white px-4 py-8 shadow-[4px_4px_0px_0px_#17202A] sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-white text-ink shadow-[3px_3px_0px_0px_#17202A] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_0px_#17202A]"
            aria-label="关闭订阅套餐"
          >
            <X size={18} />
          </button>

          <div className="pointer-events-none absolute left-8 top-8 rotate-12 text-4xl text-blue-500">+</div>
          <div className="pointer-events-none absolute bottom-8 right-10 -rotate-12 text-4xl text-amber-400">*</div>

          <div className="mx-auto mb-10 max-w-3xl text-center">
            <p className="mb-4 rotate-[-1deg] font-[cursive] text-xl text-blue-500">简单订阅</p>
            <div className="relative inline-block">
              <h2 id="pricing-sections-title" className="rotate-[-1deg] font-[cursive] text-4xl font-bold leading-tight text-ink sm:text-5xl">
                订阅套餐
              </h2>
              <Star className="absolute -right-10 -top-2 h-7 w-7 rotate-12 fill-amber-400 text-amber-500" />
              <Sparkles className="absolute -bottom-2 -left-10 h-7 w-7 -rotate-12 text-blue-500" />
              <div className="absolute -bottom-3 left-1/2 h-3 w-44 -translate-x-1/2 rotate-[-1deg] rounded-full bg-blue-500/20 blur-sm" />
            </div>
            <p className="mt-6 rotate-[-1deg] font-[cursive] text-xl text-slate-600">
              按使用场景选择积分套餐，复制优质提示词、收藏灵感案例，并一键生成同款 AI 图片。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
            {pricingTiers.map((tier, index) => {
              const Icon = tier.icon;

              return (
                <article
                  key={tier.name}
                  className={cn(
                    "group relative transition-all duration-300",
                    index === 0 && "rotate-[-1deg]",
                    index === 1 && "rotate-[1deg]",
                    index === 2 && "rotate-[-2deg]"
                  )}
                >
                  <div className="absolute inset-0 rounded-lg border-2 border-ink bg-white shadow-[4px_4px_0px_0px_#17202A] transition-all duration-300 group-hover:-translate-x-1 group-hover:-translate-y-1 group-hover:shadow-[8px_8px_0px_0px_#17202A]" />
                  <div className="relative flex min-h-[430px] flex-col p-6">
                    {tier.popular && (
                      <div className="absolute -right-3 -top-3 rotate-12 rounded-full border-2 border-ink bg-amber-400 px-3 py-1 font-[cursive] text-sm font-bold text-ink">
                        推荐
                      </div>
                    )}

                    <div className="mb-6">
                      <div className={cn("mb-4 flex h-12 w-12 items-center justify-center rounded-full border-2 border-ink bg-white", tier.color)}>
                        <Icon size={24} />
                      </div>
                      <h3 className="font-[cursive] text-2xl font-bold text-ink">{tier.name}</h3>
                      <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{tier.description}</p>
                    </div>

                    <div className="mb-6 font-[cursive]">
                      <span className="text-4xl font-bold text-ink">${tier.price}</span>
                      <span className="text-slate-600">/月</span>
                    </div>

                    <div className="mb-6 space-y-3">
                      {tier.features.map((feature) => (
                        <div key={feature} className="flex items-center gap-3">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-ink">
                            <Check size={12} strokeWidth={3} />
                          </span>
                          <span className="font-[cursive] text-lg leading-6 text-ink">{feature}</span>
                        </div>
                      ))}
                    </div>

                    <Link
                      href="/account#recharge"
                      onClick={onClose}
                      className={cn(
                        "mt-auto inline-flex h-12 w-full items-center justify-center rounded-md border-2 border-ink font-[cursive] text-lg font-bold shadow-[4px_4px_0px_0px_#17202A] transition-all duration-300 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0px_0px_#17202A]",
                        tier.popular ? "bg-amber-400 text-ink hover:bg-amber-300" : "bg-zinc-50 text-ink hover:bg-white"
                      )}
                    >
                      立即订阅
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>,
    document.body
  );
}

function AccountMenu() {
  const [accountState, setAccountState] = useState<
    | { status: "loading" }
    | { status: "unauthenticated" }
    | { status: "authenticated"; credits: number | null; role: "USER" | "DEVELOPER" | "ADMIN" }
  >({ status: "loading" });
  const menuItems = [
    { label: "个人资料", href: "/account#profile", icon: UserCircle, placeholder: true },
    { label: "我的收藏", href: "/account#favorites", icon: Bookmark, placeholder: true },
    { label: "历史记录", href: "/account#history", icon: History },
    { label: "积分流水", href: "/account#credits", icon: ReceiptText },
    { label: "充值", href: "/account#recharge", icon: CreditCard }
  ];

  useEffect(() => {
    let cancelled = false;

    const refreshCredits = (nextCredits?: number) => {
      if (typeof nextCredits === "number") {
        setAccountState((current) =>
          current.status === "authenticated" ? { ...current, credits: nextCredits } : current
        );
        return;
      }

      fetch("/api/account/activity")
        .then((response) => response.json())
        .then((data) => {
          if (!cancelled && typeof data?.user?.creditBalance === "number") {
            setAccountState((current) =>
              current.status === "authenticated" ? { ...current, credits: data.user.creditBalance } : current
            );
          }
        })
        .catch(() => undefined);
    };

    const onCreditsChanged = (event: Event) => {
      const nextCredits = event instanceof CustomEvent ? event.detail?.credits : undefined;
      refreshCredits(typeof nextCredits === "number" ? nextCredits : undefined);
    };

    window.addEventListener("promptbay:credits-changed", onCreditsChanged);

    getSession()
      .then((session) => {
        if (cancelled) return;

        if (!session?.user) {
          setAccountState({ status: "unauthenticated" });
          return;
        }

        const role = session.user.role ?? "USER";
        setAccountState({ status: "authenticated", credits: null, role });

        fetch("/api/account/activity")
          .then((response) => response.json())
          .then((data) => {
            if (!cancelled && typeof data?.user?.creditBalance === "number") {
              setAccountState({ status: "authenticated", credits: data.user.creditBalance, role });
            }
          })
          .catch(() => undefined);
      })
      .catch(() => {
        if (!cancelled) setAccountState({ status: "unauthenticated" });
      });

    return () => {
      cancelled = true;
      window.removeEventListener("promptbay:credits-changed", onCreditsChanged);
    };
  }, []);

  const logout = () => {
    setAccountState({ status: "unauthenticated" });
    signOut({ callbackUrl: "/login" }).catch(() => {
      window.location.href = "/login";
    });
  };

  if (accountState.status === "unauthenticated") {
    return (
      <Link
        href="/login"
        className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-3 text-sm font-medium text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
      >
        <UserCircle size={18} />
        <span className="hidden sm:inline">登录</span>
      </Link>
    );
  }

  const creditsLabel =
    accountState.status === "authenticated" && accountState.credits !== null
      ? `${accountState.credits.toLocaleString()} 积分`
      : "积分";

  return (
    <div className="group relative">
      <Link
        href="/account"
        className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-3 text-sm font-medium text-white transition hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
      >
        <UserCircle size={18} />
        <span className="hidden sm:inline">{creditsLabel}</span>
      </Link>

      {accountState.status === "authenticated" && (
        <div className="invisible absolute right-0 top-full z-[70] pt-2 opacity-0 transition duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
          <div className="w-64 overflow-hidden rounded-xl border border-line bg-white shadow-xl">
            <div className="flex items-center gap-3 border-b border-line bg-brand-50 px-4 py-3">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-white text-brand-700 shadow-sm">
                <Coins size={21} />
              </span>
              <div>
                <p className="text-xs text-brand-700">当前积分</p>
                <p className="text-lg font-semibold text-ink">
                  {accountState.credits === null ? "加载中" : accountState.credits.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="py-2">
              {accountState.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
                >
                  <Sparkles size={17} className="text-brand-500" />
                  管理后台
                </Link>
              )}
              {menuItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm text-slate-700 transition hover:bg-mist hover:text-brand-700"
                >
                  <span className="inline-flex items-center gap-3">
                    <item.icon size={17} className="text-slate-400" />
                    {item.label}
                  </span>
                  {item.placeholder && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">占位</span>}
                </Link>
              ))}
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 transition hover:bg-mist hover:text-brand-700"
              >
                <LogOut size={17} className="text-slate-400" />
                退出
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
