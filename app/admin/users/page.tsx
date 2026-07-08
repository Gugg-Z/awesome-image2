"use client";

import { useEffect, useState } from "react";
import { Coins } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type AdminUser = {
  id: string;
  name?: string | null;
  email: string;
  role: string;
  status: string;
  creditBalance: number;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [creditAmount, setCreditAmount] = useState<Record<string, string>>({});

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/dashboard");
      const data = await response.json();
      setUsers(data.users ?? []);
    } catch {
      toast.error("用户数据加载失败");
    } finally {
      setLoading(false);
    }
  }

  async function adjustCredits(userId: string) {
    const amount = Number(creditAmount[userId] ?? 0);
    if (!Number.isInteger(amount) || amount === 0) {
      toast.error("请输入非 0 整数积分");
      return;
    }

    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/credits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, note: "后台手动调整积分" })
      });

      if (!response.ok) throw new Error("积分调整失败");
      const data = await response.json();

      setUsers((current) => current.map((item) => (item.id === userId ? { ...item, creditBalance: data.user.creditBalance } : item)));
      setCreditAmount((current) => ({ ...current, [userId]: "" }));
      toast.success("积分已调整");
    } catch {
      toast.error("积分调整失败");
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1180px] p-5 sm:p-8">
        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="mb-6">
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
              <Coins size={14} />
              用户积分
            </p>
            <h2 className="text-2xl font-black text-ink">用户积分管理</h2>
            <p className="mt-2 text-sm text-slate-500">查看用户余额，并按整数增减积分。</p>
          </div>

          <div className="grid gap-3">
            {loading ? (
              <div className="rounded-[20px] border border-line bg-mist p-6 text-sm text-slate-500">正在加载用户...</div>
            ) : users.length ? (
              users.map((user) => (
                <div key={user.id} className="grid gap-3 rounded-[20px] border border-line p-4 lg:grid-cols-[minmax(0,1fr)_140px_260px] lg:items-center">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{user.name ?? user.email}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {user.email} · {roleLabel(user.role)} · {user.status}
                    </p>
                  </div>
                  <p className="text-lg font-black text-ink">{user.creditBalance.toLocaleString()} 积分</p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      className="h-10 min-w-0 flex-1 rounded-full border border-line px-4 text-sm outline-none focus:border-brand-500"
                      placeholder="+100 / -20"
                      value={creditAmount[user.id] ?? ""}
                      onChange={(event) => setCreditAmount((current) => ({ ...current, [user.id]: event.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={() => adjustCredits(user.id)}
                      className="rounded-full border border-line px-4 text-sm font-bold text-brand-700 hover:bg-brand-50"
                    >
                      调整
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[20px] border border-dashed border-line bg-mist p-6 text-sm text-slate-500">暂无用户。</div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

function roleLabel(role: string) {
  const labels: Record<string, string> = {
    USER: "普通用户",
    DEVELOPER: "开发者",
    ADMIN: "管理员"
  };

  return labels[role] ?? role;
}
