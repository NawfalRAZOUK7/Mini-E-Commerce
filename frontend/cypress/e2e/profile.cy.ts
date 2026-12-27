/** #87: a customer changes their name, then their password; their other sessions end. */
describe('Profile: my name and my password', () => {
  it('changes the name, then the password, and stays logged in', () => {
    cy.newCustomer().then((customer) => {
      cy.signIn(customer)
      cy.visit('/account')

      cy.get('#profile-title')
        .parent()
        .within(() => {
          cy.get('input[name="firstName"]').clear()
          cy.get('input[name="firstName"]').type('Léa')
          cy.contains('button', 'Enregistrer').click()
          cy.contains('Ton nom est enregistré.').should('be.visible')
        })
      cy.get('header').contains('Bonjour, Léa').should('be.visible')

      // A token carries its time in seconds (D35): the change must come at least
      // a second after the token of the other session, or that token stays valid.
      // Nothing on the page to wait for: this wait is about the clock of the API.
      // eslint-disable-next-line cypress/no-unnecessary-waiting
      cy.wait(1000)
      cy.get('#password-title')
        .parent()
        .within(() => {
          cy.get('input[name="currentPassword"]').type(customer.password)
          cy.get('input[name="newPassword"]').type('a-new-password-2026')
          cy.get('input[name="confirmPassword"]').type('a-new-password-2026')
          cy.contains('button', 'Changer mon mot de passe').click()
          cy.contains('Ton mot de passe est changé.').should('be.visible')
        })

      // The session opened before (another device) has ended; this one goes on
      cy.request({
        url: '/api/auth/me',
        headers: { Authorization: `Bearer ${customer.token}` },
        failOnStatusCode: false,
      })
        .its('status')
        .should('eq', 401)
      cy.reload()
      cy.get('header').contains('Bonjour, Léa').should('be.visible')

      // Only the new password logs in
      cy.request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email: customer.email, password: customer.password },
        failOnStatusCode: false,
      })
        .its('status')
        .should('eq', 401)
      cy.request('POST', '/api/auth/login', {
        email: customer.email,
        password: 'a-new-password-2026',
      })
    })
  })
})
