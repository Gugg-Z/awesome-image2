import { NextResponse } from "next/server";
import { z } from "zod";
import {
  InvalidAdminPasswordError,
  getMaskedGenerationChannelGroups,
  saveGenerationChannelGroups
} from "@/lib/generation-channels";
import { requireAdmin } from "@/lib/authz";

const channelSchema = z.object({
  id: z.string().optional(),
  label: z.string().optional(),
  baseUrl: z.string().min(1),
  apiKey: z.string().optional(),
  model: z.string().optional(),
  enabled: z.boolean().optional(),
  sortOrder: z.number().optional()
});

const channelsSchema = z.object({
  password: z.string().min(1),
  providers: z.object({
    image2: z.array(channelSchema).default([]),
    banana: z.array(channelSchema).default([])
  })
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const providers = await getMaskedGenerationChannelGroups();

  return NextResponse.json({ providers });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const parsed = channelsSchema.safeParse(await request.json().catch(() => ({})));

  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_PAYLOAD", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const providers = await saveGenerationChannelGroups({
      password: parsed.data.password,
      context: auth.context,
      providers: parsed.data.providers
    });

    return NextResponse.json({ providers });
  } catch (error) {
    if (error instanceof InvalidAdminPasswordError) {
      return NextResponse.json({ error: "INVALID_PASSWORD" }, { status: 403 });
    }

    if (error instanceof Error && error.message === "CHANNEL_BASE_URL_AND_KEY_REQUIRED") {
      return NextResponse.json({ error: "CHANNEL_BASE_URL_AND_KEY_REQUIRED" }, { status: 400 });
    }

    return NextResponse.json({ error: "SAVE_FAILED" }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
export const revalidate = 0;
