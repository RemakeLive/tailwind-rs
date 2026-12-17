import { defineConfig } from '@remakelive/vizepress'
import { sidebar } from './navigation.mjs'

const base = process.env.VIZEPRESS_BASE || '/'
const repo = 'https://github.com/RemakeLive/windrust'

export default defineConfig({
  title: 'WindRust',
  description: 'Compile utility classes into deterministic CSS with Rust, Node.js, Bun, Vite or WebAssembly.',
  base,
  markdownExports: true,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: base + 'windrust.svg' }]],
  router: { prefetchLinks: 'intent' },
  // Keep the release WASM URL relative to its bindings in the dev server.
  vite: { optimizeDeps: { exclude: ['@windrust/wasm'] } },
  themeConfig: {
    logo: '/windrust.svg',
    nav: [
      { text: 'Guide', link: '/GETTING_STARTED' },
      { text: 'Integrations', items: sidebar.find(group => group.text === 'Integrations')!.items },
      { text: 'Reference', link: '/REFERENCE' },
      { text: 'Playground', link: '/PLAYGROUND' }
    ],
    socialLinks: [{ icon: 'github', link: repo }],
    sidebar,
    outline: { level: [2, 3], label: 'On this page' },
    search: { provider: 'local' },
    editLink: { pattern: repo + '/edit/main/docs/:path', text: 'Edit this page on GitHub' },
    footer: { message: 'WindRust · MIT or Apache-2.0 · Built with VizePress' }
  }
})
