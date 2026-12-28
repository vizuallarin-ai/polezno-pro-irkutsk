import type {PhotoDoc} from "../lib/photo-adapter";
import type {PhotoDayGeometryProof} from "../lib/home-freshness/photo-day";
import {photoDayGeometry} from "../lib/photo-day-card-framing";
/** Mock decoded proof ONLY for existing pure projection fixture rows. Real
 * server tests generate actual image bytes and probe orientation separately. */
export function syntheticGeometryProofs(docs:readonly PhotoDoc[]){
 const proofs=new Map<number,PhotoDayGeometryProof>();
 for(const doc of docs){
  const m=doc.image;
  if(typeof doc.id!=="number"||!m||typeof m!=="object"||typeof m.id!=="number"||typeof m.url!=="string")continue;
  const g=photoDayGeometry(m.width,m.height);
  if(g)proofs.set(doc.id,{mediaId:m.id,imageSrc:m.url,width:g.width,height:g.height});
 }
 return proofs;
}
