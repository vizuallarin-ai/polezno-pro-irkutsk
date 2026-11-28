import { convertLexicalToHTML } from "@payloadcms/richtext-lexical/html";
import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";
import { cn } from "@/lib/utils";
import { formatLexicalTypography } from "@/lib/typography/russian";

type LexicalContentProps = {
  data: SerializedEditorState | null | undefined;
  className?: string;
};

export function LexicalContent({ data, className }: LexicalContentProps) {
  if (!data) return null;

  // Format a cloned tree for display only. CMS source records remain untouched.
  const formattedData = formatLexicalTypography(data);
  const html = convertLexicalToHTML({ data: formattedData });

  if (!html) return null;

  return (
    <div
      className={cn("lexical-content", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
