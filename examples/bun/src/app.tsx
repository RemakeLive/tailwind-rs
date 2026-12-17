import { render, type JSX } from "preact";
import { useEffect, useState } from "preact/hooks";

import { catalog, searchCatalog } from "./catalog.ts";
import { AppShell } from "./docs/AppShell.tsx";
import { CatalogIndex } from "./docs/CatalogIndex.tsx";
import { ComponentPage } from "./docs/ComponentPage.tsx";
import { ComponentSidebar } from "./docs/ComponentSidebar.tsx";
import { formatHashRoute, useHashRoute } from "./hooks/useHashRoute.ts";

function App() {
  const { route } = useHashRoute({});
  const [searchQuery, setSearchQuery] = useState("");
  const selectedItem = route.slug ? catalog.find(item => item.slug === route.slug && (!route.category || route.category === item.category)) : undefined;
  const activeCategory = selectedItem?.category ?? route.category;
  const query = searchQuery.trim();
  const visibleItems = query ? searchCatalog(query) : catalog.filter(item => !activeCategory || item.category === activeCategory);
  const unknownRoute = Boolean(route.slug && !selectedItem);
  const showSidebar = Boolean(activeCategory && !query);

  function clearSearchOnLink(event: JSX.TargetedMouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) setSearchQuery("");
  }

  useEffect(() => {
    setSearchQuery("");
  }, [route.category, route.slug]);

  let content;
  if (query) {
    content = <CatalogIndex items={visibleItems} activeCategory={activeCategory} query={query} onNavigate={clearSearchOnLink} />;
  } else if (unknownRoute) {
    content = (
      <section className="not-found-panel" aria-labelledby="not-found-title">
        <span className="eyebrow">Not found</span>
        <h1 id="not-found-title">This component route does not exist.</h1>
        <p>The gallery no longer falls back silently to another component. Return to the index or choose a category link above.</p>
        <a className="button button-primary" href={formatHashRoute()}>Back to all components</a>
      </section>
    );
  } else if (selectedItem) {
    content = <ComponentPage key={selectedItem.slug} item={selectedItem} category={selectedItem.category} />;
  } else {
    content = <CatalogIndex items={visibleItems} activeCategory={activeCategory} />;
  }

  return (
    <AppShell
      activeCategory={activeCategory}
      searchQuery={searchQuery}
      searchResultCount={visibleItems.length}
      onSearchChange={setSearchQuery}
      onNavigate={clearSearchOnLink}
    >
      <main className={showSidebar ? "page-width docs-layout" : "page-width docs-layout docs-layout-index"}>
        {showSidebar && activeCategory ? (
          <ComponentSidebar
            category={activeCategory}
            items={visibleItems}
            activeSlug={selectedItem?.slug}
          />
        ) : null}
        <section id="docs-main" className="docs-main" tabIndex={-1}>
          {content}
        </section>
      </main>
    </AppShell>
  );
}

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Bun example is missing the #app mount point.");
render(<App />, root);
