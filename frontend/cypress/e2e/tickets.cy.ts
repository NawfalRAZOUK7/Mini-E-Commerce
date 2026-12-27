import type { Account } from '../support/commands'

/** #123: a customer takes a ticket for the gala; the ticket is in My orders. */
describe('Event tickets', () => {
  it('shows the event, then the ticket with its QR code in My orders', () => {
    cy.newCustomer().then((customer: Account) => {
      cy.signIn(customer)
      cy.visit('/catalogue?category=billetterie')
      cy.contains('article', 'Place Gala de fin d’année')
        .should('contain.text', 'Casino Municipal de Biarritz')
        .click()
      cy.get('.detail__event').should('contain.text', 'Casino Municipal de Biarritz')
      cy.contains('button', 'Prendre un billet').should('be.enabled')

      // Paid through the API: the checkout itself is tested by customer-checkout
      cy.product('Place Gala').then((gala) =>
        cy.placeOrder(customer, [{ productId: gala.id, quantity: 1 }]),
      )
      cy.visit('/orders')
      cy.contains('.pickup', 'Ton billet').within(() => {
        cy.get('.pickup__qr svg').should('exist')
        cy.contains('Casino Municipal de Biarritz').should('be.visible')
        cy.get('.pickup__code')
          .invoke('text')
          .should('match', /^[A-Z0-9]{3} [A-Z0-9]{3}$/)
      })
    })
  })
})
