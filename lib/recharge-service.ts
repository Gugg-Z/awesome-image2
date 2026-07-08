import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureDemoUser } from "@/lib/authz";

type RechargePackageRecord = {
  id: string;
  name: string;
  description: string | null;
  credits: number;
  bonusCredits: number;
  amountCents: number;
  originalAmountCents: number | null;
  badge: string | null;
  sortOrder: number;
  isActive: boolean;
  activityEnabled: boolean;
  activityLabel: string | null;
  activityStartsAt: Date | null;
  activityEndsAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type PaymentOrderRecord = {
  id: string;
  orderNo: string;
  userId: string;
  packageId: string | null;
  packageNameSnapshot: string;
  packageDescriptionSnapshot: string | null;
  creditsSnapshot: number;
  bonusCreditsSnapshot: number;
  amountCents: number;
  originalAmountCents: number | null;
  paymentProvider: string;
  paymentMethod: string;
  status: string;
  tradeNo: string | null;
  note: string | null;
  metadata: Prisma.JsonValue | null;
  expiresAt: Date;
  paidAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user?: {
    id: string;
    name: string | null;
    email: string;
  };
  package?: RechargePackageRecord | null;
};

export type RechargePackageInput = {
  name: string;
  description?: string | null;
  credits: number;
  bonusCredits?: number;
  amountCents: number;
  originalAmountCents?: number | null;
  badge?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  activityEnabled?: boolean;
  activityLabel?: string | null;
  activityStartsAt?: string | Date | null;
  activityEndsAt?: string | Date | null;
};

export type PaymentOrderListOptions = {
  page?: number;
  pageSize?: number;
  query?: string;
  status?: string;
  packageId?: string;
  userId?: string;
};

const defaultRechargePackages = [
  {
    name: "入门包",
    description: "适合轻量体验，每月少量生成与收藏整理。",
    credits: 100,
    bonusCredits: 0,
    amountCents: 990,
    originalAmountCents: null,
    badge: "轻量体验",
    sortOrder: 10,
    isActive: true
  },
  {
    name: "创作包",
    description: "适合持续创作，含限时赠送积分。",
    credits: 580,
    bonusCredits: 80,
    amountCents: 4900,
    originalAmountCents: 6900,
    badge: "热门",
    sortOrder: 20,
    isActive: true,
    activityEnabled: true,
    activityLabel: "限时加赠 80 积分"
  },
  {
    name: "工作室包",
    description: "适合团队或高频生成场景。",
    credits: 1280,
    bonusCredits: 220,
    amountCents: 9900,
    originalAmountCents: 12900,
    badge: "高频创作",
    sortOrder: 30,
    isActive: true,
    activityEnabled: true,
    activityLabel: "限时加赠 220 积分"
  }
] satisfies Array<RechargePackageInput>;

export async function ensureDefaultRechargePackages() {
  const count = await prisma.rechargePackage.count();
  if (count > 0) return;

  await prisma.rechargePackage.createMany({
    data: defaultRechargePackages.map((item) => ({
      ...item,
      activityEnabled: item.activityEnabled ?? false,
      activityLabel: item.activityLabel ?? null
    }))
  });
}

export async function listRechargePackages(options: { includeInactive?: boolean } = {}) {
  await ensureDefaultRechargePackages();

  const packages = await prisma.rechargePackage.findMany({
    where: options.includeInactive ? undefined : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { amountCents: "asc" }, { createdAt: "asc" }]
  });

  return (packages as RechargePackageRecord[]).map(mapRechargePackage);
}

export async function createRechargePackage(input: RechargePackageInput) {
  const item = await prisma.rechargePackage.create({
    data: packageInputToData(input) as Prisma.RechargePackageUncheckedCreateInput
  });

  return mapRechargePackage(item as RechargePackageRecord);
}

export async function updateRechargePackage(id: string, input: Partial<RechargePackageInput>) {
  const item = await prisma.rechargePackage.update({
    where: { id },
    data: packageInputToData(input) as Prisma.RechargePackageUncheckedUpdateInput
  });

  return mapRechargePackage(item as RechargePackageRecord);
}

export async function createPaymentOrder(input: {
  packageId: string;
  userId?: string;
  paymentMethod?: string;
}) {
  await ensureDefaultRechargePackages();

  const [user, rechargePackage] = await Promise.all([
    input.userId ? prisma.user.findUnique({ where: { id: input.userId } }) : ensureDemoUser(),
    prisma.rechargePackage.findUnique({ where: { id: input.packageId } })
  ]);

  if (!user) throw new Error("User not found");
  if (!rechargePackage || !rechargePackage.isActive) throw new Error("Recharge package not available");

  const order = await prisma.paymentOrder.create({
    data: {
      orderNo: createOrderNo(),
      userId: user.id,
      packageId: rechargePackage.id,
      packageNameSnapshot: rechargePackage.name,
      packageDescriptionSnapshot: rechargePackage.description,
      creditsSnapshot: rechargePackage.credits,
      bonusCreditsSnapshot: rechargePackage.bonusCredits,
      amountCents: rechargePackage.amountCents,
      originalAmountCents: rechargePackage.originalAmountCents,
      paymentProvider: "mock",
      paymentMethod: input.paymentMethod ?? "mock",
      status: "PENDING",
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      metadata: {
        gateway: "local-placeholder",
        message: "支付通道暂未接入，当前为本地模拟订单。"
      }
    },
    include: orderInclude
  });

  return mapPaymentOrder(order as PaymentOrderRecord);
}

export async function completeMockPaymentOrder(input: {
  orderId: string;
  userId?: string;
  asAdmin?: boolean;
}) {
  const where: Prisma.PaymentOrderWhereInput = {
    id: input.orderId,
    status: { in: ["PENDING", "PAID", "FAILED"] }
  };

  if (!input.asAdmin && input.userId) {
    where.userId = input.userId;
  }

  const existing = await prisma.paymentOrder.findFirst({
    where,
    include: orderInclude
  });

  if (!existing) {
    throw new Error("Payment order not found or already processed");
  }

  const order = existing as PaymentOrderRecord;
  const totalCredits = order.creditsSnapshot + order.bonusCreditsSnapshot;
  const now = new Date();

  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const updatedUser = await tx.user.update({
      where: { id: order.userId },
      data: { creditBalance: { increment: totalCredits } },
      select: { id: true, creditBalance: true }
    });

    const updatedOrder = await tx.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: "COMPLETED",
        paidAt: order.paidAt ?? now,
        completedAt: now,
        tradeNo: order.tradeNo ?? `mock-${Date.now()}`
      },
      include: orderInclude
    });

    await tx.creditTransaction.create({
      data: {
        userId: order.userId,
        type: "RECHARGE",
        amount: totalCredits,
        balanceAfter: updatedUser.creditBalance,
        note: `充值：${order.packageNameSnapshot}`,
        metadata: {
          orderId: order.id,
          orderNo: order.orderNo,
          packageId: order.packageId,
          amountCents: order.amountCents,
          credits: order.creditsSnapshot,
          bonusCredits: order.bonusCreditsSnapshot,
          provider: "mock"
        }
      }
    });

    return {
      order: updatedOrder,
      balanceAfter: updatedUser.creditBalance
    };
  });

  return {
    order: mapPaymentOrder(result.order as PaymentOrderRecord),
    balanceAfter: result.balanceAfter
  };
}

export async function cancelPaymentOrder(input: {
  orderId: string;
  userId?: string;
  asAdmin?: boolean;
}) {
  const where: Prisma.PaymentOrderWhereInput = { id: input.orderId, status: "PENDING" };
  if (!input.asAdmin && input.userId) where.userId = input.userId;

  const order = await prisma.paymentOrder.findFirst({ where });
  if (!order) throw new Error("Payment order not found or cannot be cancelled");

  const updated = await prisma.paymentOrder.update({
    where: { id: order.id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
    include: orderInclude
  });

  return mapPaymentOrder(updated as PaymentOrderRecord);
}

export async function listUserPaymentOrders(userId: string) {
  await ensureDefaultRechargePackages();

  const orders = await prisma.paymentOrder.findMany({
    where: { userId },
    include: orderInclude,
    orderBy: { createdAt: "desc" },
    take: 100
  });

  return (orders as PaymentOrderRecord[]).map(mapPaymentOrder);
}

export async function listAdminPaymentOrders(options: PaymentOrderListOptions = {}) {
  await ensureDefaultRechargePackages();

  const pageSize = Math.min(80, Math.max(1, options.pageSize ?? 20));
  const page = Math.max(1, options.page ?? 1);
  const where = paymentOrderWhere(options);

  const [total, orders, stats] = await Promise.all([
    prisma.paymentOrder.count({ where }),
    prisma.paymentOrder.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize
    }),
    getPaymentOrderStats()
  ]);

  return {
    orders: (orders as PaymentOrderRecord[]).map(mapPaymentOrder),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize))
    },
    stats
  };
}

async function getPaymentOrderStats() {
  const [total, pending, completed, cancelled, amountAgg, creditAgg] = await Promise.all([
    prisma.paymentOrder.count(),
    prisma.paymentOrder.count({ where: { status: "PENDING" } }),
    prisma.paymentOrder.count({ where: { status: "COMPLETED" } }),
    prisma.paymentOrder.count({ where: { status: "CANCELLED" } }),
    prisma.paymentOrder.aggregate({
      where: { status: "COMPLETED" },
      _sum: { amountCents: true }
    }),
    prisma.paymentOrder.aggregate({
      where: { status: "COMPLETED" },
      _sum: { creditsSnapshot: true, bonusCreditsSnapshot: true }
    })
  ]);

  return {
    total,
    pending,
    completed,
    cancelled,
    revenueCents: amountAgg._sum.amountCents ?? 0,
    issuedCredits: (creditAgg._sum.creditsSnapshot ?? 0) + (creditAgg._sum.bonusCreditsSnapshot ?? 0)
  };
}

function paymentOrderWhere(options: PaymentOrderListOptions) {
  const and: Prisma.PaymentOrderWhereInput[] = [];

  if (options.userId) and.push({ userId: options.userId });
  if (options.packageId && options.packageId !== "ALL") and.push({ packageId: options.packageId });
  if (options.status && options.status !== "ALL") and.push({ status: options.status as Prisma.EnumPaymentOrderStatusFilter["equals"] });

  if (options.query?.trim()) {
    const query = options.query.trim();
    and.push({
      OR: [
        { orderNo: { contains: query, mode: "insensitive" } },
        { packageNameSnapshot: { contains: query, mode: "insensitive" } },
        { tradeNo: { contains: query, mode: "insensitive" } },
        { user: { email: { contains: query, mode: "insensitive" } } },
        { user: { name: { contains: query, mode: "insensitive" } } }
      ]
    });
  }

  return and.length ? { AND: and } : {};
}

function packageInputToData(input: Partial<RechargePackageInput>) {
  const data: Record<string, unknown> = {};

  if (typeof input.name === "string") data.name = input.name.trim();
  if ("description" in input) data.description = nullableTrim(input.description);
  if (typeof input.credits === "number") data.credits = input.credits;
  if (typeof input.bonusCredits === "number") data.bonusCredits = input.bonusCredits;
  if (typeof input.amountCents === "number") data.amountCents = input.amountCents;
  if ("originalAmountCents" in input) data.originalAmountCents = input.originalAmountCents ?? null;
  if ("badge" in input) data.badge = nullableTrim(input.badge);
  if (typeof input.sortOrder === "number") data.sortOrder = input.sortOrder;
  if (typeof input.isActive === "boolean") data.isActive = input.isActive;
  if (typeof input.activityEnabled === "boolean") data.activityEnabled = input.activityEnabled;
  if ("activityLabel" in input) data.activityLabel = nullableTrim(input.activityLabel);
  if ("activityStartsAt" in input) data.activityStartsAt = nullableDate(input.activityStartsAt);
  if ("activityEndsAt" in input) data.activityEndsAt = nullableDate(input.activityEndsAt);

  return data;
}

function mapRechargePackage(item: RechargePackageRecord) {
  const now = new Date();
  const startsAt = item.activityStartsAt;
  const endsAt = item.activityEndsAt;
  const activityActive =
    item.activityEnabled &&
    (!startsAt || startsAt <= now) &&
    (!endsAt || endsAt >= now);

  return {
    id: item.id,
    name: item.name,
    description: item.description ?? "",
    credits: item.credits,
    bonusCredits: item.bonusCredits,
    totalCredits: item.credits + item.bonusCredits,
    amountCents: item.amountCents,
    originalAmountCents: item.originalAmountCents,
    badge: item.badge ?? "",
    sortOrder: item.sortOrder,
    isActive: item.isActive,
    activityEnabled: item.activityEnabled,
    activityActive,
    activityLabel: item.activityLabel ?? "",
    activityStartsAt: item.activityStartsAt,
    activityEndsAt: item.activityEndsAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt
  };
}

function mapPaymentOrder(item: PaymentOrderRecord) {
  return {
    id: item.id,
    orderNo: item.orderNo,
    userId: item.userId,
    user: item.user
      ? {
          id: item.user.id,
          name: item.user.name ?? item.user.email,
          email: item.user.email
        }
      : null,
    packageId: item.packageId,
    packageName: item.packageNameSnapshot,
    packageDescription: item.packageDescriptionSnapshot ?? "",
    credits: item.creditsSnapshot,
    bonusCredits: item.bonusCreditsSnapshot,
    totalCredits: item.creditsSnapshot + item.bonusCreditsSnapshot,
    amountCents: item.amountCents,
    originalAmountCents: item.originalAmountCents,
    paymentProvider: item.paymentProvider,
    paymentMethod: item.paymentMethod,
    status: item.status,
    tradeNo: item.tradeNo,
    note: item.note,
    expiresAt: item.expiresAt,
    paidAt: item.paidAt,
    completedAt: item.completedAt,
    cancelledAt: item.cancelledAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt
  };
}

function createOrderNo() {
  const stamp = new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `PB${stamp}${random}`;
}

function nullableTrim(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function nullableDate(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const orderInclude = {
  user: { select: { id: true, name: true, email: true } },
  package: true
};
