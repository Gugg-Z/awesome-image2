import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { createPromptSubmission, listPromptCategories, listSubmissions } from "@/lib/prompt-service";
import { parseTags, promptSubmissionSchema } from "@/lib/prompt-validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") as "PENDING" | "APPROVED" | "REJECTED" | null;
  const submissions = await listSubmissions(status ?? undefined);

  return NextResponse.json({ submissions });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let imageFile: Awaited<ReturnType<typeof imageFromFormData>> = undefined;
  let raw: unknown;

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    raw = await payloadFromFormData(formData);
    try {
      imageFile = await imageFromFormData(formData);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid image upload" },
        { status: 400 }
      );
    }
  } else {
    raw = await request.json();
  }

  const parsed = promptSubmissionSchema.safeParse(raw);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission", issues: parsed.error.flatten() }, { status: 400 });
  }

  const categories = (await listPromptCategories()).filter((category) => category !== "全部");

  if (!categories.includes(parsed.data.category)) {
    return NextResponse.json(
      { error: "Invalid submission category", categories },
      { status: 400 }
    );
  }

  const submission = await createPromptSubmission({
    ...parsed.data,
    userId: auth.context.userId,
    sampleImage: imageFile
  });

  return NextResponse.json({ submission }, { status: 201 });
}

async function payloadFromFormData(formData: FormData) {
  return {
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    positivePrompt: String(formData.get("positivePrompt") ?? ""),
    negativePrompt: String(formData.get("negativePrompt") ?? ""),
    category: String(formData.get("category") ?? ""),
    tags: parseTags(formData.get("tags")),
    model: String(formData.get("model") ?? ""),
    ratio: String(formData.get("ratio") ?? "")
  };
}

async function imageFromFormData(formData: FormData) {
  const file = formData.get("image");

  if (!(file instanceof File) || file.size <= 0) return undefined;

  if (!file.type.startsWith("image/")) {
    throw new Error("Only image uploads are supported");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image upload is too large");
  }

  return {
    buffer: Buffer.from(await file.arrayBuffer()),
    mimeType: file.type,
    originalName: file.name
  };
}
