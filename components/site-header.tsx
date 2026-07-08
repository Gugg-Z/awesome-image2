"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSession, signOut } from "next-auth/react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  Bookmark,
  Coins,
  CreditCard,
  FileClock,
  History,
  LogOut,
  ReceiptText,
  Search,
  Sparkles,
  Upload,
  UserCircle,
  WandSparkles
} from "lucide-react";

const navItems = [
  { label: "探索", href: "/explore?sort=hot" },
  { label: "最新", href: "/explore?sort=latest" },
  {
    label: "token",
    href: "https://useaifor.me/home"
  }
];

export function SiteHeader() {
  const [role, setRole] = useState<"USER" | "DEVELOPER" | "ADMIN" | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const { scrollY } = useScroll();
  const background = useTransform(scrollY, [0, 80], ["rgba(250,251,255,0.62)", "rgba(255,255,255,0.86)"]);
  const borderColor = useTransform(scrollY, [0, 80], ["rgba(0,0,0,0)", "rgba(0,0,0,0.06)"]);
  const boxShadow = useTransform(scrollY, [0, 80], ["0 0 0 rgba(0,0,0,0)", "0 12px 40px rgba(0,0,0,.08)"]);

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

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextQuery = searchQuery.trim();
    router.push(nextQuery ? `/explore?sort=hot&q=${encodeURIComponent(nextQuery)}` : "/explore?sort=hot");
  };

  return (
    <motion.header
      style={{ background, borderColor, boxShadow }}
      className="sticky top-0 z-[1000] border-b backdrop-blur-2xl transition"
    >
      <div className="mx-auto flex h-20 max-w-[1760px] items-center gap-4 px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-3">
          <motion.span
            whileHover={{ scale: 1.05, rotate: -3 }}
            transition={{ type: "spring", stiffness: 380, damping: 18 }}
            className="grid h-11 w-11 place-items-center rounded-[18px] premium-gradient text-white shadow-premium"
          >
            <Sparkles size={21} />
          </motion.span>
          <span className="text-xl font-black text-ink">PromptBay</span>
        </Link>

        <form
          onSubmit={search}
          className="hidden min-w-0 flex-1 items-center rounded-full border border-line bg-white/72 px-4 py-2.5 shadow-sm backdrop-blur-xl md:flex"
        >
          <Search size={18} className="text-slate-400" />
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="ml-2 w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            placeholder="搜索人像、产品海报、室内设计、国风包装..."
          />
        </form>

        <nav className="hidden items-center gap-1 rounded-full border border-line bg-white/68 p-1 shadow-sm backdrop-blur-xl lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-brand-600 hover:shadow-sm"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
          <Link
            href="/submit"
            className="hidden h-11 items-center gap-2 rounded-full border border-line bg-white/78 px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-brand-100 hover:text-brand-600 sm:inline-flex"
          >
            <Upload size={17} />
            投稿
          </Link>
        </motion.div>

        {role === "ADMIN" && (
          <Link
            href="/admin"
            className="hidden h-11 items-center gap-2 rounded-full border border-brand-100 bg-brand-50 px-4 text-sm font-semibold text-brand-700 transition hover:bg-white lg:inline-flex"
          >
            <WandSparkles size={17} />
            管理后台
          </Link>
        )}

        <AccountMenu />
      </div>
    </motion.header>
  );
}

function AccountMenu() {
  const [accountState, setAccountState] = useState<
    | { status: "loading" }
    | { status: "unauthenticated" }
    | { status: "authenticated"; credits: number | null; role: "USER" | "DEVELOPER" | "ADMIN" }
  >({ status: "loading" });
  const menuItems = [
    { label: "个人资料", href: "/account", icon: UserCircle },
    { label: "我的收藏", href: "/account/favorites", icon: Bookmark },
    { label: "历史记录", href: "/account/history", icon: History },
    { label: "积分流水", href: "/account/credits", icon: ReceiptText },
    { label: "充值", href: "/account/recharge", icon: CreditCard },
    { label: "投稿记录", href: "/account/submissions", icon: FileClock }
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
      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
        <Link
          href="/login"
          className="inline-flex h-11 items-center gap-2 rounded-full premium-gradient px-4 text-sm font-bold text-white shadow-premium transition"
        >
          <UserCircle size={18} />
          <span className="hidden sm:inline">登录</span>
        </Link>
      </motion.div>
    );
  }

  const creditsLabel =
    accountState.status === "authenticated" && accountState.credits !== null
      ? `${accountState.credits.toLocaleString()} 积分`
      : "积分";

  return (
    <div className="group relative z-[1001]">
      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
        <Link
          href="/account"
          className="inline-flex h-11 items-center gap-2 rounded-full premium-gradient px-4 text-sm font-bold text-white shadow-premium transition"
        >
          <Coins size={18} />
          <span className="hidden sm:inline">{creditsLabel}</span>
        </Link>
      </motion.div>

      {accountState.status === "authenticated" && (
        <div className="invisible fixed right-4 top-20 z-[10000] w-[min(18rem,calc(100vw-2rem))] pt-3 opacity-0 transition duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 sm:right-8">
          <div className="w-full overflow-hidden rounded-[22px] border border-line bg-white shadow-premium">
            <div className="flex items-center gap-3 border-b border-line bg-brand-50 px-4 py-4">
              <span className="grid h-11 w-11 place-items-center rounded-[16px] bg-white text-brand-600 shadow-sm">
                <Coins size={22} />
              </span>
              <div>
                <p className="text-xs font-semibold text-brand-600">当前积分</p>
                <p className="text-xl font-black text-ink">
                  {accountState.credits === null ? "加载中" : accountState.credits.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="py-2">
              {accountState.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
                >
                  <Sparkles size={17} className="text-brand-500" />
                  管理后台
                </Link>
              )}
              {menuItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-slate-700 transition hover:bg-mist hover:text-brand-700"
                >
                  <span className="inline-flex items-center gap-3">
                    <item.icon size={17} className="text-slate-400" />
                    {item.label}
                  </span>
                </Link>
              ))}
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-slate-700 transition hover:bg-mist hover:text-brand-700"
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
