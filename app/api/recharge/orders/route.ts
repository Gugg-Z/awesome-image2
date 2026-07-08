import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/authz";
import { createPaymentOrder, listUserPaymentOrders } from "@/lib/recharge-service";

const createOrderSchema = z.object({
  packageId: z.string().min(1),
  paymentMethod: z.string().optional()
});

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!auth.context.userId) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const orders = await listUserPaymentOrders(auth.context.userId);

  return NextResponse.json({ orders });
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!auth.context.userId) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = createOrderSchema.safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order payload", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const order = await createPaymentOrder({
      packageId: parsed.data.packageId,
      userId: auth.context.userId,
      paymentMethod: parsed.data.paymentMethod
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Create order failed" },
      { status: 400 }
    );
  }
}
