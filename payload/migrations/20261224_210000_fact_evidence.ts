import {sql,type MigrateUpArgs,type MigrateDownArgs} from "@payloadcms/db-postgres";
import {FACT_TARGETS_V1 as FACT_TARGETS} from "../../lib/admin/fact-evidence-fields-v1";
const FACT_TARGET_TYPES=Object.keys(FACT_TARGETS) as (keyof typeof FACT_TARGETS)[];

// All SQL identifiers/labels below are compiled from the fixed source-controlled contract,
// never from a request, content value, URL or dynamic city.
const ident=(s:string)=>{if(!/^[a-z][a-z0-9_]*$/u.test(s))throw Error("Invalid evidence identifier");return '"'+s+'"';};
const literal=(s:string)=>"'"+s.replace(/'/gu,"''")+"'";
const keys=FACT_TARGET_TYPES.flatMap(target=>Object.entries(FACT_TARGETS[target].fields).map(([key,field])=>({target,key,field})));
const projectedColumn=(column:string)=>{
 if(column==="start_date"||column==="end_date"){
  // JSON timestamp text includes the session offset. Normalize to UTC before hashing.
  return "to_char((row_data ->> "+literal(column)+")::timestamptz AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"')";
 }
 if(["coordinates_lat","coordinates_lng","latitude","longitude","year","duration","distance"].includes(column))return "trim_scale((row_data ->> "+literal(column)+")::numeric)";
 return "row_data -> "+literal(column);
};
const claimCases=keys.map(({target,key,field})=>"WHEN "+literal(target+":"+key)+" THEN jsonb_build_object("+Object.entries(field.columns).map(([label,column])=>literal(label)+", "+projectedColumn(column)).join(", ")+")").join("\n");
const allowedPairs=keys.map(({target,key})=>literal(target+":"+key)).join(",");
const triggerStatements=FACT_TARGET_TYPES.map(table=>"CREATE TRIGGER fact_evidence_invalidate AFTER UPDATE OR DELETE ON public."+ident(table)+" FOR EACH ROW EXECUTE FUNCTION public.fact_evidence_invalidate();").join("\n");
const dropTriggers=FACT_TARGET_TYPES.map(table=>"DROP TRIGGER fact_evidence_invalidate ON public."+ident(table)+";").join("\n");

export async function up({db}:MigrateUpArgs):Promise<void>{
 await db.execute(sql.raw([
 "CREATE FUNCTION public.fact_evidence_claim(row_data jsonb, target_type text, field_key text) RETURNS jsonb",
 "LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,public AS $$ SELECT CASE target_type||':'||field_key "+claimCases+" ELSE NULL END $$;",
 "CREATE FUNCTION public.fact_evidence_claim_hash(value jsonb) RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$ SELECT encode(sha256(convert_to(value::text,'UTF8')),'hex') $$;",
 "CREATE TABLE public.fact_evidence(",
 " id bigserial PRIMARY KEY, city_id text NOT NULL DEFAULT 'irkutsk', target_type text NOT NULL, target_id integer NOT NULL CHECK(target_id>0), field_key text NOT NULL,",
 " claim_hash text, target_deleted boolean NOT NULL DEFAULT false, state text NOT NULL, source_kind text, source_url text, source_note text,",
 " checked_date date, next_review_date date, checked_by integer, comment text, revision integer NOT NULL DEFAULT 1 CHECK(revision>0),",
 " updated_by integer, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),",
 " CONSTRAINT fact_evidence_scope UNIQUE(city_id,target_type,target_id,field_key),",
 " CONSTRAINT fact_evidence_city CHECK(city_id='irkutsk'),",
 " CONSTRAINT fact_evidence_target_field CHECK(target_type||':'||field_key IN ("+allowedPairs+")),",
 " CONSTRAINT fact_evidence_claim_missing CHECK((target_deleted AND claim_hash IS NULL AND state='unverified') OR (NOT target_deleted AND claim_hash IS NOT NULL AND claim_hash ~ '^[a-f0-9]{64}$')),",
 " CONSTRAINT fact_evidence_state CHECK(state IN ('unverified','verified','outdated','disputed')),",
 " CONSTRAINT fact_evidence_source CHECK(source_kind IS NULL OR source_kind IN ('official','service','editorial','personal-confirmation')),",
 " CONSTRAINT fact_evidence_url CHECK(source_url IS NULL OR (length(source_url)<=2048 AND source_url ~* '^https?://')),",
 " CONSTRAINT fact_evidence_notes CHECK(coalesce(length(source_note),0)<=2000 AND coalesce(length(comment),0)<=2000),",
 " CONSTRAINT fact_evidence_dates CHECK((checked_date IS NULL)=(checked_by IS NULL) AND (next_review_date IS NULL OR (checked_date IS NOT NULL AND next_review_date>checked_date))),",
 " CONSTRAINT fact_evidence_verified CHECK(state<>'verified' OR (source_kind IS NOT NULL AND (nullif(btrim(source_url),'') IS NOT NULL OR nullif(btrim(source_note),'') IS NOT NULL) AND checked_date IS NOT NULL AND next_review_date IS NOT NULL AND checked_by IS NOT NULL AND NOT target_deleted)),",
 " CONSTRAINT fact_evidence_disputed CHECK(state<>'disputed' OR nullif(btrim(comment),'') IS NOT NULL)",
 ");",
 "CREATE INDEX fact_evidence_due_idx ON public.fact_evidence(city_id,state,next_review_date);",
 "CREATE TABLE public.fact_evidence_audit(",
 " id bigserial PRIMARY KEY, evidence_id bigint NOT NULL REFERENCES public.fact_evidence(id) ON DELETE RESTRICT,",
 " revision integer NOT NULL CHECK(revision>0), actor_id integer, action text NOT NULL, previous_value jsonb, current_value jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),",
 " CONSTRAINT fact_evidence_audit_revision UNIQUE(evidence_id,revision),",
 " CONSTRAINT fact_evidence_audit_actor CHECK((action='reviewed' AND actor_id IS NOT NULL) OR (action IN ('claim_changed','target_deleted') AND actor_id IS NULL))",
 ");",
 "CREATE FUNCTION public.fact_evidence_audit_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$ BEGIN RAISE EXCEPTION 'Fact evidence audit is immutable'; END $$;",
 "CREATE TRIGGER fact_evidence_audit_no_update_delete BEFORE UPDATE OR DELETE ON public.fact_evidence_audit FOR EACH ROW EXECUTE FUNCTION public.fact_evidence_audit_immutable();",
 "CREATE FUNCTION public.fact_evidence_invalidate() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$",
 "DECLARE fact public.fact_evidence%ROWTYPE; changed public.fact_evidence%ROWTYPE; hash_now text; reason text;",
 "BEGIN",
 " FOR fact IN SELECT * FROM public.fact_evidence WHERE city_id='irkutsk' AND target_type=TG_TABLE_NAME AND target_id=OLD.id FOR UPDATE LOOP",
 "   IF TG_OP='DELETE' THEN hash_now:=NULL; reason:='target_deleted'; ELSE hash_now:=public.fact_evidence_claim_hash(public.fact_evidence_claim(to_jsonb(NEW),TG_TABLE_NAME,fact.field_key)); reason:='claim_changed'; END IF;",
 "   IF TG_OP='DELETE' OR fact.claim_hash IS DISTINCT FROM hash_now THEN",
 "     UPDATE public.fact_evidence SET claim_hash=hash_now,target_deleted=(TG_OP='DELETE'),state='unverified',source_kind=NULL,source_url=NULL,source_note=NULL,checked_date=NULL,next_review_date=NULL,checked_by=NULL,comment=NULL,updated_by=NULL,updated_at=now(),revision=revision+1 WHERE id=fact.id RETURNING * INTO changed;",
 "     INSERT INTO public.fact_evidence_audit(evidence_id,revision,actor_id,action,previous_value,current_value) VALUES(changed.id,changed.revision,NULL,reason,to_jsonb(fact),to_jsonb(changed));",
 "   END IF;",
 " END LOOP;",
 " IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;",
 "END $$;",
 triggerStatements,
 ].join("\n")));
}
export async function down({db}:MigrateDownArgs):Promise<void>{
 await db.execute(sql.raw([
 "DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.fact_evidence) OR EXISTS(SELECT 1 FROM public.fact_evidence_audit) THEN RAISE EXCEPTION 'Fact evidence has reviews; retain ledger'; END IF; END $$;",
 dropTriggers,
 "DROP FUNCTION public.fact_evidence_invalidate();",
 "DROP TRIGGER fact_evidence_audit_no_update_delete ON public.fact_evidence_audit; DROP FUNCTION public.fact_evidence_audit_immutable();",
 "DROP TABLE public.fact_evidence_audit; DROP TABLE public.fact_evidence; DROP FUNCTION public.fact_evidence_claim_hash(jsonb); DROP FUNCTION public.fact_evidence_claim(jsonb,text,text);",
 ].join("\n")));
}
