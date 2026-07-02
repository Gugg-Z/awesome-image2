import { prisma } from "@/lib/prisma";
import { ensureDemoUser } from "@/lib/authz";

export const rechargePackages = [
  { id: "starter", name: "入门包", credits: 100, amountCents: 990 },
  { id: "creator", name: "创作包", credits: 580, amountCents: 4900 },
  { id: "studio", name: "工作室包", credits: 1280, amountCents: 9900 }
] as const;

export async function createMockRecharge(input: {
  packageId: string;
  userId?: string;
}) {
  const rechargePackage = rechargePackages.find((item) => item.id === input.packageId);

  if (!rechargePackage) {
    throw new Error("Recharge package not found");
  }

  const user = input.userId
    ? await prisma.user.findUnique({ where: { id: input.userId } })
    : await ensureDemoUser();

  if (!user) {
    throw new Error("User not found");
  }

  const result = await prisma.$transaction(async (tx: any) => {
    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: { creditBalance: { increment: rechargePackage.credits } },
      select: { id: true, creditBalance: true }
    });

    const transaction = await tx.creditTransaction.create({
      data: {
        userId: user.id,
        type: "RECHARGE",
        amount: rechargePackage.credits,
        balanceAfter: updatedUser.creditBalance,
        note: `测试充值：${rechargePackage.name}`,
        metadata: {
          packageId: rechargePackage.id,
          amountCents: rechargePackage.amountCents,
          provider: "test"
        }
      }
    });

    return {
      transactionId: transaction.id,
      balanceAfter: updatedUser.creditBalance
    };
  });

  return {
    id: `test-pay-${result.transactionId}`,
    status: "PAID",
    package: rechargePackage,
    balanceAfter: result.balanceAfter
  };
}
