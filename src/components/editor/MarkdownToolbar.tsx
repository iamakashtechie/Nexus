import {
  Bold,
  Columns2,
  Heading2,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Strikethrough,
  Code,
} from "lucide-react";
import type { Format } from "@/lib/markdownFormat";

const tools = [
  ["heading", "Heading", Heading2],
  ["bold", "Bold", Bold, "B"],
  ["italic", "Italic", Italic, "I"],
  ["strike", "Strikethrough", Strikethrough],
  ["code", "Inline code", Code],
  ["link", "Insert link", Link2, "K"],
  ["bullet", "Bulleted list", List],
  ["numbered", "Numbered list", ListOrdered],
  ["task", "Checklist", ListChecks],
  ["quote", "Blockquote", Quote],
] as const;

type Props = {
  apply: (format: Format | "link") => void;
  preview: boolean;
  toggle: () => void;
  canPreview: boolean;
};

export function MarkdownToolbar({ apply, preview, toggle, canPreview }: Props) {
  return (
    <div className="nx-format" role="group" aria-label="Markdown formatting">
      <div className="nx-format-items">
        {tools.map(([action, label, Icon, key]) => (
          <button
            key={action}
            type="button"
            aria-label={label}
            title={key ? label + " (Ctrl/⌘+" + key + ")" : label}
            aria-keyshortcuts={key ? "Control+" + key + " Meta+" + key : undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => apply(action)}
          >
            <Icon size={17} />
          </button>
        ))}
      </div>
      <select
        className="nx-more-format"
        aria-label="More formatting"
        title="More formatting"
        value=""
        onChange={(e) => apply(e.target.value as Format | "link")}
      >
        <option value="" disabled>
          More
        </option>
        {!canPreview && (
          <optgroup label="Formatting">
            {tools.slice(5).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Text style">
          <option value="paragraph">Paragraph</option>
          {["h1", "heading", "h3", "h4", "h5", "h6"].map((value, i) => (
            <option key={value} value={value}>
              Heading {i + 1}
            </option>
          ))}
          <option value="indent">Indent</option>
          <option value="outdent">Outdent</option>
        </optgroup>
        <optgroup label="Insert">
          <option value="table">Table</option>
          <option value="fence">Code block</option>
          <option value="mermaid">Mermaid diagram</option>
          <option value="rule">Horizontal rule</option>
          <option value="image">Image from URL</option>
        </optgroup>
      </select>
      {canPreview && (
        <button
          type="button"
          aria-pressed={preview}
          onClick={toggle}
          title="Live preview"
          className="nx-preview-toggle"
        >
          <Columns2 size={16} />
          Live preview
        </button>
      )}
    </div>
  );
}
