import assert from "node:assert/strict";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { up, down } from "../payload/migrations/20261225_150000_catalog_order_recommendations.ts";

const url = new URL(process.env.CATALOG_FIXTURE_DATABASE_URL || "");
const name = url.pathname.slice(1);
assert.match(name, /^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);
assert.match(url.hostname, /^(localhost|127\.0\.0\.1)$/);
assert.match(url.username, /^phase15_catalog_[a-f0-9]+$/);
assert.equal(process.env.CATALOG_FIXTURE_WRITE, name);
const pool = new pg.Pool({connectionString:url.toString(), max:1});
const db = drizzle(pool);
try {
  const before = await pool.query("select current_database() db, current_user role");
  assert.deepEqual(before.rows,[{db:name,role:url.username}]);
  const tables = await pool.query("select tablename from pg_tables where schemaname='public'");
  assert.equal(tables.rows.length,0,"fixture must be a fresh empty database");
  await pool.query(`
    CREATE TABLE leads(id serial);
    CREATE TABLE routes(id serial primary key,title text NOT NULL,updated_at timestamptz NOT NULL,status text NOT NULL,geo jsonb);
    CREATE TABLE excursions(id serial primary key,title text NOT NULL,updated_at timestamptz NOT NULL,status text NOT NULL,is_featured boolean);
    CREATE TABLE _routes_v(id serial primary key,parent_id int references routes(id) ON DELETE SET NULL,version_title text);
    CREATE TABLE _excursions_v(id serial primary key,parent_id int references excursions(id) ON DELETE SET NULL,version_title text);
    INSERT INTO routes(title,updated_at,status,geo)
      SELECT CASE WHEN g%2=0 THEN 'Б' ELSE 'А' END,'2026-01-01',CASE WHEN g%3=0 THEN 'draft' ELSE 'published' END,
      '{"type":"LineString","coordinates":[[104.28,52.28],[104.29,52.29]]}' FROM generate_series(1,150) g;
    INSERT INTO excursions(title,updated_at,status,is_featured)
      SELECT 'Tour '||g, '2026-01-01'::date+(g%5), CASE WHEN g%3=0 THEN 'hidden' ELSE 'published' END,g%2=0 FROM generate_series(1,150) g;
    INSERT INTO _routes_v(parent_id,version_title) SELECT id,title FROM routes;
    INSERT INTO _routes_v(parent_id,version_title) VALUES(NULL,'orphan');
    INSERT INTO _excursions_v(parent_id,version_title) SELECT id,title FROM excursions;
  `);
  const snapshot = async (table, order) => (await pool.query(`SELECT * FROM ${table} ORDER BY ${order}`)).rows;
  const routes = await snapshot("routes","title,id");
  const tours = await snapshot("excursions","updated_at DESC,id");
  const rv = await snapshot("_routes_v","id");
  const ev = await snapshot("_excursions_v","id");
  await db.transaction(async(tx)=>up({db:tx}));
  for(const [table, expected] of [["routes",routes],["excursions",tours]]) {
    const actual=await snapshot(table,"_order,id");
    assert.deepEqual(actual.map(({_order,recommended,...rest})=>rest),expected);
    assert(actual.every(row=>row.recommended===false));
    assert.equal(new Set(actual.map(row=>row._order)).size,150);
    assert.deepEqual(actual.map(row=>row._order),actual.map(row=>row._order).sort());
  }
  for(const [version, live, expected] of [["_routes_v","routes",rv],["_excursions_v","excursions",ev]]) {
    const actual=await snapshot(version,"id");
    assert.deepEqual(actual.map(({version__order,version_recommended,...rest})=>rest),expected);
    assert(actual.every(row=>row.version_recommended===false));
    const {rows}=await pool.query(`SELECT count(*)::int count FROM ${version} v JOIN ${live} l ON l.id=v.parent_id WHERE v.version__order IS DISTINCT FROM l._order`);
    assert.equal(rows[0].count,0);
  }
  const cols=await pool.query("select table_name,column_name,collation_name from information_schema.columns where table_schema='public' and column_name in ('_order','version__order')");
  assert.equal(cols.rows.length,4);assert(cols.rows.every(row=>row.collation_name==="C"));
  const idx=await pool.query("select indexname from pg_indexes where schemaname='public' and indexname in ('routes__order_idx','excursions__order_idx','_routes_v_version_version__order_idx','_excursions_v_version_version__order_idx')");
  assert.equal(idx.rows.length,4);
  await pool.query("UPDATE routes SET recommended=true WHERE id=1");
  const saved=await snapshot("routes","_order,id");
  await assert.rejects(down(), /retains editorial data/);
  await assert.rejects(db.transaction(async(tx)=>up({db:tx})), /failed query|already exists/i);
  assert.deepEqual(await snapshot("routes","_order,id"),saved);
  assert.equal((await pool.query("SELECT count(*)::int count FROM leads")).rows[0].count,0);
  console.log("PASS: exact isolated database/role, 300 records and 301 versions preserved, deterministic C order+indexes, no recommendation/isFeatured mutation, blocked destructive down/re-run, zero leads");
} finally { await pool.end(); }