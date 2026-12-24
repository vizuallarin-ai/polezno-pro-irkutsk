"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { broadcastOwnerBadgeCommand,ownerBadgeDisabled,postScopedOwnerBadgeCommand,type OwnerBadgeCommand } from "@/lib/owner-inbox-badge";

/** Reconcile only an already-installed owner worker when the admin session changes.
 * No auth state/count sent in the message: worker rechecks authenticated endpoint itself. */
export function OwnerBadgeSessionBridge(){
 const pathname=usePathname();
 useEffect(()=>{
  const reconcile=()=>{
   const command:OwnerBadgeCommand=pathname==="/admin/logout"||ownerBadgeDisabled()?"owner-badge-clear":"owner-badge-reconcile";
   void postScopedOwnerBadgeCommand(command);broadcastOwnerBadgeCommand(command);
  };
  reconcile();
  window.addEventListener("focus",reconcile);
  return()=>window.removeEventListener("focus",reconcile);
 },[pathname]);
 return null;
}
