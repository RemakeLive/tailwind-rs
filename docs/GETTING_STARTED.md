# CLI quickstart

Build a stylesheet for a small HTML page, then update it as you edit. This walkthrough
uses Git and the stable Rust toolchain with Cargo (Rust 1.88 or later). The native CLI
runs without Node.js. You can also try classes in the [playground](./PLAYGROUND.md)
or start with [JavaScript setup](./JAVASCRIPT_SETUP.md).

## Compile the example

Clone the repository and run the CLI on its sample page.

```bash
git clone https://github.com/RemakeLive/windrust.git
cd windrust
cargo run --locked -p windrust-cli -- build --pretty crates/windrust-cli/tests/fixtures/basic.html
```

Cargo compiles the CLI on the first run. The sample contains one element.

```html
<main class="flex gap-4 p-4 hover:bg-red-500 md:grid"></main>
```

Look for `.flex`, `padding: 1rem;` and `@media (min-width: 768px)` in the printed CSS.
The media query switches the layout from flex to grid at the default `md` breakpoint.

## Build, watch, and inspect

### Build a page

Install the `windrust` executable from the checkout. Make sure Cargo's binary directory
(usually `~/.cargo/bin`) is on your `PATH`. To keep using Cargo from the repository
root instead, substitute `cargo run --locked -p windrust-cli --` for `windrust`.

```bash
cargo install --locked --path crates/windrust-cli
mkdir -p demo/dist
```

Create `demo/index.html` with this content.

```html
<!doctype html>
<meta charset="utf-8">
<title>WindRust demo</title>
<link rel="stylesheet" href="./dist/windrust.css">
<main class="flex gap-4 p-4 md:grid">
  <button class="hover:bg-red-500">Save</button>
  <button>Cancel</button>
</main>
```

Generate the file linked by the page.

```bash
windrust build --pretty -o demo/dist/windrust.css demo/index.html
```

Open `demo/index.html` in a browser. Narrow the window below 768px to see the buttons
side by side. Hover over Save to see its background change.

### Watch for edits

```bash
windrust watch --pretty --stats -o demo/dist/windrust.css demo
```

Change `p-4` to `p-8`, keeping `gap-4` unchanged. Save the page and refresh the
browser. The padding increases from 1rem to 2rem. The watcher writes CSS on disk
and prints build counters in your terminal. Stop it with Ctrl+C.

### Add your own CSS

Create `demo/buttons.css` to apply the same utilities to both buttons.

```css
button {
  @apply p-4 rounded;
}
```

Give the compiler both files and rebuild.

```bash
windrust build --pretty --stylesheet demo/buttons.css -o demo/dist/windrust.css demo/index.html
```

Look for the expanded `button` rule in the output file. The earlier watch command also
picks up CSS files inside `demo` automatically.

## Next steps

- Run `windrust explain 'hover:bg-red-500'` to see how a class resolves.
- Customize the theme in [Configuration](./CONFIGURATION.md) or compose [CSS recipes](./APPLY.md).
- Check [CLI options](./CLI.md) or [troubleshoot missing CSS](./TROUBLESHOOTING.md).
- [Embed the compiler in Rust](./RUST.md) to build in memory.
