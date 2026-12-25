import config from "../../payload.config";
import "@payloadcms/next/css";
import type { ServerFunctionClient } from "payload";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import React from "react";
import {OwnerBadgeSessionBridge} from "@/payload/components/OwnerBadgeSessionBridge";

import { importMap } from "./admin/importMap.js";
import "../design-system/brand-colors.css";
import "./custom.scss";

type Args = {
  children: React.ReactNode;
};

const serverFunction: ServerFunctionClient = async function (args) {
  "use server";
  return handleServerFunctions({
    ...args,
    config,
    importMap,
  });
};

export default function PayloadLayout({ children }: Args) {
  return (
    <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
      <OwnerBadgeSessionBridge />
      {children}
    </RootLayout>
  );
}
