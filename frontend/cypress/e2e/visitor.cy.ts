/** A visitor, not logged in, finds a product and the association that sells it. */
describe('Visitor', () => {
  it('searches the catalog, opens a product and its association', () => {
    cy.visit('/')
    cy.get('header').contains('a', 'Catalogue').click()
    cy.location('pathname').should('eq', '/catalogue')

    cy.get('input[name="q"]').type('mug')
    cy.location('search').should('contain', 'q=mug')
    cy.contains('Mug UPPA').click()

    cy.location('pathname').should('match', /^\/products\/\d+$/)
    cy.get('h1').should('contain', 'Mug UPPA')
    cy.contains('8,00').should('be.visible')

    // The breadcrumb leads to the other products of the same association
    cy.get('nav[aria-label="Fil d’Ariane"]').contains('BDE Sciences').click()
    cy.location('pathname').should('eq', '/catalogue')
    cy.location('search').should('contain', 'association=bde-sciences')
    cy.contains('Sweat à capuche BDE').should('be.visible')
  })

  it('opens the page of an association from the menu', () => {
    cy.visit('/')
    cy.get('header').contains('a', 'Associations').click()
    cy.location('pathname').should('eq', '/associations')
    cy.contains('a', 'BDE Sciences').click()
    cy.location('pathname').should('eq', '/associations/bde-sciences')
    cy.get('h1').should('contain', 'BDE Sciences')
    cy.contains('Mug UPPA').should('be.visible')
  })

  it('filters the catalog by association', () => {
    cy.visit('/catalogue')
    cy.get('[aria-label="Filtrer par association"]').contains('BDS Anglet').click()
    cy.location('search').should('contain', 'association=bds-anglet')
    cy.contains('Gourde inox').should('be.visible')
    cy.contains('Mug UPPA').should('not.exist')
  })

  it('filters the catalog by category, from the chips and from a product', () => {
    cy.visit('/catalogue')
    cy.get('[aria-label="Filtrer par catégorie"]').contains('Billetterie').click()
    cy.location('search').should('contain', 'category=billetterie')
    cy.contains('Mug UPPA').should('not.exist')
    cy.get('main').contains('a', /Gala/).click()

    // The category of the product leads back to the same filter
    cy.get('a.category').should('have.text', 'Billetterie').click()
    cy.location('pathname').should('eq', '/catalogue')
    cy.location('search').should('eq', '?category=billetterie')
    cy.get('[aria-label="Filtrer par catégorie"]').contains('Tout').click()
    cy.location('search').should('eq', '')
  })
})
