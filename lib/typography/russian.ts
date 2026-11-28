import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

const NBSP = "\u00a0";
const NNBSP = "\u202f";

/** Applies display-only Russian typography to a text node; source content is not mutated. */
export function formatRussianText(value: string): string {
  if (!value || /(?:https?:\/\/|mailto:|tel:|[\w.+-]+@[\w.-]+\.[a-z]{2,})/iu.test(value)) {
    return value;
  }

  return value
    // Keep one-letter prepositions and conjunctions with the following word.
    .replace(/(^|[\s([{«„])([ВвКкСсУуОоАаЯяИи])\s+(?=[\p{L}])/gu, `$1$2${NBSP}`)
    // Standard Russian abbreviations and initials stay with the following name/value.
    .replace(/(^|[^\p{L}\p{N}_])(ул|г|д|стр|пл|им)\.\s+(?=[\p{L}\p{N}])/giu, `$1$2.${NBSP}`)
    .replace(/(^|[^\p{L}\p{N}_])([А-ЯЁ])\.\s+(?=[А-ЯЁ])/gu, `$1$2.${NBSP}`)
    // Russian thousands separators use a narrow no-break space; currency stays with the amount.
    .replace(/(\d)[ \u00a0\u202f](?=\d{3}(?:\D|$))/gu, `$1${NNBSP}`)
    .replace(/(\d)[ \u00a0\u202f]+₽/gu, `$1${NBSP}₽`)
    .replace(/(\d(?:[ \u202f]\d{3})*)[ \u00a0\u202f]+(?=(?:человек|чел\.|км|м|минут(?:а|ы)?|мин\.|час(?:а|ов)?|дней|день|года|год|лет|точек)(?=$|[\s.,;:!?)]))/giu, `$1${NBSP}`)
    // Numeric ranges are set with an en dash while preserving their values.
    .replace(/(\d)\s*[-–—]\s*(?=\d)/gu, "$1–");
}

type LexicalNode = {
  [key: string]: unknown;
};

function formatNode(node: unknown, insideCode = false): unknown {
  if (Array.isArray(node)) return node.map((child) => formatNode(child, insideCode));
  if (!node || typeof node !== "object") return node;

  const source = node as LexicalNode;
  const isCode = insideCode || source.type === "code";
  const result: LexicalNode = {};

  for (const [key, value] of Object.entries(source)) {
    result[key] = key === "text" && typeof value === "string" && !isCode
      ? formatRussianText(value)
      : formatNode(value, isCode);
  }

  return result;
}

/** Clones the editor state and formats only visible text nodes, never link targets or stored CMS data. */
export function formatLexicalTypography(
  data: SerializedEditorState,
): SerializedEditorState {
  return formatNode(data) as SerializedEditorState;
}
