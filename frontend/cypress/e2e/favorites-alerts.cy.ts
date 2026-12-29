import type { Account } from '../support/commands'

/**
 * A subject of an email to this address, caught by Mailpit. The API sends it
 * after its answer: ask again until it is there.
 */
function waitForEmail(to: string, subject: string, attempts = 20): Cypress.Chainable<boolean> {
  const mailpit = Cypress.expose('mailpitApi') as string
  return cy
    .request({ url: `${mailpit}/search`, qs: { query: `to:"${to}" subject:"${subject}"` } })
    .then(({ body }): Cypress.Chainable<boolean> => {
      if ((body as { messages: unknown[] }).messages.length > 0) return cy.wrap(true)
      if (attempts <= 1) throw new Error(`No email "${subject}" to ${to} in Mailpit`)
      // Polling Mailpit, outside the page: nothing to wait for in the DOM
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      return cy.wait(250).then(() => waitForEmail(to, subject, attempts - 1))
    })
}

/** #88 and #125: a customer keeps a product aside, and waits for another to come back. */
describe('Favorites and back-in-stock alerts', () => {
  it('keeps a favorite, then is told by email when a product is back', () => {
    const name = `Bonnet E2E ${Date.now()}`
    // A product out of stock, put on sale by the manager of BDE Sciences
    cy.loginManager().then((manager) =>
      cy
        .request({
          method: 'POST',
          url: '/api/products',
          headers: { Authorization: `Bearer ${manager.token}` },
          body: { name, price: 15, stock: 0 },
        })
        .then(({ body }) => cy.wrap({ manager, id: (body as { id: number }).id }).as('created')),
    )

    cy.newCustomer().then((customer: Account) => {
      cy.signIn(customer)
      cy.visit('/catalogue?q=Mug')
      cy.contains('article', 'Mug UPPA').find('button[aria-pressed="false"]').click()
      cy.contains('article', 'Mug UPPA').find('button[aria-pressed="true"]').should('exist')
      cy.get('header').contains('a', 'Favoris').click()
      cy.location('pathname').should('eq', '/favorites')
      cy.contains('article', 'Mug UPPA').should('be.visible')

      cy.get('@created').then((created) => {
        const { manager, id } = created as unknown as { manager: Account; id: number }
        cy.visit(`/products/${id}`)
        cy.contains('button', 'Me prévenir de son retour').click()
        cy.contains('Tu recevras un email dès son retour.').should('be.visible')

        // The manager puts it back in stock: the customer gets one email
        cy.request({
          method: 'PATCH',
          url: `/api/products/${id}`,
          headers: { Authorization: `Bearer ${manager.token}` },
          body: { stock: 5 },
        })
        waitForEmail(customer.email, `De retour : ${name}`)
      })
    })
  })
})
