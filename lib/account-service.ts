import { prisma } from "@/lib/prisma";

type CreditRecord = {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  note: string | null;
  createdAt: Date;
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
      return emptyAccountActivity();
    }

    const [credits, generations, submissions] = await Promise.all([
      prisma.creditTransaction.findMany({
        where: { userId: user.id },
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
      credits: (credits as CreditRecord[]).map((item) => ({
        id: item.id,
        type: item.type,
        amount: item.amount,
        balanceAfter: item.balanceAfter,
        note: item.note,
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
    return emptyAccountActivity();
  }
}

function emptyAccountActivity() {
  return {
    user: {
      id: "",
      name: "未登录用户",
      email: "",
      role: "USER",
      creditBalance: 0
    },
    credits: [],
    submissions: [],
    generations: []
  };
}
