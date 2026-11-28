/** Local-only owner preview fixture. Never run against production. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getPayload } from "payload";
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const url = new URL(process.env.DATABASE_URL || "");
if (!["127.0.0.1", "localhost", "::1"].includes(url.hostname) || !url.pathname.slice(1).startsWith("polezno_editor_phase_b1_") || !process.argv.includes("--disposable")) throw new Error("Only explicitly named local Phase B.1 disposable databases are permitted.");
const email = process.env.PREVIEW_ADMIN_EMAIL;
const password = process.env.PREVIEW_ADMIN_PASSWORD;
const photo = process.env.PREVIEW_OWNER_PHOTO;
if (!email?.endsWith("@example.test") || !password || password.length < 16 || !photo) throw new Error("Set PREVIEW_ADMIN_EMAIL (@example.test), PREVIEW_ADMIN_PASSWORD (16+ chars), and PREVIEW_OWNER_PHOTO (101.jpg).");
const bytes = fs.readFileSync(photo);
const manifest = JSON.parse(fs.readFileSync("docs/owner-content/photo-manifest.json", "utf8"));
const expected = manifest.photos.find((p) => p.filename === "101.jpg")?.sha256;
if (crypto.createHash("sha256").update(bytes).digest("hex") !== expected) throw new Error("Owner photo checksum mismatch.");
const payload = await getPayload({ config: (await import("../payload.config.ts")).default });
try {
  const users = await payload.find({ collection: "users", where: { email: { equals: email } }, limit: 1, overrideAccess: true });
  if (!users.docs.length) await payload.create({ collection: "users", data: { email, password, role: "admin" }, overrideAccess: true, context: { bypassDeleteGuards: true } });
  let hero = (await payload.find({ collection: "media", where: { ownerMediaId: { equals: "owner-photo-101" } }, limit: 1, overrideAccess: true })).docs[0];
  if (!hero) hero = await payload.create({ collection: "media", data: { alt: "Алёна Ямщикова на фоне неба и города", ownerMediaId: "owner-photo-101", visibility: "public" }, file: { data: bytes, mimetype: "image/jpeg", name: "101.jpg", size: bytes.length }, overrideAccess: true });
  else if (hero.filename === "101.jpg") { fs.mkdirSync("public/media", { recursive: true }); const target = path.resolve("public/media/101.jpg"); if (!fs.existsSync(target)) fs.copyFileSync(photo, target); }
  const pages = await payload.find({ collection: "passport-pages", where: { key: { equals: "project" } }, limit: 1, overrideAccess: true });
  if (!pages.docs.length) await payload.create({ collection: "passport-pages", data: { key: "project", title: "Паспорт путешественника", summary: "Физический паспорт и городской путеводитель для тех, кто хочет открыть Иркутск внимательнее.", heroImage: hero.id, status: "draft" }, draft: true, overrideAccess: true });
  for (const [name, slug] of [["Отели", "hotels"], ["Рестораны и кафе", "cafes"], ["Сувенирные лавки", "souvenirs"], ["Музеи", "museums"], ["Галереи", "galleries"], ["Магазины", "shops"]]) {
    const existing = await payload.find({ collection: "passport-categories", where: { slug: { equals: slug } }, limit: 1, overrideAccess: true });
    if (!existing.docs.length) await payload.create({ collection: "passport-categories", data: { name, slug, status: "draft" }, draft: true, overrideAccess: true });
  }
  console.log("DISPOSABLE_PASSPORT_PREVIEW_READY");
} finally { await payload.destroy(); }
process.exit(0);
