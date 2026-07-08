import { prisma } from "@/lib/prisma";
import { prompts as mockPrompts, type PromptItem } from "@/lib/mock-data";
import { getLocalDataPrompts } from "@/lib/data-prompts";
import { storage } from "@/lib/storage";

export type PromptListOptions = {
  query?: string;
  category?: string;
  tag?: string;
  sort?: PromptSort;
  limit?: number;
  offset?: number;
  userId?: string;
};

export type PromptSort = "hot" | "uses" | "favorites" | "latest";

export type PromptSubmissionInput = {
  title: string;
  description?: string;
  positivePrompt: string;
  negativePrompt?: string;
  category: string;
  tags: string[];
  model: string;
  ratio: string;
  userId?: string;
  sampleImage?: {
    buffer: Buffer;
    mimeType: string;
    originalName?: string;
  };
};

export type BulkPromptInput = {
  title: string;
  description?: string;
  positivePrompt: string;
  negativePrompt?: string;
  category: string;
  tags: string[];
  model: string;
  ratio: string;
  costCredits?: number;
  imageUrl?: string;
  authorId?: string;
};

export const homeHeroPromptSettingKey = "home.hero_prompt_slugs";
export const homeFeaturedPromptSettingKey = "home.featured_prompt_slugs";

export async function listPrompts(options: PromptListOptions = {}) {
  try {
    const where = publishedPromptWhere(options);
    const prompts = await prisma.prompt.findMany({
      where,
      include: promptInclude,
      orderBy: orderByFor(options.sort),
      take: options.limit ?? 50,
      skip: options.offset ?? 0
    });
    const favoritePromptIds = await getFavoritePromptIds(options.userId, prompts.map((prompt) => prompt.id));

    return prompts.map((prompt) => mapPromptRecord(prompt, favoritePromptIds.has(prompt.id)));
  } catch {
    return listMockPrompts(options);
  }
}

export async function countPrompts(options: PromptListOptions = {}) {
  try {
    return await prisma.prompt.count({
      where: publishedPromptWhere(options)
    });
  } catch {
    return listMockPrompts({ ...options, limit: undefined, offset: 0 }).length;
  }
}

export async function listPromptCategories() {
  try {
    const categories = await prisma.prompt.findMany({
      where: publishedPromptWhere({}),
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" }
    });

    return ["全部", ...uniqueStrings(categories.map((item) => canonicalCategoryLabel(item.category))).sort((a, b) => a.localeCompare(b, "zh-CN"))];
  } catch {
    return ["全部", ...uniqueStrings(listMockPrompts({}).map((prompt) => canonicalCategoryLabel(prompt.category))).sort((a, b) => a.localeCompare(b, "zh-CN"))];
  }
}

export async function getPromptById(idOrSlug: string, userId?: string) {
  try {
    const prompt = await prisma.prompt.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
        reviewStatus: "APPROVED",
        publishStatus: "PUBLISHED"
      },
      include: promptInclude
    });

    if (!prompt) return getMockPromptById(idOrSlug);

    const favoritePromptIds = await getFavoritePromptIds(userId, [prompt.id]);
    return mapPromptRecord(prompt, favoritePromptIds.has(prompt.id));
  } catch {
    return getMockPromptById(idOrSlug);
  }
}

export async function listHomeCuratedPrompts() {
  try {
    const settings = await prisma.systemSetting.findMany({
      where: { key: { in: [homeHeroPromptSettingKey, homeFeaturedPromptSettingKey] } },
      select: { key: true, value: true }
    });
    const settingMap = new Map(settings.map((item) => [item.key, item.value]));
    const heroSlugs = parseSlugList(settingMap.get(homeHeroPromptSettingKey));
    const featuredSlugs = parseSlugList(settingMap.get(homeFeaturedPromptSettingKey));

    const heroPrompts = await fillCuratedPrompts(await listPromptItemsBySlugs(heroSlugs), 6);
    const featuredPrompts = await fillCuratedPrompts(await listPromptItemsBySlugs(featuredSlugs), 6);

    return { heroPrompts, featuredPrompts };
  } catch {
    const fallback = listMockPrompts({ sort: "hot", limit: 6 });
    return { heroPrompts: fallback, featuredPrompts: fallback };
  }
}

export async function recordPromptCopy(idOrSlug: string) {
  try {
    const prompt = await prisma.prompt.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      select: { id: true }
    });

    if (!prompt) return getMockPromptById(idOrSlug);

    const updated = await prisma.prompt.update({
      where: { id: prompt.id },
      data: { copyCount: { increment: 1 } },
      include: promptInclude
    });

    return mapPromptRecord(updated);
  } catch {
    return getMockPromptById(idOrSlug);
  }
}

export async function togglePromptFavorite(input: {
  idOrSlug: string;
  userId: string;
  favorited?: boolean;
}) {
  const prompt = await prisma.prompt.findFirst({
    where: {
      OR: [{ id: input.idOrSlug }, { slug: input.idOrSlug }],
      reviewStatus: "APPROVED",
      publishStatus: "PUBLISHED"
    },
    select: { id: true }
  });

  if (!prompt) {
    throw new Error("Prompt not found");
  }

  const existing = await prisma.promptFavorite.findUnique({
    where: {
      userId_promptId: {
        userId: input.userId,
        promptId: prompt.id
      }
    },
    select: { id: true }
  });
  const shouldFavorite = input.favorited ?? !existing;

  if (shouldFavorite && !existing) {
    await prisma.promptFavorite.create({
      data: {
        userId: input.userId,
        promptId: prompt.id
      }
    });
  }

  if (!shouldFavorite && existing) {
    await prisma.promptFavorite.delete({
      where: { id: existing.id }
    });
  }

  const favoriteCount = await prisma.promptFavorite.count({
    where: { promptId: prompt.id }
  });

  return {
    favorited: shouldFavorite,
    favoriteCount
  };
}

export async function listFavoritePrompts(userId: string) {
  const favorites = await prisma.promptFavorite.findMany({
    where: {
      userId,
      prompt: {
        reviewStatus: "APPROVED",
        publishStatus: "PUBLISHED"
      }
    },
    include: {
      prompt: {
        include: promptInclude
      }
    },
    orderBy: { createdAt: "desc" },
    take: 200
  });

  return favorites.map((favorite) => mapPromptRecord(favorite.prompt, true));
}

export async function createPromptSubmission(input: PromptSubmissionInput) {
  try {
    const userId = input.userId ?? (await ensureDemoUser()).id;
    const storedImage = input.sampleImage
      ? await storage.put({
          buffer: input.sampleImage.buffer,
          mimeType: input.sampleImage.mimeType,
          extension: extensionFromName(input.sampleImage.originalName),
          folder: "submissions"
        })
      : null;

    return await prisma.$transaction(async (tx: any) => {
      const submission = await tx.promptSubmission.create({
        data: {
          userId,
          title: input.title,
          description: input.description,
          positivePrompt: input.positivePrompt,
          negativePrompt: input.negativePrompt,
          category: input.category,
          tags: input.tags,
          model: input.model,
          ratio: input.ratio,
          rewardCredits: 30
        }
      });

      if (storedImage) {
        await tx.asset.create({
          data: {
            kind: "USER_UPLOAD",
            provider: storedImage.provider,
            objectKey: storedImage.objectKey,
            publicUrl: storedImage.publicUrl,
            originalName: input.sampleImage?.originalName,
            mimeType: storedImage.mimeType,
            sizeBytes: storedImage.sizeBytes,
            checksum: storedImage.checksum,
            submissionId: submission.id
          }
        });
      }

      return submission;
    });
  } catch {
    return {
      id: `mock-${Date.now()}`,
      status: "PENDING",
      rewardCredits: 30,
      ...input
    };
  }
}

export async function listSubmissions(status?: "PENDING" | "APPROVED" | "REJECTED") {
  try {
    return await prisma.promptSubmission.findMany({
      where: status ? { status } : undefined,
      include: {
        user: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } }
      },
      orderBy: { createdAt: "desc" },
      take: 100
    });
  } catch {
    return [];
  }
}

export async function reviewSubmission(input: {
  id: string;
  status: "APPROVED" | "REJECTED";
  reviewerId?: string;
  reviewNote?: string;
}) {
  try {
    const reviewerId = input.reviewerId ?? (await ensureDemoAdmin()).id;
    const submission = await prisma.promptSubmission.findUnique({
      where: { id: input.id },
      include: { assets: true }
    });

    if (!submission) {
      throw new Error("Submission not found");
    }

    if (input.status === "REJECTED") {
      return await prisma.promptSubmission.update({
        where: { id: input.id },
        data: {
          status: "REJECTED",
          reviewerId,
          reviewNote: input.reviewNote,
          reviewedAt: new Date()
        }
      });
    }

    return await prisma.$transaction(async (tx: any) => {
      const prompt = await tx.prompt.create({
        data: {
          slug: await uniqueSlug(submission.title),
          title: submission.title,
          description: submission.description,
          positivePrompt: submission.positivePrompt,
          negativePrompt: submission.negativePrompt,
          category: submission.category,
          tags: submission.tags,
          model: submission.model,
          ratio: submission.ratio,
          costCredits: 10,
          source: "USER_SUBMISSION",
          reviewStatus: "APPROVED",
          publishStatus: "PUBLISHED",
          authorId: submission.userId,
          reviewerId,
          reviewedAt: new Date()
        }
      });

      if (submission.assets.length) {
        await tx.promptImage.createMany({
          data: submission.assets.map((asset, index) => ({
            promptId: prompt.id,
            assetId: asset.id,
            isPrimary: index === 0,
            sortOrder: index
          })),
          skipDuplicates: true
        });

        await tx.asset.updateMany({
          where: { id: { in: submission.assets.map((asset) => asset.id) } },
          data: { kind: "PROMPT_EXAMPLE" }
        });
      }

      const updated = await tx.promptSubmission.update({
        where: { id: input.id },
        data: {
          status: "APPROVED",
          promptId: prompt.id,
          reviewerId,
          reviewNote: input.reviewNote,
          reviewedAt: new Date()
        }
      });

      const user = await tx.user.update({
        where: { id: submission.userId },
        data: { creditBalance: { increment: submission.rewardCredits } }
      });

      await tx.creditTransaction.create({
        data: {
          userId: submission.userId,
          type: "SUBMISSION_REWARD",
          amount: submission.rewardCredits,
          balanceAfter: user.creditBalance,
          note: `投稿审核通过：${submission.title}`,
          metadata: { submissionId: submission.id, promptId: prompt.id }
        }
      });

      return updated;
    });
  } catch {
    return {
      id: input.id,
      status: input.status,
      reviewNote: input.reviewNote,
      reviewedAt: new Date()
    };
  }
}

export async function bulkImportPrompts(items: BulkPromptInput[]) {
  try {
    const admin = await ensureDemoAdmin();
    const created = [];

    for (const item of items) {
      const prompt = await prisma.prompt.create({
        data: {
          slug: await uniqueSlug(item.title),
          title: item.title,
          description: item.description,
          positivePrompt: item.positivePrompt,
          negativePrompt: item.negativePrompt,
          category: item.category,
          tags: item.tags,
          model: item.model,
          ratio: item.ratio,
          costCredits: item.costCredits ?? 10,
          source: "DEVELOPER_UPLOAD",
          reviewStatus: "APPROVED",
          publishStatus: "PUBLISHED",
          authorId: item.authorId ?? admin.id,
          reviewerId: admin.id,
          reviewedAt: new Date()
        }
      });

      if (item.imageUrl) {
        const asset = await prisma.asset.create({
          data: {
            kind: "PROMPT_EXAMPLE",
            provider: "LOCAL",
            objectKey: item.imageUrl,
            publicUrl: item.imageUrl,
            mimeType: "image/jpeg",
            sizeBytes: 0
          }
        });

        await prisma.promptImage.create({
          data: {
            promptId: prompt.id,
            assetId: asset.id,
            isPrimary: true
          }
        });
      }

      created.push(prompt);
    }

    return created;
  } catch {
    return items.map((item, index) => ({
      id: `mock-import-${Date.now()}-${index}`,
      ...item
    }));
  }
}

const promptInclude = {
  author: { select: { id: true, name: true, email: true } },
  images: {
    include: { asset: true },
    orderBy: { sortOrder: "asc" as const }
  },
  _count: {
    select: {
      generations: {
        where: {
          status: "SUCCEEDED" as const,
          provider: { not: "mock" }
        }
      },
      favorites: true
    }
  }
};

type PromptRecord = {
  id: string;
  slug: string;
  title: string;
  category: string;
  tags: string[];
  positivePrompt: string;
  negativePrompt: string | null;
  model: string;
  ratio: string;
  costCredits: number;
  usageCount: number;
  likeCount: number;
  author: {
    name: string | null;
    email: string | null;
  } | null;
  images: Array<{
    isPrimary: boolean;
    asset: {
      publicUrl: string | null;
    };
  }>;
  _count?: {
    generations: number;
    favorites: number;
  };
};

function publishedPromptWhere(options: PromptListOptions) {
  const and: any[] = [
    { reviewStatus: "APPROVED" },
    { publishStatus: "PUBLISHED" }
  ];

  if (options.category && options.category !== "全部") {
    and.push({ category: { in: categoryValuesFor(options.category) } });
  }

  if (options.tag) {
    and.push({ tags: { has: options.tag } });
  }

  if (options.query) {
    and.push({
      OR: [
        { title: { contains: options.query, mode: "insensitive" } },
        { description: { contains: options.query, mode: "insensitive" } },
        { positivePrompt: { contains: options.query, mode: "insensitive" } }
      ]
    });
  }

  return { AND: and };
}

function orderByFor(sort: PromptListOptions["sort"]) {
  if (sort === "latest") return { createdAt: "desc" as const };
  if (sort === "favorites") {
    return [
      { favorites: { _count: "desc" as const } },
      { createdAt: "desc" as const }
    ];
  }

  return [
    { usageCount: "desc" as const },
    { generations: { _count: "desc" as const } },
    { createdAt: "desc" as const }
  ];
}

function mapPromptRecord(prompt: PromptRecord, favorited = false): PromptItem {
  const rawImage =
    prompt.images.find((item) => item.isPrimary)?.asset.publicUrl ??
    prompt.images[0]?.asset.publicUrl ??
    mockPrompts[0].image;
  const image = resolvePublicImageUrl(rawImage);

  return {
    id: prompt.slug,
    title: prompt.title,
    category: canonicalCategoryLabel(prompt.category),
    tags: prompt.tags,
    image,
    height: 460,
    prompt: prompt.positivePrompt,
    negativePrompt: prompt.negativePrompt ?? "",
    model: prompt.model,
    ratio: prompt.ratio,
    cost: prompt.costCredits,
    author: prompt.author?.name ?? prompt.author?.email ?? "PromptBay",
    uses: prompt._count?.generations ?? prompt.usageCount,
    likes: prompt._count?.favorites ?? prompt.likeCount,
    favorited,
    status: "published"
  };
}

export function resolvePublicImageUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;

  const baseUrl = process.env.REMOTE_MEDIA_BASE_URL?.replace(/\/+$/, "");
  if (baseUrl && url.startsWith("/")) {
    return `${baseUrl}${url}`;
  }

  return url;
}

async function listPromptItemsBySlugs(slugs: string[]) {
  if (!slugs.length) return [];

  const prompts = await prisma.prompt.findMany({
    where: {
      slug: { in: slugs },
      reviewStatus: "APPROVED",
      publishStatus: "PUBLISHED"
    },
    include: promptInclude
  });
  const promptBySlug = new Map(prompts.map((prompt) => [prompt.slug, mapPromptRecord(prompt)]));

  return slugs.map((slug) => promptBySlug.get(slug)).filter(Boolean) as PromptItem[];
}

async function fillCuratedPrompts(items: PromptItem[], limit: number) {
  const existingIds = new Set(items.map((item) => item.id));
  const filled = [...items];

  if (filled.length < limit) {
    const fallbackPrompts = await listPrompts({ sort: "hot", limit: limit * 4 });
    for (const prompt of fallbackPrompts) {
      if (existingIds.has(prompt.id)) continue;
      filled.push(prompt);
      existingIds.add(prompt.id);
      if (filled.length >= limit) break;
    }
  }

  return filled.slice(0, limit);
}

async function getFavoritePromptIds(userId: string | undefined, promptIds: string[]) {
  if (!userId || !promptIds.length) return new Set<string>();

  const favorites = await prisma.promptFavorite.findMany({
    where: {
      userId,
      promptId: { in: promptIds }
    },
    select: { promptId: true }
  });

  return new Set(favorites.map((favorite) => favorite.promptId));
}

export function parseSlugList(value?: string | null) {
  if (!value) return [];

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    }
  } catch {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function listMockPrompts(options: PromptListOptions) {
  const sourcePrompts = getLocalDataPrompts().length ? getLocalDataPrompts() : mockPrompts;
  const filtered = sourcePrompts.filter((prompt) => {
    const matchQuery =
      !options.query ||
      prompt.title.toLowerCase().includes(options.query.toLowerCase()) ||
      prompt.prompt.toLowerCase().includes(options.query.toLowerCase()) ||
      prompt.tags.some((item) => item.toLowerCase().includes(options.query!.toLowerCase()));
    const matchCategory =
      !options.category ||
      options.category === "全部" ||
      categoryValuesFor(options.category).includes(prompt.category) ||
      canonicalCategoryLabel(prompt.category) === canonicalCategoryLabel(options.category);
    const matchTag = !options.tag || prompt.tags.includes(options.tag);
    return matchQuery && matchCategory && matchTag;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (options.sort === "latest") return 0;
    if (options.sort === "favorites") return b.likes - a.likes;
    return b.uses - a.uses;
  });

  const offset = options.offset ?? 0;
  return sorted.slice(offset, offset + (options.limit ?? sorted.length));
}

function getMockPromptById(idOrSlug: string) {
  const sourcePrompts = getLocalDataPrompts().length ? getLocalDataPrompts() : mockPrompts;
  return sourcePrompts.find((prompt) => prompt.id === idOrSlug) ?? null;
}

async function ensureDemoUser() {
  return prisma.user.upsert({
    where: { email: "demo@promptbay.local" },
    update: {},
    create: {
      email: "demo@promptbay.local",
      name: "Demo User",
      creditBalance: 1280
    }
  });
}

async function ensureDemoAdmin() {
  return prisma.user.upsert({
    where: { email: "admin@promptbay.local" },
    update: { role: "ADMIN" },
    create: {
      email: "admin@promptbay.local",
      name: "PromptBay Admin",
      role: "ADMIN",
      creditBalance: 9999
    }
  });
}

async function uniqueSlug(title: string) {
  const base = slugify(title);
  let slug = base;
  let counter = 1;

  while (await prisma.prompt.findUnique({ where: { slug }, select: { id: true } })) {
    counter += 1;
    slug = `${base}-${counter}`;
  }

  return slug;
}

function slugify(input: string) {
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || `prompt-${Date.now()}`;
}

function uniqueStrings(items: string[]) {
  return [...new Set(items.filter(Boolean))];
}

function extensionFromName(fileName?: string) {
  if (!fileName) return undefined;
  const match = fileName.toLowerCase().match(/\.(png|jpe?g|webp|gif)$/);
  return match?.[0];
}

const categoryAliasGroups: Record<string, string[]> = {
  "建筑与空间": ["建筑与空间", "Architecture & Space"],
  "品牌与标志": ["品牌与标志", "Brand & Logo"],
  "文档与出版物": ["文档与出版物", "Documents & Publications", "Documents & Publishing"],
  "历史与古风题材": ["历史与古风题材", "History & Ancient Styles", "History & Classical"],
  "插画与艺术": ["插画与艺术", "Illustration & Art"]
};

const categoryAliasLookup = new Map(
  Object.entries(categoryAliasGroups).flatMap(([canonical, aliases]) => aliases.map((alias) => [alias, canonical]))
);

export function canonicalCategoryLabel(category: string) {
  return categoryAliasLookup.get(category) ?? category;
}

function categoryValuesFor(category: string) {
  const canonical = canonicalCategoryLabel(category);
  return categoryAliasGroups[canonical] ?? [category];
}
