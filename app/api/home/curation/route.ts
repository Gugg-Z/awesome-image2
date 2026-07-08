import { NextResponse } from "next/server";
import { listHomeCuratedPrompts } from "@/lib/prompt-service";

export async function GET() {
  const curation = await listHomeCuratedPrompts();

  return NextResponse.json(curation);
}
