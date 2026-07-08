"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Copy, Heart, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { constrainedAspectRatio, exploreImageClass, getImageDisplayMeta } from "@/lib/image-display";
import type { PromptItem } from "@/lib/prompt-types";

export function PromptCard({
  prompt,
  onOpen
}: {
  prompt: PromptItem;
  onOpen?: (prompt: PromptItem) => void;
}) {
  const display = getImageDisplayMeta(prompt);
  const aspectRatio = constrainedAspectRatio(prompt);
  const [liked, setLiked] = useState(Boolean(prompt.favorited));
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    setLiked(Boolean(prompt.favorited));
  }, [prompt.favorited, prompt.id]);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(prompt.prompt);
      toast.success("Prompt 已复制");
    } catch {
      toast.success("已模拟复制 Prompt");
    }
  };

  const openPreview = () => {
    if (onOpen) onOpen(prompt);
  };

  const toggleFavorite = async () => {
    if (favoriteBusy) return;

    const nextLiked = !liked;
    setLiked(nextLiked);
    setFavoriteBusy(true);

    try {
      const response = await fetch(`/api/prompts/${encodeURIComponent(prompt.id)}/favorite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorited: nextLiked })
      });

      if (response.status === 401) {
        throw new Error("UNAUTHORIZED");
      }

      if (!response.ok) {
        throw new Error("Favorite failed");
      }

      const data = await response.json();
      setLiked(Boolean(data.favorited));
      toast.success(data.favorited ? "已加入收藏" : "已取消收藏");
    } catch (error) {
      setLiked(!nextLiked);
      toast.error(error instanceof Error && error.message === "UNAUTHORIZED" ? "请先登录后再收藏" : "收藏状态更新失败");
    } finally {
      setFavoriteBusy(false);
    }
  };

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 40 },
        visible: { opacity: 1, y: 0 }
      }}
      whileHover={{ y: -8, scale: 1.03, boxShadow: "0 28px 80px rgba(0,0,0,.14)" }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
      className="masonry-item group overflow-hidden rounded-[24px] border border-line bg-white shadow-soft"
    >
      <button type="button" onClick={openPreview} className="block w-full text-left" aria-label={`查看 ${prompt.title}`}>
        <div className="relative w-full overflow-hidden bg-slate-100" style={{ aspectRatio, maxHeight: 520 }}>
          <Image
            src={prompt.image}
            alt={prompt.title}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1280px) 25vw, 16vw"
            onLoad={() => setImageLoaded(true)}
            className={`image-blur-up ${exploreImageClass(prompt)} transition duration-500 group-hover:scale-105 ${
              imageLoaded ? "opacity-100 blur-0" : "opacity-0 blur-xl scale-[1.02]"
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/76 via-ink/10 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
          <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-brand-700 backdrop-blur">
            可生成同款
          </div>
          {display.badge && (
            <div className="absolute right-3 top-3 rounded-full bg-ink/82 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
              {display.badge}
            </div>
          )}
          {display.isComplex && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-100 to-transparent" />
          )}
          <div className="absolute inset-x-0 bottom-0 translate-y-4 p-4 text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <p className="line-clamp-2 text-sm font-black leading-5">{prompt.title}</p>
            <p className="mt-1 text-xs text-white/76">{prompt.category}</p>
          </div>
        </div>
      </button>
      <div className="space-y-3 p-4">
        <button
          type="button"
          onClick={openPreview}
          className="line-clamp-2 block min-h-10 text-left text-sm font-black leading-5 text-ink hover:text-brand-700"
        >
          {prompt.title}
        </button>
        <div className="flex flex-wrap gap-1.5">
          {prompt.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="rounded-full bg-mist px-2.5 py-1 text-xs font-medium text-slate-600">
              {tag}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          <button
            type="button"
            onClick={copyPrompt}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-white text-slate-500 transition hover:text-brand-700 hover:shadow-sm"
            aria-label="复制 Prompt"
            title="复制 Prompt"
          >
            <Copy size={16} />
          </button>
          <Link
            href={`/prompts/${prompt.id}`}
            className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full premium-gradient px-3 text-xs font-bold text-white shadow-sm"
            aria-label="生成同款"
            title="生成同款"
          >
            <WandSparkles size={15} />
            <span className="truncate">生成同款</span>
          </Link>
          <button
            type="button"
            onClick={toggleFavorite}
            disabled={favoriteBusy}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-white transition hover:shadow-sm ${
              liked ? "text-rose-500" : "text-slate-500 hover:text-rose-500"
            } disabled:cursor-not-allowed disabled:opacity-60`}
            aria-label="喜欢"
            title="喜欢"
          >
            <Heart size={16} fill={liked ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
