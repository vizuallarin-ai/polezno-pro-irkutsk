/** Server-only cryptography for Yandex Maps API WithTTL.
 * The public browser receives only same-origin image bytes, not these URLs.
 * https://yandex.ru/maps-api/docs/common/security/signature_usage.html
 */
import {createHmac} from "node:crypto";

export function decodeTileSigningSecret(encoded:string|undefined):Buffer|null {
  // Canonical URL-safe base64 with optional standard padding. Refuse weak or
  // malformed input rather than silently decoding or inventing a secret.
  if(!encoded||! /^[A-Za-z0-9_-]+={0,2}$/.test(encoded)||encoded.length>172)return null;
  const bare=encoded.replace(/=+$/,"");
  if(bare.length%4===1)return null;
  const bytes=Buffer.from(bare,"base64url");
  if(bytes.length<16||bytes.length>128||bytes.toString("base64url")!==bare)return null;
  const padded=bare+"=".repeat((4-bare.length%4)%4);
  return encoded===bare||encoded===padded?bytes:null;
}

export function signTileRequestWithTTL(unsignedPathAndQuery:string,secret:Buffer,now:Date=new Date()):string {
  // Provider example uses ISO UTC year-month-day despite a typo in format prose.
  const utcHour=now.toISOString().slice(0,13)+":00:00Z";
  const temporal=createHmac("sha256",secret).update(utcHour,"utf8").digest();
  // Keep base64 padding, as in provider examples, use URL-safe alphabet.
  return createHmac("sha256",temporal).update(unsignedPathAndQuery,"utf8").digest("base64")
    .replace(/\+/g,"-").replace(/\//g,"_");
}