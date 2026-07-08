"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CreditCard, Loader2, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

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
  sortOrder: number;
  isActive: boolean;
  activityEnabled: boolean;
  activityActive: boolean;
  activityLabel?: string;
  activityStartsAt?: string | Date | null;
  activityEndsAt?: string | Date | null;
};

type PackageForm = {
  id?: string;
  name: string;
  description: string;
  credits: string;
  bonusCredits: string;
  amount: string;
  originalAmount: string;
  badge: string;
  sortOrder: string;
  isActive: boolean;
  activityEnabled: boolean;
  activityLabel: string;
  activityStartsAt: string;
  activityEndsAt: string;
};

const emptyForm: PackageForm = {
  name: "",
  description: "",
  credits: "100",
  bonusCredits: "0",
  amount: "9.90",
  originalAmount: "",
  badge: "",
  sortOrder: "10",
  isActive: true,
  activityEnabled: false,
  activityLabel: "",
  activityStartsAt: "",
  activityEndsAt: ""
};

export default function AdminRechargePage() {
  const [packages, setPackages] = useState<RechargePackage[]>([]);
  const [form, setForm] = useState<PackageForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const activeCount = useMemo(() => packages.filter((item) => item.isActive).length, [packages]);
  const activityCount = useMemo(() => packages.filter((item) => item.activityEnabled).length, [packages]);

  useEffect(() => {
    void loadPackages();
  }, []);

  async function loadPackages() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/recharge/packages", { cache: "no-store" });
      const data = await response.json();
      setPackages(data.packages ?? []);
    } catch {
      toast.error("充值套餐加载失败");
    } finally {
      setLoading(false);
    }
  }

  function editPackage(item: RechargePackage) {
    setForm({
      id: item.id,
      name: item.name,
      description: item.description ?? "",
      credits: String(item.credits),
      bonusCredits: String(item.bonusCredits),
      amount: centsToAmount(item.amountCents),
      originalAmount: item.originalAmountCents ? centsToAmount(item.originalAmountCents) : "",
      badge: item.badge ?? "",
      sortOrder: String(item.sortOrder),
      isActive: item.isActive,
      activityEnabled: item.activityEnabled,
      activityLabel: item.activityLabel ?? "",
      activityStartsAt: toLocalDatetime(item.activityStartsAt),
      activityEndsAt: toLocalDatetime(item.activityEndsAt)
    });
  }

  async function savePackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const payload = formToPayload(form);
      const url = form.id ? `/api/admin/recharge/packages/${encodeURIComponent(form.id)}` : "/api/admin/recharge/packages";
      const response = await fetch(url, {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error("保存失败");
      toast.success(form.id ? "套餐已更新" : "套餐已创建");
      setForm(emptyForm);
      await loadPackages();
    } catch {
      toast.error("套餐保存失败，请检查价格和积分配置");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: RechargePackage) {
    try {
      const response = await fetch(`/api/admin/recharge/packages/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive })
      });

      if (!response.ok) throw new Error("更新失败");
      toast.success(!item.isActive ? "套餐已上架" : "套餐已下架");
      await loadPackages();
    } catch {
      toast.error("上下架失败");
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto grid max-w-[1500px] gap-6 p-5 sm:p-8 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="h-fit rounded-[28px] border border-line bg-white p-6 shadow-soft xl:sticky xl:top-24">
          <div className="mb-5">
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
              <CreditCard size={14} />
              套餐配置
            </p>
            <h2 className="text-2xl font-black text-ink">{form.id ? "编辑充值包" : "新增充值包"}</h2>
            <p className="mt-2 text-sm text-slate-500">价格单位按元填写，保存时自动转为分。下架后用户不可见。</p>
          </div>

          <form className="grid gap-4" onSubmit={savePackage}>
            <TextField label="套餐名称" value={form.name} onChange={(value) => setFormValue("name", value)} required />
            <label className="grid gap-2">
              <span className="text-sm font-bold text-ink">套餐描述</span>
              <textarea
                className="min-h-24 rounded-[18px] border border-line px-4 py-3 text-sm outline-none focus:border-brand-500"
                value={form.description}
                onChange={(event) => setFormValue("description", event.target.value)}
                placeholder="说明适合什么使用场景"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="基础积分" type="number" value={form.credits} onChange={(value) => setFormValue("credits", value)} required />
              <TextField label="赠送积分" type="number" value={form.bonusCredits} onChange={(value) => setFormValue("bonusCredits", value)} />
              <TextField label="售价（元）" type="number" value={form.amount} onChange={(value) => setFormValue("amount", value)} required step="0.01" />
              <TextField label="原价（元）" type="number" value={form.originalAmount} onChange={(value) => setFormValue("originalAmount", value)} step="0.01" />
              <TextField label="角标" value={form.badge} onChange={(value) => setFormValue("badge", value)} placeholder="热门 / 新人" />
              <TextField label="排序" type="number" value={form.sortOrder} onChange={(value) => setFormValue("sortOrder", value)} />
            </div>
            <div className="grid gap-3 rounded-[20px] bg-mist p-4">
              <label className="flex items-center gap-3 text-sm font-bold text-ink">
                <input type="checkbox" checked={form.isActive} onChange={(event) => setFormValue("isActive", event.target.checked)} />
                上架展示
              </label>
              <label className="flex items-center gap-3 text-sm font-bold text-ink">
                <input type="checkbox" checked={form.activityEnabled} onChange={(event) => setFormValue("activityEnabled", event.target.checked)} />
                开启限时活动
              </label>
              <TextField label="活动文案" value={form.activityLabel} onChange={(value) => setFormValue("activityLabel", value)} placeholder="限时加赠 80 积分" />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="活动开始" type="datetime-local" value={form.activityStartsAt} onChange={(value) => setFormValue("activityStartsAt", value)} />
                <TextField label="活动结束" type="datetime-local" value={form.activityEndsAt} onChange={(value) => setFormValue("activityEndsAt", value)} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-full premium-gradient px-5 text-sm font-bold text-white shadow-premium disabled:opacity-60"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                保存套餐
              </button>
              <button
                type="button"
                onClick={() => setForm(emptyForm)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-bold text-slate-600 hover:bg-mist"
              >
                <Plus size={16} />
                新建
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="mb-6">
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
              <CreditCard size={14} />
              充值套餐
            </p>
            <h2 className="text-2xl font-black text-ink">套餐运营管理</h2>
            <p className="mt-2 text-sm text-slate-500">当前共 {packages.length} 个套餐，{activeCount} 个上架，{activityCount} 个配置了活动。</p>
          </div>

          <div className="grid gap-4">
            {loading ? (
              <div className="rounded-[20px] border border-line bg-mist p-6 text-sm text-slate-500">正在加载套餐...</div>
            ) : packages.length ? (
              packages.map((item) => (
                <div key={item.id} className="grid gap-4 rounded-[24px] border border-line p-4 xl:grid-cols-[minmax(0,1fr)_180px_180px] xl:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-black text-ink">{item.name}</p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                        {item.isActive ? "已上架" : "已下架"}
                      </span>
                      {item.activityEnabled && (
                        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                          {item.activityActive ? "活动中" : "活动已配置"}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-500">{item.description || "暂无描述"}</p>
                    <p className="mt-2 text-xs text-slate-400">排序 {item.sortOrder} · {item.activityLabel || item.badge || "无角标"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">积分</p>
                    <p className="mt-1 text-xl font-black text-ink">{item.totalCredits.toLocaleString("zh-CN")}</p>
                    {item.bonusCredits > 0 && <p className="text-xs font-bold text-emerald-600">赠送 {item.bonusCredits}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                    <div className="mr-auto xl:mr-0 xl:text-right">
                      <p className="text-lg font-black text-brand-700">{formatMoney(item.amountCents)}</p>
                      {item.originalAmountCents && <p className="text-xs text-slate-400 line-through">{formatMoney(item.originalAmountCents)}</p>}
                    </div>
                    <button type="button" onClick={() => editPackage(item)} className="rounded-full border border-line px-4 py-2 text-sm font-bold text-slate-600 hover:bg-mist">
                      编辑
                    </button>
                    <button type="button" onClick={() => toggleActive(item)} className="rounded-full border border-line px-4 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50">
                      {item.isActive ? "下架" : "上架"}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[20px] border border-dashed border-line bg-mist p-6 text-sm text-slate-500">暂无套餐。</div>
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );

  function setFormValue<Key extends keyof PackageForm>(key: Key, value: PackageForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  required,
  placeholder,
  step
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
  step?: string;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-bold text-ink">{label}</span>
      <input
        type={type}
        required={required}
        step={step}
        placeholder={placeholder}
        className="h-11 rounded-[16px] border border-line px-4 text-sm outline-none focus:border-brand-500"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function formToPayload(form: PackageForm) {
  return {
    name: form.name,
    description: form.description,
    credits: Number(form.credits),
    bonusCredits: Number(form.bonusCredits || 0),
    amountCents: amountToCents(form.amount),
    originalAmountCents: form.originalAmount ? amountToCents(form.originalAmount) : null,
    badge: form.badge,
    sortOrder: Number(form.sortOrder || 0),
    isActive: form.isActive,
    activityEnabled: form.activityEnabled,
    activityLabel: form.activityLabel,
    activityStartsAt: form.activityStartsAt || null,
    activityEndsAt: form.activityEndsAt || null
  };
}

function amountToCents(value: string) {
  return Math.round(Number(value || 0) * 100);
}

function centsToAmount(value: number) {
  return (value / 100).toFixed(2);
}

function formatMoney(amountCents: number) {
  return `¥${(amountCents / 100).toFixed(2)}`;
}

function toLocalDatetime(value?: string | Date | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
