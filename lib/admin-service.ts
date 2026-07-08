import { prisma } from "@/lib/prisma";
import { getLocalDataPrompts } from "@/lib/data-prompts";
import { generationLogs, prompts as mockPrompts, submissions as mockSubmissions } from "@/lib/mock-data";
import {
  canonicalCategoryLabel,
  homeFeaturedPromptSettingKey,
  homeHeroPromptSettingKey,
  parseSlugList,
  resolvePublicImageUrl
} from "@/lib/prompt-service";
import { generationChannelSettingKey } from "@/lib/generation-channels";

type PromptRecord = {
  id: string;
  slug: string;
  title: string;
  category: string;
  costCredits: number;
  usageCount: number;
  likeCount: number;
  reviewStatus: string;
  publishStatus: string;
  createdAt: Date;
  author: {
    name: string | null;
    email: string | null;
  } | null;
  images: Array<{
    isPrimary: boolean;
    sortOrder: number;
    asset: {
      publicUrl: string | null;
    };
  }>;
  _count?: {
    favorites: number;
  };
};

type SubmissionRecord = {
  id: string;
  title: string;
  description: string | null;
  positivePrompt: string;
  negativePrompt: string | null;
  category: string;
  tags: string[];
  model: string;
  ratio: string;
  status: string;
  rewardCredits: number;
  createdAt: Date;
  updatedAt?: Date;
  reviewedAt?: Date | null;
  reviewNote: string | null;
  user: {
    name: string | null;
    email: string | null;
  };
  reviewer?: {
    name: string | null;
    email: string | null;
  } | null;
  prompt?: {
    slug: string;
  } | null;
  assets?: Array<{
    publicUrl: string | null;
    originalName?: string | null;
    mimeType?: string;
    sizeBytes?: number;
  }>;
};

type GenerationRecord = {
  id: string;
  status: string;
  costCredits: number;
  creatorShareCredits: number;
  provider: string;
  providerModel: string;
  createdAt: Date;
  prompt: {
    title: string;
    slug: string;
  };
  user: {
    name: string | null;
    email: string | null;
  };
};

type SettingRecord = {
  key: string;
  label: string | null;
  value: string;
  valueType: string;
  group: string | null;
};

const defaultSettings = [
  { key: "generation.default_cost", label: "默认生成单价", value: "10", valueType: "NUMBER", group: "credits" },
  { key: "submission.reward_credits", label: "投稿通过奖励", value: "30", valueType: "NUMBER", group: "credits" },
  { key: "creator.share_rate", label: "作者分成比例", value: "20", valueType: "NUMBER", group: "credits" },
  { key: "generation.default_model", label: "默认生成模型", value: "gpt-image-2", valueType: "STRING", group: "generation" },
  { key: homeHeroPromptSettingKey, label: "首页右侧置顶模板", value: "[]", valueType: "JSON", group: "homepage" },
  { key: homeFeaturedPromptSettingKey, label: "热门精选模板", value: "[]", valueType: "JSON", group: "homepage" }
] as const;

const protectedSettingKeys = new Set([generationChannelSettingKey]);

export async function getAdminDashboard() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [stats, prompts, submissions, users, generations, settings] = await Promise.all([
      getAdminStats(today),
      prisma.prompt.findMany({
        include: promptAdminInclude,
        orderBy: [{ publishStatus: "asc" }, { createdAt: "desc" }],
        take: 120
      }),
      prisma.promptSubmission.findMany({
        include: {
          user: { select: { name: true, email: true } },
          prompt: { select: { slug: true } },
          assets: {
            select: { publicUrl: true, originalName: true, mimeType: true, sizeBytes: true },
            orderBy: { createdAt: "asc" }
          }
        },
        orderBy: { createdAt: "desc" },
        take: 200
      }),
      prisma.user.findMany({
        orderBy: { creditBalance: "desc" },
        take: 20,
        select: { id: true, name: true, email: true, role: true, status: true, creditBalance: true }
      }),
      prisma.imageGeneration.findMany({
        include: {
          prompt: { select: { title: true, slug: true } },
          user: { select: { name: true, email: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 30
      }),
      getSystemSettings()
    ]);
    const curation = curationFromSettings(settings);

    return {
      stats,
      prompts: (prompts as PromptRecord[]).map((item) => mapAdminPrompt(item, curation)),
      submissions: (submissions as SubmissionRecord[]).map(mapAdminSubmission),
      users,
      generations: (generations as GenerationRecord[]).map((item) => ({
        id: item.id,
        promptTitle: item.prompt.title,
        promptSlug: item.prompt.slug,
        user: item.user.name ?? item.user.email ?? "用户",
        status: item.status,
        costCredits: item.costCredits,
        creatorShareCredits: item.creatorShareCredits,
        provider: item.provider,
        providerModel: item.providerModel,
        createdAt: item.createdAt
      })),
      settings
    };
  } catch {
    return mockDashboard();
  }
}

export async function adjustUserCredits(input: {
  userId: string;
  amount: number;
  note?: string;
}) {
  try {
    return await prisma.$transaction(async (tx: any) => {
      const user = await tx.user.update({
        where: { id: input.userId },
        data: { creditBalance: { increment: input.amount } },
        select: { id: true, name: true, email: true, creditBalance: true }
      });

      await tx.creditTransaction.create({
        data: {
          userId: user.id,
          type: "ADMIN_ADJUSTMENT",
          amount: input.amount,
          balanceAfter: user.creditBalance,
          note: input.note ?? "后台手动调整积分"
        }
      });

      return user;
    });
  } catch {
    return {
      id: input.userId,
      name: "Demo User",
      email: "demo@promptbay.local",
      creditBalance: 1280 + input.amount
    };
  }
}

export async function updateAdminPrompt(input: {
  id: string;
  publishStatus?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  heroPinned?: boolean;
  featured?: boolean;
}) {
  const prompt = await prisma.prompt.update({
    where: { id: input.id },
    data: input.publishStatus ? { publishStatus: input.publishStatus } : {},
    include: promptAdminInclude
  });

  if (input.publishStatus && input.publishStatus !== "PUBLISHED") {
    await Promise.all([
      updateCurationList(homeHeroPromptSettingKey, prompt.slug, false, 6),
      updateCurationList(homeFeaturedPromptSettingKey, prompt.slug, false, 6)
    ]);
  } else {
    if (typeof input.heroPinned === "boolean") {
      await updateCurationList(homeHeroPromptSettingKey, prompt.slug, input.heroPinned, 6);
    }

    if (typeof input.featured === "boolean") {
      await updateCurationList(homeFeaturedPromptSettingKey, prompt.slug, input.featured, 6);
    }
  }

  const settings = await getSystemSettings();
  return mapAdminPrompt(prompt as PromptRecord, curationFromSettings(settings));
}

export async function listAdminPrompts(options: {
  page?: number;
  pageSize?: number;
  query?: string;
  view?: "all" | "hero" | "featured" | "published" | "draft" | "archived";
  sort?: "latest" | "uses" | "favorites";
}) {
  const pageSize = Math.min(60, Math.max(1, options.pageSize ?? 24));
  const page = Math.max(1, options.page ?? 1);
  const view = options.view ?? "all";
  const settings = await getSystemSettings();
  const curation = curationFromSettings(settings);
  const where = adminPromptWhere({
    query: options.query,
    view,
    heroSlugs: [...curation.heroSlugs],
    featuredSlugs: [...curation.featuredSlugs]
  });
  const [total, prompts, stats] = await Promise.all([
    prisma.prompt.count({ where }),
    prisma.prompt.findMany({
      where,
      include: promptAdminInclude,
      orderBy: orderAdminPromptsBy(options.sort),
      skip: (page - 1) * pageSize,
      take: pageSize
    }),
    getPromptManagementStats(curation)
  ]);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return {
    prompts: (prompts as PromptRecord[]).map((item) => mapAdminPrompt(item, curation)),
    pagination: {
      page,
      pageSize,
      total,
      totalPages
    },
    stats
  };
}

export async function getSystemSettings() {
  try {
    const existingSettings = await prisma.systemSetting.findMany({
      orderBy: [{ group: "asc" }, { key: "asc" }]
    });

    const existing = (existingSettings as SettingRecord[])
      .filter((item) => !protectedSettingKeys.has(item.key))
      .map((item) => ({
        key: item.key,
        label: item.label ?? item.key,
        value: item.value,
        valueType: item.valueType,
        group: item.group ?? "general"
      }));
    const existingKeys = new Set(existing.map((item) => item.key));
    const missingDefaults = defaultSettings.filter((item) => !existingKeys.has(item.key));

    return [...existing, ...missingDefaults].sort((a, b) => {
      const groupCompare = a.group.localeCompare(b.group);
      return groupCompare || a.key.localeCompare(b.key);
    });
  } catch {
    return defaultSettings;
  }
}

export async function getAdminSubmission(id: string) {
  try {
    const submission = await prisma.promptSubmission.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, email: true } },
        reviewer: { select: { name: true, email: true } },
        prompt: { select: { slug: true } },
        assets: {
          select: { publicUrl: true, originalName: true, mimeType: true, sizeBytes: true },
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!submission) return null;

    return mapAdminSubmission(submission as SubmissionRecord);
  } catch {
    return null;
  }
}

export async function updateSystemSettings(settings: Array<{ key: string; value: string }>) {
  try {
    const saved = [];

    for (const setting of settings) {
      if (protectedSettingKeys.has(setting.key)) continue;

      const defaultSetting = defaultSettings.find((item) => item.key === setting.key);
      saved.push(
        await prisma.systemSetting.upsert({
          where: { key: setting.key },
          update: { value: setting.value },
          create: {
            key: setting.key,
            value: setting.value,
            valueType: defaultSetting?.valueType ?? "STRING",
            label: defaultSetting?.label ?? setting.key,
            group: defaultSetting?.group ?? "general"
          }
        })
      );
    }

    return (saved as SettingRecord[]).map((item) => ({
      key: item.key,
      label: item.label ?? item.key,
      value: item.value,
      valueType: item.valueType,
      group: item.group ?? "general"
    }));
  } catch {
    return defaultSettings.map((item) => ({
      ...item,
      value: settings.find((setting) => setting.key === item.key)?.value ?? item.value
    }));
  }
}

async function getAdminStats(today: Date) {
  const [
    publishedPrompts,
    pendingPublishPrompts,
    archivedPrompts,
    pendingSubmissions,
    approvedSubmissions,
    rejectedSubmissions,
    totalSubmissions,
    todayGenerations,
    creditAgg
  ] = await Promise.all([
    prisma.prompt.count({ where: { reviewStatus: "APPROVED", publishStatus: "PUBLISHED" } }),
    prisma.prompt.count({ where: { reviewStatus: "APPROVED", publishStatus: "DRAFT" } }),
    prisma.prompt.count({ where: { publishStatus: "ARCHIVED" } }),
    prisma.promptSubmission.count({ where: { status: "PENDING" } }),
    prisma.promptSubmission.count({ where: { status: "APPROVED" } }),
    prisma.promptSubmission.count({ where: { status: "REJECTED" } }),
    prisma.promptSubmission.count(),
    prisma.imageGeneration.count({ where: { createdAt: { gte: today } } }),
    prisma.creditTransaction.aggregate({ _sum: { amount: true } })
  ]);

  return {
    publishedPrompts,
    pendingPublishPrompts,
    archivedPrompts,
    pendingSubmissions,
    approvedSubmissions,
    rejectedSubmissions,
    totalSubmissions,
    todayGenerations,
    creditVolume: creditAgg._sum.amount ?? 0
  };
}

async function getPromptManagementStats(curation: CurationState) {
  const [published, draft, archived] = await Promise.all([
    prisma.prompt.count({ where: { reviewStatus: "APPROVED", publishStatus: "PUBLISHED" } }),
    prisma.prompt.count({ where: { reviewStatus: "APPROVED", publishStatus: "DRAFT" } }),
    prisma.prompt.count({ where: { publishStatus: "ARCHIVED" } })
  ]);

  return {
    published,
    draft,
    archived,
    heroPinned: curation.heroSlugs.size,
    featured: curation.featuredSlugs.size
  };
}

function adminPromptWhere(input: {
  query?: string;
  view: "all" | "hero" | "featured" | "published" | "draft" | "archived";
  heroSlugs: string[];
  featuredSlugs: string[];
}) {
  const and: any[] = [];

  if (input.view === "hero") {
    and.push({ slug: { in: input.heroSlugs.length ? input.heroSlugs : ["__none__"] } });
  }

  if (input.view === "featured") {
    and.push({ slug: { in: input.featuredSlugs.length ? input.featuredSlugs : ["__none__"] } });
  }

  if (input.view === "published") {
    and.push({ publishStatus: "PUBLISHED" });
  }

  if (input.view === "draft") {
    and.push({ reviewStatus: "APPROVED", publishStatus: "DRAFT" });
  }

  if (input.view === "archived") {
    and.push({ publishStatus: "ARCHIVED" });
  }

  if (input.query?.trim()) {
    const query = input.query.trim();
    and.push({
      OR: [
        { title: { contains: query, mode: "insensitive" } },
        { category: { contains: query, mode: "insensitive" } },
        { slug: { contains: query, mode: "insensitive" } }
      ]
    });
  }

  return and.length ? { AND: and } : {};
}

const promptAdminInclude = {
  author: { select: { name: true, email: true } },
  images: {
    include: { asset: true },
    orderBy: { sortOrder: "asc" as const }
  },
  _count: {
    select: {
      favorites: true
    }
  }
};

function orderAdminPromptsBy(sort: "latest" | "uses" | "favorites" = "latest") {
  if (sort === "uses") {
    return [
      { usageCount: "desc" as const },
      { createdAt: "desc" as const }
    ];
  }

  if (sort === "favorites") {
    return [
      { favorites: { _count: "desc" as const } },
      { createdAt: "desc" as const }
    ];
  }

  return { createdAt: "desc" as const };
}

type CurationState = {
  heroSlugs: Set<string>;
  featuredSlugs: Set<string>;
};

function curationFromSettings(settings: Awaited<ReturnType<typeof getSystemSettings>>): CurationState {
  return {
    heroSlugs: new Set(parseSlugList(settings.find((item) => item.key === homeHeroPromptSettingKey)?.value)),
    featuredSlugs: new Set(parseSlugList(settings.find((item) => item.key === homeFeaturedPromptSettingKey)?.value))
  };
}

function mapAdminPrompt(item: PromptRecord, curation: CurationState) {
  const rawImage =
    item.images.find((image) => image.isPrimary)?.asset.publicUrl ??
    item.images[0]?.asset.publicUrl ??
    "/images/case1.jpg";

  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    category: canonicalCategoryLabel(item.category),
    author: item.author?.name ?? item.author?.email ?? "PromptBay",
    image: resolvePublicImageUrl(rawImage),
    costCredits: item.costCredits,
    usageCount: item.usageCount,
    likeCount: item._count?.favorites ?? item.likeCount,
    reviewStatus: item.reviewStatus,
    publishStatus: item.publishStatus,
    isHeroPinned: curation.heroSlugs.has(item.slug),
    isFeatured: curation.featuredSlugs.has(item.slug),
    createdAt: item.createdAt
  };
}

function mapAdminSubmission(item: SubmissionRecord) {
  const primaryAsset = item.assets?.[0];

  return {
    id: item.id,
    title: item.title,
    description: item.description,
    positivePrompt: item.positivePrompt,
    negativePrompt: item.negativePrompt ?? "",
    category: canonicalCategoryLabel(item.category),
    tags: item.tags ?? [],
    model: item.model,
    ratio: item.ratio,
    user: item.user.name ?? item.user.email ?? "用户",
    reviewer: item.reviewer ? item.reviewer.name ?? item.reviewer.email ?? "管理员" : null,
    status: item.status,
    rewardCredits: item.rewardCredits,
    image: primaryAsset?.publicUrl ? resolvePublicImageUrl(primaryAsset.publicUrl) : null,
    imageMeta: primaryAsset
      ? {
          originalName: primaryAsset.originalName,
          mimeType: primaryAsset.mimeType,
          sizeBytes: primaryAsset.sizeBytes
        }
      : null,
    promptSlug: item.prompt?.slug ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    reviewedAt: item.reviewedAt,
    reviewNote: item.reviewNote
  };
}

async function updateCurationList(key: string, slug: string, enabled: boolean, limit: number) {
  const current = await prisma.systemSetting.findUnique({
    where: { key },
    select: { value: true }
  });
  const nextSlugs = parseSlugList(current?.value).filter((item) => item !== slug);

  if (enabled) {
    nextSlugs.unshift(slug);
  }

  const uniqueSlugs = [...new Set(nextSlugs)].slice(0, limit);
  const defaultSetting = defaultSettings.find((item) => item.key === key);

  await prisma.systemSetting.upsert({
    where: { key },
    update: { value: JSON.stringify(uniqueSlugs) },
    create: {
      key,
      value: JSON.stringify(uniqueSlugs),
      valueType: defaultSetting?.valueType ?? "JSON",
      label: defaultSetting?.label ?? key,
      group: defaultSetting?.group ?? "homepage"
    }
  });
}

function mockDashboard() {
  const localPrompts = getLocalDataPrompts().length ? getLocalDataPrompts() : mockPrompts;

  return {
    stats: {
      publishedPrompts: localPrompts.length,
      pendingPublishPrompts: 0,
      archivedPrompts: 0,
      pendingSubmissions: mockSubmissions.length,
      todayGenerations: generationLogs.length,
      creditVolume: 8924
    },
    prompts: localPrompts.slice(0, 12).map((item, index) => ({
      id: item.id,
      slug: item.id,
      title: item.title,
      category: item.category,
      author: item.author,
      costCredits: item.cost,
      usageCount: item.uses,
      likeCount: item.likes,
      reviewStatus: "APPROVED",
      publishStatus: "PUBLISHED",
      image: item.image,
      isHeroPinned: index < 6,
      isFeatured: index < 6,
      createdAt: new Date().toISOString()
    })),
    submissions: mockSubmissions.map((item) => ({
      id: item.id,
      title: item.title,
      user: item.user,
      status: item.status.includes("拒") ? "REJECTED" : item.status.includes("通过") ? "APPROVED" : "PENDING",
      rewardCredits: item.reward,
      createdAt: item.date,
      reviewNote: ""
    })),
    users: [
      { id: "demo", name: "设计师 Demo", email: "demo@promptbay.local", role: "USER", status: "ACTIVE", creditBalance: 1280 },
      { id: "creator", name: "Mira", email: "mira@promptbay.local", role: "DEVELOPER", status: "ACTIVE", creditBalance: 4820 },
      { id: "studio", name: "Studio Q", email: "studio@promptbay.local", role: "ADMIN", status: "ACTIVE", creditBalance: 9110 }
    ],
    generations: generationLogs.map((item, index) => ({
      id: `mock-generation-${index}`,
      promptTitle: item.prompt,
      promptSlug: "",
      user: "设计师 Demo",
      status: item.status.includes("失败") ? "FAILED" : "SUCCEEDED",
      costCredits: item.cost,
      creatorShareCredits: Math.floor(item.cost * 0.2),
      provider: "mock",
      providerModel: "gpt-image-2",
      createdAt: item.time
    })),
    settings: defaultSettings
  };
}
