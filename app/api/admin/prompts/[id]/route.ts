import { NextResponse } from "next/server";
import { z } from "zod";
import { updateAdminPrompt } from "@/lib/admin-service";
import { requireAdmin } from "@/lib/authz";

const updatePromptSchema = z.object({
  publishStatus: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  heroPinned: z.boolean().optional(),
  featured: z.boolean().optional()
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const parsed = updatePromptSchema.safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid prompt update payload", issues: parsed.error.flatten() }, { status: 400 });
  }

  const { id } = await params;

  try {
    const prompt = await updateAdminPrompt({ id, ...parsed.data });
    return NextResponse.json({ prompt });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Prompt update failed" },
      { status: 500 }
    );
  }
}
