import crypto from "node:crypto";

function textNode(text) {
  return { type: "text", text, format: 0, detail: 0, mode: "normal", style: "", version: 1 };
}

function block(type, text, tag) {
  return {
    type,
    ...(tag ? { tag } : {}),
    children: [textNode(text)],
    direction: "ltr",
    format: "",
    indent: 0,
    version: 1,
    ...(type === "paragraph" ? { textFormat: 0, textStyle: "" } : {}),
  };
}

function paragraphNode(markdownLine) {
  const children = [];
  const linkPattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/explore\/[a-z0-9-]+)\)/g;
  let cursor = 0;
  for (const match of markdownLine.matchAll(linkPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) children.push(textNode(markdownLine.slice(cursor, index)));
    children.push({
      type: "link",
      fields: { doc: null, linkType: "custom", newTab: false, url: match[2] },
      children: [textNode(match[1])],
      direction: "ltr",
      format: "",
      indent: 0,
      version: 3,
    });
    cursor = index + match[0].length;
  }
  if (cursor < markdownLine.length) children.push(textNode(markdownLine.slice(cursor)));
  return {
    type: "paragraph",
    children: children.length ? children : [textNode(markdownLine)],
    direction: "ltr",
    format: "",
    indent: 0,
    version: 1,
    textFormat: 0,
    textStyle: "",
  };
}

export function markdownToLexical(markdown) {
  const nodes = [];
  for (const line of markdown.trim().split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("## ")) nodes.push(block("heading", trimmed.slice(3), "h2"));
    else if (trimmed.startsWith("# ")) continue;
    else nodes.push(paragraphNode(trimmed));
  }
  return {
    root: {
      type: "root",
      children: nodes,
      direction: "ltr",
      format: "",
      indent: 0,
      version: 1,
    },
  };
}

export function comparableNodes(nodes = []) {
  return nodes.map((node) => ({
    type: node.type,
    tag: node.tag ?? null,
    text: node.text ?? null,
    url: node.fields?.url ?? null,
    children: comparableNodes(node.children ?? []),
  }));
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

export function contentSha256(nodes = []) {
  return crypto.createHash("sha256").update(JSON.stringify(stableValue(nodes))).digest("hex");
}
