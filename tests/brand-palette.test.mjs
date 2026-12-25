import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const palette = read("app/design-system/brand-colors.css");
const hex = name => {
  const value = palette.match(new RegExp(`--brand-${name}: *(#[a-f0-9]{6});`, "i"))?.[1];
  assert.ok(value, name);
  return value.toLowerCase();
};
const luminance = value => {
  const channels = value.slice(1).match(/../g).map(x => parseInt(x, 16) / 255)
    .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);

test("same exact primary color and accessible dark/light palette", () => {
  assert.equal(hex("primary"), "#1c7299");
  const pairs = [
    [hex("primary"), "#ffffff"], [hex("primary"), "#faf9f5"],
    [hex("primary"), hex("tint")], [hex("primary"), hex("ice")],
    [hex("primary"), hex("soft")], [hex("hover"), "#ffffff"],
    [hex("deep"), hex("on-dark")], [hex("deep"), hex("on-dark-muted")],
    [hex("dark"), hex("on-dark")], [hex("hover"), hex("on-dark")],
    [hex("ink"), "#faf9f5"], [hex("muted"), "#faf9f5"],
    [hex("muted"), hex("tint")], [hex("muted"), hex("ice")],
    ["#265f43", "#dcebdc"],
  ];
  for (const [fg, bg] of pairs) assert.ok(contrast(fg,bg) >= 4.5, `${fg} on ${bg}: ${contrast(fg,bg).toFixed(2)}`);
  assert.ok(contrast(hex("line-strong"), "#ffffff") >= 3);
});

test("site and installed control shell share brand theme without changing app identity", async () => {
  const manifest = JSON.parse(read("public/owner-control/manifest.webmanifest"));
  assert.equal(manifest.theme_color, hex("primary"));
  assert.equal(manifest.background_color, hex("soft"));
  assert.equal(manifest.id, "/owner-control/");
  assert.equal(manifest.start_url, "/owner-control/inbox");
  for (const file of ["app/(owner-control)/layout.tsx","app/(site)/layout.tsx","app/(traveler)/layout.tsx"]) {
    assert.match(read(file), /themeColor:\s*"#1c7299"/);
  }
  assert.match(read("app/(search)/layout.tsx"), /viewport/);
  const svg = read("public/owner-control/icon.svg");
  assert.match(svg, /fill="#1c7299"/);
  assert.match(svg, /fill="#d2a96f"/);
  for (const size of [192,512]) {
    const file = new URL(`../public/owner-control/icon-${size}.png`, import.meta.url);
    const { data, info } = await sharp(Buffer.from(readFileSync(file))).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(info.width, size);
    assert.equal(info.height, size);
    const index = (Math.floor(size * .10) * size + Math.floor(size * .50)) * info.channels;
    assert.deepEqual([...data.subarray(index,index+4)],[28,114,153,255]);
  }
});

test("brand remap does not recolor semantic status, map start, partner WhatsApp", () => {
  assert.match(read("app/(owner-control)/owner-control/owner-control.module.css"), /\.statusActive\{background:#dcebdc;color:#265f43\}/);
  assert.match(read("app/(payload)/admin/media-rights/media-rights.module.css"), /data-state=ready\]\{border-color:#4b856b\}/);
  assert.match(read("components/contact/social-icon-link.module.css"), /data-social-brand="whatsapp"\].*#159b50, #087d3e/);
  assert.match(read("components/routes/route-map.tsx"), /fill: "#2C5F4A"/);
  for (const file of ["components/forms/lead-form.tsx","components/forms/business-form.tsx","app/(site)/souvenirs/success/page.tsx"]) {
    assert.match(read(file), /bg-success-soft/);
    assert.match(read(file), /text-success-accent/);
  }
});
