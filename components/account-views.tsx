"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Coins, CreditCard, FileClock, Heart, History, ImageIcon, Loader2, PlusCircle, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { creditLogs, generationLogs } from "@/lib/mock-data";
import type { PromptItem } from "@/lib/mock-data";

type AccountActivity = {
  user: {
    id: string;
    name: string;
    email: string;
    role: "USER" | "DEVELOPER" | "ADMIN";
    creditBalance: number;
  };
  favoriteCount: number;
  credits: Array<{
    id: string;
    type: string;
    amount: number;
    balanceAfter: number;
    note?: string | null;
    createdAt: string | Date;
  }>;
  generations: Array<{
    id: string;
    promptTitle: string;
    promptSlug: string;
    status: string;
    costCredits: number;
    creatorShareCredits: number;
    providerModel: string;
    createdAt: string | Date;
  }>;
  submissions: Array<{
    id: string;
    title: string;
    status: string;
    createdAt: string | Date;
  }>;
};

type RechargePackage = {
  id: string;
  name: string;
  description: string;
  credits: number;
  bonusCredits: number;
  totalCredits: number;
  amountCents: number;
  originalAmountCents?: number | null;
  badge?: string;
  activityActive?: boolean;
  activityLabel?: string;
};

type PaymentOrder = {
  id: string;
  orderNo: string;
  packageName: string;
  credits: number;
  bonusCredits: number;
  totalCredits: number;
  amountCents: number;
  paymentMethod: string;
  status: string;
  tradeNo?: string | null;
  createdAt: string | Date;
  completedAt?: string | Date | null;
  cancelledAt?: string | Date | null;
};

const fallbackActivity: AccountActivity = {
  user: {
    id: "demo",
    name: "设计师 Demo",
    email: "demo@promptbay.local",
    role: "USER",
    creditBalance: 1280
  },
  favoriteCount: 0,
  credits: creditLogs.map((item, index) => ({
    id: `mock-credit-${index}`,
    type: item.type,
    amount: item.amount,
    balanceAfter: 1280,
    note: item.note,
    createdAt: item.time
  })),
  submissions: [],
  generations: generationLogs.map((item, index) => ({
    id: `mock-generation-${index}`,
    promptTitle: item.prompt,
    promptSlug: "",
    status: item.status,
    costCredits: item.cost,
    creatorShareCredits: Math.floor(item.cost * 0.2),
    providerModel: "gpt-image-2",
    createdAt: item.time
  }))
};

function useAccountActivity() {
  const [activity, setActivity] = useState<AccountActivity>(fallbackActivity);
  const [loading, setLoading] = useState(true);

  const loadActivity = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/account/activity", { cache: "no-store" });
      if (!response.ok) throw new Error("Activity failed");
      setActivity(await response.json());
    } catch {
      setActivity(fallbackActivity);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  return { activity, loading, reload: loadActivity };
}

function useFavoritePrompts() {
  const [favorites, setFavorites] = useState<PromptItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/account/favorites", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { prompts: [] }))
      .then((data) => {
        if (!cancelled) setFavorites(data.prompts ?? []);
      })
      .catch(() => {
        if (!cancelled) setFavorites([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { favorites, loading };
}

export function AccountProfileView() {
  const { activity, loading } = useAccountActivity();

  const quickLinks = [
    { href: "/account/favorites", label: "我的收藏", value: activity.favoriteCount.toLocaleString(), icon: Heart },
    { href: "/account/history", label: "生成记录", value: activity.generations.length.toLocaleString(), icon: ImageIcon },
    { href: "/account/submissions", label: "投稿记录", value: activity.submissions.length.toLocaleString(), icon: FileClock },
    { href: "/account/credits", label: "积分流水", value: activity.credits.length.toLocaleString(), icon: History }
  ];

  return (
    <div className="space-y-6">
      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">当前账户</p>
              <h2 className="mt-1 text-3xl font-black text-ink">{activity.user.name}</h2>
              <p className="mt-2 text-sm text-slate-500">{activity.user.email}</p>
            </div>
            {loading && <Loader2 size={18} className="animate-spin text-slate-400" />}
          </div>
          <div className="mt-6 flex items-center gap-4 rounded-[24px] bg-brand-50 p-5">
            <span className="grid h-14 w-14 place-items-center rounded-[20px] bg-white text-brand-700 shadow-sm">
              <Coins size={26} />
            </span>
            <div>
              <p className="text-4xl font-black text-ink">{activity.user.creditBalance.toLocaleString()}</p>
              <p className="text-sm text-slate-500">可用积分</p>
            </div>
          </div>
        </div>

        <div className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <p className="text-sm font-bold text-brand-600">账户角色</p>
          <p className="mt-3 text-3xl font-black text-ink">{roleLabel(activity.user.role)}</p>
          <p className="mt-3 text-sm leading-6 text-slate-500">收藏、生成记录、积分流水和充值按菜单分区展示，避免账户中心变成长滚动页。</p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {quickLinks.map((item) => {
          const Icon = item.icon;

          return (
            <Link key={item.href} href={item.href} className="rounded-[24px] border border-line bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-soft">
              <Icon size={22} className="text-brand-600" />
              <p className="mt-5 text-2xl font-black text-ink">{item.value}</p>
              <p className="mt-1 text-sm text-slate-500">{item.label}</p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

export function AccountFavoritesView() {
  const { favorites, loading } = useFavoritePrompts();

  return (
    <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Heart size={18} className="text-brand-600" />
          <h2 className="font-black text-ink">我的收藏</h2>
        </div>
        {loading && <Loader2 size={17} className="animate-spin text-slate-400" />}
      </div>
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="overflow-hidden rounded-[22px] border border-line">
              <div className="aspect-[4/5] animate-pulse bg-slate-100" />
              <div className="space-y-2 p-3">
                <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : favorites.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {favorites.map((item) => (
            <Link key={item.id} href={`/prompts/${item.id}`} className="group overflow-hidden rounded-[24px] border border-line bg-white transition hover:-translate-y-1 hover:shadow-soft">
              <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
                <img src={item.image} alt={item.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-brand-700 backdrop-blur">
                  {item.category}
                </span>
              </div>
              <div className="p-4">
                <p className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-ink">{item.title}</p>
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                  <WandSparkles size={14} />
                  生成同款
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-[22px] border border-dashed border-line bg-mist p-5 text-sm leading-6 text-slate-500">
          还没有收藏模板。去图库里点一下心形按钮，喜欢的 Prompt 就会出现在这里。
          <Link href="/explore?sort=hot" className="ml-2 font-semibold text-brand-700">
            去探索
          </Link>
        </div>
      )}
    </section>
  );
}

export function AccountRechargeView() {
  const { reload } = useAccountActivity();
  const [packages, setPackages] = useState<RechargePackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [rechargingId, setRechargingId] = useState<string | null>(null);

  useEffect(() => {
    void loadRechargeData();
  }, []);

  async function loadRechargeData() {
    setLoading(true);

    try {
      const packagesResponse = await fetch("/api/recharge/packages", { cache: "no-store" });
      const packagesData = await packagesResponse.json();
      setPackages(packagesData.packages ?? []);
    } catch {
      setPackages([]);
    } finally {
      setLoading(false);
    }
  }

  async function createAndCompleteOrder(packageId: string) {
    setRechargingId(packageId);

    try {
      const createResponse = await fetch("/api/recharge/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId, paymentMethod: "local_mock" })
      });

      if (!createResponse.ok) throw new Error("订单创建失败");
      const createData = await createResponse.json();
      const orderId = createData.order?.id;
      if (!orderId) throw new Error("订单创建失败");

      const completeResponse = await fetch(`/api/recharge/orders/${encodeURIComponent(orderId)}/complete`, {
        method: "POST"
      });

      if (!completeResponse.ok) throw new Error("模拟支付失败");
      const data = await completeResponse.json();
      if (typeof data?.balanceAfter === "number") {
        window.dispatchEvent(new CustomEvent("promptbay:credits-changed", { detail: { credits: data.balanceAfter } }));
      }
      await reload();
      toast.success("模拟支付成功，积分已到账");
    } catch {
      toast.error("充值订单处理失败，请稍后重试");
    } finally {
      setRechargingId(null);
    }
  }

  return (
    <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CreditCard size={18} className="text-brand-600" />
            <h2 className="font-black text-ink">充值套餐</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500">当前为本地模拟支付流程。正式支付接入后，这里会跳转到真实收银台。</p>
        </div>
        {loading && <Loader2 size={18} className="animate-spin text-slate-400" />}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {packages.map((item) => (
          <div key={item.id} className="flex flex-col rounded-[24px] border border-line bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-soft">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-black text-ink">{item.name}</p>
                <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">{item.description}</p>
              </div>
              {(item.badge || item.activityActive) && (
                <span className="shrink-0 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                  {item.activityActive ? item.activityLabel || "限时活动" : item.badge}
                </span>
              )}
            </div>
            <div className="mt-6">
              <p className="text-4xl font-black text-ink">
                {item.totalCredits.toLocaleString("zh-CN")}
                <span className="ml-1 text-sm text-slate-500">积分</span>
              </p>
              {item.bonusCredits > 0 && (
                <p className="mt-1 text-sm font-bold text-emerald-600">含赠送 {item.bonusCredits.toLocaleString("zh-CN")} 积分</p>
              )}
            </div>
            <div className="mt-5 flex items-end justify-between gap-3">
              <div>
                <p className="text-2xl font-black text-brand-700">{formatMoney(item.amountCents)}</p>
                {item.originalAmountCents && (
                  <p className="text-sm text-slate-400 line-through">{formatMoney(item.originalAmountCents)}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => createAndCompleteOrder(item.id)}
                disabled={rechargingId === item.id}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full premium-gradient px-5 text-sm font-bold text-white shadow-premium disabled:opacity-60"
              >
                {rechargingId === item.id && <Loader2 size={16} className="animate-spin" />}
                模拟支付
              </button>
            </div>
          </div>
        ))}
        {!loading && !packages.length && (
          <div className="rounded-[22px] border border-dashed border-line bg-mist p-5 text-sm text-slate-500 lg:col-span-3">
            暂无可购买套餐。
          </div>
        )}
      </div>
    </section>
  );
}

export function AccountPaymentsView() {
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void loadOrders();
  }, []);

  async function loadOrders() {
    setLoading(true);

    try {
      const response = await fetch("/api/recharge/orders", { cache: "no-store" });
      const data = response.ok ? await response.json() : { orders: [] };
      setOrders(data.orders ?? []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-black text-ink">支付记录</h2>
        <button type="button" onClick={loadOrders} className="rounded-full border border-line px-3 py-2 text-sm font-bold text-slate-600 hover:bg-mist">
          刷新
        </button>
      </div>
      <div className="space-y-3">
        {orders.map((item) => (
          <div key={item.id} className="grid gap-3 rounded-[20px] border border-line p-4 lg:grid-cols-[minmax(0,1fr)_120px_120px_150px] lg:items-center">
            <div className="min-w-0">
              <p className="truncate font-bold text-ink">{item.packageName}</p>
              <p className="mt-1 text-xs text-slate-500">
                {item.orderNo} · {formatTime(item.createdAt)}
              </p>
            </div>
            <p className="text-sm font-bold text-slate-700">{item.totalCredits.toLocaleString("zh-CN")} 积分</p>
            <p className="text-sm font-bold text-brand-700">{formatMoney(item.amountCents)}</p>
            <span className="w-fit rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 lg:justify-self-end">
              {paymentStatusLabel(item.status)}
            </span>
          </div>
        ))}
        {loading ? (
          <div className="rounded-[22px] border border-line bg-mist p-5 text-sm text-slate-500">正在加载支付记录...</div>
        ) : !orders.length ? (
          <div className="rounded-[22px] border border-dashed border-line bg-mist p-5 text-sm text-slate-500">暂无支付记录。</div>
        ) : null}
      </div>
    </section>
  );
}

export function AccountSubmissionsView() {
  const { activity, loading } = useAccountActivity();

  return (
    <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-black text-ink">投稿记录</h2>
        <Link href="/submit" className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-2 text-sm font-bold text-brand-700">
          <PlusCircle size={16} />
          新投稿
        </Link>
      </div>
      {loading ? (
        <LoadingRows />
      ) : activity.submissions.length ? (
        <div className="space-y-3">
          {activity.submissions.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 rounded-[18px] border border-line p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {shortId(item.id)} · {formatTime(item.createdAt)}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">{reviewStatusLabel(item.status)}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-[22px] border border-dashed border-line bg-mist p-5 text-sm text-slate-500">
          暂无投稿记录。提交第一个 Prompt 后会显示在这里。
        </div>
      )}
    </section>
  );
}

export function AccountCreditsView() {
  const { activity, loading } = useAccountActivity();

  return (
    <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
      <div className="mb-5 flex items-center gap-2">
        <History size={18} className="text-brand-600" />
        <h2 className="font-black text-ink">积分流水</h2>
      </div>
      {loading ? (
        <LoadingRows />
      ) : (
        <div className="space-y-3">
          {activity.credits.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 rounded-[18px] bg-mist p-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{transactionLabel(item.type)}</p>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {item.note ?? "积分变动"} · {formatTime(item.createdAt)} · 余额 {item.balanceAfter.toLocaleString()}
                </p>
              </div>
              <span className={item.amount > 0 ? "shrink-0 font-semibold text-brand-700" : "shrink-0 font-semibold text-slate-700"}>
                {item.amount > 0 ? "+" : ""}
                {item.amount}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AccountHistoryView() {
  const { activity, loading } = useAccountActivity();

  return (
    <section className="rounded-[28px] border border-line bg-white p-5 shadow-soft">
      <h2 className="mb-5 font-black text-ink">生成记录</h2>
      {loading ? (
        <LoadingRows />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-slate-500">
              <tr>
                <th className="py-3 font-medium">Prompt</th>
                <th className="py-3 font-medium">消耗</th>
                <th className="py-3 font-medium">作者分成</th>
                <th className="py-3 font-medium">状态</th>
                <th className="py-3 font-medium">模型</th>
                <th className="py-3 font-medium">时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {activity.generations.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4 text-ink">
                    {item.promptSlug ? (
                      <Link href={`/prompts/${item.promptSlug}`} className="font-medium hover:text-brand-700">
                        {item.promptTitle}
                      </Link>
                    ) : (
                      item.promptTitle
                    )}
                  </td>
                  <td className="py-3 text-slate-600">{item.costCredits} 积分</td>
                  <td className="py-3 text-slate-600">{item.creatorShareCredits} 积分</td>
                  <td className="py-3">
                    <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
                      {statusLabel(item.status)}
                    </span>
                  </td>
                  <td className="py-3 text-slate-600">{item.providerModel}</td>
                  <td className="py-3 text-slate-500">{formatTime(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-[18px] bg-slate-100" />
      ))}
    </div>
  );
}

function transactionLabel(type: string) {
  const labels: Record<string, string> = {
    RECHARGE: "充值",
    GENERATION_DEBIT: "生成同款",
    GENERATION_REFUND: "生成退款",
    SUBMISSION_REWARD: "投稿奖励",
    CREATOR_SHARE: "作者分成",
    ADMIN_ADJUSTMENT: "后台调整"
  };

  return labels[type] ?? type;
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "待处理",
    PROCESSING: "生成中",
    SUCCEEDED: "成功",
    FAILED: "失败",
    REFUNDED: "已退款"
  };

  return labels[status] ?? status;
}

function reviewStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "待审核",
    APPROVED: "已通过",
    REJECTED: "已拒绝"
  };

  return labels[status] ?? status;
}

function paymentStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "待支付",
    PAID: "已支付",
    COMPLETED: "已完成",
    CANCELLED: "已取消",
    EXPIRED: "已过期",
    FAILED: "失败"
  };

  return labels[status] ?? status;
}

function formatMoney(amountCents: number) {
  return `¥${(amountCents / 100).toFixed(2)}`;
}

function roleLabel(role: string) {
  const labels: Record<string, string> = {
    USER: "普通用户",
    DEVELOPER: "开发者",
    ADMIN: "管理员"
  };

  return labels[role] ?? role;
}

function shortId(id: string) {
  return id.length > 8 ? id.slice(0, 8) : id;
}

function formatTime(value: string | Date) {
  if (value instanceof Date) return value.toLocaleString("zh-CN");
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN");
}
