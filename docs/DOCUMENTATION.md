# Work on the documentation

The site builds directly from the Markdown files in [the docs directory](https://github.com/RemakeLive/windrust/tree/main/docs).
It uses [VizePress](https://github.com/RemakeLive/vizepress) with local search, a custom Vue
homepage and a browser playground. The Rust and JavaScript guides describe this checkout.
The playground and [compiler reference](./REFERENCE.md) use the same pinned WASM release.

## Run the site locally

Use Node.js 22.18 or newer with npm. CI uses Node.js 24. Run these commands at the repository
root. The documentation has its own lockfile. It needs neither a Rust build nor the package workspace.

```sh
npm --prefix docs ci --ignore-scripts
npm run docs:dev
```

Open the address VizePress prints. Edit a Markdown file to preview changes.
To check static output under the production subpath, run the following in a POSIX shell.

```sh
export VIZEPRESS_BASE=/windrust/
npm run docs:build
npm run docs:preview
```

Visit [the local preview](http://127.0.0.1:4173/windrust/). VizePress replaces
`docs/.vizepress/dist/` on each successful build. Keep source assets in `docs/public/`.

## Add or update a page

1. Write an English Markdown file in `docs/`. Give it a single descriptive H1 and stable section headings.
2. Register its path and label in `docs/.vizepress/navigation.mjs`. Update the [reading guide](./README.md) if needed.
3. Use relative links ending in `.md` for other guides. Link to GitHub for files outside the site.
   In Vue components, wrap internal URLs with `withBase`. Test links on a case-sensitive filesystem.
4. Run examples with the version you document. Identify planned work and differences from the last release.
5. Stage new files and regenerate `MANIFEST.json` as described below. Run the site checks before opening a PR.

```sh
node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const path = 'MANIFEST.json'
const data = JSON.parse(readFileSync(path, 'utf8'))
data.files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).trim().split('\n').filter(file => file !== path)
data.file_count = data.files.length
writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
JS
node --test scripts/repo-consistency.test.mjs
```

## Run the checks

Install the Playwright Chromium headless shell once. On a Linux host without the browser libraries,
add `--with-deps` to the install command.

```sh
(cd docs && npx --no-install playwright install chromium --only-shell)
VIZEPRESS_BASE=/windrust/ npm run docs:check
```

The check verifies the generated reference, builds the site and runs browser tests against
that build. It checks navigation, internal links, section anchors, search, mobile layout
and actual CSS compilation. The static output includes `llms.md`, `search.json` and Markdown
downloads. Review published content before merging.

## Update the compiler version

The two GitHub release archives in `docs/package.json` are direct dependencies.
The project-local `.npmrc` permits these direct URLs with npm 12. The lockfile records their integrity.
Verify the archives against the release checksums before changing the lockfile.

After updating the WASM archive and lockfile, run `npm --prefix docs run reference`.
Review the generated diff, the playground examples and the release link on the homepage.
Resolve any changes to the documented APIs before publishing.

## Publish

The [documentation workflow](https://github.com/RemakeLive/windrust/actions/workflows/pages.yml)
checks pull requests and deploys successful builds from `main` to
[GitHub Pages](https://remakelive.github.io/windrust/). To rebuild an unchanged site,
dispatch that workflow on `main`. The publish job is the only job with Pages write permission.
