import { strict as assert } from "node:assert";
import { test } from "node:test";
import { parseCrmCommand,missingCrmPrecondition } from "../lib/leads/command-contract";
import { crmRevision,equalDigest,commandFingerprint,receiptKeyHash } from "../lib/leads/command-revision";
const envelope={version:1,leadId:42,expectedRevision:"a".repeat(64),commandKey:"01234567-89ab-4cde-8f01-23456789abcd"};
test("strict versioned command envelopes and stale-client preconditions",()=>{
 assert(missingCrmPrecondition({kind:"claim",leadId:42}));assert(!missingCrmPrecondition({}));assert(!missingCrmPrecondition({...envelope,kind:"claim"}));
 assert.deepEqual(parseCrmCommand({...envelope,kind:"claim"}),{...envelope,kind:"claim"});
 for(const body of [{...envelope,kind:"claim",actorId:7},{...envelope,kind:"claim",version:2},{...envelope,kind:"claim",expectedRevision:"x"},{...envelope,kind:"claim",commandKey:"bad"},{...envelope,kind:"assign",coordinatorId:0},{...envelope,kind:"follow_up",nextContactAt:"2027-02-31T12:00:00Z"},{...envelope,kind:"contact_received",occurredAt:"2026-12-24T12:00:00Z",channel:"email",attested:false},{...envelope,kind:"contact_attempt",occurredAt:"2026-12-24T12:00:00Z",channel:"email",attested:true,outcome:"customer_response"},{...envelope,kind:"contact_received",occurredAt:"2026-12-24T12:00:00Z",channel:"email",attested:true,to:"client@example.invalid"}])assert.equal(parseCrmCommand(body),null,JSON.stringify(body));
});
test("contact event contract uses only typed attestation, canonical time and outcome",()=>{
 assert.deepEqual(parseCrmCommand({...envelope,kind:"contact_received",occurredAt:"2026-12-24T12:00:00Z",channel:"email",attested:true}),{...envelope,kind:"contact_received",occurredAt:"2026-12-24T12:00:00.000Z",channel:"email",outcome:"customer_response",attested:true});
 assert(parseCrmCommand({...envelope,kind:"contact_attempt",occurredAt:"2026-12-24T12:00:00Z",channel:"max",attested:true,outcome:"no_response"}));
 assert.equal(parseCrmCommand({...envelope,kind:"contact_attempt",occurredAt:"2026-12-24T12:00:00Z",channel:"other",attested:true,outcome:"freeform PII"}),null);
});
test("opaque revision binds current actor/role, lead, assignment version and receipt version",()=>{
 const actor={id:1,role:"admin" as const},row={id:42,lead_version:"123",assignment_version:null,activity_version:null};const secret="unit-test-only-not-a-real-secret";const rev=crmRevision(actor,row,secret);assert.match(rev,/^[a-f0-9]{64}$/);assert(equalDigest(rev,crmRevision(actor,row,secret)));
 for(const next of [{...row,id:43},{...row,lead_version:"124"},{...row,assignment_version:"124"},{...row,activity_version:"1"}])assert(!equalDigest(rev,crmRevision(actor,next,secret)));
 assert(!equalDigest(rev,crmRevision({...actor,id:2},row,secret)));assert(!equalDigest(rev,crmRevision({...actor,role:"coordinator"},row,secret)));assert.throws(()=>crmRevision(actor,row,""));assert.equal(equalDigest(rev,"garbage"),false);
});
test("canonical fingerprints are stable for exact logical retry and change when key body/revision changes",()=>{
 const c1=parseCrmCommand({...envelope,kind:"follow_up",nextContactAt:"2027-01-02T00:10:00Z"})!,c2=parseCrmCommand({kind:"follow_up",nextContactAt:"2027-01-02T00:10:00.000Z",...envelope})!;assert.equal(commandFingerprint(c1),commandFingerprint(c2));assert.notEqual(commandFingerprint(c1),commandFingerprint({...c1,expectedRevision:"b".repeat(64)}));assert.notEqual(commandFingerprint(c1),commandFingerprint({...c1,leadId:43}));assert.equal(receiptKeyHash(envelope.commandKey),receiptKeyHash(envelope.commandKey.toUpperCase()));assert(!receiptKeyHash(envelope.commandKey).includes(envelope.commandKey));
});
