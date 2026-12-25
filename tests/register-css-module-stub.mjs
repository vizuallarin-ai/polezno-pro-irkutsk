// Node 22 supports synchronous module hooks even with the project's older
// @types/node. Keep the CSS-module-only standalone render adapter in JS.
import {registerHooks} from "node:module";
registerHooks({load(url,ctx,next){
 if(url.endsWith(".module.css"))return {format:"module",shortCircuit:true,source:"export default new Proxy({}, {get:(_target,key)=>String(key)});"};
 return next(url,ctx);
}});
