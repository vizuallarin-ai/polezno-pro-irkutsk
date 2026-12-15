import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, GlobalAfterChangeHook } from "payload";

async function triggerRevalidate(collection: string, slug?: string) {
  const baseUrl = process.env.REVALIDATE_BASE_URL?.trim() || process.env.NEXT_PUBLIC_SERVER_URL;
  const secret = process.env.REVALIDATE_SECRET;
  if (!baseUrl || !secret) return;

  try {
    const response = await fetch(`${baseUrl}/api/revalidate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ collection, slug }),
    });
    if (!response.ok) {
      console.error("[revalidate] request failed", collection, slug, response.status);
    }
  } catch (err) {
    console.error("[revalidate]", collection, slug, err);
  }
}

export const revalidateAfterChange: CollectionAfterChangeHook = async ({
  doc,
  collection,
}) => {
  await triggerRevalidate(collection.slug, doc.slug as string | undefined);
};

export const revalidateGlobalAfterChange: GlobalAfterChangeHook = async ({
  global,
}) => {
  await triggerRevalidate(global.slug);
};

/** Revalidate public paths when published CMS content is removed. */
export const revalidateAfterDelete: CollectionAfterDeleteHook = async ({
  doc,
  collection,
}) => {
  await triggerRevalidate(collection.slug, doc.slug as string | undefined);
};
