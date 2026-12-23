/**
 * The manager of BDE Sciences puts a new product on sale, in a category and with a size,
 * and customers see it.
 */
describe('Manager: a new product', () => {
  it('creates a product, adds a size, and the product is in the catalog', () => {
    const name = `Bonnet E2E ${Date.now()}`

    cy.loginManager().then((manager) => cy.signIn(manager))
    cy.visit('/manager/products')
    cy.contains('button', 'Nouveau produit').click()

    cy.get('form.product-form').within(() => {
      cy.get('input[name="name"]').type(name)
      cy.get('select[name="associationId"]').select('BDE Sciences')
      cy.get('select[name="categoryId"]').select('Vêtements')
      cy.get('textarea[name="description"]').type('Bonnet tricoté aux couleurs du BDE.')
      cy.get('input[name="price"]').type('12.50')
      cy.get('input[name="stock"]').type('20')
      cy.contains('button', 'Ajouter le produit').click()
    })
    cy.contains(`« ${name} » a été ajouté.`).should('be.visible')

    // A size, added on the saved product (#118): the stock becomes the sum of the sizes
    cy.contains('tr', name).contains('Modifier').click()
    cy.contains('h2', 'Tailles et couleurs').should('be.visible')
    cy.get('input[name="variantLabel"]').type('Unique')
    cy.get('input[name="variantStock"]').clear()
    cy.get('input[name="variantStock"]').type('5')
    cy.contains('button', '+ Ajouter').click()
    cy.get('form.product-form input[name="stock"]').should('be.disabled').and('have.value', '5')

    // Customers find it in the catalog and can buy that size
    cy.clearLocalStorage()
    cy.visit('/catalogue')
    cy.get('input[name="q"]').type(name)
    cy.contains(name).click()
    cy.get('h1').should('contain', name)
    cy.contains('12,50').should('be.visible')
    cy.get('a.category').should('have.text', 'Vêtements')
    cy.get('.variants').contains('button', 'Unique').click()
    cy.contains('button', 'Ajouter au panier').should('be.enabled')
  })
})
