import { readFile } from 'node:fs/promises'

// Check 10 (Formal Claims Check): mechanically verify that documented bundle sizes
// in README.md and DECISIONS.md match canonical dist/metrics.json (summing exact bytes before rounding).
const metrics = JSON.parse(await readFile('dist/metrics.json', 'utf8'))
const coreB = metrics.bundles['chart.esm.js']
const feedB = metrics.bundles['feed.js']
const coreRaw = coreB.rawKiB.toFixed(2)
const coreGz = coreB.gzipKiB.toFixed(2)
const feedGz = feedB.gzipKiB.toFixed(2)
const corePlusFeedGz = ((coreB.gzipBytes + feedB.gzipBytes) / 1024).toFixed(2)
const allModulesGzBytes = Object.values(metrics.modules).reduce((s, m) => s + m.gzipBytes, 0)
const allModulesGz = (allModulesGzBytes / 1024).toFixed(2)
const fullGz = ((coreB.gzipBytes + feedB.gzipBytes + allModulesGzBytes) / 1024).toFixed(2)

const readme = await readFile('README.md', 'utf8')
const decisions = await readFile('DECISIONS.md', 'utf8')

const errors = []
for (const [docName, text] of [['README.md', readme], ['DECISIONS.md', decisions]]) {
  if (!text.includes(coreGz)) errors.push(`${docName}: missing canonical core gzip size "${coreGz}"`)
  if (!text.includes(coreRaw)) errors.push(`${docName}: missing canonical core raw size "${coreRaw}"`)
}
if (!readme.includes(corePlusFeedGz)) errors.push(`README.md: missing honest core+feed gzip size "${corePlusFeedGz}"`)
if (!readme.includes(fullGz)) errors.push(`README.md: missing honest full-suite gzip size "${fullGz}"`)

for (const [name, m] of Object.entries(metrics.modules)) {
  const s = m.gzipKiB.toFixed(2)
  if (!readme.includes(s)) errors.push(`README.md: missing module "${name}" canonical size "${s}"`)
}

if (errors.length) {
  console.error('Claims Check FAILED:\n - ' + errors.join('\n - '))
  process.exit(1)
}
console.log(`Claims Check PASSED: core=${coreRaw} KiB raw / ${coreGz} KiB gz | core+feed=${corePlusFeedGz} KiB gz | full=${fullGz} KiB gz (feed=${feedGz})`)
