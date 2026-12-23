/** GDPR (#124): a customer downloads their data, then deletes their account. */
describe('GDPR: my data and my account', () => {
  it('downloads the data of the account, then deletes it', () => {
    cy.newCustomer().then((customer) => {
      cy.signIn(customer)
      cy.visit('/account')
      cy.contains(customer.email).should('be.visible')

      cy.intercept('GET', '/api/account/export').as('export')
      cy.contains('button', 'Télécharger mes données').click()
      cy.wait('@export').its('response.statusCode').should('eq', 200)

      cy.get('form.delete').within(() => {
        cy.get('input[name="password"]').type(customer.password)
        cy.get('input[name="confirm"]').check()
        cy.contains('button', 'Supprimer mon compte').click()
      })

      // Logged out, with a notice; the account can no longer log in
      cy.location('pathname').should('eq', '/login')
      cy.contains('Ton compte a été supprimé').should('be.visible')
      cy.request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email: customer.email, password: customer.password },
        failOnStatusCode: false,
      })
        .its('status')
        .should('eq', 401)
    })
  })
})
