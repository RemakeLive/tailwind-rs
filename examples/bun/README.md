# Bun + Preact component gallery

A documentation-style component explorer built with Bun, Preact, and the native WindRust compiler. Components are statically imported into one catalog, selected through hash URLs, and shown through focused pages plus categorized indexes — no router dependency, Tailwind runtime, daisyUI, or Flowbite package.

The registry is organized into eight categories:

- **Actions:** buttons and button groups, clipboard, dropdowns, floating actions, modal/dialog, popover, swap, and theme controls
- **Data display:** disclosure and content primitives, local galleries, typography, charts, QR fixture, video, tables, stats, and timeline
- **Navigation:** breadcrumbs, dock/bottom navigation, links, menus, navbar, pagination, sidebar, stepper, and tabs
- **Feedback:** alerts, aura emphasis, banners, progress, skeletons, spinner/loading, toast, and tooltip
- **Data input:** native form controls, forms, date/time/number inputs, datalist suggestions, OTP/pin input, validation, and selection controls
- **Layout:** dividers, drawer/offcanvas, footer, hero/jumbotron, indicators, joined controls, masks, and stacks
- **Mockup:** browser, code, phone, and window device frames
- **Tools:** the compiler Playground and motion/reduced-motion examples

The component names and scope are informed by the public [daisyUI component index](https://daisyui.com/components/) and the [Flowbite component documentation](https://flowbite.com/docs/components/accordion/). This is intentionally **not** a compatibility layer: the gallery does not copy their markup APIs, themes, JavaScript, paid blocks, or framework-specific behavior. Charts, Timepicker, Number Input, and native suggestions extend the gallery beyond the component indexes used here.

The catalog is the source of truth for navigation, search aliases, route reachability, and the displayed component count. The standalone device-mockups entry is deliberately omitted because the existing browser, code, phone, and window mockups already cover that pattern.

## Routes and search

- `#/components` is the landing overview with category sections.
- `#/<category>` shows one category index, such as `#/data-input`.
- `#/<category>/<slug>` is the canonical component URL, such as `#/data-input/datepicker`.
- The older alias form `#/components/<slug>` still resolves to the matching component.
- Unknown routes render an explicit not-found state instead of silently switching to another component.
- Search is multi-token and includes reference aliases such as “bottom navigation” for dock, “speed dial” for FAB, “dialog” for modal, “offcanvas” for drawer, “pin input” for OTP, and “device mockups” for the four mockup frames.

## Structure

```
src/
  app.tsx                 # explorer shell, route selection, and search state
  catalog.ts              # existing statically imported component registry + composition/search
  catalog/types.ts        # category definitions and catalog item types
  catalog/patterns.ts     # focused catalog expansion entries
  hooks/
    useHashRoute.ts       # refresh-safe hash routing
  docs/
    AppShell.tsx          # header, category navigation, and footer
    CatalogIndex.tsx      # overview, category index, and search results
    CategoryTabs.tsx      # top-level category links
    ComponentSidebar.tsx  # second-level component navigation
    ComponentPage.tsx     # selected component page
    ComponentSearch.tsx   # registry search input
    DemoFrame.tsx         # preview / TSX / CSS frame
    ExampleTabs.tsx       # variants and example tabs
    DemoPages.tsx         # re-exports the per-category page registry
    pages/                # one focused page module per catalog category
  components/
    ui/                   # shared primitives (Icon, Tabs)
    actions/              # Button, Clipboard, Dropdown, FAB, Modal, Popover, ...
    data-display/         # Accordion, Charts, Gallery, QR, Typography, Video, ...
    navigation/           # Breadcrumb, Dock, Link, MegaMenu, Menu, Navbar, ...
    feedback/             # Alert, Aura, Banner, Progress, Toast, Tooltip, ...
    data-input/           # Calendar, Combobox, Forms, date/time/number inputs, ...
    layout/               # Divider, Drawer, Footer, Hero, Indicator, Join, Mask, Stack
    mockup/               # Browser, Code, Phone, Window
    tools/Motion.tsx      # keyframes, transitions, loading demos
    index.ts              # barrel re-exporting component modules
  assets/                 # local qrencode SVG fixture and self-authored MP4 clip
  app.css                 # @apply recipes (buttons, badges, alerts, tabs, progress, etc.)
  style.css               # authored explorer layout and scoped pattern CSS
  lib/cn.ts               # minimal clsx-style class joiner used by components
  lab/
    CompilerLab.tsx       # interactive Playground page (Tools category)
    compile.ts            # Lab compile backend shared by the server route and verify
    route.ts              # POST /api/compile handler
    load-config.ts        # config loader, embedded via a Bun macro at bundle time
  server.ts               # Bun fullstack server (gallery route + Lab API route)
  verify.ts               # Bun.build() + catalog, route, asset, and CSS assertions
  production-build.ts     # production Bun.build() helper
windrust.config.css       # CSS-first theme (brand palette + spacing, xs/2xl breakpoints)
```

Open `src/catalog.ts` and `src/catalog/patterns.ts` for the registry, `src/app.css` for `@apply` recipes, and `src/style.css` for the authored explorer layout and scoped examples. The CSS-first theme in [`windrust.config.css`](./windrust.config.css) supplies the palette shared by dev and prod.

## Run it

From the repository root, install workspace deps:

```bash
npm install
```

Then from this directory:

```bash
bun install --frozen-lockfile
bun run setup
```

The example resolves `@windrust/bun` and `@windrust/node` through the root
workspace's package exports. Run setup again after editing either adapter to
rebuild its JavaScript and declarations.

Verify, build, or dev:

```bash
bun run verify   # Bun.build() + catalog, route, asset, and CSS checks
bun run build    # writes bundled assets to dist/
bun run dev      # bun --hot src/server.ts → http://localhost:3000
bun run test     # alias for verify
```

Serve a production build from inside `dist/` (Bun resolves bundled static
assets relative to the working directory):

```bash
cd dist && PORT=3000 bun server.js
```

`bunfig.toml` wires the same config for HMR:

```toml
[serve.static]
plugins = ["./src/bun-plugin.ts"]
```

## How it is wired

- `src/index.html` links `style.css`, `app.css`, and virtual `windrust` stylesheet.
- `src/app.tsx` composes the shell, optional sidebar, indexes, search results, not-found state, and selected catalog page.
- `src/catalog.ts` statically imports every focused page so windrust can scan the complete Bun module graph.
- `src/docs/DemoFrame.tsx` gives each page the same Preview / TSX / CSS presentation, while `src/docs/ExampleTabs.tsx` organizes variants and related examples.
- `src/components/ui/Tabs.tsx` provides controlled tabs with tablist/tab/tabpanel semantics, disabled items, sizes, variants, and arrow-key navigation. Top-level category navigation uses ordinary links instead because those targets are pages, not tab panels.
- `src/app.css` contains recipes like `.button { @apply inline-flex ... }`, `.alert-success { @apply border-green-200 ... }`, `.tab-link-active { @apply border-brand-600 }` — all Rust-backed.
- `src/style.css` holds presentation/layout that cannot be expressed as utilities plus scoped CSS for the expanded gallery patterns. It defines `--spacing: 0.25rem`.
- The QR demo is a checked-in static fixture generated locally with `qrencode` for `https://github.com/RemakeLive/windrust`; it does not claim arbitrary QR generation. The video demo is a tiny silent MP4 generated locally with ffmpeg and bundled as a static asset.
- `windrust.config.css` is shared by `bun --hot` and `Bun.build()` so theme resolution is identical.
- `src/server.ts` adds `POST /api/compile` for the Compiler Lab; the Lab backend (`src/lab/compile.ts`) reuses the demo config and is also exercised by `verify.ts`.
- `src/lab/load-config.ts` is imported as a Bun macro so the bundled server embeds the config text instead of reading a source-relative path at runtime. `@windrust/napi` stays an external so the emitted server loads the native binding from `node_modules`.
- `src/verify.ts` asserts catalog invariants, focused route coverage, hash-route round trips, search aliases, representative recipes, media assets, and generated CSS fragments.

This example imports built repo packages directly, so run from a checkout. `@windrust/bun` collects the HTML+TSX module graph and returns CSS via virtual `windrust` stylesheet — no second watcher or Node runtime needed.

Dev builds enable Bun adapter debugging (build number + failed HMR recovery message — expected, not silent).

`dist/` and `node_modules/` are gitignored.

## Styling note

Component class names (`button`, `component-card`, `badge`, etc.) are ordinary authored classes whose declarations come from `@apply` and the CSS-first theme. The visual patterns are inspired by common component libraries, but the gallery demonstrates WindRust's deterministic compiler rather than runtime compatibility with Tailwind, Flowbite, or daisyUI.

## Accessibility

- Skip link, header/main/footer landmarks, one `h1` per page, labeled controls, and `prefers-reduced-motion` support throughout.
- Modal and drawer trap focus, close on Escape, and return focus to their trigger; dropdown and popover dismiss on Escape and outside pointer.
- Example tabs, rating, switch, progress, timer, log, status, grid, and dialog roles are wired with matching labels, values, and `aria-current` states.
- Category navigation uses real anchors and `aria-current`; gallery links are real hash routes rather than fake `#` targets.
- The text rotation demo keeps a stable screen-reader sentence, decorative animation hidden from assistive technology, hover pause, an explicit pause/play control, and static text under reduced motion.
- Demo actions use buttons, native date/time/number inputs use their built-in semantics, and the combobox example is explicitly a native datalist rather than custom ARIA combobox behavior.
- `bun run verify` fails the build if a bare `href="#"` appears anywhere under `src/`.
