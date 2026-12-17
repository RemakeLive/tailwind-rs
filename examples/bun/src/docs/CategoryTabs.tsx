import type { JSX } from "preact";

import type { Category } from "../catalog.ts";
import { categoryDefinitions } from "../catalog.ts";
import { formatHashRoute } from "../hooks/useHashRoute.ts";
import { cn } from "../lib/cn.ts";

interface CategoryTabsProps {
  readonly activeCategory?: Category;
  readonly onNavigate?: (event: JSX.TargetedMouseEvent<HTMLAnchorElement>) => void;
}

export function CategoryTabs({ activeCategory, onNavigate }: CategoryTabsProps) {
  const links = [
    { value: undefined, label: "All components", href: formatHashRoute() },
    ...categoryDefinitions.map(category => ({ value: category.value as Category | undefined, label: category.label, href: formatHashRoute(category.value) }))
  ];
  return (
    <nav className="category-link-nav" aria-label="Component categories">
      {links.map(link => {
        const active = link.value === activeCategory;
        return <a key={link.label} className={cn("category-link", active && "category-link-active")} href={link.href} onClick={onNavigate} aria-current={active ? "page" : undefined}>{link.label}</a>;
      })}
    </nav>
  );
}
