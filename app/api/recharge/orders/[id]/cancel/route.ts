import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { cancelPaymentOrder } from "@/lib/recharge-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!auth.context.userId) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await params;

  try {
    const order = await cancelPaymentOrder({
      orderId: id,
      userId: auth.context.userId
    });

    return NextResponse.json({ order });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Cancel order failed" },
      { status: 400 }
    );
  }
}
