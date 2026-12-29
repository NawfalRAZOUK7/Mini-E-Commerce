/// <reference types="cypress" />
/**
 * #114: accessibility checks with axe-core, the engine of Lighthouse and of the
 * browser extensions. Its script is read from node_modules and run in the page,
 * which is all the cypress-axe plugin does (it does not support Cypress 16 yet).
 */
import type { AxeResults, ImpactValue, Result } from 'axe-core'

/** Problems that block or seriously hinder someone: these fail the test. */
const FAILING: ImpactValue[] = ['serious', 'critical']

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /**
       * Runs axe on the page as it is now (WCAG 2.1 A and AA rules) and fails
       * on a serious or critical problem, listed in the log of the test.
       */
      checkA11y(context?: string): Chainable<void>
    }
  }
}

/** One line per problem: rule, impact, the elements and how to fix it. */
function describe(violation: Result): string {
  const targets = violation.nodes
    .slice(0, 3)
    .map((node) => node.target.join(' '))
    .join(' | ')
  return `[${violation.impact}] ${violation.id}: ${violation.help} -> ${targets}`
}

Cypress.Commands.add('checkA11y', (context?: string) => {
  cy.readFile('node_modules/axe-core/axe.min.js', { log: false }).then((source: string) => {
    cy.window({ log: false }).then(async (win) => {
      const host = win as unknown as {
        axe?: { run: (...args: unknown[]) => Promise<AxeResults> }
        eval: (code: string) => void
        document: Document
      }
      // Runs the script of axe in the page, once per page
      if (!host.axe) host.eval(source)
      // Decorative text (data-decorative) has no contrast to meet (WCAG 1.4.3)
      const target = { include: [context ?? 'html'], exclude: [['[data-decorative]']] }
      const results = await host.axe!.run(target, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      const failing = results.violations.filter((v) => v.impact && FAILING.includes(v.impact))
      for (const violation of results.violations) {
        Cypress.log({ name: 'a11y', message: describe(violation) })
      }
      if (failing.length > 0) {
        throw new Error(
          `${failing.length} accessibility problem(s) on ${win.location.pathname}:\n` +
            failing.map(describe).join('\n'),
        )
      }
    })
  })
})
