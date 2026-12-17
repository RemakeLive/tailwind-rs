<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import type { WasmCompiler } from '@windrust/wasm'

const presets = [
  ['Layout', 'flex gap-4 p-4'],
  ['Responsive', 'grid md:grid-cols-3 gap-4'],
  ['Hover', 'text-red-500 hover:font-bold']
]
const input = ref(presets[0][1])
const css = ref('')
const pending = ref(false)
const notices = ref<string[]>([])
const status = ref('Loading compiler…')
const copyLabel = ref('Copy CSS')
let compiler: WasmCompiler | undefined
let active = true
let resetCopy: ReturnType<typeof setTimeout>
let timer: ReturnType<typeof setTimeout>

function compile() {
  if (!compiler) return
  pending.value = false
  css.value = ''
  notices.value = []
  copyLabel.value = 'Copy CSS'
  const tokens = input.value.trim().split(/\s+/).filter(Boolean)
  if (tokens.length > 40) {
    status.value = 'Use at most 40 classes'
    return
  }
  try {
    // The binding accepts byte spans. Normalize separators before computing offsets.
    let offset = 0
    const encoder = new TextEncoder()
    const candidates = tokens.map(raw => {
      const start = offset
      const end = start + encoder.encode(raw).length
      offset = end + 1
      return { raw, start, end }
    })
    compiler.updateSourceWithCandidates('playground', tokens.join(' '), null, candidates)
    const result = compiler.build()
    css.value = result.css
    const count = result.stats.rulesGenerated
    status.value = tokens.length ? count + (count === 1 ? ' rule' : ' rules') : 'Enter a class'
    for (const token of new Set(tokens)) {
      const { diagnostics } = JSON.parse(compiler.validate(token))
      for (const issue of diagnostics) notices.value.push(token + ' — ' + issue.message)
    }
  } catch (error) {
    status.value = 'Compilation failed'
    notices.value = [String(error)]
  }
}

watch(input, () => {
  pending.value = true
  clearTimeout(timer)
  timer = setTimeout(compile, 100)
})

onMounted(async () => {
  try {
    const { createBundledWasmCompiler } = await import('@windrust/wasm')
    const instance = await createBundledWasmCompiler({ pretty: true })
    if (!active) return instance.free()
    compiler = instance
    compile()
  } catch {
    status.value = 'Compiler unavailable'
    notices.value = ['Reload to retry, or follow the CLI quickstart to compile locally.']
  }
})
onUnmounted(() => {
  active = false
  clearTimeout(timer)
  clearTimeout(resetCopy)
  compiler?.free()
})

async function copy() {
  if (pending.value || !css.value) return
  try {
    await navigator.clipboard.writeText(css.value)
    copyLabel.value = 'Copied'
  } catch {
    copyLabel.value = 'Select CSS to copy'
  }
  clearTimeout(resetCopy)
  resetCopy = setTimeout(() => { copyLabel.value = 'Copy CSS' }, 2000)
}
</script>

<template>
  <section class="wr-editor" aria-label="Interactive WindRust compiler">
    <div class="wr-editor-bar">
      <label for="wr-classes">Classes</label>
      <div class="wr-samples">
        <button v-for="[name, sample] in presets" :key="name" type="button"
          :aria-pressed="sample === input" @click="input = sample">{{ name }}</button>
      </div>
    </div>
    <input id="wr-classes" v-model="input" maxlength="512" placeholder="Try flex p-4"
      spellcheck="false" autocapitalize="off" autocomplete="off" />
    <div class="wr-editor-bar">
      <span>CSS output</span>
      <button class="wr-copy" type="button" :disabled="pending || !css" @click="copy">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" aria-hidden="true">
          <rect x="5" y="5" width="9" height="9" rx="2"/><path d="M10 3V2H3a1 1 0 0 0-1 1v7h1"/>
        </svg>{{ copyLabel }}
      </button>
    </div>
    <pre :aria-busy="pending" tabindex="0" aria-label="Generated CSS"><code><span v-for="(line, index) in css.split('\n')" :key="index"
      :class="{ selector: line.endsWith('{') }">{{ line }}{{ '\n' }}</span></code></pre>
    <div v-if="notices.length" class="wr-notices" tabindex="0" aria-live="polite">
      <div v-for="notice in notices" :key="notice">{{ notice }}</div>
    </div>
    <div class="wr-editor-bar wr-editor-foot">
      <span>WindRust WASM · v0.2.0</span>
      <span role="status">{{ status }}</span>
    </div>
  </section>
</template>
