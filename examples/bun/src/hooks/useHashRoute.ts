import { useEffect, useState } from "preact/hooks";

import { categoryDefinitions, type Category } from "../catalog/types.ts";

export interface HashRoute {
  readonly category?: Category;
  readonly slug?: string;
}

const knownCategories = new Set<Category>(categoryDefinitions.map(category => category.value));

function isCategory(value: string | undefined): value is Category {
  return value !== undefined && knownCategories.has(value as Category);
}

function decodePart(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Parses `#/category/slug`, `#/category`, and the shorter `#/components/slug` form. */
export function parseHashRoute(hash: string): HashRoute {
  const parts = hash.replace(/^#/, "").split("/").filter(Boolean).map(decodePart);
  if (parts.length === 0 || (parts.length === 1 && parts[0] === "components")) {
    return {};
  }

  if (parts[0] === "components") {
    return { slug: parts.slice(1).join("/") };
  }

  if (isCategory(parts[0])) {
    return { category: parts[0], slug: parts.length > 1 ? parts.slice(1).join("/") : undefined };
  }

  return { slug: parts.join("/") };
}

export function formatHashRoute(category?: Category, slug?: string): string {
  if (category) return slug ? `#/${category}/${slug}` : `#/${category}`;
  return slug ? `#/components/${slug}` : "#/components";
}

function readRoute(fallback: HashRoute): HashRoute {
  if (typeof window === "undefined" || !window.location.hash) {
    return fallback;
  }
  return parseHashRoute(window.location.hash);
}

/** Keeps the selected gallery route synchronized with the browser hash and history. */
export function useHashRoute(fallback: HashRoute) {
  const [route, setRoute] = useState<HashRoute>(() => readRoute(fallback));

  useEffect(() => {
    if (!window.location.hash) {
      window.history.replaceState(null, "", formatHashRoute(fallback.category, fallback.slug));
    }

    const onHashChange = () => setRoute(parseHashRoute(window.location.hash));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [fallback.category, fallback.slug]);

  function navigate(category?: Category, slug?: string) {
    const nextHash = formatHashRoute(category, slug);
    setRoute(parseHashRoute(nextHash));
    if (typeof window !== "undefined" && window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }

  return { route, navigate };
}
