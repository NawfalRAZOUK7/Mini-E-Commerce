import type { Account } from '../support/commands'

/** The manager of BDE Sciences prepares an order, then hands it over with its pickup code. */
describe('Manager: pickup of an order', () => {
  it('marks an order ready, then hands it over with the code of the customer', () => {
    // A paid order of a new customer at BDE Sciences, through the API
    cy.newCustomer().then((customer: Account) => {
      cy.product('Mug UPPA').then((mug) =>
        cy.placeOrder(customer, [{ productId: mug.id, quantity: 1 }]).as('orderId'),
      )
      cy.wrap(customer).as('customer')
    })

    cy.loginManager().then((manager) => cy.signIn(manager))
    cy.visit('/manager/orders')

    cy.get('@customer').then((customer) => {
      const email = (customer as unknown as Account).email
      cy.contains('tr', email).within(() => {
        cy.contains('Confirmée').should('be.visible')
        cy.contains('button', 'Marquer prête').click()
        cy.contains('Prête').should('be.visible')
      })
      cy.contains('h2', 'Remettre une commande').should('be.visible')

      // The customer shows the code of the READY order (#119): the manager types it
      cy.request({
        url: '/api/orders/me',
        headers: { Authorization: `Bearer ${(customer as unknown as Account).token}` },
      }).then(({ body }) => {
        const code = (body as { pickupCode: string | null }[])[0].pickupCode ?? ''
        cy.wrap(code).should('match', /^[A-Z0-9]{6}$/)
        cy.get('input[name="pickupCode"]').type(code)
      })
      cy.contains('button', 'Valider le retrait').click()
      cy.get('[role="status"], .ui-alert').should('contain.text', 'remise')
      cy.contains('tr', email).should('contain.text', 'Retirée')
    })
  })
})
