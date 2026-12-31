"use client";

import {
  Heading1,
  Heading2,
  Heading3,
  Type,
  List,
  ListOrdered,
  Quote,
  Code2,
  Link as LinkIcon,
  Image as ImageIcon,
  Minus,
  FileText,
} from "lucide-react";

export type SlashItem = {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  keywords: string[];
};

export const SLASH_ITEMS: SlashItem[] = [
  { id: "h1", label: "Heading 1", description: "Big section heading", icon: <Heading1 size={14} />, keywords: ["heading", "title", "h1"] },
  { id: "h2", label: "Heading 2", description: "Medium section heading", icon: <Heading2 size={14} />, keywords: ["heading", "subtitle", "h2"] },
  { id: "h3", label: "Heading 3", description: "Small section heading", icon: <Heading3 size={14} />, keywords: ["heading", "subheading", "h3"] },
  { id: "text", label: "Plain text", description: "Regular paragraph", icon: <Type size={14} />, keywords: ["paragraph", "text", "plain"] },
  { id: "ul", label: "Bullet list", description: "Unordered list", icon: <List size={14} />, keywords: ["list", "bullet", "unordered"] },
  { id: "ol", label: "Numbered list", description: "Ordered list", icon: <ListOrdered size={14} />, keywords: ["list", "numbered", "ordered"] },
  { id: "quote", label: "Quote", description: "Block quote", icon: <Quote size={14} />, keywords: ["quote", "blockquote"] },
  { id: "code", label: "Code block", description: "Code with syntax highlighting", icon: <Code2 size={14} />, keywords: ["code", "codeblock", "snippet"] },
  { id: "mermaid", label: "Mermaid diagram", description: "Insert a Mermaid code block", icon: <FileText size={14} />, keywords: ["mermaid", "diagram", "chart"] },
  { id: "divider", label: "Divider", description: "Horizontal rule", icon: <Minus size={14} />, keywords: ["divider", "hr", "rule", "separator"] },
  { id: "link", label: "Link", description: "Open link picker", icon: <LinkIcon size={14} />, keywords: ["link", "url", "href"] },
  { id: "image", label: "Image", description: "Insert image from URL", icon: <ImageIcon size={14} />, keywords: ["image", "picture", "photo", "img"] },
];

export function filterSlashItems(query: string): SlashItem[] {
  const q = query.toLowerCase().trim();
  if (!q) return SLASH_ITEMS;
  return SLASH_ITEMS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.keywords.some((keyword) => keyword.includes(q))
  );
}

export type LinkMatchItem = {
  id: string;
  title: string;
};
