# Component recipes

These examples use the native theme. Try each one independently with the
[CLI](./GETTING_STARTED.md), or use the markup in a project with the
[Vite plugin](./VITE.md).

## Keep the time visible on a narrow schedule

Save this as `schedule.html`. On a narrow screen the session title shortens with an ellipsis
while the start time remains visible. From the `md` breakpoint onward the title can wrap.

```html
<a class="flex items-center gap-4 rounded-lg bg-gray-100 p-4 text-gray-900" href="/sessions/intro">
  <span class="min-w-0 flex-1 font-semibold max-md:truncate">
    Opening remarks and an introduction to the workshop tracks
  </span>
  <time class="flex-none whitespace-nowrap text-sm" datetime="09:00">9 AM</time>
</a>
```

```bash
windrust build --pretty schedule.html
```

The title needs room to shrink. `min-w-0` lets the flex item become narrower than its content,
and `flex-1` gives it the space left over after the time and gap. Below 768px,
`max-md:truncate` adds `overflow: hidden`, `text-overflow: ellipsis` and `white-space: nowrap`.
The complete title stays in the link text.

For an always-visible title, remove `max-md:truncate`. For a two-line preview instead, replace
it with `max-md:line-clamp-2`. See [utilities](./UTILITIES.md) for spacing and sizing.

## Show a selected state in Vue

Save this toggle as `SaveSession.vue`. The same boolean controls the accessible pressed state
and the visual treatment. Clicking the button changes the attribute that the generated CSS
matches.

```vue
<script setup lang="ts">
import { ref } from "vue"

const saved = ref(false)
</script>

<template>
  <button
    type="button"
    :aria-pressed="saved"
    class="inline-flex items-center gap-2 rounded-md bg-gray-100 px-4 py-2
           text-gray-900 aria-pressed:bg-gray-900 aria-pressed:text-white
           motion-safe:transition-colors motion-safe:duration-150"
    @click="saved = !saved"
  >
    <span aria-hidden="true">{{ saved ? "★" : "☆" }}</span>
    Save session
  </button>
</template>
```

```bash
windrust build --pretty SaveSession.vue
```

Look for `[aria-pressed="true"]` in the CSS. Both appearances are available on the first render
because the [extractor](./EXTRACTION.md) sees every class. The visible label stays the same
while the star changes shape. Users who prefer reduced motion still see the state change
without the color transition.

The CLI compiles the CSS. Mount the component in a Vue app to try the interaction. The example
keeps the choice in memory for the lifetime of that component.

## Share a button recipe across forms

When several templates repeat the same interaction styles, put them in a simple class in
`actions.css`. Define the shared class first so later rules can compose it by name.

```css
/* actions.css */
.session-action {
  @apply inline-flex items-center justify-center rounded-md px-4 py-2 font-semibold;
  @apply enabled:hover:underline disabled:opacity-50;
  border: 0;
}

.reserve-seat {
  @apply session-action bg-gray-900 text-white;
}

.cancel-seat {
  @apply session-action bg-red-50 text-gray-900;
}
```

Use one class per button in `booking.html`.

```html
<form class="flex gap-2" method="post" action="/booking">
  <button type="submit" class="reserve-seat" name="action" value="reserve">Reserve seat</button>
  <button type="submit" class="cancel-seat" name="action" value="cancel" disabled>Cancel</button>
</form>
```

```bash
windrust build --pretty booking.html --stylesheet actions.css
```

Inspect the output for `.reserve-seat` and `.cancel-seat`. Each receives the shared declarations,
including `border: 0`, and its own hover and disabled selectors. The form's `flex` and `gap-2`
are generated separately. A utility used only in `@apply` produces no standalone class rule.

### Move the shared rule into a separate file

With the native CLI, move just the `.session-action` rule to `shared.css` beside `actions.css`.
Replace that rule at the top of `actions.css` with this directive and rerun the same command.

```css
@reference "./shared.css";
```

Now the two composed buttons keep their styles, and the standalone `.session-action` rule
is absent from the output. The CLI reads the referenced file to resolve the recipe.
The JavaScript adapters do not supply reference contents, so keep the recipe and its
consumers together when using those adapters.

See [`@apply` and `@reference`](./APPLY.md) for composition limits,
[variants](./VARIANTS.md) for more states and [configuration](./CONFIGURATION.md)
for sharing project colors across components.
