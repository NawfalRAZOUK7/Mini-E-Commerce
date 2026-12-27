import type { Account } from '../support/commands'

/** #84: the manager of BDE Sciences reads the sales of their association. */
describe('Manager: dashboard', () => {
  it('counts a new order, and changes the period', () => {
    cy.newCustomer().then((customer: Account) => {
      cy.product('Mug UPPA').then((mug) =>
        cy.placeOrder(customer, [{ productId: mug.id, quantity: 2 }]),
      )
    })

    cy.loginManager().then((manager) => cy.signIn(manager))
    cy.get('header').contains('a', 'Tableau de bord').click()
    cy.location('pathname').should('eq', '/manager/dashboard')

    cy.get('.bo-stat').eq(1).find('dd').invoke('text').then(Number).should('be.gte', 1)
    cy.contains('section', 'Produits les plus vendus').should('contain.text', 'Mug UPPA')
    // Today's bar, with its numbers on hover
    cy.get('.chart__hit').last().trigger('mouseenter')
    cy.get('.chart__tip').should('contain.text', 'commande')

    cy.intercept('GET', '/api/stats?days=7').as('week')
    cy.get('[aria-label="Période"]').contains('7 jours').click()
    cy.wait('@week').its('response.statusCode').should('eq', 200)
    cy.get('.chart__hit').should('have.length', 7)
  })
})
