import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

const NBSP = "\u00a0";
const NNBSP = "\u202f";
const PROTECTED_TOKEN_PATTERN =
  /(?:\b(?:https?:\/\/|mailto:|tel:|www\.)[^\s<>"']+)|(?:[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,})/giu;
const SERVICE_WORDS =
  "в|во|к|ко|с|со|у|о|об|обо|а|и|но|да|не|ни|на|по|из|изо|от|ото|до|за|под|подо|над|надо|при|для|без|вне|через|между|перед|после|около|вокруг|среди|кроме|против|вдоль|или|либо";
const SERVICE_WORD_PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}_])(${SERVICE_WORDS})[ \\t]+(?=[\\p{L}\\p{N}])`,
  "giu",
);
const SERVICE_WORD_AT_END_PATTERN = new RegExp(
  `(?:^|[\\s([{«„])(?:${SERVICE_WORDS})$`,
  "iu",
);
const SERVICE_WORD_AT_START_PATTERN = new RegExp(
  `^(?:${SERVICE_WORDS})(?=$|[ \\t])`,
  "iu",
);
const SUFFIX_PARTICLES = "ли|бы|же|б|ка|то";
const SUFFIX_PARTICLE_AT_START_PATTERN = new RegExp(
  `^(?:${SUFFIX_PARTICLES})(?=$|[ \\t,;:.!?…»])`,
  "iu",
);

const DISPLAY_TEXT_FIELDS = new Set([
  "title",
  "name",
  "description",
  "body",
  "shortDescription",
  "fullDescription",
  "subtitle",
  "intro",
  "lead",
  "summary",
  "excerpt",
  "caption",
  "alt",
  "altText",
  "imageAlt",
  "coverImageAlt",
  "postcardImageAlt",
  "photoAlt",
  "beforeAfterCaption",
  "authorName",
  "authorRole",
  "authorShortText",
  "bio",
  "quote",
  "specialization",
  "specializations",
  "tags",
  "examples",
  "tagline",
  "eyebrow",
  "ctaLabel",
  "author",
  "photographer",
  "credit",
  "sourceName",
  "durationLabel",
  "durationText",
  "meetingPoint",
  "conditions",
  "groupSize",
  "transport",
  "label",
  "placeholder",
  "ariaLabel",
  "street",
  "place",
  "district",
  "whatToNotice",
  "includes",
  "excludes",
  "rules",
  "purchaseText",
  "bookingCta",
  "bookingDescription",
  "pricingDetails",
  "heroTitle",
  "heroSubtitle",
  "heroBadge",
  "heroDescription",
  "body",
  "licenseText",
  "aboutSeoTitle",
  "aboutSeoDescription",
  "scenariosEyebrow",
  "scenariosTitle",
  "trustReviewsTitle",
  "trustApproachTitle",
  "item1",
  "item2",
  "item3",
  "item4",
  "photosEyebrow",
  "photosTitle",
  "photosDescription",
  "photosCtaLabel",
  "exploreEyebrow",
  "exploreTitle",
  "exploreDescription",
  "exploreCtaLabel",
  "souvenirsEyebrow",
  "souvenirsTitle",
  "souvenirsDescription",
  "souvenirsCtaLabel",
  "businessEyebrow",
  "businessTitle",
  "businessDescription",
  "businessCtaLabel",
  "baikalTitle",
  "baikalDescription",
  "baikalCtaLabel",
  "finalEyebrow",
  "finalTitle",
  "finalDescription",
  "finalCatalogDescription",
  "finalCatalogEmptyDescription",
  "projectName",
  "projectDescriptor",
  "city",
  "footerText",
  "footerTagline",
  "socialDisclaimerText",
  "contactCtaLabel",
  "metaTitle",
  "metaDescription",
  "seoTitle",
  "seoDescription",
  "headline",
  "priceLabel",
  "priceText",
  "variantName",
  "categoryLabel",
  "craftLabel",
  "productTypeLabel",
  "stockLabel",
  "address",
  "addressText",
  "question",
  "answer",
  "item",
  "text",
]);

const RUSSIAN_MONTHS =
  "января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря";
const UNITS =
  "руб(?:ля|лей)?\\.?|₽|%|км(?:²|2)?|м(?:²|2)?|см|мм|кг|г|чел(?:овек)?\\.?|мин(?:ут(?:а|ы)?)?\\.?|час(?:а|ов)?|день|дня|дней|год(?:а|у)?|лет|точ(?:ка|ек)|л|мл";

function formatRussianProse(value: string): string {
  return value
    // Keep a spaced numeric range in its conventional en-dash form.
    .replace(/(\d)[ \u00a0\u202f]+-[ \u00a0\u202f]+(?=\d)/gu, "$1–")
    // Short service words stay attached to the following word.
    .replace(SERVICE_WORD_PATTERN, (match, word: string, offset: number, source: string) => {
      const followingText = source.slice(offset + match.length);
      if (SERVICE_WORD_AT_START_PATTERN.test(followingText)) {
        return `${word}${NBSP}`;
      }
      return `${word}${NBSP}`;
    })
    // Enclitic particles attach to the preceding word (e.g. "хочется ли").
    .replace(
      new RegExp(`([\\p{L}\\p{N}]+)[ \\t]+(${SUFFIX_PARTICLES})(?=$|[\\s,;:.!?…»)])`, "giu"),
      `$1${NBSP}$2`,
    )
    // Common Russian abbreviations and initials stay with the next word.
    .replace(/(^|[^\p{L}\p{N}_])(ул|г|д|стр|пл|им)\.[ \t]+(?=[\p{L}\p{N}])/giu, `$1$2.${NBSP}`)
    .replace(/(^|[^\p{L}\p{N}_])([А-ЯЁ])\.[ \t]+(?=[А-ЯЁ])/gu, `$1$2.${NBSP}`)
    // Russian thousands separators use a narrow no-break space.
    .replace(/(\d)[ \u00a0\u202f](?=\d{3}(?:\D|$))/gu, `$1${NNBSP}`)
    .replace(/(\d)[ \u00a0\u202f]+₽/gu, `$1${NBSP}₽`)
    .replace(
      new RegExp(`(\\d(?:[ \\u202f]\\d{3})*)[ \\u00a0\\u202f]+(?=(?:${UNITS})(?=$|[\\s.,;:!?)]))`, "giu"),
      `$1${NBSP}`,
    )
    // Keep day/month and year/unit pairs together without gluing a full date.
    .replace(new RegExp(`(^|[^\\p{N}])(\\d{1,2})[ \\t]+(${RUSSIAN_MONTHS})(?=$|[\\s,.;:!?])`, "giu"), `$1$2${NBSP}$3`)
    .replace(/(^|[^\p{N}])(\d{4})[ \t]+(год(?:а|у)?|г\.)(?=$|[\s,.;:!?])/giu, `$1$2${NBSP}$3`)
    // Project-wide display rule: never re-introduce U+2014 in visible text.
    .replace(/\u2014/gu, "-");
}

function isMachineIdentifier(value: string): boolean {
  const candidate = value.trim();
  return /^[\p{L}\p{N}]+(?:[._/-][\p{L}\p{N}]+)+$/u.test(candidate);
}

function formatTextOutsideMachineTokens(value: string): string {
  if (!value || isMachineIdentifier(value)) return value;

  const protectedPattern = new RegExp(
    PROTECTED_TOKEN_PATTERN.source,
    PROTECTED_TOKEN_PATTERN.flags,
  );
  let cursor = 0;
  let result = "";

  for (const match of value.matchAll(protectedPattern)) {
    const index = match.index ?? cursor;
    result += formatRussianProse(value.slice(cursor, index));
    result += match[0];
    cursor = index + match[0].length;
  }

  return result + formatRussianProse(value.slice(cursor));
}

/** Applies display-only Russian typography to a text node; source content is not mutated. */
export function formatRussianText(value: string): string {
  return formatTextOutsideMachineTokens(value);
}

type LexicalNode = {
  [key: string]: unknown;
};

const INLINE_TEXT_CONTAINERS = new Set([
  "paragraph",
  "heading",
  "link",
  "autolink",
  "listitem",
]);

function getEdgeTextNode(
  node: unknown,
  edge: "first" | "last",
  insideCode = false,
): LexicalNode | undefined {
  if (insideCode || !node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    const orderedChildren = edge === "first" ? node : [...node].reverse();
    for (const child of orderedChildren) {
      const found = getEdgeTextNode(child, edge);
      if (found) return found;
    }
    return undefined;
  }

  const record = node as LexicalNode;
  if (record.type === "code") return undefined;
  if (record.type === "text" && typeof record.text === "string") return record;
  if (Array.isArray(record.children)) return getEdgeTextNode(record.children, edge);
  return undefined;
}

function keepInlineServiceWordsTogether(children: unknown[]): void {
  for (let index = 0; index < children.length - 1; index += 1) {
    const left = getEdgeTextNode(children[index], "last");
    const right = getEdgeTextNode(children[index + 1], "first");
    if (!left || !right || typeof left.text !== "string" || typeof right.text !== "string") continue;

    const spaces = left.text.match(/[ \t]+$/u)?.[0];
    if (spaces && /^[\p{L}\p{N}]/u.test(right.text)) {
      const leftWithoutSpaces = left.text.slice(0, -spaces.length);
      const nextWord = right.text.match(/^\p{L}+/u)?.[0] ?? "";
      if (
        SERVICE_WORD_AT_END_PATTERN.test(leftWithoutSpaces) &&
        !SERVICE_WORD_AT_START_PATTERN.test(nextWord)
      ) {
        left.text = leftWithoutSpaces + NBSP.repeat(spaces.length);
        continue;
      }
      if (SUFFIX_PARTICLE_AT_START_PATTERN.test(nextWord)) {
        left.text = leftWithoutSpaces + NBSP.repeat(spaces.length);
        continue;
      }
    }

    // A CMS mark can move the separating space to the beginning of the next node.
    const leadingSpaces = right.text.match(/^[ \t]+/u)?.[0];
    if (leadingSpaces) {
      const nextText = right.text.slice(leadingSpaces.length);
      if (
        /^[\p{L}\p{N}]/u.test(nextText) &&
        (SERVICE_WORD_AT_END_PATTERN.test(left.text) ||
          SUFFIX_PARTICLE_AT_START_PATTERN.test(nextText))
      ) {
        right.text = NBSP.repeat(leadingSpaces.length) + nextText;
      }
    }
  }
}

function formatNode(
  node: unknown,
  insideCode = false,
  joinAdjacentInlineTextNodes = false,
): unknown {
  if (Array.isArray(node)) {
    const result = node.map((child) => formatNode(child, insideCode));
    if (!insideCode && joinAdjacentInlineTextNodes) {
      keepInlineServiceWordsTogether(result);
    }
    return result;
  }
  if (!node || typeof node !== "object") return node;

  const source = node as LexicalNode;
  const isCode = insideCode || source.type === "code";
  const result: LexicalNode = {};

  for (const [key, value] of Object.entries(source)) {
    const childType = typeof source.type === "string" ? source.type : "";
    result[key] =
      (key === "text" || DISPLAY_TEXT_FIELDS.has(key)) &&
      typeof value === "string" &&
      !isCode
      ? formatRussianText(value)
      : formatNode(
          value,
          isCode,
          key === "children" && INLINE_TEXT_CONTAINERS.has(childType),
        );
  }

  return result;
}

/** Clones the editor state and formats only visible text nodes, never link targets or stored CMS data. */
export function formatLexicalTypography(
  data: SerializedEditorState,
): SerializedEditorState {
  return formatNode(data) as SerializedEditorState;
}

/**
 * Formats known public copy fields in a cloned CMS view model. Machine fields
 * such as URL, slug, email, IDs, dates and values remain untouched.
 */
export function formatPublicTextFields<T>(value: T): T {
  return formatPublicValue(value, "", false) as T;
}

function formatPublicValue(
  value: unknown,
  fieldName: string,
  insideCode: boolean,
  parentType = "",
): unknown {
  if (typeof value === "string") {
    return !insideCode && DISPLAY_TEXT_FIELDS.has(fieldName)
      ? formatRussianText(value)
      : value;
  }
  if (Array.isArray(value)) {
    const result = value.map((child) =>
      formatPublicValue(child, fieldName, insideCode, parentType),
    );
    if (
      !insideCode &&
      fieldName === "children" &&
      INLINE_TEXT_CONTAINERS.has(parentType)
    ) {
      keepInlineServiceWordsTogether(result);
    }
    return result;
  }
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;

  const source = value as Record<string, unknown>;
  const isCode = insideCode || source.type === "code";
  if (isCode) return value;

  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) {
    result[key] = formatPublicValue(
      child,
      key,
      isCode,
      typeof source.type === "string" ? source.type : "",
    );
  }
  return result;
}
