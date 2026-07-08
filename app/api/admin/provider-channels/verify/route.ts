import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminEditPassword } from "@/lib/generation-channels";
import { requireAdmin } from "@/lib/authz";

const verifySchema = z.object({
  password: z.string().min(1)
});

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const parsed = verifySchema.safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "INVALID_PAYLOAD" }, { status: 400 });
  }

  const ok = await verifyAdminEditPassword(auth.context, parsed.data.password);

  return NextResponse.json({ ok }, { status: ok ? 200 : 403 });
}

export const dynamic = "force-dynamic";
export const revalidate = 0;
