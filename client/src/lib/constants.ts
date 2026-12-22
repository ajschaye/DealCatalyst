import { SAMPLE_USERS } from "@shared/sample-data";
import { IS_DEMO } from "./demo";

// Deal Stages
export const DEAL_STAGES = [
  { value: "Discovery", label: "Discovery" },
  { value: "Due Diligence", label: "Due Diligence" },
  { value: "Negotiation", label: "Negotiation" },
  { value: "Closed", label: "Closed" },
];

// Deal Types
export const DEAL_TYPES = [
  { value: "Investment", label: "Investment" },
  { value: "Partnership", label: "Partnership" },
  { value: "Vendor", label: "Vendor" },
  { value: "Acquisition", label: "Acquisition" },
];

// Business Units with their colors
export const DEFAULT_BUSINESS_UNITS = [
  { name: "Data Platforms", color: "#36B37E" },
  { name: "Cloud Services", color: "#00B8D9" },
  { name: "Enterprise Apps", color: "#FFAB00" },
  { name: "AI/ML Solutions", color: "#FF5630" },
];

// Stage colors for UI representation
const STAGE_COLORS: Record<string, string> = {
  "Discovery": "bg-primary bg-opacity-10 text-primary",
  "Due Diligence": "bg-info bg-opacity-10 text-info",
  "Negotiation": "bg-warning bg-opacity-10 text-warning",
  "Closed": "bg-success bg-opacity-10 text-success",
};

/** Older databases can hold stages that are no longer listed, so there is a colour for any name. */
export function stageColor(stage: string) {
  return STAGE_COLORS[stage] ?? "bg-muted-foreground bg-opacity-10 text-muted-foreground";
}

interface NavigationItem {
  name: string;
  icon: string;
  path?: string; // Without one, a click shows a "coming soon" notice
}

// Navigation items for sidebar
export const NAV_ITEMS: NavigationItem[] = [
  { name: "Dashboard", icon: "tachometer-alt", path: "/" },
  { name: "Companies", icon: "building" },
  { name: "Pipeline", icon: "chart-line" },
  { name: "Reports", icon: "file-alt" },
];

// Admin navigation items
export const ADMIN_NAV_ITEMS: NavigationItem[] = [
  { name: "Field Management", icon: "cog", path: "/admin/fields" },
  { name: "User Management", icon: "users" },
];

// Initial user for demonstration, the first sample user
export const CURRENT_USER = {
  ...SAMPLE_USERS[0],
  // The demo makes no request to another site, so it shows initials
  avatarUrl: IS_DEMO ? undefined : "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-1.2.1&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80",
};

// Custom field types
export const CUSTOM_FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "enum", label: "Dropdown" },
];
