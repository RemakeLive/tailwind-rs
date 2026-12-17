import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { previewSite } from '@remakelive/vizepress'
import { sidebar } from '../.vizepress/navigation.mjs'

const base = process.env.VIZEPRESS_BASE || '/'
const dist = '.vizepress/dist'
const files = await readdir(dist, { recursive: true })
const pages = files.filter(file => file.endsWith('.html') && file !== '404.html').map(file => file.replaceAll('\\', '/'))
const nav = sidebar.flatMap(group => group.items.map(item => item.link.slice(1) + '.html'))
assert.deepEqual(pages.sort(), [...nav, 'index.html'].sort(), 'Every article needs a sidebar link')
assert(files.includes('llms.md') && files.includes('search.json'))

// Check the server-rendered articles, including pages that are not part of the browser walkthrough.
async function checkLinks(page, root) {
  const documents = new Map()
  for (const file of pages) {
    const html = await readFile(dist + '/' + file, 'utf8')
    const data = await page.evaluate(markup => {
      const doc = new DOMParser().parseFromString(markup, 'text/html')
      return {
        links: [...doc.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
        ids: [...doc.querySelectorAll('[id]')].map(el => el.id),
        heading: doc.querySelector('h1')?.textContent
      }
    }, html)
    assert(data.heading, file + ' has no static title')
    documents.set(file, data)
  }
  const broken = []
  for (const [file, { links }] of documents) {
    for (const link of links) {
      const url = new URL(link, new URL(file, root))
      if (url.origin !== root.origin) continue
      const target = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html'
      const fragment = decodeURIComponent(url.hash.slice(1))
      if (!url.pathname.startsWith(base) || !documents.has(target) ||
          (fragment && !documents.get(target).ids.includes(fragment))) {
        broken.push(file + ' → ' + link)
      }
    }
  }
  assert.deepEqual(broken, [])
  console.log('Checked static links and section anchors on ' + pages.length + ' pages.')
}

async function checkBrowser(browser, root) {
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  await checkLinks(page, root)
  await page.goto(root.href)
  const output = page.getByLabel('Generated CSS')
  await output.getByText('display: flex;', { exact: false }).first().waitFor()
  const responsive = page.getByRole('button', { name: 'Responsive', exact: true })
  const copyDisabled = await responsive.evaluate(async button => {
    button.click()
    await Promise.resolve()
    return document.querySelector('.wr-copy').disabled
  })
  assert(copyDisabled, 'Do not offer outdated CSS while compiling a new example')
  await output.getByText('grid-template-columns', { exact: false }).first().waitFor()
  await page.getByLabel('Classes', { exact: true }).fill('unknown-example')
  await page.locator('.wr-notices[aria-live="polite"][tabindex="0"]').waitFor()
  assert.equal((await output.innerText()).trim(), '')
  await page.getByLabel('Classes', { exact: true }).fill('p-4')
  await output.getByText('padding: 1rem;', { exact: false }).first().waitFor()
  assert.equal(await page.locator('.wr-notices').count(), 0)
  await page.getByRole('link', { name: 'Get started' }).click()
  await page.waitForURL('**/GETTING_STARTED.html')
  await page.keyboard.press('Control+k')
  await page.locator('#localsearch-input').fill('troubleshooting')
  await page.locator('#localsearch-list a[href*="TROUBLESHOOTING"]').first().click()
  await page.waitForURL('**/TROUBLESHOOTING.html*')
  await page.getByRole('link', { name: 'Playground', exact: true }).first().click()
  await output.getByText('display: flex;', { exact: false }).first().waitFor()
  await page.setViewportSize({ width: 360, height: 760 })
  for (const file of ['', 'PLAYGROUND.html', 'REFERENCE.html', 'GETTING_STARTED.html']) {
    await page.goto(new URL(file, root).href, { waitUntil: 'networkidle' })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow on ' + file)
  }
  assert.deepEqual(errors, [])
  console.log('Verified the playground, local search, navigation and mobile layout.')
}

const preview = await previewSite({ root: '.', base, port: 0 })
try {
  const browser = await chromium.launch()
  try {
    const { port } = preview.httpServer.address()
    await checkBrowser(browser, new URL(base, 'http://127.0.0.1:' + port))
  } finally {
    await browser.close()
  }
} finally {
  await preview.close()
}
