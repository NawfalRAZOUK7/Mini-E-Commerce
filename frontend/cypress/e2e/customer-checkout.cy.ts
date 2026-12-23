/** A customer creates an account, picks a size, pays with a test card and sees the order. */
describe('Customer checkout', () => {
  const fillCard = (number: string) => {
    cy.get('input[name="cardNumber"]').type(number)
    cy.get('input[name="cardExpiry"]').type('12/30')
    cy.get('input[name="cardCvc"]').type('123')
  }

  it('signs up, buys a hoodie in size M and finds the order', () => {
    const email = `e2e-signup-${Date.now()}@example.com`
    cy.visit('/register')
    cy.get('input[name="firstName"]').type('Camille')
    cy.get('input[name="lastName"]').type('Martin')
    cy.get('input[name="email"]').type(email)
    cy.get('input[name="password"]').type('e2e-password-2026')
    cy.get('input[name="confirm"]').type('e2e-password-2026')
    cy.contains('button', 'Créer mon compte').click()
    cy.location('pathname').should('not.eq', '/register')

    cy.product('Sweat à capuche BDE').then((sweat) => cy.visit(`/products/${sweat.id}`))
    // A product with sizes cannot be added before a size is chosen (BR16)
    cy.contains('button', 'Choisissez une taille').should('be.disabled')
    cy.get('.variants')
      .contains('button', /^\s*M\s*$/)
      .click()
    cy.contains('button', 'Ajouter au panier').click()
    cy.contains('Ajouté au panier').should('be.visible')

    cy.get('header').contains('Panier').click()
    cy.location('pathname').should('eq', '/cart')
    cy.contains('Sweat à capuche BDE').should('be.visible')
    cy.contains('Passer la commande').click()

    cy.location('pathname').should('eq', '/checkout')
    fillCard('4242 4242 4242 4242')
    cy.contains('button', 'Payer').click()

    cy.location('pathname').should('eq', '/orders')
    cy.contains('BDE Sciences').should('be.visible')
    cy.contains('Sweat à capuche BDE').should('be.visible')
    cy.contains(/Confirmée/i).should('be.visible')
  })

  it('keeps the cart when the card is declined', () => {
    cy.newCustomer().then((customer) => cy.signIn(customer))
    cy.product('Mug UPPA').then((mug) => cy.visit(`/products/${mug.id}`))
    cy.contains('button', 'Ajouter au panier').click()
    cy.visit('/checkout')

    fillCard('4000 0000 0000 0002')
    cy.contains('button', 'Payer').click()

    cy.get('[role="alert"]').should('be.visible').and('contain.text', 'refus')
    cy.location('pathname').should('eq', '/checkout')
    cy.visit('/cart')
    cy.contains('Mug UPPA').should('be.visible')
  })
})
