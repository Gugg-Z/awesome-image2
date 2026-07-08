import { storage } from "@/lib/storage";
import type { PromptItem } from "@/lib/mock-data";
import {
  type GenerationChannel,
  type GenerationProviderName,
  generationProviderMeta,
  getEnabledGenerationChannels,
  providerFromModel
} from "@/lib/generation-channels";

export type ImageGenerationProviderInput = {
  prompt: PromptItem;
  promptText?: string;
  size?: string;
  provider?: GenerationProviderName;
  channelId?: string;
};

export type ImageGenerationProviderResult = {
  provider: "image2" | "banana" | "openai";
  model: string;
  requestId?: string;
  imageUrl: string;
  asset?: {
    provider: "LOCAL";
    objectKey: string;
    publicUrl: string;
    mimeType: string;
    sizeBytes: number;
    checksum: string;
  };
  payload: Record<string, unknown>;
  timing?: Record<string, unknown>;
  channelMessages?: string[];
};

type OpenAIImageResponse = {
  id?: string;
  data?: Array<{
    b64_json?: string;
    url?: string;
  }>;
};

type ParsedImageApiResult = {
  requestId?: string;
  imageUrl?: string;
  b64Json?: string;
  mimeType?: string;
};

type GeminiInlineImageResult = {
  requestId?: string;
  b64Json?: string;
  mimeType?: string;
  text?: string;
};

export async function generatePromptImage(
  input: ImageGenerationProviderInput
): Promise<ImageGenerationProviderResult> {
  const requestedProvider = input.provider ?? providerFromModel(input.prompt.model);
  const channels = await getEnabledGenerationChannels(requestedProvider);

  if (channels.length) {
    return await generateWithImageApiChannels(input, requestedProvider, orderChannels(channels, input.channelId));
  }

  if (requestedProvider === "image2" && process.env.OPENAI_API_KEY) {
    return await generateWithOpenAI(input.prompt, input);
  }

  throw new Error(`${generationProviderMeta[requestedProvider].label}通道暂不可用，请稍后重试。`);
}

async function generateWithImageApiChannels(
  input: ImageGenerationProviderInput,
  provider: GenerationProviderName,
  channels: GenerationChannel[]
): Promise<ImageGenerationProviderResult> {
  const channelMessages: string[] = [];

  for (let index = 0; index < channels.length; index += 1) {
    const channel = channels[index];

    try {
      const result = await generateWithImageApi(input.prompt, input, provider, channel);
      return {
        ...result,
        channelMessages
      };
    } catch (error) {
      console.warn("Image generation channel failed", {
        provider,
        channelId: channel.id,
        channelLabel: channel.label,
        error: error instanceof Error ? error.message : error
      });

      const nextChannel = channels[index + 1];
      if (nextChannel) {
        channelMessages.push(`${channel.label || `通道 ${index + 1}`}繁忙，已自动切换到${nextChannel.label || `通道 ${index + 2}`}继续生成。`);
      }
    }
  }

  throw new Error(`${generationProviderMeta[provider].label}通道繁忙，请稍后重试。`);
}

async function generateWithImageApi(
  prompt: PromptItem,
  input: ImageGenerationProviderInput,
  provider: GenerationProviderName,
  channel: GenerationChannel
): Promise<ImageGenerationProviderResult> {
  const model = channel.model ?? process.env.OPENAI_IMAGE_MODEL ?? prompt.model ?? generationProviderMeta[provider].defaultModel;

  if (provider === "banana" && isGeminiImageModel(model)) {
    return await generateWithGeminiImageApi(prompt, input, provider, channel, model);
  }

  const endpoint = imageApiEndpoint(channel.baseUrl);
  const requestStartedAt = new Date();
  const startedMs = Date.now();
  const payload = {
    provider,
    channelId: channel.id,
    channelLabel: channel.label,
    model,
    prompt: buildPromptText(prompt, input.promptText),
    negativePrompt: prompt.negativePrompt || undefined,
    ratio: prompt.ratio,
    size: input.size ?? sizeForRatio(prompt.ratio),
    quality: "standard",
    speed: "fast",
    n: 1
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${channel.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(imageRequestTimeoutMs())
  });

  const responseMs = Date.now();
  const responseText = await response.text();
  const bodyReadMs = Date.now();
  const contentType = response.headers.get("content-type") ?? "";

  if (!response.ok) {
    throw new Error(`Image API generation failed: ${response.status} ${responseText}`);
  }

  if (!contentType.includes("application/json") && looksLikeHtml(responseText)) {
    throw new Error("Image API returned HTML instead of JSON. Please set IMAGE_BASE_URL to the image generation API endpoint, not the website homepage.");
  }

  const data = parseJsonResponse(responseText);
  const parsed = parseImageApiResult(data);
  const parsedMs = Date.now();
  const timing = {
    endpoint,
    provider,
    channelId: channel.id,
    channelLabel: channel.label,
    requestStartedAt: requestStartedAt.toISOString(),
    responseReceivedAt: new Date(responseMs).toISOString(),
    bodyReadAt: new Date(bodyReadMs).toISOString(),
    parsedAt: new Date(parsedMs).toISOString(),
    fetchMs: responseMs - startedMs,
    bodyReadMs: bodyReadMs - responseMs,
    parseMs: parsedMs - bodyReadMs,
    totalProviderMs: parsedMs - startedMs,
    responseStatus: response.status,
    responseBytes: responseText.length
  };

  console.info("Image API timing", timing);

  if (parsed.b64Json) {
    const assetStartedMs = Date.now();
    const buffer = Buffer.from(parsed.b64Json, "base64");
    const mimeType = parsed.mimeType ?? "image/png";
    const extension = extensionForMimeType(mimeType);
    const asset = await storage.put({
      buffer,
      mimeType,
      extension,
      folder: "generated"
    });

    return {
      provider,
      model,
      requestId: parsed.requestId,
      imageUrl: asset.publicUrl,
      asset,
      payload,
      timing: {
        ...timing,
        assetStoreMs: Date.now() - assetStartedMs
      }
    };
  }

  if (parsed.imageUrl) {
    const remoteAsset = await storeRemoteImage(parsed.imageUrl);

    if (remoteAsset) {
      return {
        provider,
        model,
        requestId: parsed.requestId,
        imageUrl: remoteAsset.publicUrl,
        asset: remoteAsset,
        payload,
        timing
      };
    }

    return {
      provider,
      model,
      requestId: parsed.requestId,
      imageUrl: parsed.imageUrl,
      payload,
      timing
    };
  }

  throw new Error("Image API generation returned no image");
}

async function generateWithGeminiImageApi(
  prompt: PromptItem,
  input: ImageGenerationProviderInput,
  provider: GenerationProviderName,
  channel: GenerationChannel,
  model: string
): Promise<ImageGenerationProviderResult> {
  const endpoint = geminiApiEndpoint(channel.baseUrl, model);
  const requestStartedAt = new Date();
  const startedMs = Date.now();
  const promptText = buildPromptText(prompt, input.promptText);
  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: promptText }]
      }
    ],
    generationConfig: buildGeminiGenerationConfig(prompt.ratio, input.size, model)
  };
  const payload = {
    provider,
    channelId: channel.id,
    channelLabel: channel.label,
    model,
    prompt: promptText,
    negativePrompt: prompt.negativePrompt || undefined,
    ratio: prompt.ratio,
    size: input.size ?? sizeForRatio(prompt.ratio),
    apiStyle: "gemini-generateContent",
    generationConfig: body.generationConfig
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "x-goog-api-key": channel.apiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(imageRequestTimeoutMs())
  });

  const responseMs = Date.now();
  const responseText = await response.text();
  const bodyReadMs = Date.now();

  if (!response.ok) {
    throw new Error(`Gemini image generation failed: ${response.status} ${responseText}`);
  }

  const data = parseJsonResponse(responseText);
  const parsed = parseGeminiImageResult(data);
  const parsedMs = Date.now();
  const timing = {
    endpoint,
    provider,
    channelId: channel.id,
    channelLabel: channel.label,
    requestStartedAt: requestStartedAt.toISOString(),
    responseReceivedAt: new Date(responseMs).toISOString(),
    bodyReadAt: new Date(bodyReadMs).toISOString(),
    parsedAt: new Date(parsedMs).toISOString(),
    fetchMs: responseMs - startedMs,
    bodyReadMs: bodyReadMs - responseMs,
    parseMs: parsedMs - bodyReadMs,
    totalProviderMs: parsedMs - startedMs,
    responseStatus: response.status,
    responseBytes: responseText.length
  };

  console.info("Gemini image API timing", timing);

  if (!parsed.b64Json) {
    throw new Error(`Gemini image generation returned no image${parsed.text ? `: ${parsed.text.slice(0, 240)}` : ""}`);
  }

  const assetStartedMs = Date.now();
  const mimeType = parsed.mimeType ?? "image/png";
  const buffer = Buffer.from(parsed.b64Json, "base64");
  const asset = await storage.put({
    buffer,
    mimeType,
    extension: extensionForMimeType(mimeType),
    folder: "generated"
  });

  return {
    provider,
    model,
    requestId: parsed.requestId,
    imageUrl: asset.publicUrl,
    asset,
    payload,
    timing: {
      ...timing,
      assetStoreMs: Date.now() - assetStartedMs
    }
  };
}

async function storeRemoteImage(imageUrl: string) {
  if (!/^https?:\/\//i.test(imageUrl)) return null;

  try {
    const startedMs = Date.now();
    const response = await fetch(imageUrl, {
      signal: AbortSignal.timeout(imageRequestTimeoutMs())
    });

    if (!response.ok) {
      console.warn("Generated image download failed", {
        imageUrl,
        status: response.status
      });
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "image/png";
    const buffer = Buffer.from(await response.arrayBuffer());
    const asset = await storage.put({
      buffer,
      mimeType: contentType,
      extension: extensionForMimeType(contentType),
      folder: "generated"
    });

    console.info("Generated image stored locally", {
      imageUrl,
      objectKey: asset.objectKey,
      elapsedMs: Date.now() - startedMs
    });

    return asset;
  } catch (error) {
    console.warn("Generated image download failed", error);
    return null;
  }
}

async function generateWithOpenAI(prompt: PromptItem, input: ImageGenerationProviderInput): Promise<ImageGenerationProviderResult> {
  const model = process.env.OPENAI_IMAGE_MODEL ?? prompt.model ?? "gpt-image-2";
  const payload = {
    model,
    prompt: buildPromptText(prompt, input.promptText),
    size: input.size ?? sizeForRatio(prompt.ratio)
  };

  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`OpenAI image generation failed: ${response.status} ${message}`);
  }

  const data = (await response.json()) as OpenAIImageResponse;
  const firstImage = data.data?.[0];

  if (firstImage?.b64_json) {
    const buffer = Buffer.from(firstImage.b64_json, "base64");
    const asset = await storage.put({
      buffer,
      mimeType: "image/png",
      extension: ".png",
      folder: "generated"
    });

    return {
      provider: "openai",
      model,
      requestId: data.id,
      imageUrl: asset.publicUrl,
      asset,
      payload
    };
  }

  if (firstImage?.url) {
    return {
      provider: "openai",
      model,
      requestId: data.id,
      imageUrl: firstImage.url,
      payload
    };
  }

  throw new Error("OpenAI image generation returned no image");
}

function imageApiEndpoint(baseUrl: string) {
  const normalized = baseUrl.trim().replace(/\/+$/, "");

  if (!normalized) {
    throw new Error("IMAGE_BASE_URL is empty");
  }

  if (/\/images\/generations$/i.test(normalized)) return normalized;
  if (/\/v1$/i.test(normalized)) return `${normalized}/images/generations`;
  if (!/\/v\d+(\/|$)/i.test(new URL(normalized).pathname)) return `${normalized}/v1/images/generations`;

  return normalized;
}

function geminiApiEndpoint(baseUrl: string, model: string) {
  const normalized = baseUrl.trim().replace(/\/+$/, "");

  if (!normalized) {
    throw new Error("GEMINI_BASE_URL is empty");
  }

  if (/:generateContent$/i.test(normalized)) return normalized;
  if (/\/models$/i.test(normalized)) return `${normalized}/${encodeURIComponent(model)}:generateContent`;
  if (/\/v1beta$/i.test(normalized)) return `${normalized}/models/${encodeURIComponent(model)}:generateContent`;

  return `${normalized}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
}

function imageRequestTimeoutMs() {
  const value = Number(process.env.IMAGE_REQUEST_TIMEOUT_MS);
  return Number.isFinite(value) && value > 0 ? value : 300_000;
}

function orderChannels(channels: GenerationChannel[], channelId?: string) {
  if (!channelId) return channels;

  return [...channels].sort((a, b) => {
    if (a.id === channelId) return -1;
    if (b.id === channelId) return 1;
    return a.sortOrder - b.sortOrder;
  });
}

function parseJsonResponse(responseText: string): unknown {
  try {
    return JSON.parse(responseText);
  } catch {
    throw new Error(`Image API returned invalid JSON: ${responseText.slice(0, 160)}`);
  }
}

function looksLikeHtml(responseText: string) {
  const trimmed = responseText.trimStart().toLowerCase();
  return trimmed.startsWith("<!doctype html") || trimmed.startsWith("<html");
}

function parseImageApiResult(data: unknown): ParsedImageApiResult {
  if (!isRecord(data)) return {};

  const firstDataItem = Array.isArray(data.data) ? data.data[0] : data.data;
  const firstImageItem = Array.isArray(data.images) ? data.images[0] : data.images;
  const firstOutputItem = Array.isArray(data.output) ? data.output[0] : data.output;
  const candidates = [data, firstDataItem, firstImageItem, firstOutputItem, data.result, data.image].filter(isRecord);
  const stringCandidates = [firstDataItem, firstImageItem, firstOutputItem, data.url, data.imageUrl, data.outputUrl, data.resultUrl].filter(
    (item): item is string => typeof item === "string"
  );

  for (const candidate of candidates) {
    const imageUrl = stringValue(candidate.url) ?? stringValue(candidate.imageUrl) ?? stringValue(candidate.outputUrl) ?? stringValue(candidate.resultUrl);
    const b64Json = stringValue(candidate.b64_json) ?? stringValue(candidate.b64Json) ?? stringValue(candidate.base64) ?? dataUrlToBase64(imageUrl);

    if (imageUrl && !imageUrl.startsWith("data:")) {
      return {
        requestId: stringValue(data.id) ?? stringValue(data.requestId) ?? stringValue(candidate.id),
        imageUrl,
        mimeType: stringValue(candidate.mimeType)
      };
    }

    if (b64Json) {
      return {
        requestId: stringValue(data.id) ?? stringValue(data.requestId) ?? stringValue(candidate.id),
        b64Json,
        mimeType: stringValue(candidate.mimeType) ?? dataUrlMimeType(imageUrl)
      };
    }
  }

  for (const value of stringCandidates) {
    if (value.startsWith("data:")) {
      return {
        requestId: stringValue(data.id) ?? stringValue(data.requestId),
        b64Json: dataUrlToBase64(value),
        mimeType: dataUrlMimeType(value)
      };
    }

    return {
      requestId: stringValue(data.id) ?? stringValue(data.requestId),
      imageUrl: value
    };
  }

  return {};
}

function parseGeminiImageResult(data: unknown): GeminiInlineImageResult {
  if (!isRecord(data)) return {};

  const candidates = Array.isArray(data.candidates) ? data.candidates : [];
  const firstCandidate = candidates.find(isRecord);
  const candidateId = stringValue(firstCandidate?.citationMetadata) ?? stringValue(data.responseId) ?? stringValue(data.id);
  const content = isRecord(firstCandidate?.content) ? firstCandidate.content : undefined;
  const parts = Array.isArray(content?.parts) ? content.parts : [];
  const text = parts
    .filter(isRecord)
    .map((part) => stringValue(part.text))
    .filter((value): value is string => Boolean(value))
    .join("\n");

  for (const part of parts.filter(isRecord)) {
    const inline = isRecord(part.inlineData) ? part.inlineData : isRecord(part.inline_data) ? part.inline_data : undefined;
    const dataValue = stringValue(inline?.data);

    if (dataValue) {
      return {
        requestId: candidateId,
        b64Json: dataValue,
        mimeType: stringValue(inline?.mimeType) ?? stringValue(inline?.mime_type),
        text
      };
    }
  }

  return { requestId: candidateId, text };
}

function buildGeminiGenerationConfig(ratio: string, size: string | undefined, model: string) {
  const image: { aspectRatio: string; imageSize?: string } = {
    aspectRatio: aspectRatioForGemini(ratio, size)
  };

  const imageSize = geminiImageSize(size);
  if (imageSize && !model.toLowerCase().includes("2.5-flash-image")) {
    image.imageSize = imageSize;
  }

  return {
    responseModalities: ["IMAGE"],
    responseFormat: { image }
  };
}

function aspectRatioForGemini(ratio: string, size?: string) {
  const supported = new Set(["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"]);

  if (supported.has(ratio)) return ratio;

  const parsedSize = parseSize(size);
  if (parsedSize) {
    const divisor = gcd(parsedSize.width, parsedSize.height);
    const exact = `${parsedSize.width / divisor}:${parsedSize.height / divisor}`;
    if (supported.has(exact)) return exact;

    let best = "1:1";
    let bestDistance = Number.POSITIVE_INFINITY;
    const actual = parsedSize.width / parsedSize.height;
    for (const item of supported) {
      const [w, h] = item.split(":").map(Number);
      const distance = Math.abs(actual - w / h);
      if (distance < bestDistance) {
        best = item;
        bestDistance = distance;
      }
    }
    return best;
  }

  return "1:1";
}

function parseSize(size?: string) {
  const match = size?.match(/(\d+)\s*x\s*(\d+)/i);
  if (!match) return null;

  const width = Number(match[1]);
  const height = Number(match[2]);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;

  return { width, height };
}

function geminiImageSize(size?: string) {
  const parsed = parseSize(size);
  if (!parsed) return undefined;

  const longest = Math.max(parsed.width, parsed.height);
  if (longest >= 3840) return "4K";
  if (longest >= 2048) return "2K";
  if (longest >= 1024) return "1K";
  return undefined;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const next = x % y;
    x = y;
    y = next;
  }
  return x || 1;
}

function isGeminiImageModel(model: string) {
  return model.toLowerCase().startsWith("gemini-");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function dataUrlToBase64(value?: string) {
  if (!value?.startsWith("data:")) return undefined;
  return value.split(",", 2)[1];
}

function dataUrlMimeType(value?: string) {
  if (!value?.startsWith("data:")) return undefined;
  const match = value.match(/^data:([^;,]+)/);
  return match?.[1];
}

function extensionForMimeType(mimeType: string) {
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/webp") return ".webp";
  return ".png";
}

function buildPromptText(prompt: PromptItem, promptText?: string) {
  if (promptText?.trim()) return promptText.trim();
  if (!prompt.negativePrompt) return prompt.prompt;
  return `${prompt.prompt}\n\nNegative prompt: ${prompt.negativePrompt}`;
}

function sizeForRatio(ratio: string) {
  if (ratio === "16:9") return "1536x864";
  if (ratio === "9:16") return "864x1536";
  if (ratio === "4:5") return "1024x1280";
  if (ratio === "3:4") return "960x1280";
  if (ratio === "2:3") return "1024x1536";
  if (ratio === "1:1") return "1024x1024";
  return "1024x1024";
}
