import {useRef} from "react";
import type {MutableRefObject} from "react";
// One token per mounted form submission flow. All five forms replace themselves
// with a success state; a newly opened/re-mounted form is a new intentional flow.
// Keep the token even after ambiguous network failure OR body correction; only
// the server decides whether an earlier request committed.
export function createLeadSubmissionToken(cryptoImpl: Pick<Crypto,"randomUUID"|"getRandomValues">=globalThis.crypto):string{
 if(!cryptoImpl)throw new Error("Безопасная отправка временно недоступна.");
 if(typeof cryptoImpl.randomUUID==="function")return cryptoImpl.randomUUID();
 const bytes=cryptoImpl.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
}
export async function submitLeadWithToken(token:MutableRefObject<string|null>,init:RequestInit,transport:typeof fetch=fetch):Promise<Response>{
 token.current??=createLeadSubmissionToken();
 const headers=new Headers(init.headers);headers.set("Idempotency-Key",token.current);
 const res=await transport("/api/public/leads",{...init,headers});
 if(res.status===409)throw new Error("Эта заявка уже принята с другими данными. Для новой заявки откройте форму заново.");
 if(res.status===410)throw new Error("Эта заявка удалена. Для новой заявки откройте форму заново.");
 return res;
}
export function useIdempotentLeadSubmit(){
 const token=useRef<string|null>(null);
 return (init:RequestInit)=>submitLeadWithToken(token,init);
}

