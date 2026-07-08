import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/authz";
import { listFavoritePrompts } from "@/lib/prompt-service";

export async function GET() {
  const auth = await requireSignedInUser();
  if (!auth.ok) return auth.response;

  const prompts = await listFavoritePrompts(auth.context.userId);

  return NextResponse.json({ prompts });
}
