/** #113: a customer forgot their password and chooses a new one with the link of the email. */
describe('Forgotten password', () => {
  /**
   * The link of the last email to this address, caught by Mailpit. The API
   * sends it without waiting (#113): ask again until it is there.
   */
  function linkOfEmailTo(email: string, attempts = 20): Cypress.Chainable<string> {
    const mailpit = Cypress.expose('mailpitApi') as string
    return cy
      .request({ url: `${mailpit}/search`, qs: { query: `to:"${email}"` } })
      .then(({ body }): Cypress.Chainable<string> => {
        const [message] = (body as { messages: { ID: string }[] }).messages
        if (!message) {
          if (attempts <= 1) throw new Error(`No email to ${email} in Mailpit`)
          // Polling Mailpit, outside the page: nothing to wait for in the DOM
          // eslint-disable-next-line cypress/no-unnecessary-waiting
          return cy.wait(250).then(() => linkOfEmailTo(email, attempts - 1))
        }
        return cy.request(`${mailpit}/message/${message.ID}`).then(({ body: mail }) => {
          const link = /https?:\/\/\S+\/reset-password#token=[\w-]+/.exec(
            (mail as { Text: string }).Text,
          )?.[0]
          if (!link) throw new Error('No link to /reset-password in the email')
          return link
        })
      })
  }

  it('gets a link by email, chooses a new password and logs in with it', () => {
    cy.newCustomer().then((customer) => {
      cy.visit('/login')
      cy.contains('a', 'Mot de passe oublié ?').click()
      cy.location('pathname').should('eq', '/forgot-password')
      cy.get('input[name="email"]').type(customer.email)
      cy.contains('button', 'Recevoir un lien').click()
      cy.contains('un email avec un lien vient de partir').should('be.visible')

      linkOfEmailTo(customer.email).then((link) => {
        // The address of the email is the one of the stack (APP_URL)
        cy.visit(link.replace(/^https?:\/\/[^/]+/, ''))
      })
      // The secret leaves the address bar
      cy.location('hash').should('eq', '')
      cy.get('input[name="newPassword"]').type('a-new-password-2026')
      cy.get('input[name="confirmPassword"]').type('a-new-password-2026')
      cy.contains('button', 'Changer mon mot de passe').click()

      cy.location('pathname').should('eq', '/login')
      cy.contains('Ton mot de passe est changé.').should('be.visible')
      cy.get('input[name="email"]').type(customer.email)
      cy.get('input[name="password"]').type('a-new-password-2026')
      cy.contains('button', 'Se connecter').click()
      cy.location('pathname').should('not.eq', '/login')
      cy.get('header').contains('button', 'Déconnexion').should('be.visible')
    })
  })
})
