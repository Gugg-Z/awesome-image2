import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { createRechargePackage, listRechargePackages } from "@/lib/recharge-service";
import { rechargePackageSchema } from "@/lib/recharge-validation";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const packages = await listRechargePackages({ includeInactive: true });

  return NextResponse.json({ packages });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const parsed = rechargePackageSchema.safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid package payload", issues: parsed.error.flatten() }, { status: 400 });
  }

  const rechargePackage = await createRechargePackage(parsed.data);

  return NextResponse.json({ package: rechargePackage }, { status: 201 });
}
