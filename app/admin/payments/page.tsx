"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, ReceiptText, Search } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type RechargePackage = {
  id: string;
  name: string;
};

type PaymentOrder = {
  id: string;
  orderNo: string;
  user?: {
    name: string;
    email: string;
  } | null;
  packageId?: string | null;
  packageName: string;
  totalCredits: number;
  amountCents: number;
  paymentProvider: string;
  paymentMethod: string;
  status: string;
  tradeNo?: string | null;
  createdAt: string | Date;
  completedAt?: string | Date | null;
};

type PaymentStats = {
  total: number;
  pending: number;
  completed: number;
  cancelled: number;
  revenueCents: number;
  issuedCredits: number;
};

type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

const defaultStats: PaymentStats = {
  total: 0,
  pending: 0,
  completed: 0,
  cancelled: 0,
  revenueCents: 0,
  issuedCredits: 0
};

const statusOptions = [
  { value: "ALL", label: "全部状态" },
  { value: "PENDING", label: "待支付" },
  { value: "COMPLETED", label: "已完成" },
  { value: "CANCELLED", label: "已取消" },
  { value: "FAILED", label: "失败" }
];

export default function AdminPaymentsPage() {
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [packages, setPackages] = useState<RechargePackage[]>([]);
  const [stats, setStats] = useState<PaymentStats>(defaultStats);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [packageId, setPackageId] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const packageOptions = useMemo(() => [{ id: "ALL", name: "全部套餐" }, ...packages], [packages]);

  useEffect(() => {
    void loadPackages();
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadOrders(1);
    }, 180);

    return () => window.clearTimeout(handle);
  }, [query, status, packageId]);

  async function loadPackages() {
    try {
      const response = await fetch("/api/admin/recharge/packages", { cache: "no-store" });
      const data = await response.json();
      setPackages(data.packages ?? []);
    } catch {
      setPackages([]);
    }
  }

  async function loadOrders(nextPage = pagination.page) {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(nextPage),
      pageSize: String(pagination.pageSize),
      q: query,
      status,
      packageId
    });

    try {
      const response = await fetch(`/api/admin/payment-orders?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      setOrders(data.orders ?? []);
      setPagination(data.pagination ?? { page: nextPage, pageSize: 20, total: 0, totalPages: 1 });
      setStats(data.stats ?? defaultStats);
    } catch {
      toast.error("支付记录加载失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <StatCard label="全部订单" value={stats.total} />
          <StatCard label="待支付" value={stats.pending} />
          <StatCard label="已完成" value={stats.completed} />
          <StatCard label="实收金额" value={formatMoney(stats.revenueCents)} />
          <StatCard label="发放积分" value={stats.issuedCredits.toLocaleString("zh-CN")} />
        </section>

        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                <ReceiptText size={14} />
                支付记录
              </p>
              <h2 className="text-2xl font-black text-ink">全站支付订单</h2>
              <p className="mt-2 text-sm text-slate-500">支持按订单号、用户邮箱、套餐名称、交易号搜索，并按状态与套餐筛选。</p>
            </div>
            <div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_160px_180px]">
              <label className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  className="h-12 w-full rounded-full border border-line bg-white pl-11 pr-4 text-sm outline-none focus:border-brand-500"
                  placeholder="搜索订单号、用户、套餐..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <select
                className="h-12 rounded-full border border-line bg-white px-4 text-sm outline-none focus:border-brand-500"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                {statusOptions.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
              <select
                className="h-12 rounded-full border border-line bg-white px-4 text-sm outline-none focus:border-brand-500"
                value={packageId}
                onChange={(event) => setPackageId(event.target.value)}
              >
                {packageOptions.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-line text-slate-500">
                <tr>
                  <th className="py-3 pr-4 font-semibold">订单</th>
                  <th className="py-3 pr-4 font-semibold">用户</th>
                  <th className="py-3 pr-4 font-semibold">套餐</th>
                  <th className="py-3 pr-4 font-semibold">金额</th>
                  <th className="py-3 pr-4 font-semibold">积分</th>
                  <th className="py-3 pr-4 font-semibold">通道</th>
                  <th className="py-3 pr-4 font-semibold">状态</th>
                  <th className="py-3 font-semibold">时间</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="py-4 pr-4">
                      <p className="font-bold text-ink">{item.orderNo}</p>
                      {item.tradeNo && <p className="mt-1 text-xs text-slate-400">{item.tradeNo}</p>}
                    </td>
                    <td className="py-4 pr-4">
                      <p className="font-medium text-ink">{item.user?.name ?? "未知用户"}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.user?.email ?? "-"}</p>
                    </td>
                    <td className="py-4 pr-4 text-slate-700">{item.packageName}</td>
                    <td className="py-4 pr-4 font-bold text-brand-700">{formatMoney(item.amountCents)}</td>
                    <td className="py-4 pr-4 text-slate-700">{item.totalCredits.toLocaleString("zh-CN")}</td>
                    <td className="py-4 pr-4 text-slate-500">{providerLabel(item.paymentProvider, item.paymentMethod)}</td>
                    <td className="py-4 pr-4">
                      <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                        {paymentStatusLabel(item.status)}
                      </span>
                    </td>
                    <td className="py-4 text-slate-500">
                      <p>{formatTime(item.createdAt)}</p>
                      {item.completedAt && <p className="mt-1 text-xs">完成 {formatTime(item.completedAt)}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {loading ? (
            <div className="mt-4 rounded-[20px] border border-line bg-mist p-5 text-sm text-slate-500">
              <Loader2 className="mr-2 inline animate-spin" size={16} />
              正在加载订单...
            </div>
          ) : !orders.length ? (
            <div className="mt-4 rounded-[20px] border border-dashed border-line bg-mist p-5 text-sm text-slate-500">暂无匹配订单。</div>
          ) : null}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              共 {pagination.total.toLocaleString("zh-CN")} 条，第 {pagination.page} / {pagination.totalPages} 页
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => loadOrders(pagination.page - 1)}
                className="rounded-full border border-line px-4 py-2 text-sm font-bold text-slate-600 hover:bg-mist disabled:opacity-40"
              >
                上一页
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => loadOrders(pagination.page + 1)}
                className="rounded-full border border-line px-4 py-2 text-sm font-bold text-slate-600 hover:bg-mist disabled:opacity-40"
              >
                下一页
              </button>
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[24px] border border-line bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-3 text-2xl font-black text-ink">{value}</p>
    </div>
  );
}

function providerLabel(provider: string, method: string) {
  if (provider === "mock") return "本地模拟";
  return `${provider} / ${method}`;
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

function formatTime(value: string | Date) {
  if (value instanceof Date) return value.toLocaleString("zh-CN");
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("zh-CN");
}
