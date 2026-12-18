// https://on.cypress.io/api
// Real end-to-end scenarios come with ticket #21

describe('Smoke test', () => {
  it('opens the home page, then the catalog', () => {
    cy.visit('/')
    cy.contains('h1', 'Tout le campus')
    cy.contains('a', 'Explorer le catalogue').click()
    cy.contains('h1', 'Catalogue')
  })
})
