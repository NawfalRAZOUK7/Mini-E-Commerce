import { defineConfig } from 'cypress'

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
  },
  // Manager account created by the seeds. Cypress 16: public values in "expose",
  // secrets in "env", read with cy.env(); the password of the CI by default
  // (CYPRESS_managerPassword=... for another one)
  expose: {
    managerEmail: 'manager@mini-ecommerce.local',
  },
  env: {
    managerPassword: 'ci-manager-password',
  },
})
