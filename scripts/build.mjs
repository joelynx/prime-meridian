import { build } from 'esbuild'
import { resolve, dirname } from 'node:path'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

// Resolve only project sources. No package lookup in ancestor directories.
const sources = {
  name: 'sources',
  setup(ctx) {
    ctx.onResolve({ filter: /.*/ }, args => ({
      path: resolve(args.resolveDir, args.path),
      namespace: 'chart',
    }))
    ctx.onLoad({ filter: /.*/, namespace: 'chart' }, async ({ path }) => ({
      contents: await readFile(path, 'utf8'),
      loader: 'ts',
      resolveDir: dirname(path),
    }))
  },
}

const shared = { plugins: [sources], bundle: true, minify: true, target: 'es2022', legalComments: 'none', logLevel: 'info' }
await build({ ...shared, entryPoints: ['src/web/index.ts'], format: 'esm', outfile: 'dist/chart.esm.js' })
await writeFile('dist/chart.esm.d.ts', "export * from './web/index.js'\n")
await build({ ...shared, entryPoints: ['src/feed/TwelveDataFeed.ts'], format: 'esm', outfile: 'dist/feed.js' })
// The host can import synchronously from its script element without a window global.
await build({
  ...shared,
  stdin: {
    contents: `import {createChart} from './src/web/index.ts'
Object.defineProperty(document.currentScript,'createChart',{value:createChart})`,
    resolveDir: process.cwd(),
  },
  format: 'iife',
  outfile: 'dist/chart.iife.js',
})

// Build each optional pure-core Field Module independently so lean hosts pay 0 bytes unless imported.
await mkdir('dist/modules', { recursive: true })
const moduleFiles = (await readdir('src/modules')).filter(f => f.endsWith('.ts')).sort()
const modules = {}
for (const file of moduleFiles) {
  const name = file.slice(0, -3)
  const outfile = `dist/modules/${name}.js`
  await build({ ...shared, entryPoints: [`src/modules/${file}`], format: 'esm', outfile })
  const buf = await readFile(outfile)
  const gz = gzipSync(buf, { level: 9 })
  modules[name] = {
    rawBytes: buf.length,
    rawKiB: Number((buf.length / 1024).toFixed(2)),
    gzipBytes: gz.length,
    gzipKiB: Number((gz.length / 1024).toFixed(2)),
  }
}

// Emit canonical raw & gzipped bundle metrics so README/DECISIONS/UI never drift.
const bundles = {}
for (const name of ['chart.esm.js', 'chart.iife.js', 'feed.js']) {
  const buf = await readFile('dist/' + name)
  const gz = gzipSync(buf, { level: 9 })
  bundles[name] = {
    rawBytes: buf.length,
    rawKiB: Number((buf.length / 1024).toFixed(2)),
    gzipBytes: gz.length,
    gzipKiB: Number((gz.length / 1024).toFixed(2)),
  }
}
await writeFile('dist/metrics.json', JSON.stringify({ bundles, modules }, null, 2) + '\n')
console.log(
  'Canonical core sizes:',
  Object.entries(bundles)
    .map(([k, v]) => `${k} ${v.rawKiB} KiB raw / ${v.gzipKiB} KiB gz`)
    .join(' | ')
)
console.log(
  'Optional modules (gz):',
  Object.entries(modules)
    .map(([k, v]) => `${k} +${v.gzipKiB} KiB`)
    .join(' | ')
)
