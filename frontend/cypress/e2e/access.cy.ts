/** The pages of the staff are closed to the others (roles of the router and of the API). */
describe('Access to the pages', () => {
  it('sends a visitor to the login page for a page that needs an account', () => {
    cy.visit('/orders')
    cy.location('pathname').should('eq', '/login')
  })

  it('keeps a customer out of the manager and admin pages', () => {
    cy.newCustomer().then((customer) => cy.signIn(customer))
    for (const page of ['/manager/orders', '/manager/products', '/admin/users', '/admin/orders']) {
      cy.visit(page)
      cy.location('pathname').should('not.eq', page)
    }
  })

  it('keeps a manager out of the admin pages', () => {
    cy.loginManager().then((manager) => cy.signIn(manager))
    cy.visit('/admin/users')
    cy.location('pathname').should('not.eq', '/admin/users')
  })
})
