import { NextRequest } from "next/server";
import pg from "pg";
import { getPayloadClient } from "@/lib/payload";
import { isOwnerRole, roleOf, type UserWithRole } from "@/payload/roles";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
  Vary: "Cookie, Authorization",
};
const json = (body: object, status = 200) => Response.json(body, { status, headers: privateHeaders });

async function ownerId(request: NextRequest): Promise<number | null> {
  const { user } = await (await getPayloadClient()).auth({ headers: request.headers });
  const principal = user as (UserWithRole & { collection?: unknown }) | null;
  if (!principal || principal.collection !== "users" || !isOwnerRole(roleOf(principal))) return null;
  const id = Number(principal.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function connection() {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2500, statement_timeout: 3000 });
  await client.connect();
  return client;
}

export async function GET(request: NextRequest) {
  let client: pg.Client | undefined;
  try {
    const owner = await ownerId(request);
    if (!owner) return json({ error: "Forbidden" }, 403);
    client = await connection();
    const rows = await client.query(
      `SELECT i.lead_id, i.created_at, i.read_at FROM public.owner_lead_inbox i
      JOIN public.users u ON u.id = i.owner_id AND u.role = 'admin'
      WHERE i.owner_id = $1 ORDER BY (i.read_at IS NOT NULL), i.created_at DESC, i.lead_id DESC LIMIT 50`, [owner]);
    const count = await client.query(
      `SELECT count(*)::integer AS unread FROM public.owner_lead_inbox i
      JOIN public.users u ON u.id = i.owner_id AND u.role = 'admin'
      WHERE i.owner_id = $1 AND i.read_at IS NULL`, [owner]);
    if (request.nextUrl.searchParams.get("countOnly") === "1") return json({unread: count.rows[0].unread});
    return json({ unread: count.rows[0].unread, events: rows.rows.map(row => ({
      leadId: row.lead_id, createdAt: row.created_at, readAt: row.read_at,
      label: "Новая заявка", href: "/admin/collections/leads/" + row.lead_id,
    })) });
  } catch {
    return json({ error: "Inbox unavailable" }, 503);
  } finally { await client?.end().catch(() => undefined); }
}

export async function POST(request: NextRequest) {
  let client: pg.Client | undefined;
  try {
    // Same-origin browser command only, with an explicit content type.
    const expectedOrigin = new URL(process.env.NEXT_PUBLIC_SERVER_URL || request.nextUrl.origin).origin;
    if (request.headers.get("origin") !== expectedOrigin ||
        request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "Forbidden" }, 403);
    const owner = await ownerId(request);
    if (!owner) return json({ error: "Forbidden" }, 403);
    const body = await request.json().catch(() => null);
    const leadId = body?.leadId;
    if (!Number.isSafeInteger(leadId) || leadId <= 0) return json({ error: "Invalid event" }, 400);
    client = await connection();
    const result = await client.query(
      `UPDATE public.owner_lead_inbox i SET read_at = COALESCE(i.read_at, now())
      FROM public.users u WHERE u.id = i.owner_id AND u.role = 'admin'
      AND i.owner_id = $1 AND i.lead_id = $2 RETURNING i.read_at`, [owner, leadId]);
    if (result.rowCount !== 1) return json({ error: "Not found" }, 404);
    return json({ readAt: result.rows[0].read_at });
  } catch {
    return json({ error: "Inbox unavailable" }, 503);
  } finally { await client?.end().catch(() => undefined); }
}
