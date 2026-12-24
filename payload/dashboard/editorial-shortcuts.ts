import type { PayloadRequest } from "payload";
import { adminCollectionWhereEquals, adminEditPath } from "@/lib/admin/admin-routes";
import { isEditorialRole, roleOf, type UserWithRole } from "../roles";

export type EditorialShortcuts = {
  project: { state: "found" | "missing" | "unavailable"; href: string };
  pendingPhotosHref: string;
};

/** Read only the ID and key visible to the current CMS user, never public/CRM data. */
export async function fetchEditorialShortcuts(req: PayloadRequest): Promise<EditorialShortcuts | null> {
  if (!req.user || !isEditorialRole(roleOf(req.user as UserWithRole))) return null;

  const fallback = adminCollectionWhereEquals("passport-pages", "key", "project");
  const pendingPhotosHref = adminCollectionWhereEquals("photos", "moderationStatus", "pending");
  try {
    const { docs } = await req.payload.find({
      collection: "passport-pages",
      req,
      user: req.user,
      overrideAccess: false,
      where: { key: { equals: "project" } },
      select: { key: true },
      limit: 1,
      pagination: false,
      depth: 0,
    });
    const project = docs[0];
    if (!project) return { project: { state: "missing", href: fallback }, pendingPhotosHref };
    if (project.key !== "project" || project.id == null) {
      return { project: { state: "unavailable", href: fallback }, pendingPhotosHref };
    }
    return {
      project: { state: "found", href: adminEditPath("passport-pages", encodeURIComponent(String(project.id))) },
      pendingPhotosHref,
    };
  } catch {
    return { project: { state: "unavailable", href: fallback }, pendingPhotosHref };
  }
}
