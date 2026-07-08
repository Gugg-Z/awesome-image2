"use client";

import { useEffect, useState } from "react";
import { Loader2, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type Setting = {
  key: string;
  label: string;
  value: string;
  valueType: string;
  group: string;
};

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [settingValues, setSettingValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/settings");
      const data = await response.json();
      setSettings(data.settings ?? []);
      setSettingValues(Object.fromEntries((data.settings ?? []).map((item: Setting) => [item.key, item.value])));
    } catch {
      toast.error("系统配置加载失败");
    } finally {
      setLoading(false);
    }
  }

  async function saveSettings() {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: settings.map((item) => ({
            key: item.key,
            value: settingValues[item.key] ?? item.value
          }))
        })
      });

      if (!response.ok) throw new Error("保存失败");
      const data = await response.json();
      setSettings(data.settings);
      setSettingValues(Object.fromEntries(data.settings.map((item: Setting) => [item.key, item.value])));
      toast.success("系统配置已保存");
    } catch {
      toast.error("系统配置保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[980px] p-5 sm:p-8">
        <section className="rounded-[28px] border border-line bg-white p-6 shadow-soft">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                <Settings2 size={14} />
                系统配置
              </p>
              <h2 className="text-2xl font-black text-ink">站点与积分配置</h2>
              <p className="mt-2 text-sm text-slate-500">包括生成单价、投稿奖励、默认模型，以及首页运营位 slug 配置。</p>
            </div>
            <button
              type="button"
              onClick={saveSettings}
              disabled={saving || loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full premium-gradient px-5 text-sm font-bold text-white shadow-premium disabled:opacity-60"
            >
              {saving && <Loader2 size={16} className="animate-spin" />}
              保存
            </button>
          </div>

          <div className="grid gap-4">
            {loading ? (
              <div className="rounded-[20px] border border-line bg-mist p-6 text-sm text-slate-500">正在加载配置...</div>
            ) : (
              settings.map((setting) => (
                <label key={setting.key} className="grid gap-2 rounded-[20px] border border-line p-4">
                  <span className="text-sm font-bold text-ink">{setting.label}</span>
                  <span className="text-xs text-slate-400">{setting.key} · {setting.group} · {setting.valueType}</span>
                  <input
                    className="h-11 rounded-[16px] border border-line px-3 text-sm outline-none focus:border-brand-500"
                    value={settingValues[setting.key] ?? setting.value}
                    onChange={(event) => setSettingValues((current) => ({ ...current, [setting.key]: event.target.value }))}
                  />
                </label>
              ))
            )}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
