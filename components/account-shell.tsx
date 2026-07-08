"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Bookmark, Coins, CreditCard, FileClock, History, ReceiptText, UserCircle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";

const accountNav = [
  { label: "个人资料", href: "/account", icon: UserCircle },
  { label: "我的收藏", href: "/account/favorites", icon: Bookmark },
  { label: "历史记录", href: "/account/history", icon: History },
  { label: "积分流水", href: "/account/credits", icon: Coins },
  { label: "充值套餐", href: "/account/recharge", icon: CreditCard },
  { label: "支付记录", href: "/account/payments", icon: ReceiptText },
  { label: "投稿记录", href: "/account/submissions", icon: FileClock }
];

export function AccountShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const current = accountNav.find((item) => item.href === pathname) ?? accountNav[0];

  return (
    <div className="min-h-screen bg-mist">
      <SiteHeader />
      <main className="mx-auto grid max-w-[1760px] gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit rounded-[28px] border border-line bg-white/88 p-3 shadow-soft backdrop-blur-xl lg:sticky lg:top-28">
          <div className="mb-2 flex items-center gap-3 rounded-[22px] bg-brand-50 p-4">
            <span className="grid h-11 w-11 place-items-center rounded-[16px] bg-white text-brand-600 shadow-sm">
              <Coins size={22} />
            </span>
            <div>
              <p className="text-xs font-bold text-brand-600">账户中心</p>
              <p className="text-sm font-black text-ink">积分与创作记录</p>
            </div>
          </div>

          <nav className="grid gap-1">
            {accountNav.map((item) => {
              const active = item.href === pathname;
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-[18px] px-3 py-3 text-sm transition ${
                    active ? "bg-brand-50 font-bold text-brand-700" : "text-slate-600 hover:bg-mist hover:text-ink"
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <section className="min-w-0">
          <header className="mb-5 rounded-[28px] border border-line bg-white/88 p-5 shadow-soft backdrop-blur-xl">
            <p className="text-sm font-bold text-brand-600">Account</p>
            <h1 className="mt-1 text-2xl font-black text-ink">{current.label}</h1>
          </header>
          {children}
        </section>
      </main>
    </div>
  );
}
