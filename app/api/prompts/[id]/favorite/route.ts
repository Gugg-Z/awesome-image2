import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/authz";
import { togglePromptFavorite } from "@/lib/prompt-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireSignedInUser();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await safeJson(request);
  let result;

  try {
    result = await togglePromptFavorite({
      idOrSlug: id,
      userId: auth.context.userId,
      favorited: typeof body?.favorited === "boolean" ? body.favorited : undefined
    });
  } catch {
    return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  }

  return NextResponse.json(result);
}

async function safeJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
