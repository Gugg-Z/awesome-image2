import { prisma } from "@/lib/prisma";
import { creditLogs, generationLogs } from "@/lib/mock-data";

type CreditRecord = {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  note: string | null;
  createdAt: Date;
  generation?: {
    provider: string;
    prompt: {
      title: string;
    } | null;
  } | null;
};

type GenerationRecord = {
  id: string;
  status: string;
  costCredits: number;
  creatorShareCredits: number;
  provider: string;
  providerModel: string;
  createdAt: Date;
  completedAt: Date | null;
  prompt: {
    title: string;
    slug: string;
  };
  resultAsset: {
    publicUrl: string | null;
  } | null;
};

type SubmissionRecord = {
  id: string;
  title: string;
  status: string;
  createdAt: Date;
};

export async function getAccountActivity(userId?: string) {
  try {
    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await prisma.user.findUnique({ where: { email: "demo@promptbay.local" } });

    if (!user) {
      return mockAccountActivity();
    }

    const [credits, generations, submissions, favoriteCount] = await Promise.all([
      prisma.creditTransaction.findMany({
        where: { userId: user.id },
        include: {
          generation: {
            select: {
              provider: true,
              prompt: { select: { title: true } }
            }
          }
        },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      prisma.imageGeneration.findMany({
        where: { userId: user.id },
        include: {
          prompt: { select: { title: true, slug: true } },
          resultAsset: { select: { publicUrl: true } }
        },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      prisma.promptSubmission.findMany({
        where: { userId: user.id },
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true
        },
        orderBy: { createdAt: "desc" },
        take: 50
      }),
      prisma.promptFavorite.count({
        where: { userId: user.id }
      })
    ]);

    return {
      user: {
        id: user.id,
        name: user.name ?? "Demo User",
        email: user.email,
        role: user.role,
        creditBalance: user.creditBalance
      },
      favoriteCount,
      credits: (credits as CreditRecord[]).map((item) => ({
        id: item.id,
        type: item.type,
        amount: item.amount,
        balanceAfter: item.balanceAfter,
        note: readableCreditNote(item),
        createdAt: item.createdAt
      })),
      generations: (generations as GenerationRecord[]).map((item) => ({
        id: item.id,
        promptTitle: item.prompt.title,
        promptSlug: item.prompt.slug,
        status: item.status,
        costCredits: item.costCredits,
        creatorShareCredits: item.creatorShareCredits,
        resultImageUrl: item.resultAsset?.publicUrl,
        provider: item.provider,
        providerModel: item.providerModel,
        createdAt: item.createdAt,
        completedAt: item.completedAt
      })),
      submissions: (submissions as SubmissionRecord[]).map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
        createdAt: item.createdAt
      }))
    };
  } catch {
    return mockAccountActivity();
  }
}

function mockAccountActivity() {
  return {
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
      provider: "mock",
      providerModel: "gpt-image-2",
      createdAt: item.time,
      completedAt: item.time
    }))
  };
}

function readableCreditNote(item: CreditRecord) {
  const note = item.note?.trim();

  if (note && !looksUnreadable(note)) {
    return note;
  }

  const promptTitle = item.generation?.prompt?.title;
  const provider = providerLabel(item.generation?.provider);

  if (item.type === "GENERATION_REFUND") {
    return promptTitle ? `生成退款：${promptTitle}` : `生成退款：${provider} 通道未完成生成，积分已退回`;
  }

  if (item.type === "GENERATION_DEBIT") {
    return promptTitle ? `生成同款：${promptTitle}` : "生成同款";
  }

  if (item.type === "CREATOR_SHARE") {
    return promptTitle ? `作者分成：${promptTitle}` : "作者分成";
  }

  if (item.type === "RECHARGE") return "充值";
  if (item.type === "SUBMISSION_REWARD") return "投稿审核通过奖励";
  if (item.type === "ADMIN_ADJUSTMENT") return "后台手动调整积分";

  return "积分变动";
}

function looksUnreadable(value: string) {
  const questionMarks = (value.match(/\?/g) ?? []).length;
  return questionMarks >= 4 || /锟|�/.test(value);
}

function providerLabel(provider?: string) {
  if (provider === "image2") return "Image2";
  if (provider === "banana") return "Banana";
  if (provider === "openai") return "OpenAI";
  return "生图";
}
