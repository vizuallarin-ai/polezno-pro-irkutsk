export interface NavItem {
  id: string;
  href: string;
  label: string;
  placement?: "main" | "more" | "explore" | "opportunities" | "keepsakes";
  external?: boolean;
}
