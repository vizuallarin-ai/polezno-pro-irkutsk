import {
  convertLexicalToHTML,
  defaultHTMLConverters,
} from "@payloadcms/richtext-lexical/html";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { cn } from "@/lib/utils";
import { formatLexicalTypography } from "@/lib/typography/russian";

type UploadNode = {
  fields?: { caption?: unknown; credit?: unknown };
  value?: unknown;
};

type UploadedMedia = {
  caption?: unknown;
  sourceReference?: unknown;
  visibility?: unknown;
};

function textValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function escapeHTML(value: string): string {
  return value.replace(/[&<>\"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '\"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

function safeSourceUrl(value: unknown): string | null {
  const source = textValue(value);
  if (!source) return null;
  try {
    const url = new URL(source);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

type LexicalContentProps = {
  data: SerializedEditorState | null | undefined;
  className?: string;
};

export function LexicalContent({ data, className }: LexicalContentProps) {
  if (!data) return null;

  // Format a cloned tree for display only. CMS source records remain untouched.
  const formattedData = formatLexicalTypography(data);
  const html = convertLexicalToHTML({
    data: formattedData,
    converters: ({ defaultConverters }) => ({
      ...defaultConverters,
      upload: (args) => {
        const node = args.node as UploadNode;
        if (!node.value || typeof node.value !== "object") return "";
        const media = node.value as UploadedMedia;

        // Private uploads must not be exposed through a public article response.
        if (media.visibility !== "public") return "";

        const converter = defaultHTMLConverters.upload;
        if (typeof converter !== "function") return "";
        const imageHTML = converter(args as never);
        if (!imageHTML) return "";

        const caption = textValue(node.fields?.caption) || textValue(media.caption);
        const credit = textValue(node.fields?.credit);
        const sourceUrl = safeSourceUrl(media.sourceReference);
        const captionHTML = caption
          ? `<span class="editorial-inline-photo__caption">${escapeHTML(caption)}</span>`
          : "";
        const creditHTML = credit
          ? `<span class="editorial-inline-photo__credit">${escapeHTML(credit)}</span>`
          : "";
        const sourceHTML = sourceUrl
          ? `<a class="editorial-inline-photo__source" href="${escapeHTML(sourceUrl)}" target="_blank" rel="noopener noreferrer">Источник фотографии</a>`
          : "";
        const captionContent = captionHTML + creditHTML + sourceHTML;

        return `<figure class="editorial-inline-photo">${imageHTML}${
          captionContent ? `<figcaption>${captionContent}</figcaption>` : ""
        }</figure>`;
      },
    }),
  });

  if (!html) return null;

  return (
    <div
      className={cn("lexical-content", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
