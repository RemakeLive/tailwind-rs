import type { CatalogItem, Category } from "../catalog.ts";
import { getCategoryLabel } from "../catalog.ts";
import { formatHashRoute } from "../hooks/useHashRoute.ts";
import { Icon } from "../components/ui/Icon.tsx";
import { cn } from "../lib/cn.ts";

interface ComponentSidebarProps {
  readonly category: Category;
  readonly items: readonly CatalogItem[];
  readonly activeSlug?: string;
}

export function ComponentSidebar({ category, items, activeSlug }: ComponentSidebarProps) {
  const sortedItems = [...items].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <aside className="component-sidebar" aria-label="Component navigation">
      <div className="component-sidebar-heading">
        <div>
          <span className="eyebrow">Browse</span>
          <h2>Components</h2>
        </div>
        <span className="component-sidebar-count">{items.length}</span>
      </div>
      <label className="component-mobile-picker">
        <span className="sr-only">Choose a component</span>
        <select
          value={activeSlug ?? ""}
          onChange={event => {
            const item = sortedItems.find(candidate => candidate.slug === event.currentTarget.value);
            if (item) window.location.hash = formatHashRoute(item.category, item.slug).slice(1);
          }}
        >
          <option value="">Choose a component</option>
          {sortedItems.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
      </label>
      <p className="component-sidebar-context">{getCategoryLabel(category)}</p>
      <nav>
        <ul className="component-sidebar-list">
          <li>
            <a className="component-sidebar-link" href={formatHashRoute()}>
              <span>All components</span>
              <Icon name="chevron-right" className="h-3.5 w-3.5" />
            </a>
          </li>
          {sortedItems.map(item => (
            <li key={item.slug}>
              <a
                className={cn("component-sidebar-link", item.slug === activeSlug && "component-sidebar-link-active")}
                href={formatHashRoute(item.category, item.slug)}
                aria-current={item.slug === activeSlug ? "page" : undefined}
              >
                <span>{item.name}</span>
                <Icon name="chevron-right" className="h-3.5 w-3.5" />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
