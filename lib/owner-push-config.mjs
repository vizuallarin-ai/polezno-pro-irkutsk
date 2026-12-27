// No arbitrary URL, redirects, or user-chosen destination. Exact browser vendor hosts only.
const PUSH_HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", "notify.windows.com"]);
const allowedPushHost = host => PUSH_HOSTS.has(host) || host.endsWith(".notify.windows.com");
function b64u(s,n) {
 if(typeof s!=="string"||! /^[A-Za-z0-9_-]+$/.test(s)||s.length>128) return null;
 const b=Buffer.from(s,"base64url");
 return b.length===n && b.toString("base64url")===s ? b : null;
}
export function normalizePushEndpoint(value) {
 if(typeof value!=="string"||value.length>2048) return null;
 try {
  const u=new URL(value);
  if(u.protocol!=="https:"||u.port||u.username||u.password||u.hash||!allowedPushHost(u.hostname)||u.pathname.length<2) return null;
  return u.href;
 } catch {return null;}
}
export function validatePushSubscription(value) {
 if(!value||typeof value!=="object") return null;
 const endpoint=normalizePushEndpoint(value.endpoint);
 if(!endpoint||!b64u(value.keys?.auth,16)||b64u(value.keys?.p256dh,65)?.[0]!==4) return null;
 return {endpoint,keys:{auth:value.keys.auth,p256dh:value.keys.p256dh}};
}
/** Production has exactly one explicitly authorized owner (PostgreSQL integer ID).
 * Missing, malformed, list-valued or oversized IDs fail closed. Never return this
 * server-only value in a response or include it in delivery payloads. */
export function ownerPushPilotId(value) {
 if(typeof value!=="string"||! /^[1-9]\d{0,9}$/u.test(value))return null;
 const id=Number(value);return Number.isSafeInteger(id)&&id<=2147483647?id:null;
}
export function ownerPushOrigin(value) {
 if(typeof value!=="string"||!value)return null;
 try{
  const u=new URL(value);
  if(u.username||u.password||u.pathname!=="/"||u.search||u.hash)return null;
  if(u.protocol!=="https:"&&!(u.protocol==="http:"&&["127.0.0.1","localhost"].includes(u.hostname)))return null;
  return u.origin;
 }catch{return null;}
}
export function ownerPushAuthorized(config,id) {
 return Boolean(config&&Number.isSafeInteger(id)&&id>0&&config.ownerId===id);
}
export function ownerPushConfig(env=process.env) {
 if(env.OWNER_PUSH_ENABLED!=="true") return null;
 const ownerId=ownerPushPilotId(env.OWNER_PUSH_OWNER_ID);if(ownerId===null)return null;
 const {OWNER_PUSH_VAPID_PUBLIC_KEY:publicKey,OWNER_PUSH_VAPID_PRIVATE_KEY:privateKey,OWNER_PUSH_VAPID_SUBJECT:subject}=env;
 if(b64u(publicKey,65)?.[0]!==4||!b64u(privateKey,32)||typeof subject!=="string") return null;
 // Require an explicit operational contact URI; never derive it from a request.
 if(!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(subject)) return null;
 return {ownerId,publicKey,privateKey,subject};
}
