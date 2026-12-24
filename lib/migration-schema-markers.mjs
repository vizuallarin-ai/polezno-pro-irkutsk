const bits={INSERT:4,DELETE:8,UPDATE:16};
/** PostgreSQL tgtype: row 1; before 2; insert/delete/update 4/8/16; instead 64. */
export function matchesTriggerMarker(row,[table,name,timing="AFTER",events=["INSERT"]]){
 return row.table_name===table&&row.trigger_name===name&&["O","A"].includes(row.tgenabled)
 &&(row.tgtype&1)===1&&(row.tgtype&64)===0&&((row.tgtype&2)!==0)===(timing==="BEFORE")
 &&(row.tgtype&28)===events.reduce((n,event)=>n|bits[event],0);
}

