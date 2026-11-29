/** Guarded, idempotent import for the local editorial passport preview. */
import fs from "node:fs";
import path from "node:path";
import nextEnv from "@next/env";
import { getPayload } from "payload";

nextEnv.loadEnvConfig(process.cwd());
const databaseUrl = new URL(process.env.DATABASE_URL || "");
const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1));
const apply = process.argv.includes("--apply");
if (
  !["127.0.0.1", "localhost", "::1", "[::1]"].includes(databaseUrl.hostname) ||
  databaseUrl.port !== "55432" ||
  databaseName !== "polezno_editor_phase_b1_browser"
) {
  throw new Error("Импорт разрешён только в локальную БД polezno_editor_phase_b1_browser на порту 55432.");
}

const packagePath = path.resolve("docs/owner-content/passport-final-completion/content-package.json");
const content = JSON.parse(fs.readFileSync(packagePath, "utf8"));
if (content.targetDatabase !== databaseName) throw new Error("Имя базы в пакете не совпадает с локальной целью.");
const payload = await getPayload({ config: (await import("../payload.config.ts")).default });
const conflicts = [];
const changes = [];
const readOne = async (collection, where) => {
  const result = await payload.find({ collection, where, limit: 2, depth: 2, draft: true, overrideAccess: true });
  if (result.docs.length > 1) throw new Error(`Найдено более одной записи ${collection}; импорт остановлен.`);
  return result.docs[0] || null;
};
const refId = (item) => item && typeof item === "object" && "id" in item ? String(item.id) : String(item ?? "");
const relationSlugs = (items) => Array.isArray(items) ? items.map((item) => item && typeof item === "object" ? String(item.slug || "") : "").filter(Boolean).sort() : [];
const sameArray = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

try {
  const photos = new Map();
  for (const place of content.places) {
    const photo = await readOne("photos", { slug: { equals: place.photoSlug } });
    const media = photo?.image && typeof photo.image === "object" ? photo.image : null;
    if (!photo || photo.status !== "published" || photo.permissionConfirmed !== true || photo.moderationStatus !== "approved" || media?.visibility !== "public") {
      throw new Error(`Изображение для места ${place.slug} не подтверждено как опубликованное и публичное.`);
    }
    photos.set(place.photoSlug, { mediaId: media.id, alt: String(photo.imageAlt || photo.title || place.title) });
  }

  const placeIds = new Map();
  for (const place of content.places) {
    const existing = await readOne("places", { slug: { equals: place.slug } });
    const photo = photos.get(place.photoSlug);
    const desired = {
      title: place.title, slug: place.slug, category: place.category, address: place.address,
      coordinates: place.coordinates, description: place.description, website: place.website,
      photos: [{ image: photo.mediaId, caption: place.title }],
      tags: [{ tag: "паспорт-путешественника" }, { tag: "редакционный-материал" }],
      isLocalGem: false,
    };
    if (!existing) {
      changes.push({ collection: "places", key: place.slug, action: "create" });
      if (apply) {
        const created = await payload.create({ collection: "places", data: desired, overrideAccess: true });
        placeIds.set(place.slug, created.id);
      }
      continue;
    }
    placeIds.set(place.slug, existing.id);
    const unchanged = existing.title === desired.title && existing.address === desired.address && existing.description === desired.description &&
      Number(existing.coordinates?.lat) === desired.coordinates.lat && Number(existing.coordinates?.lng) === desired.coordinates.lng &&
      String(existing.website || "") === desired.website && Array.isArray(existing.photos) && existing.photos.length === 1 &&
      refId(existing.photos[0]?.image) === String(photo.mediaId) && existing.photos[0]?.caption === place.title;
    if (!unchanged) conflicts.push(`places:${place.slug} уже существует с другими данными; сохранено без изменений.`);
  }

  const route = content.route;
  const existingRoute = await readOne("routes", { slug: { equals: route.slug } });
  let routeId = existingRoute?.id;
  const routeData = {
    title: route.title, slug: route.slug, category: route.category, format: route.format, type: route.type,
    status: "draft", description: route.description, fullDescription: route.fullDescription,
    isSelfGuided: true, isGuidedAvailable: false,
    routePoints: route.routePoints,
    tags: [{ tag: "редакционное-предложение" }, { tag: "проверить-на-месте" }],
  };
  if (!existingRoute) {
    changes.push({ collection: "routes", key: route.slug, action: "create" });
    if (apply) routeId = (await payload.create({ collection: "routes", data: routeData, draft: true, overrideAccess: true })).id;
  } else {
    const samePoints = JSON.stringify((existingRoute.routePoints || []).map(({ title, lat, lng, order }) => ({ title, lat, lng, order }))) === JSON.stringify(route.routePoints.map(({ title, lat, lng, order }) => ({ title, lat, lng, order })));
    if (existingRoute.status !== "draft" || existingRoute.title !== route.title || existingRoute.description !== route.description || !samePoints) {
      conflicts.push(`routes:${route.slug} изменён или уже опубликован; сохранён без изменений.`);
    }
  }

  const articleIds = new Map();
  for (const slug of new Set(Object.values(content.relationships).flatMap((rel) => rel.articles))) {
    const article = await readOne("articles", { slug: { equals: slug } });
    if (!article || article.status !== "draft" || article._status !== "draft") throw new Error(`Материал ${slug} отсутствует либо не является черновиком.`);
    articleIds.set(slug, article.id);
  }

  for (const key of ["project", "adult", "child"]) {
    const copy = content.pages[key];
    const existing = await readOne("passport-pages", { key: { equals: key } });
    const rel = content.relationships[key];
    const placeRelations = rel.places.map((slug) => placeIds.get(slug)).filter((id) => id != null);
    const routeRelations = rel.routes.map(() => routeId).filter((id) => id != null);
    const storyRelations = rel.articles.map((slug) => articleIds.get(slug)).filter((id) => id != null);
    if (apply && (placeRelations.length !== rel.places.length || routeRelations.length !== rel.routes.length || storyRelations.length !== rel.articles.length)) {
      throw new Error(`Связи страницы ${key} не разрешены по стабильным slug; запись не выполнена.`);
    }
    const pageData = {
      key, title: copy.title, summary: copy.summary, description: copy.description,
      purchaseText: copy.purchaseText, status: "draft",
      ...(key !== "project" ? { heroImage: photos.get(key === "adult" ? "commons-irkutsk-karl-marx-panorama-2025" : "commons-irkutsk-lower-embankment")?.mediaId } : {}),
      places: placeRelations, routes: routeRelations, articles: storyRelations,
    };
    if (!existing) {
      changes.push({ collection: "passport-pages", key, action: "create draft" });
      if (apply) await payload.create({ collection: "passport-pages", data: pageData, draft: true, overrideAccess: true });
      continue;
    }

    if (existing.status !== "draft") {
      conflicts.push(`passport-pages:${key} имеет статус ${existing.status}; содержимое и статус сохранены.`);
      continue;
    }
    const allowedSummaries = key === "project"
      ? ["", "Физический паспорт и городской путеводитель для тех, кто хочет открыть Иркутск внимательнее."]
      : key === "adult"
        ? ["", "Тестовое описание для локальной приёмки."]
        : [""];
    const fields = ["title", "summary", "description", "purchaseText"];
    const safeData = {};
    for (const field of fields) {
      const oldValue = String(existing[field] || "");
      const baselineAllowed = field === "summary" ? allowedSummaries.includes(oldValue) : oldValue === "" || oldValue === String(pageData[field] || "");
      if (oldValue === String(pageData[field] || "")) continue;
      if (baselineAllowed) safeData[field] = pageData[field];
      else conflicts.push(`passport-pages:${key}.${field} содержит редакционное значение; оно сохранено.`);
    }
    if (key !== "project" && !existing.heroImage && pageData.heroImage) safeData.heroImage = pageData.heroImage;
    else if (key !== "project" && existing.heroImage && refId(existing.heroImage) !== String(pageData.heroImage)) conflicts.push(`passport-pages:${key}.heroImage уже задан; изображение сохранено.`);

    const currentPlaceSlugs = relationSlugs(existing.places);
    const currentRouteSlugs = relationSlugs(existing.routes);
    const currentArticleSlugs = relationSlugs(existing.articles);
    const allowedPreviousArticles = key === "adult" && sameArray(currentArticleSlugs, ["test-passport-story"]);
    const relationsSafe = (currentPlaceSlugs.length === 0 || sameArray(currentPlaceSlugs, rel.places)) &&
      (currentRouteSlugs.length === 0 || sameArray(currentRouteSlugs, rel.routes)) &&
      (currentArticleSlugs.length === 0 || sameArray(currentArticleSlugs, rel.articles) || allowedPreviousArticles);
    if (relationsSafe) {
      if (!sameArray(currentPlaceSlugs, rel.places)) safeData.places = placeRelations;
      if (!sameArray(currentRouteSlugs, rel.routes)) safeData.routes = routeRelations;
      if (!sameArray(currentArticleSlugs, rel.articles)) safeData.articles = storyRelations;
    } else conflicts.push(`passport-pages:${key} содержит пользовательские связи; все связи сохранены.`);
    changes.push({ collection: "passport-pages", key, action: Object.keys(safeData).length ? "update draft without changing status" : "no-op" });
    if (apply && Object.keys(safeData).length) await payload.update({ collection: "passport-pages", id: existing.id, data: safeData, draft: true, overrideAccess: true });
  }

  console.log(JSON.stringify({ status: apply ? "APPLIED" : "DRY_RUN", database: databaseName, changes, conflicts, publishedRecordsCreated: 0, recordsDeleted: 0 }, null, 2));
  if (conflicts.length) process.exitCode = 2;
} finally {
  await payload.destroy();
}
