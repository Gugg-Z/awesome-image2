import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canonicalCategoryLabel } from "@/lib/prompt-service";

const publishedPromptWhere = {
  reviewStatus: "APPROVED" as const,
  publishStatus: "PUBLISHED" as const
};

export async function GET() {
  const [categories, generationCount, rewardSetting, generatedPromptGroups] = await Promise.all([
    prisma.prompt.findMany({
      where: publishedPromptWhere,
      distinct: ["category"],
      select: { category: true }
    }),
    prisma.imageGeneration.count({
      where: {
        status: "SUCCEEDED",
        provider: { not: "mock" },
        prompt: publishedPromptWhere
      }
    }),
    prisma.systemSetting.findUnique({
      where: { key: "submission.reward_credits" },
      select: { value: true }
    }),
    prisma.imageGeneration.groupBy({
      by: ["promptId"],
      where: {
        status: "SUCCEEDED",
        provider: { not: "mock" },
        prompt: publishedPromptWhere
      },
      _count: { promptId: true },
      orderBy: { _count: { promptId: "desc" } },
      take: 200
    })
  ]);

  const rewardCredits = Number.parseInt(rewardSetting?.value ?? "30", 10);
  const hotCategoryTotals = new Map<string, number>();
  const promptCategories = generatedPromptGroups.length
    ? await prisma.prompt.findMany({
        where: {
          id: { in: generatedPromptGroups.map((item) => item.promptId) }
        },
        select: { id: true, category: true }
      })
    : [];
  const categoryByPromptId = new Map(promptCategories.map((prompt) => [prompt.id, canonicalCategoryLabel(prompt.category)]));

  for (const item of generatedPromptGroups) {
    const category = categoryByPromptId.get(item.promptId);
    if (!category) continue;
    hotCategoryTotals.set(category, (hotCategoryTotals.get(category) ?? 0) + item._count.promptId);
  }

  return NextResponse.json({
    categoryCount: new Set(categories.map((item) => canonicalCategoryLabel(item.category))).size,
    generationCount,
    submissionRewardCredits: Number.isFinite(rewardCredits) ? rewardCredits : 30,
    hotCategories: [...hotCategoryTotals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([category]) => category)
  });
}
