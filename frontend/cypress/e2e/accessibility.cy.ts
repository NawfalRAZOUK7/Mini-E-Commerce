import type { Account } from '../support/commands'

/**
 * #114: the main pages pass the WCAG 2.1 AA rules of axe (no serious or
 * critical problem), for a visitor, a customer and a manager, in light and in
 * dark mode.
 */
describe('Accessibility (axe)', () => {
  const themes = ['light', 'dark'] as const

  /** Opens a page in a theme, once its content is there. */
  function open(path: string, theme: (typeof themes)[number], ready: string): void {
    cy.visit(path, {
      onBeforeLoad(win) {
        win.localStorage.setItem('theme', theme)
      },
    })
    cy.get('main').should('contain.text', ready)
  }

  for (const theme of themes) {
    it(`pages of a visitor (${theme})`, () => {
      open('/', theme, 'catalogue')
      cy.checkA11y()
      open('/catalogue', theme, 'Mug UPPA')
      cy.checkA11y()
      cy.product('Mug UPPA').then((mug) => {
        open(`/products/${mug.id}`, theme, 'Mug UPPA')
        cy.checkA11y()
      })
      open('/associations', theme, 'BDE Sciences')
      cy.checkA11y()
      open('/login', theme, 'Mot de passe')
      cy.checkA11y()
      open('/register', theme, 'Mot de passe')
      cy.checkA11y()
    })

    it(`pages of a customer (${theme})`, () => {
      cy.newCustomer().then((customer: Account) => {
        cy.product('Mug UPPA').then((mug) =>
          cy.placeOrder(customer, [{ productId: mug.id, quantity: 1 }]),
        )
        cy.signIn(customer)
      })
      open('/orders', theme, 'Mug UPPA')
      cy.checkA11y()
      open('/account', theme, 'Mes données')
      cy.checkA11y()
      open('/favorites', theme, 'favori')
      cy.checkA11y()
    })

    it(`pages of a manager (${theme})`, () => {
      cy.loginManager().then((manager) => cy.signIn(manager))
      open('/manager/dashboard', theme, 'Chiffre d’affaires')
      cy.checkA11y()
      open('/manager/orders', theme, 'commandes')
      cy.checkA11y()
      open('/manager/products', theme, 'Mug UPPA')
      cy.checkA11y()
    })
  }
})
