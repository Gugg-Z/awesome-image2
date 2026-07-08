"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ImagePlus, Info, Loader2, Send, Tag } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";

const fallbackCategories = [
  "商品与电商",
  "摄影与写实",
  "人物与角色",
  "海报与排版",
  "插画与艺术",
  "品牌与标志",
  "图表与信息可视化",
  "场景与叙事",
  "建筑与空间",
  "文档与出版物",
  "UI 与界面",
  "历史与古风题材",
  "其他应用场景",
  "世界杯"
];

export default function SubmitPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [categories, setCategories] = useState(fallbackCategories);
  const [selectedCategory, setSelectedCategory] = useState(fallbackCategories[0]);
  const [successOpen, setSuccessOpen] = useState(false);
  const submittingRef = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
    };
  }, [previewUrl]);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/prompts?limit=1", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const nextCategories = Array.isArray(data?.categories)
          ? data.categories.filter((item: unknown) => typeof item === "string" && item !== "全部")
          : [];

        if (!cancelled && nextCategories.length) {
          setCategories(nextCategories);
          setSelectedCategory((current) => (nextCategories.includes(current) ? current : nextCategories[0]));
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || successOpen) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const imageFile = imageInputRef.current?.files?.[0];
    if (imageFile) formData.set("image", imageFile);
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error("Submission failed");
      }

      form.reset();
      if (imageInputRef.current) imageInputRef.current.value = "";
      setPreviewUrl("");
      setSelectedCategory(categories[0] ?? fallbackCategories[0]);
      setSuccessOpen(true);
      redirectTimerRef.current = window.setTimeout(() => {
        router.push("/");
      }, 1800);
    } catch {
      toast.error("投稿提交失败，请检查必填内容后重试");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const selectImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];

    if (!file) {
      setPreviewUrl("");
      return;
    }

    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
  };

  return (
    <div className="min-h-screen bg-mist">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[380px_1fr]">
        <section className="h-fit rounded-xl border border-line bg-white p-5 shadow-sm">
          <label className="group block cursor-pointer">
            <input ref={imageInputRef} name="image" type="file" accept="image/*" onChange={selectImage} className="sr-only" />
            <div className="grid aspect-[4/5] place-items-center overflow-hidden rounded-xl border border-dashed border-brand-100 bg-brand-50 text-center transition group-hover:border-brand-300">
              {previewUrl ? (
                <img src={previewUrl} alt="投稿示例图预览" className="h-full w-full object-cover" />
              ) : (
                <div className="px-6">
                  <ImagePlus className="mx-auto text-brand-600" size={42} />
                  <p className="mt-3 text-sm font-semibold text-ink">上传示例图</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">支持 JPG、PNG、WebP、GIF，审核通过后作为模板主图展示。</p>
                </div>
              )}
            </div>
          </label>
          <div className="mt-4 rounded-lg bg-mist p-3 text-sm leading-6 text-slate-600">
            投稿会先进入审核。通过后自动获得基础奖励，后续其他用户生成同款时你还会获得分成积分。
          </div>
        </section>

        <form onSubmit={submit} className="rounded-xl border border-line bg-white p-5 shadow-sm">
          <div className="mb-5">
            <p className="text-sm text-slate-500">用户投稿</p>
            <h1 className="text-2xl font-semibold text-ink">提交一个可生成同款的 Prompt</h1>
          </div>
          <div className="grid gap-4">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-ink">标题</span>
              <input
                name="title"
                required
                minLength={2}
                className="h-11 rounded-lg border border-line px-3 outline-none focus:border-brand-500"
                placeholder="例如：极简香水产品海报"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-ink">正向 Prompt</span>
              <textarea
                name="positivePrompt"
                required
                minLength={10}
                className="min-h-32 rounded-lg border border-line p-3 leading-6 outline-none focus:border-brand-500"
                placeholder="描述画面主体、光线、镜头、材质、风格..."
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-ink">负向 Prompt</span>
              <textarea
                name="negativePrompt"
                className="min-h-24 rounded-lg border border-line p-3 leading-6 outline-none focus:border-brand-500"
                placeholder="低质量、模糊、畸形、文字水印..."
              />
            </label>
            <div className="grid gap-4 md:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-medium text-ink">分类</span>
                <select
                  name="category"
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                  className="h-11 rounded-lg border border-line px-3 outline-none focus:border-brand-500"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-ink">模型</span>
                <select name="model" className="h-11 rounded-lg border border-line px-3 outline-none focus:border-brand-500">
                  <option>gpt-image-2</option>
                  <option>gpt-image-1</option>
                  <option>其他模型</option>
                </select>
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-ink">比例</span>
                <select name="ratio" className="h-11 rounded-lg border border-line px-3 outline-none focus:border-brand-500">
                  <option>auto</option>
                  <option>4:5</option>
                  <option>1:1</option>
                  <option>16:9</option>
                  <option>9:16</option>
                </select>
              </label>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-ink">风格标签</span>
              <div className="flex h-11 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-brand-500">
                <Tag size={16} className="text-slate-400" />
                <input name="tags" className="w-full outline-none" placeholder="电影感, 产品, 柔光" />
              </div>
            </label>
          </div>

          <div className="mt-5 flex items-start gap-2 rounded-lg bg-brand-50 p-3 text-sm leading-6 text-brand-700">
            <Info size={18} className="mt-0.5 shrink-0" />
            审核通过后奖励 30 积分。其他用户使用该 Prompt 生成同款时，将按后台配置比例返还作者积分。
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link href="/" className="inline-flex h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-medium text-slate-600 hover:bg-mist">
              返回首页
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || successOpen}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
              {isSubmitting ? "提交中" : "提交审核"}
            </button>
          </div>
        </form>
      </main>
      <SuccessDialog open={successOpen} onGoHome={() => router.push("/")} />
    </div>
  );
}

function SuccessDialog({ open, onGoHome }: { open: boolean; onGoHome: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[10000] grid place-items-center bg-ink/20 px-5 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 360, damping: 26 }}
            className="w-full max-w-sm rounded-[28px] border border-line bg-white p-7 text-center shadow-premium"
          >
            <motion.div
              initial={{ scale: 0.7, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.08 }}
              className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-success-500"
            >
              <CheckCircle2 size={34} />
            </motion.div>
            <h2 className="mt-5 text-2xl font-black text-ink">投稿提交成功</h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Prompt 已进入待审核，审核通过后会奖励积分。页面即将返回首页。
            </p>
            <button
              type="button"
              onClick={onGoHome}
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full premium-gradient text-sm font-bold text-white shadow-premium"
            >
              立即回首页
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
