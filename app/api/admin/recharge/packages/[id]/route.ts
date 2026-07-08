import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { updateRechargePackage } from "@/lib/recharge-service";
import { rechargePackageSchema } from "@/lib/recharge-validation";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const parsed = rechargePackageSchema.partial().safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid package payload", issues: parsed.error.flatten() }, { status: 400 });
  }

  const { id } = await params;

  try {
    const rechargePackage = await updateRechargePackage(id, parsed.data);
    return NextResponse.json({ package: rechargePackage });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Update package failed" },
      { status: 400 }
    );
  }
}
