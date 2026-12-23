export type FileKind = "prompt" | "keywords" | "note" | "link" | "design";
export type FileItem = { id: string; kind: FileKind; name: string; size: number; keywords: number; favorite: boolean; updated: string; description: string; link?: string };
export const fileKinds: Record<FileKind, { one: string; many: string; help: string }> = {
  prompt: { one: "Instructions for the AI", many: "Instructions", help: "How your titles and descriptions are written" },
  keywords: { one: "Keyword list", many: "Keywords", help: "One keyword per line" },
  note: { one: "Note", many: "Notes", help: "What the AI should know about your shop" },
  link: { one: "Inspiration link", many: "Links", help: "An Etsy listing you like" },
  design: { one: "Design", many: "Designs", help: "" },
};
