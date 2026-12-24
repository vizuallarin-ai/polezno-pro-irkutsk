import { ManagedText } from "@/components/cms/managed-text";
import type { ReactNode } from "react";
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
  articleLayout?: boolean;
  placeLinks?: ReactNode;
};

export function LexicalContent({ data, className, articleLayout, placeLinks }: LexicalContentProps) {
  if (!data) return articleLayout ? placeLinks : null;
  const outline: {id:string; text:string}[] = [];
  function visibleText(node: unknown): string {
    if (!node || typeof node !== "object") return "";
    const item = node as {text?: unknown; children?: unknown[]};
    return typeof item.text === "string" ? item.text : (Array.isArray(item.children) ? item.children.map(visibleText).join("") : "");
  }

  // Format a cloned tree for display only. CMS source records remain untouched.
  const formattedData = formatLexicalTypography(data);
  const html = convertLexicalToHTML({
    data: formattedData,
    converters: ({ defaultConverters }) => ({
      ...defaultConverters,
      heading: (args) => {
        const converter = defaultHTMLConverters.heading;
        if (typeof converter !== "function") return "";
        const rendered = converter(args as never);
        const title = visibleText(args.node).trim();
        if (!articleLayout || !title || !/^<h[23]\b/i.test(rendered)) return rendered;
        const id = "article-section-" + (outline.length + 1);
        outline.push({id,text:title});
        return rendered.replace(/^<(h[23])\b/i, '<$1 id="' + id + '"');
      },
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
        const authorMatch = credit.match(/^(?:Фото|Автор(?: фотографии)?):\s*([^·;\n]+?)(?=\s+[-—]\s+|[·;\n]|$)/iu);
        const authorLabel = authorMatch ? "Фото: " + authorMatch[1].trim() : "Авторство фотографии";
        const rightsHTML = credit || sourceUrl ? `<details class="editorial-photo-rights"><summary class="photo-credit-badge">${escapeHTML(authorLabel)}</summary><div>${creditHTML}${sourceHTML}</div></details>` : "";
        const captionContent = captionHTML + rightsHTML;

        return `<figure class="editorial-inline-photo">${imageHTML}${
          captionContent ? `<figcaption>${captionContent}</figcaption>` : ""
        }</figure>`;
      },
    }),
  });

  if (!html) return null;

  const prose = (
    <div
      className={cn("lexical-content", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
  if (!articleLayout) return prose;
  return <div className="e5-reading-grid">
    {outline.length > 0 && <nav aria-label="Содержание статьи" className="e5-reading-nav"><p className="type-eyebrow"><ManagedText field="explore_lexicalcontent_01" /></p>{outline.map(item => <a key={item.id} href={"#" + item.id}>{item.text}</a>)}</nav>}
    {prose}
    {placeLinks && <div className="e5-reading-aside">{placeLinks}</div>}
  </div>;
}
