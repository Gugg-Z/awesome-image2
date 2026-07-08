"use client";

import { useEffect, useMemo, useState } from "react";
import { KeyRound, Loader2, LockKeyhole, Plus, Save, Trash2, UnlockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin-shell";

type ProviderKey = "image2" | "banana";

type ChannelForm = {
  id: string;
  provider: ProviderKey;
  label: string;
  baseUrl: string;
  model: string;
  enabled: boolean;
  sortOrder: number;
  hasApiKey: boolean;
  apiKeyPreview: string;
  apiKey: string;
  unlocked: boolean;
  isNew: boolean;
};

type ProviderGroup = {
  provider: ProviderKey;
  label: string;
  description: string;
  defaultModel: string;
  channels: Array<Omit<ChannelForm, "apiKey" | "unlocked" | "isNew">>;
};

const providerLabels: Record<ProviderKey, string> = {
  image2: "Image2 生图",
  banana: "Banana 生图"
};

const providerDefaults: Record<ProviderKey, string> = {
  image2: "gpt-image-2",
  banana: "banana"
};

const emptyChannels: Record<ProviderKey, ChannelForm[]> = {
  image2: [],
  banana: []
};

export default function AdminKeysPage() {
  const [channels, setChannels] = useState<Record<ProviderKey, ChannelForm[]>>(emptyChannels);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [unlockPasswords, setUnlockPasswords] = useState<Record<string, string>>({});

  useEffect(() => {
    void loadChannels();
  }, []);

  const configuredCount = useMemo(
    () => channels.image2.length + channels.banana.length,
    [channels]
  );

  async function loadChannels() {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/provider-channels", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error ?? "加载失败");

      setChannels(normalizeGroups(data.providers ?? []));
    } catch {
      toast.error("秘钥配置加载失败");
    } finally {
      setLoading(false);
    }
  }

  function addChannel(provider: ProviderKey) {
    const index = channels[provider].length;
    const channel: ChannelForm = {
      id: crypto.randomUUID(),
      provider,
      label: `${providerLabels[provider]}通道 ${index + 1}`,
      baseUrl: "",
      model: providerDefaults[provider],
      enabled: true,
      sortOrder: index,
      hasApiKey: false,
      apiKeyPreview: "",
      apiKey: "",
      unlocked: true,
      isNew: true
    };

    setChannels((current) => ({
      ...current,
      [provider]: [...current[provider], channel]
    }));
  }

  function updateChannel(provider: ProviderKey, id: string, patch: Partial<ChannelForm>) {
    setChannels((current) => ({
      ...current,
      [provider]: current[provider].map((item) => (item.id === id ? { ...item, ...patch } : item))
    }));
  }

  function removeChannel(provider: ProviderKey, id: string) {
    setChannels((current) => ({
      ...current,
      [provider]: current[provider].filter((item) => item.id !== id).map((item, index) => ({ ...item, sortOrder: index }))
    }));
  }

  function startUnlock(channel: ChannelForm) {
    setUnlockingId(channel.id);
    setUnlockPasswords((current) => ({
      ...current,
      [channel.id]: current[channel.id] ?? adminPassword
    }));
  }

  async function unlockChannel(channel: ChannelForm, password = adminPassword) {
    const passwordToVerify = password.trim();

    if (!passwordToVerify) {
      setUnlockingId(channel.id);
      toast.error("请先输入管理员密码");
      return;
    }

    setVerifyingId(channel.id);
    try {
      const response = await fetch("/api/admin/provider-channels/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordToVerify })
      });

      if (!response.ok) throw new Error("INVALID_PASSWORD");

      updateChannel(channel.provider, channel.id, { unlocked: true });
      setUnlockingId(null);
      setUnlockPasswords((current) => ({ ...current, [channel.id]: "" }));
      toast.success("已解锁，可以编辑此通道");
    } catch {
      toast.error("管理员密码不正确");
    } finally {
      setVerifyingId(null);
    }
  }

  async function saveChannels() {
    if (!adminPassword.trim()) {
      toast.error("保存前需要输入管理员密码");
      return;
    }

    const missing = [...channels.image2, ...channels.banana].find(
      (channel) => !channel.baseUrl.trim() || (!channel.hasApiKey && !channel.apiKey.trim())
    );

    if (missing) {
      toast.error("每个通道都需要填写 baseUrl 和 token");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/admin/provider-channels", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: adminPassword,
          providers: {
            image2: serializeChannels(channels.image2),
            banana: serializeChannels(channels.banana)
          }
        })
      });
      const data = await response.json();

      if (!response.ok) {
        if (data.error === "INVALID_PASSWORD") throw new Error("INVALID_PASSWORD");
        throw new Error("SAVE_FAILED");
      }

      setChannels(normalizeGroups(data.providers ?? []));
      setAdminPassword("");
      toast.success("生图通道已保存，已重新锁定秘钥");
    } catch (error) {
      toast.error(error instanceof Error && error.message === "INVALID_PASSWORD" ? "管理员密码不正确" : "秘钥配置保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-[1480px] p-5 sm:p-8">
        <section className="mb-6 rounded-[30px] border border-line bg-white p-6 shadow-soft">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl">
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700">
                <KeyRound size={14} />
                秘钥管理
              </p>
              <h2 className="text-3xl font-black text-ink">生图通道配置</h2>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                为 Image2 和 Banana 配置多组 baseUrl + token。用户生成时会先走通道 1，失败后自动切到下一通道，并给出友好的忙碌提示。
              </p>
            </div>
            <div className="grid gap-3 sm:min-w-[420px] sm:grid-cols-[1fr_auto]">
              <label className="grid gap-2">
                <span className="text-xs font-bold text-slate-500">管理员密码</span>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(event) => setAdminPassword(event.target.value)}
                  placeholder="解锁或保存时需要验证"
                  className="h-12 rounded-full border border-line bg-mist px-4 text-sm outline-none transition focus:border-brand-500 focus:bg-white"
                />
              </label>
              <button
                type="button"
                onClick={saveChannels}
                disabled={saving || loading}
                className="inline-flex h-12 items-center justify-center gap-2 self-end rounded-full premium-gradient px-5 text-sm font-black text-white shadow-premium disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
                保存配置
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <StatCard label="已配置通道" value={configuredCount} description="Image2 + Banana" />
            <StatCard label="Image2 通道" value={channels.image2.length} description="按顺序自动重试" />
            <StatCard label="Banana 通道" value={channels.banana.length} description="按顺序自动重试" />
          </div>
        </section>

        {loading ? (
          <div className="rounded-[28px] border border-line bg-white p-8 text-sm text-slate-500 shadow-soft">正在加载秘钥配置...</div>
        ) : (
          <div className="grid gap-6">
            {(["image2", "banana"] as ProviderKey[]).map((provider) => (
              <section key={provider} className="rounded-[30px] border border-line bg-white p-5 shadow-soft sm:p-6">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-2xl font-black text-ink">{providerLabels[provider]}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {provider === "image2"
                        ? "用于 gpt-image-2 / image2 兼容接口，通道排序越靠前优先级越高。"
                        : "用于 Banana 兼容接口，可以配置多个备用通道。"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addChannel(provider)}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Plus size={17} />
                    新增通道
                  </button>
                </div>

                <div className="grid gap-4">
                  {channels[provider].length ? (
                    channels[provider].map((channel, index) => (
                      <ChannelCard
                        key={channel.id}
                        channel={{ ...channel, sortOrder: index }}
                        index={index}
                        verifying={verifyingId === channel.id}
                        unlocking={unlockingId === channel.id}
                        unlockPassword={unlockPasswords[channel.id] ?? ""}
                        onStartUnlock={() => startUnlock(channel)}
                        onUnlockPasswordChange={(value) => setUnlockPasswords((current) => ({ ...current, [channel.id]: value }))}
                        onConfirmUnlock={() => unlockChannel(channel, unlockPasswords[channel.id] ?? "")}
                        onCancelUnlock={() => setUnlockingId(null)}
                        onChange={(patch) => updateChannel(provider, channel.id, patch)}
                        onRemove={() => removeChannel(provider, channel.id)}
                      />
                    ))
                  ) : (
                    <div className="rounded-[24px] border border-dashed border-line bg-mist p-6 text-sm text-slate-500">
                      暂未配置 {providerLabels[provider]} 通道，新增后保存即可生效。
                    </div>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

function ChannelCard({
  channel,
  index,
  verifying,
  unlocking,
  unlockPassword,
  onStartUnlock,
  onUnlockPasswordChange,
  onConfirmUnlock,
  onCancelUnlock,
  onChange,
  onRemove
}: {
  channel: ChannelForm;
  index: number;
  verifying: boolean;
  unlocking: boolean;
  unlockPassword: string;
  onStartUnlock: () => void;
  onUnlockPasswordChange: (value: string) => void;
  onConfirmUnlock: () => void;
  onCancelUnlock: () => void;
  onChange: (patch: Partial<ChannelForm>) => void;
  onRemove: () => void;
}) {
  const locked = !channel.isNew && !channel.unlocked;

  return (
    <div className="rounded-[26px] border border-line bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-[16px] bg-brand-50 text-sm font-black text-brand-700">
            {index + 1}
          </span>
          <div>
            <p className="font-black text-ink">{channel.label || `通道 ${index + 1}`}</p>
            <p className="text-xs text-slate-500">{locked ? `已保护：${channel.apiKeyPreview}` : "当前可编辑，token 留空则保持原值"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {locked ? (
            <button
              type="button"
              onClick={onStartUnlock}
              disabled={verifying}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60"
            >
              {verifying ? <Loader2 size={15} className="animate-spin" /> : <LockKeyhole size={15} />}
              验证后编辑
            </button>
          ) : (
            <span className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-50 px-4 text-xs font-bold text-emerald-700">
              {channel.isNew ? <KeyRound size={15} /> : <UnlockKeyhole size={15} />}
              {channel.isNew ? "新增通道" : "已解锁"}
            </span>
          )}
          <button
            type="button"
            onClick={onRemove}
            disabled={locked}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-slate-500 transition hover:border-rose-100 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="删除通道"
            title="删除通道"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {locked && unlocking && (
        <div className="mb-4 grid gap-3 rounded-[20px] border border-brand-100 bg-brand-50 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <label className="grid gap-1.5">
            <span className="text-xs font-bold text-brand-700">管理员密码</span>
            <input
              type="password"
              value={unlockPassword}
              onChange={(event) => onUnlockPasswordChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onConfirmUnlock();
                if (event.key === "Escape") onCancelUnlock();
              }}
              autoFocus
              placeholder="输入管理员密码后解锁此通道"
              className="h-11 w-full rounded-[16px] border border-brand-100 bg-white px-3 text-sm outline-none transition focus:border-brand-500"
            />
          </label>
          <button
            type="button"
            onClick={onConfirmUnlock}
            disabled={verifying}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full premium-gradient px-4 text-sm font-bold text-white shadow-premium disabled:opacity-60"
          >
            {verifying ? <Loader2 size={16} className="animate-spin" /> : <UnlockKeyhole size={16} />}
            确认解锁
          </button>
          <button
            type="button"
            onClick={onCancelUnlock}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-white px-4 text-sm font-bold text-slate-600 hover:bg-mist"
          >
            取消
          </button>
        </div>
      )}

      <div className="grid gap-3 xl:grid-cols-[1fr_1.5fr_1fr_1fr_auto]">
        <Field label="通道名称">
          <input
            value={channel.label}
            disabled={locked}
            onChange={(event) => onChange({ label: event.target.value })}
            className="h-11 w-full rounded-[16px] border border-line bg-white px-3 text-sm outline-none transition focus:border-brand-500 disabled:bg-mist disabled:text-slate-500"
          />
        </Field>
        <Field label="Base URL">
          <input
            value={channel.baseUrl}
            disabled={locked}
            onChange={(event) => onChange({ baseUrl: event.target.value })}
            placeholder="https://example.com"
            className="h-11 w-full rounded-[16px] border border-line bg-white px-3 text-sm outline-none transition focus:border-brand-500 disabled:bg-mist disabled:text-slate-500"
          />
        </Field>
        <Field label="Token">
          <input
            type="password"
            value={channel.apiKey}
            disabled={locked}
            onChange={(event) => onChange({ apiKey: event.target.value })}
            placeholder={channel.hasApiKey ? `已配置：${channel.apiKeyPreview}` : "填写 token"}
            className="h-11 w-full rounded-[16px] border border-line bg-white px-3 text-sm outline-none transition focus:border-brand-500 disabled:bg-mist disabled:text-slate-500"
          />
        </Field>
        <Field label="模型">
          <input
            value={channel.model}
            disabled={locked}
            onChange={(event) => onChange({ model: event.target.value })}
            className="h-11 w-full rounded-[16px] border border-line bg-white px-3 text-sm outline-none transition focus:border-brand-500 disabled:bg-mist disabled:text-slate-500"
          />
        </Field>
        <label className="flex items-end gap-2 pb-2 text-sm font-bold text-slate-600">
          <input
            type="checkbox"
            checked={channel.enabled}
            disabled={locked}
            onChange={(event) => onChange({ enabled: event.target.checked })}
            className="h-5 w-5 rounded border-line text-brand-600"
          />
          启用
        </label>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-bold text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function StatCard({ label, value, description }: { label: string; value: number; description: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-mist p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-black text-ink">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{description}</p>
    </div>
  );
}

function normalizeGroups(groups: ProviderGroup[]) {
  const next: Record<ProviderKey, ChannelForm[]> = {
    image2: [],
    banana: []
  };

  for (const group of groups) {
    next[group.provider] = (group.channels ?? []).map((channel, index) => ({
      ...channel,
      model: channel.model || group.defaultModel || providerDefaults[group.provider],
      sortOrder: index,
      apiKey: "",
      unlocked: false,
      isNew: false
    }));
  }

  return next;
}

function serializeChannels(channels: ChannelForm[]) {
  return channels.map((channel, index) => ({
    id: channel.id,
    label: channel.label,
    baseUrl: channel.baseUrl,
    apiKey: channel.apiKey.trim() || undefined,
    model: channel.model,
    enabled: channel.enabled,
    sortOrder: index
  }));
}
