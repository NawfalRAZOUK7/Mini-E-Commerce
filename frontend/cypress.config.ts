import { appendFileSync } from 'node:fs'
import { defineConfig } from 'cypress'

type RunResults = CypressCommandLine.CypressRunResult | CypressCommandLine.CypressFailedRunResult

/**
 * Table of the scenarios in the summary of the GitHub Actions run (#21, #156):
 * one line per test, failed ones with the first line of their error.
 */
function writeSummary(results: RunResults): void {
  const file = process.env.GITHUB_STEP_SUMMARY
  if (!file) return
  if (!('runs' in results)) {
    appendFileSync(
      file,
      `### ❌ E2E tests (Cypress)\n\nCypress could not run: ${results.message}\n\n`,
    )
    return
  }
  // A Markdown table cell: the backslashes first, then the pipes, on one line
  const cell = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\s+/g, ' ').slice(0, 200)
  const lines = [
    `### ${results.totalFailed === 0 ? '✅' : '❌'} E2E tests (Cypress)`,
    '',
    `${results.totalPassed} / ${results.totalTests} passed in ${Math.round(results.totalDuration / 1000)} s`,
    '',
    '| Scenario | Test | Result |',
    '|---|---|---|',
  ]
  for (const run of results.runs) {
    for (const test of run.tests) {
      const [scenario, ...rest] = test.title
      const result =
        test.state === 'passed'
          ? '✅ passed'
          : test.state === 'failed'
            ? `❌ ${cell((test.displayError ?? '').split('\n')[0] ?? '')}`
            : `⏭️ ${test.state}`
      lines.push(
        `| ${cell(scenario ?? run.spec.relative)} | ${cell(rest.join(' › '))} | ${result} |`,
      )
    }
  }
  appendFileSync(file, lines.join('\n') + '\n\n')
}

/**
 * End-to-end tests (#21): a real browser on the whole stack of docker compose
 * (Nginx, API, MySQL), as a customer, a manager or a visitor would use it.
 * Another address: CYPRESS_BASE_URL=http://localhost:5173 npm run test:e2e
 */
export default defineConfig({
  e2e: {
    specPattern: 'cypress/e2e/**/*.cy.ts',
    baseUrl: 'http://localhost:8081',
    viewportWidth: 1280,
    viewportHeight: 800,
    // The API and the database are real: give a slow page a little time
    defaultCommandTimeout: 8000,
    // One retry in CI, never when writing a test
    retries: { runMode: 1, openMode: 0 },
    screenshotOnRunFailure: true,
    video: false,
    setupNodeEvents(on) {
      on('after:run', (results) => writeSummary(results))
    },
  },
  // Manager account created by the seeds. Cypress 16: public values in "expose",
  // secrets in "env", read with cy.env(); the password of the CI by default
  // (CYPRESS_managerPassword=... for another one)
  expose: {
    managerEmail: 'manager@mini-ecommerce.local',
    // API of Mailpit, which catches the emails of the stack (#113)
    mailpitApi: 'http://localhost:8025/api/v1',
  },
  env: {
    managerPassword: 'ci-manager-password',
  },
})
