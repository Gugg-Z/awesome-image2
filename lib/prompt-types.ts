export type PromptItem = {
  id: string;
  title: string;
  category: string;
  tags: string[];
  image: string;
  height: number;
  prompt: string;
  negativePrompt: string;
  model: string;
  ratio: string;
  cost: number;
  author: string;
  uses: number;
  likes: number;
  status: "published" | "pending" | "rejected";
  aspectRatio?: number;
  displayMode?: "cover" | "contain" | "long" | "grid" | "poster";
};
