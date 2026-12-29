// #114: table of the Lighthouse scores in the summary of the GitHub Actions run.
// Reads the manifest written by "lhci upload --target=filesystem".
import { appendFileSync, readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync('.lighthouseci/reports/manifest.json', 'utf8'))
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo']
const MIN = { performance: 80, accessibility: 95, 'best-practices': 90, seo: 90 }

const lines = [
  '### Lighthouse',
  '',
  '| Page | Performance | Accessibility | Best practices | SEO |',
  '|---|---|---|---|---|',
]
for (const run of manifest.filter((r) => r.isRepresentativeRun)) {
  const cells = CATEGORIES.map((category) => {
    const score = Math.round((run.summary[category] ?? 0) * 100)
    return `${score >= MIN[category] ? '✅' : '❌'} ${score}`
  })
  lines.push(`| ${new URL(run.url).pathname} | ${cells.join(' | ')} |`)
}
lines.push('', `Minimum: ${CATEGORIES.map((c) => `${c} ${MIN[c]}`).join(', ')} (median of 3 runs).`, '')

const text = lines.join('\n') + '\n'
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text)
console.log(text)
