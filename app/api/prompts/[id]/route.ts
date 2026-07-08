import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/authz";
import { getPromptById } from "@/lib/prompt-service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const auth = await getAuthContext();
  const prompt = await getPromptById(id, auth.userId);

  if (!prompt) {
    return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  }

  return NextResponse.json({ prompt });
}
