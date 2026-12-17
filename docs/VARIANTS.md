# Variants

A variant adds a condition to a [utility](./UTILITIES.md). Put the condition before a colon
and leave the base style unprefixed. This button changes background on hover only when
enabled. The browser's focus indicator stays in place.

```html
<button
  type="button"
  class="rounded bg-gray-100 px-4 py-2 enabled:hover:bg-blue-500/50 disabled:opacity-50"
>
  Reserve a seat
</button>
```

Each prefix applies to one utility. To change both foreground and background on hover, write
`hover:text-white hover:bg-gray-900`. To inspect a chain, run
`windrust explain 'md:hover:bg-gray-900'`. WindRust applies `hover` to the selector, then wraps
the result in the `md` media query.

## Respond to viewport width

Start with the layout for the smallest screen. Add a prefix where you want it to change.

```html
<section class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
  <article>Morning</article>
  <article>Afternoon</article>
  <article>Evening</article>
</section>
```

The native theme defines `sm` at `640px`, `md` at `768px`, `lg` at `1024px` and `xl` at
`1280px`. Each starts at its stated width and continues upward. The example has **two columns
at exactly 768px** and **three at exactly 1024px**.

| Prefix | When the style applies with native defaults |
| --- | --- |
| `md:` or `min-md:` | At least 768px wide |
| `max-md:` | Below 768px, excluding 768px |
| `md:max-lg:` | From 768px up to, but excluding, 1024px |
| `min-[37.5rem]:` | At least 37.5rem wide |

A maximum uses the CSS range comparison `width < …`. You can put adjacent ranges together
without subtracting a pixel. To reuse a custom threshold, define a breakpoint such as
`--breakpoint-wide: 90rem` in the [theme](./CONFIGURATION.md) and write `wide:grid-cols-4`.

## Respond to a container

A schedule can have less room in a sidebar than in the main column at the same viewport width.
Give its **ancestor** a container type and name, then put the query on the child.

```html
<div class="[container-type:inline-size] [container-name:schedule]">
  <div class="grid gap-2 cq-[30rem]/schedule:grid-cols-2">
    <span>Opening remarks</span>
    <time datetime="09:30">9:30 AM</time>
  </div>
</div>
```

The two-column rule lives inside `@container schedule (min-width: 30rem)`. Remove
`/schedule` to query the nearest eligible container. Use `cq-max-[30rem]` for widths below
30rem. The compact form `@md/schedule:` is equivalent to `cq-md/schedule:` and uses the same
theme breakpoint as `md:`.

A width query needs a concrete threshold. WindRust rejects custom property references such as
`min-(--wide)` in query conditions. Variables are still useful in the declarations inside the query.

## Read element state

Choose the prefix that matches the state already available in the DOM.

| Example | Matches |
| --- | --- |
| `focus-visible:underline` | An element the browser marks for visible focus |
| `focus-within:bg-gray-100` | The focused element or one of its ancestors |
| `not-disabled:underline` | An element matching `:not(:disabled)` |
| `aria-expanded:font-bold` | An element with `aria-expanded="true"` |
| `data-active:font-bold` | An element with a `data-active` attribute, even if its value is `"false"` |
| `data-[state=open]:font-bold` | An element with `data-state="open"` |
| `placeholder:text-gray-500` | The placeholder pseudo-element of an input or textarea |

Variants only read state. The application remains responsible for updating attributes such as
`aria-expanded`. When a flag uses explicit strings, prefer a value test like
`data-[active=true]` over a presence test.

## Style a related element

Use a `group` marker to react to an ancestor. A label such as `/event` pairs the marker with
its variants, which is useful when groups are nested.

```html
<a href="/schedule" class="group/event block rounded p-4">
  <span class="font-bold group-hover/event:underline group-focus/event:underline">
    View the schedule
  </span>
</a>
```

Use `peer` for a sibling. In this example the input and the text MUST share a parent and
the input MUST come first, because the generated selector uses `.peer:checked ~ …`.

```html
<label class="inline-flex items-center gap-2">
  <input type="checkbox" class="peer">
  <span class="peer-checked:font-bold">Include evening events</span>
</label>
```

The markers `peer` and `group/event` have no declarations of their own. To inspect the CSS in
the [playground](./PLAYGROUND.md), enter the full candidate on the target element, such as
`peer-checked:font-bold`.

For a relationship that needs no marker, `has-[img]:p-4` styles an element containing an
image, and `in-focus:underline` styles a descendant of a focused element. For a selector of
your own, `[&>li]:py-2` on a list targets its direct `li` children. The `&` represents the
element carrying the class.

## Respect user preferences

```html
<aside class="bg-white p-4 text-gray-900 dark:bg-gray-900 dark:text-white print:hidden">
  <a
    href="/map"
    class="motion-safe:transition-colors motion-safe:duration-150 hover:bg-blue-500/50 hover:underline"
  >
    Venue map
  </a>
</aside>
```

By default, `dark:` follows `prefers-color-scheme: dark`. Adding a `.dark` class to the page
does not activate that media query. For an application-controlled theme, add a selector variant
to a CSS [configuration file](./CONFIGURATION.md) loaded with `--config`.

```css
@variant midnight (&:where([data-theme="midnight"] *));
```

Now `midnight:bg-gray-900` applies below an ancestor with `data-theme="midnight"`.
For motion, `motion-safe:` matches `no-preference` and `motion-reduce:` matches `reduce`.
The example limits the transition to the first case and keeps the hover cue available to everyone.

See the [reference](./REFERENCE.md) for registered variants and the
[class syntax specification](./CLASS_DSL_SPEC.md) for arbitrary at-rules and ordering.
