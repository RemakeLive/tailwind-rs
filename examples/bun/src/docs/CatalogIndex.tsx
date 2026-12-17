import type { CatalogItem, Category } from "../catalog.ts";
import { categoryDefinitions, getCategoryLabel } from "../catalog.ts";
import { formatHashRoute } from "../hooks/useHashRoute.ts";
import type { JSX } from "preact";

interface CatalogIndexProps {
  readonly items: readonly CatalogItem[];
  readonly activeCategory?: Category;
  readonly query?: string;
  readonly onNavigate?: (event: JSX.TargetedMouseEvent<HTMLAnchorElement>) => void;
}

export function CatalogIndex({ items, activeCategory, query = "", onNavigate }: CatalogIndexProps) {
  const searching = query.length > 0;
  const landing = !searching && !activeCategory;
  const groups = categoryDefinitions
    .map(category => ({
      category: category.value,
      label: category.label,
      items: items.filter(item => item.category === category.value).sort((a, b) => a.name.localeCompare(b.name))
    }))
    .filter(group => group.items.length > 0);

  return (
    <div className="catalog-index">
      {landing ? (
        <header className="masthead">
          <div className="masthead-inner">
            <span className="eyebrow">WindRust / Bun + Preact</span>
            <h1>Component gallery</h1>
            <p>Focused, deterministic examples inspired by common component-library patterns. Every page is rendered locally with literal WindRust classes, scoped authored CSS, and no runtime CSS framework.</p>
            <nav className="masthead-links" aria-label="Component categories">
              {categoryDefinitions.map(category => <a key={category.value} href={formatHashRoute(category.value)} onClick={onNavigate}>{category.label}</a>)}
            </nav>
          </div>
        </header>
      ) : (
        <header className="component-page-header">
          <span className="eyebrow">{searching ? "Search" : "Category"}</span>
          <h1>{searching ? `Results for “${query}”` : activeCategory ? getCategoryLabel(activeCategory) : "Components"}</h1>
          <p>{searching ? `${items.length} matching ${items.length === 1 ? "component" : "components"}.` : "Choose a focused example from this category."}</p>
        </header>
      )}
      {groups.length === 0 ? (
        <section className="not-found-panel" aria-labelledby="empty-results-title">
          <span className="eyebrow">No results</span>
          <h2 id="empty-results-title">No components match “{query}”.</h2>
          <p>Try a broader term such as “input”, “gallery”, “dialog”, or “bottom navigation”.</p>
          <a className="button button-outline" href={formatHashRoute()} onClick={onNavigate}>Back to all components</a>
        </section>
      ) : groups.map(group => (
        <section className="catalog-category" key={group.category} aria-labelledby={`catalog-${group.category}`}>
          <div className="catalog-category-heading">
            <h2 id={`catalog-${group.category}`}>{group.label}</h2>
            <span className="catalog-count">{group.items.length} {group.items.length === 1 ? "component" : "components"}</span>
          </div>
          <div className="catalog-grid">
            {group.items.map(item => (
              <a key={item.slug} className="catalog-card" href={formatHashRoute(item.category, item.slug)} onClick={onNavigate}>
                <strong>{item.name}</strong>
                <span>{item.description}</span>
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
