"use client";

import { useMemo, createElement, Fragment, useState, useCallback, type ReactNode } from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { getLowlight } from "@/lib/highlight";

type CodeBlockProps = {
  language?: string;
  code: string;
  className?: string;
};

const LOWLIGHT = getLowlight();

function normalizeLanguage(lang: string | undefined): string | null {
  if (!lang) return null;
  const lower = lang.toLowerCase().trim();
  if (!lower || lower === "text" || lower === "plain" || lower === "txt") return null;
  if (LOWLIGHT.registered(lower)) return lower;
  return null;
}

function prettyLanguage(lang: string): string {
  const map: Record<string, string> = {
    js: "JavaScript",
    javascript: "JavaScript",
    ts: "TypeScript",
    typescript: "TypeScript",
    py: "Python",
    python: "Python",
    bash: "Bash",
    sh: "Shell",
    shell: "Shell",
    zsh: "Zsh",
    css: "CSS",
    cpp: "C++",
    "c++": "C++",
    c: "C",
    h: "C++",
    java: "Java",
    go: "Go",
    golang: "Go",
    rust: "Rust",
    rs: "Rust",
    json: "JSON",
    sql: "SQL",
    yaml: "YAML",
    yml: "YAML",
    xml: "HTML",
    html: "HTML",
    markdown: "Markdown",
    md: "Markdown",
  };
  return map[lang.toLowerCase()] ?? lang.toUpperCase();
}

type HastNode = {
  type: "root" | "element" | "text";
  tagName?: string;
  properties?: { className?: string[] } & Record<string, unknown>;
  children?: HastNode[];
  value?: string;
};

function renderHast(node: HastNode, keyPrefix = ""): ReactNode {
  if (!node) return null;
  if (node.type === "text") return node.value ?? "";
  if (node.type === "element" && node.tagName) {
    const className = (node.properties?.className ?? []).join(" ");
    const props: Record<string, unknown> = {};
    if (className) props.className = className;
    const childNodes = (node.children ?? []).map((child, i) =>
      renderHast(child, `${keyPrefix}-${i}`)
    );
    return createElement(node.tagName, props, ...childNodes);
  }
  if (node.type === "root") {
    return (node.children ?? []).map((child, i) => (
      <Fragment key={`${keyPrefix}-${i}`}>{renderHast(child, `${keyPrefix}-${i}`)}</Fragment>
    ));
  }
  return null;
}

export function CodeBlock({ language, code, className }: CodeBlockProps) {
  const normalized = normalizeLanguage(language);
  const text = (code ?? "").replace(/\n$/, "");
  const tree = useMemo(() => {
    if (!normalized) {
      const fallback: HastNode = { type: "text", value: text };
      return { type: "root" as const, children: [fallback] };
    }
    try {
      return LOWLIGHT.highlight(normalized, text) as unknown as HastNode;
    } catch {
      const fallback: HastNode = { type: "text", value: text };
      return { type: "root" as const, children: [fallback] };
    }
  }, [normalized, text]);

  return (
    <CodeBlockShell
      languageLabel={normalized ? prettyLanguage(normalized) : "Text"}
      languageClass={normalized ?? "text"}
      code={text}
      className={className}
    >
      <code className={`hljs language-${normalized ?? "text"}`}>
        {renderHast(tree, "r")}
      </code>
    </CodeBlockShell>
  );
}

function CodeBlockShell({
  languageLabel,
  languageClass,
  code,
  className,
  children,
}: {
  languageLabel: string;
  languageClass: string;
  code: string;
  className?: string;
  children: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Code copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy code");
    }
  }, [code]);

  return (
    <div className={`code-block-shell relative my-4 group/codeblock rounded-xl overflow-hidden border border-[var(--code-border)] ${className ?? ""}`}>
      <div className="flex items-center justify-between px-4 py-1.5 bg-[var(--code-header-bg)] border-b border-[var(--code-border)] text-[11px] uppercase tracking-wider text-[var(--code-muted)] font-semibold transition-colors select-none">
        <div className="flex items-center gap-2">
          <span>{languageLabel}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium text-muted hover:text-text hover:bg-surface-hover/80 active:scale-95 transition-all normal-case tracking-normal cursor-pointer"
          title="Copy code"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-500" strokeWidth={2.5} />
              <span className="text-emerald-500 font-semibold text-[10px]">Copied!</span>
            </>
          ) : (
            <>
              <Copy size={12} className="opacity-70" />
              <span className="text-[10px]">Copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className="hljs-pre !mt-0 !rounded-t-none !border-0"
        data-language={languageClass}
      >
        {children}
      </pre>
    </div>
  );
}
