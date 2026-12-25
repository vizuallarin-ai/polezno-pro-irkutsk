/** Tiny disposable PG16.15 fixture. Never run on an existing populated DB. */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import pg from "pg";
import {
  localPgDumpCommand, snapshotDataDumpArgs, SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS,
  SNAPSHOT_SEQUENCE_OWNERSHIP_SQL, validateSnapshotSequenceOwnership,
  SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256, SNAPSHOT_FINGERPRINT_VERSION,
  snapshotsHaveCompatibleContent,
} from "../lib/external-release-pipeline.mjs";
const url=new URL(process.env.FINGERPRINT_FIXTURE_URL??"");
const database=url.pathname.slice(1),role=url.username;
assert.match(database,/^irkportal_phase15_rel\d{14}[a-f0-9]{6}$/);
assert.match(role,/^phase15_builder_fingerprint_[a-f0-9]+$/);
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.port,"5432");
assert(!url.search&&!url.hash);assert.equal(process.env.FINGERPRINT_FIXTURE_WRITE,database);
const pgDump=localPgDumpCommand(process.env.IRKPORTAL_LOCAL_PG_DUMP);
const version=spawnSync(pgDump,["--version"],{encoding:"utf8"});assert.equal(version.status,0);assert.match(version.stdout,/^pg_dump \(PostgreSQL\) 16\.15(?:\s|$)/);
const conn=new pg.Client({connectionString:url.toString()});await conn.connect();
try{
 const identity=(await conn.query("SELECT current_database() db,current_user role,(SELECT rolsuper FROM pg_roles WHERE rolname=current_user) super")).rows[0];
 assert.deepEqual(identity,{db:database,role,super:false});
 const inventory=(await conn.query("SELECT count(*)::int count FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public'")).rows[0].count;assert.equal(inventory,0,"fixture DB must be completely empty");
 for(const [,table] of SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS) await conn.query(`CREATE TABLE public."${table}"(id serial primary key, payload text, shadow integer)`);
 await conn.query("CREATE TABLE public.owner_lead_inbox(id text primary key); CREATE TABLE public.public_lead_intake(id text primary key); CREATE TABLE public.articles(id serial primary key,payload text); CREATE SEQUENCE public.leads_unreviewed_seq OWNED BY public.leads.shadow; CREATE SEQUENCE public.unowned_seq;");
 const ownership=async()=>(await conn.query(SNAPSHOT_SEQUENCE_OWNERSHIP_SQL)).rows[0].coalesce;
 assert.equal(validateSnapshotSequenceOwnership(await ownership()),SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256);
 async function fingerprint(){
  const proof=await ownership(),args=snapshotDataDumpArgs(database,proof);
  const result=spawnSync(pgDump,args,{env:{...process.env,PGHOST:url.hostname,PGPORT:url.port,PGUSER:role,PGPASSWORD:decodeURIComponent(url.password),PGOPTIONS:"-c timezone=UTC"},maxBuffer:8*1024*1024});
  assert.equal(result.status,0,"pg_dump failed (raw stream hidden)");
  const text=result.stdout.toString("utf8").replace(/^(-- Dumped (?:from database|by pg_dump) version .*)\r?\n/gm,"");
  for(const [seq] of SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS) assert(!text.includes("setval('public."+seq+"'"),"approved sequence setval present");
  for(const seq of ["articles_id_seq","leads_unreviewed_seq","unowned_seq"])assert(text.includes("setval('public."+seq+"'"),"included/unknown sequence absent");
  assert.equal(validateSnapshotSequenceOwnership(await ownership()),SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256);
  return {fingerprintVersion:SNAPSHOT_FINGERPRINT_VERSION,sequenceOwnershipSha256:SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256,pgDumpVersion:version.stdout.trim(),dataFingerprint:createHash("sha256").update(text).digest("hex")};
 }
 const base=await fingerprint();
 for(const [,table] of SNAPSHOT_EXCLUDED_SEQUENCE_OWNERS) await conn.query(`INSERT INTO public."${table}"(payload) VALUES ('synthetic only')`);
 await conn.query("INSERT INTO public.owner_lead_inbox VALUES ('synthetic'); INSERT INTO public.public_lead_intake VALUES ('synthetic');");
 const operational=await fingerprint();assert(snapshotsHaveCompatibleContent(base,operational),"excluded rows and all 12 sequence advances changed V2 hash");
 await conn.query("INSERT INTO public.articles(payload) VALUES ('included synthetic');");const includedRow=await fingerprint();assert(!snapshotsHaveCompatibleContent(operational,includedRow));
 await conn.query("SELECT nextval('public.articles_id_seq')");const includedSeq=await fingerprint();assert(!snapshotsHaveCompatibleContent(includedRow,includedSeq));
 await conn.query("SELECT nextval('public.leads_unreviewed_seq')");const unknown=await fingerprint();assert(!snapshotsHaveCompatibleContent(includedSeq,unknown));
 await conn.query("SELECT nextval('public.unowned_seq')");assert(!snapshotsHaveCompatibleContent(unknown,await fingerprint()));
 await conn.query("ALTER SEQUENCE public.leads_id_seq OWNED BY NONE");await assert.rejects(async()=>validateSnapshotSequenceOwnership(await ownership()),/ownership/);
 await conn.query("ALTER SEQUENCE public.leads_id_seq OWNED BY public.articles.id");await assert.rejects(async()=>validateSnapshotSequenceOwnership(await ownership()),/ownership/);
 await conn.query("ALTER SEQUENCE public.leads_id_seq OWNED BY public.leads.id");assert.equal(validateSnapshotSequenceOwnership(await ownership()),SNAPSHOT_SEQUENCE_OWNERSHIP_SHA256);
 assert(!snapshotsHaveCompatibleContent({pgDumpVersion:base.pgDumpVersion,dataFingerprint:base.dataFingerprint},base));
 console.log(JSON.stringify({status:"PASS",database,role,pgDumpVersion:version.stdout.trim(),approvedSequences:12,unchangedExcludedFingerprint:base.dataFingerprint,includedRowChanged:true,includedSequenceChanged:true,unknownOwnedAndUnownedSequenceChanged:true,unownedOrExchangedApprovedSequenceRefused:true,oldManifestRefused:true}));
} finally {await conn.end();}