import { NextResponse } from "next/server";
import { listRechargePackages } from "@/lib/recharge-service";

export async function GET() {
  const packages = await listRechargePackages();

  return NextResponse.json({ packages });
}
