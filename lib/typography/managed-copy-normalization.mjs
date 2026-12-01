const EM_DASH = String.fromCharCode(0x2014);

export function normalizeManagedText(value) {
  if (typeof value !== "string" || !value.includes(EM_DASH)) return { value, replacements: 0 };
  const matches = value.match(new RegExp(EM_DASH, "g")) || [];
  return { value: value.replaceAll(EM_DASH, "-"), replacements: matches.length };
}

/** Клонирует Lexical-дерево только если меняются текстовые узлы или подписи медиа. */
export function normalizeLexicalCopy(value) {
  if (Array.isArray(value)) {
    let replacements = 0;
    const next = value.map((item) => {
      const result = normalizeLexicalCopy(item);
      replacements += result.replacements;
      return result.value;
    });
    return { value: replacements ? next : value, replacements };
  }
  if (!value || typeof value !== "object") return { value, replacements: 0 };

  let replacements = 0;
  let changed = false;
  const next = { ...value };
  for (const [key, child] of Object.entries(value)) {
    if (key === "text" && value.type === "text") {
      const result = normalizeManagedText(child);
      if (result.replacements) {
        next[key] = result.value;
        replacements += result.replacements;
        changed = true;
      }
      continue;
    }
    if ((key === "caption" || key === "credit") && typeof child === "string") {
      const result = normalizeManagedText(child);
      if (result.replacements) {
        next[key] = result.value;
        replacements += result.replacements;
        changed = true;
      }
      continue;
    }
    const result = normalizeLexicalCopy(child);
    if (result.replacements) {
      next[key] = result.value;
      replacements += result.replacements;
      changed = true;
    }
  }
  return { value: changed ? next : value, replacements };
}
