import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import type { AuthContext } from "@/lib/authz";
import { verifyPassword } from "@/lib/password";

export const generationChannelSettingKey = "generation.provider_channels";

export const generationProviders = ["image2", "banana"] as const;

export type GenerationProviderName = (typeof generationProviders)[number];

export type GenerationChannel = {
  id: string;
  provider: GenerationProviderName;
  label: string;
  baseUrl: string;
  apiKey: string;
  model?: string;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type MaskedGenerationChannel = Omit<GenerationChannel, "apiKey"> & {
  hasApiKey: boolean;
  apiKeyPreview: string;
};

export type GenerationChannelInput = {
  id?: string;
  label?: string;
  baseUrl: string;
  apiKey?: string;
  model?: string;
  enabled?: boolean;
  sortOrder?: number;
};

type ChannelConfig = Record<GenerationProviderName, GenerationChannel[]>;

const emptyConfig: ChannelConfig = {
  image2: [],
  banana: []
};

export const generationProviderMeta: Record<
  GenerationProviderName,
  { label: string; description: string; defaultModel: string }
> = {
  image2: {
    label: "Image2 生图",
    description: "优先用于 gpt-image-2 / image2 兼容接口，支持多组 baseUrl + token 自动容灾。",
    defaultModel: "gpt-image-2"
  },
  banana: {
    label: "Banana 生图",
    description: "用于 Banana 兼容生图接口，调用失败时会按配置顺序自动切换下一通道。",
    defaultModel: "gemini-2.5-flash-image"
  }
};

export function providerFromModel(model?: string | null): GenerationProviderName {
  const normalized = (model ?? "").toLowerCase();
  if (normalized.includes("banana") || normalized.includes("gemini")) return "banana";
  return "image2";
}

export function normalizeGenerationProvider(value?: string | null): GenerationProviderName | undefined {
  if (value === "image2" || value === "banana") return value;
  return undefined;
}

export async function getEnabledGenerationChannels(provider: GenerationProviderName) {
  const config = await getStoredGenerationChannelConfig({ seedFromEnv: true });

  return config[provider]
    .filter((channel) => channel.enabled && channel.baseUrl.trim() && channel.apiKey.trim())
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getMaskedGenerationChannelGroups() {
  const config = await getStoredGenerationChannelConfig({ seedFromEnv: true });

  return generationProviders.map((provider) => ({
    provider,
    ...generationProviderMeta[provider],
    channels: config[provider].map(maskChannel)
  }));
}

export async function saveGenerationChannelGroups(input: {
  password: string;
  context: AuthContext;
  providers: Record<GenerationProviderName, GenerationChannelInput[]>;
}) {
  const verified = await verifyAdminEditPassword(input.context, input.password);

  if (!verified) {
    throw new InvalidAdminPasswordError();
  }

  const current = await getStoredGenerationChannelConfig({ seedFromEnv: true });
  const now = new Date().toISOString();
  const nextConfig: ChannelConfig = {
    image2: normalizeInputChannels("image2", input.providers.image2 ?? [], current.image2, now),
    banana: normalizeInputChannels("banana", input.providers.banana ?? [], current.banana, now)
  };

  await saveRawGenerationChannelConfig(nextConfig);

  return generationProviders.map((provider) => ({
    provider,
    ...generationProviderMeta[provider],
    channels: nextConfig[provider].map(maskChannel)
  }));
}

export async function verifyAdminEditPassword(context: AuthContext, password: string) {
  const candidate = password.trim();
  if (!candidate) return false;

  if (context.userId) {
    const user = await prisma.user.findUnique({
      where: { id: context.userId },
      select: { passwordHash: true, role: true, status: true }
    });

    if (user?.role === "ADMIN" && user.status === "ACTIVE" && user.passwordHash) {
      return verifyPassword(candidate, user.passwordHash);
    }
  }

  if (process.env.ADMIN_PASSWORD && candidate === process.env.ADMIN_PASSWORD) {
    return true;
  }

  const fallbackAdmin = await prisma.user.findFirst({
    where: {
      role: "ADMIN",
      status: "ACTIVE",
      passwordHash: { not: null }
    },
    orderBy: { createdAt: "asc" },
    select: { passwordHash: true }
  });

  return fallbackAdmin?.passwordHash ? verifyPassword(candidate, fallbackAdmin.passwordHash) : false;
}

export class InvalidAdminPasswordError extends Error {
  constructor() {
    super("INVALID_ADMIN_PASSWORD");
  }
}

async function getStoredGenerationChannelConfig(options: { seedFromEnv: boolean }): Promise<ChannelConfig> {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: generationChannelSettingKey },
    select: { value: true }
  });

  const parsed = parseGenerationChannelConfig(setting?.value);
  const seeded = options.seedFromEnv ? seedChannelsFromEnvironment(parsed) : parsed;

  if (options.seedFromEnv && JSON.stringify(parsed) !== JSON.stringify(seeded)) {
    await saveRawGenerationChannelConfig(seeded);
  }

  return seeded;
}

async function saveRawGenerationChannelConfig(config: ChannelConfig) {
  await prisma.systemSetting.upsert({
    where: { key: generationChannelSettingKey },
    update: { value: JSON.stringify(config) },
    create: {
      key: generationChannelSettingKey,
      value: JSON.stringify(config),
      valueType: "JSON",
      label: "生图通道秘钥",
      group: "secret"
    }
  });
}

function normalizeInputChannels(
  provider: GenerationProviderName,
  channels: GenerationChannelInput[],
  currentChannels: GenerationChannel[],
  now: string
) {
  const currentById = new Map(currentChannels.map((channel) => [channel.id, channel]));

  return channels
    .map((channel, index) => {
      const id = channel.id?.trim() || randomUUID();
      const previous = currentById.get(id);
      const apiKey = channel.apiKey?.trim() || previous?.apiKey || "";
      const baseUrl = channel.baseUrl.trim();

      if (!baseUrl || !apiKey) {
        throw new Error("CHANNEL_BASE_URL_AND_KEY_REQUIRED");
      }

      return {
        id,
        provider,
        label: channel.label?.trim() || previous?.label || `${generationProviderMeta[provider].label}通道 ${index + 1}`,
        baseUrl,
        apiKey,
        model: channel.model?.trim() || previous?.model || generationProviderMeta[provider].defaultModel,
        enabled: channel.enabled ?? previous?.enabled ?? true,
        sortOrder: Number.isFinite(channel.sortOrder) ? Number(channel.sortOrder) : index,
        createdAt: previous?.createdAt ?? now,
        updatedAt: now
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function seedChannelsFromEnvironment(config: ChannelConfig): ChannelConfig {
  const next: ChannelConfig = {
    image2: [...config.image2],
    banana: [...config.banana]
  };
  const now = new Date().toISOString();

  if (!next.image2.length && process.env.IMAGE_BASE_URL && process.env.IMAGE_API_KEY) {
    next.image2.push({
      id: "env-image2-primary",
      provider: "image2",
      label: "Image2 通道 1",
      baseUrl: process.env.IMAGE_BASE_URL,
      apiKey: process.env.IMAGE_API_KEY,
      model: process.env.OPENAI_IMAGE_MODEL ?? generationProviderMeta.image2.defaultModel,
      enabled: true,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now
    });
  }

  if (!next.banana.length && process.env.BANANA_BASE_URL && process.env.BANANA_API_KEY) {
    next.banana.push({
      id: "env-banana-primary",
      provider: "banana",
      label: "Banana 通道 1",
      baseUrl: process.env.BANANA_BASE_URL,
      apiKey: process.env.BANANA_API_KEY,
      model: process.env.BANANA_IMAGE_MODEL ?? generationProviderMeta.banana.defaultModel,
      enabled: true,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now
    });
  }

  return next;
}

function parseGenerationChannelConfig(value?: string | null): ChannelConfig {
  if (!value) return { ...emptyConfig };

  try {
    const parsed = JSON.parse(value);

    return {
      image2: parseProviderChannels("image2", parsed?.image2),
      banana: parseProviderChannels("banana", parsed?.banana)
    };
  } catch {
    return { ...emptyConfig };
  }
}

function parseProviderChannels(provider: GenerationProviderName, value: unknown): GenerationChannel[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item, index) => parseProviderChannel(provider, item, index))
    .filter((item): item is GenerationChannel => Boolean(item))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function parseProviderChannel(provider: GenerationProviderName, value: unknown, index: number): GenerationChannel | null {
  if (!isRecord(value)) return null;

  const baseUrl = stringValue(value.baseUrl);
  const apiKey = stringValue(value.apiKey);

  if (!baseUrl || !apiKey) return null;

  const now = new Date().toISOString();

  return {
    id: stringValue(value.id) ?? randomUUID(),
    provider,
    label: stringValue(value.label) ?? `${generationProviderMeta[provider].label}通道 ${index + 1}`,
    baseUrl,
    apiKey,
    model: stringValue(value.model) ?? generationProviderMeta[provider].defaultModel,
    enabled: typeof value.enabled === "boolean" ? value.enabled : true,
    sortOrder: Number.isFinite(value.sortOrder) ? Number(value.sortOrder) : index,
    createdAt: stringValue(value.createdAt) ?? now,
    updatedAt: stringValue(value.updatedAt) ?? now
  };
}

function maskChannel(channel: GenerationChannel): MaskedGenerationChannel {
  const { apiKey, ...rest } = channel;

  return {
    ...rest,
    hasApiKey: Boolean(apiKey),
    apiKeyPreview: maskSecret(apiKey)
  };
}

function maskSecret(value: string) {
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••••${value.slice(-4)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
