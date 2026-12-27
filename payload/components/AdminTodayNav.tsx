"use client";

import { Link, useAuth, useConfig } from "@payloadcms/ui";
import { usePathname } from "next/navigation";
import { roleOf, type UserWithRole } from "../roles";

/** First nav entry points to the existing, role-aware Payload dashboard. */
export default function AdminTodayNav() {
  const { user } = useAuth<UserWithRole>();
  const { config } = useConfig();
  const pathname = usePathname();
  const href = config.routes.admin;
  if (!roleOf(user)) return null;

  const active = pathname === href || pathname === `${href}/`;
  return (
    <Link
      id="nav-today"
      className="nav__link"
      href={href}
      prefetch={false}
      aria-current={active ? "page" : undefined}
    >
      {active && <div className="nav__link-indicator" aria-hidden="true" />}
      <span className="nav__link-label">Сегодня</span>
    </Link>
  );
}
