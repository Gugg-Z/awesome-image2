"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Coins, CreditCard, FileCheck2, ImageIcon, KeyRound, ReceiptText, Settings, Users, WandSparkles } from "lucide-react";

const adminNav = [
  { label: "Prompt 管理", href: "/admin", icon: ImageIcon },
  { label: "投稿审核", href: "/admin/submissions", icon: FileCheck2 },
  { label: "用户积分", href: "/admin/users", icon: Users },
  { label: "充值套餐", href: "/admin/recharge", icon: CreditCard },
  { label: "支付记录", href: "/admin/payments", icon: ReceiptText },
  { label: "生成记录", href: "/admin/generations", icon: BarChart3 },
  { label: "秘钥管理", href: "/admin/keys", icon: KeyRound },
  { label: "系统配置", href: "/admin/settings", icon: Settings }
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = adminNav.find((item) => item.href === pathname) ?? adminNav[0];

  return (
    <div className="min-h-screen bg-mist">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-white lg:block">
        <Link href="/" className="flex h-16 items-center gap-2 border-b border-line px-5 transition hover:bg-mist">
          <span className="grid h-9 w-9 place-items-center rounded-[14px] premium-gradient text-white shadow-premium">
            <WandSparkles size={18} />
          </span>
          <div>
            <p className="font-black text-ink">PromptBay</p>
            <p className="text-xs text-slate-500">管理后台</p>
          </div>
        </Link>
        <nav className="space-y-1 p-3">
          {adminNav.map((item) => {
            const active = item.href === pathname;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex w-full items-center gap-3 rounded-[16px] px-3 py-2.5 text-sm transition ${
                  active ? "bg-brand-50 font-bold text-brand-700" : "text-slate-600 hover:bg-mist hover:text-ink"
                }`}
              >
                <item.icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-white/92 px-4 backdrop-blur-xl sm:px-6">
          <div className="mx-auto flex h-16 max-w-[1760px] items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">后台管理</p>
              <h1 className="text-lg font-black text-ink">{current.label}</h1>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-2 rounded-full bg-brand-50 px-3 py-2 text-sm font-bold text-brand-700 sm:inline-flex">
                <Coins size={16} />
                积分与生成可追踪
              </span>
              <Link href="/" className="rounded-full border border-line bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-mist">
                返回前台
              </Link>
            </div>
          </div>
          <nav className="mx-auto flex max-w-[1760px] gap-2 overflow-x-auto pb-3 lg:hidden">
            {adminNav.map((item) => {
              const active = item.href === pathname;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${
                    active ? "premium-gradient text-white shadow-premium" : "border border-line bg-white text-slate-600"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>
        {children}
      </main>
    </div>
  );
}
