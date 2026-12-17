import type { ComponentType } from "preact";

export const categoryDefinitions = [
  { value: "actions", label: "Actions" },
  { value: "data-display", label: "Data display" },
  { value: "navigation", label: "Navigation" },
  { value: "feedback", label: "Feedback" },
  { value: "data-input", label: "Data input" },
  { value: "layout", label: "Layout" },
  { value: "mockup", label: "Mockup" },
  { value: "tools", label: "Tools" }
] as const;

export type Category = typeof categoryDefinitions[number]["value"];

export interface CatalogItem {
  readonly slug: string;
  readonly name: string;
  readonly category: Category;
  readonly description: string;
  readonly demo: ComponentType;
  readonly code?: string;
  readonly css?: string;
  readonly keywords?: readonly string[];
}

export function getCategoryLabel(category: Category): string {
  return categoryDefinitions.find(item => item.value === category)?.label ?? category;
}
