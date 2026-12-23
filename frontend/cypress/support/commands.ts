/// <reference types="cypress" />
/**
 * Shortcuts for the e2e tests (#21). The part a test is about is done by clicking;
 * what it needs before (an account, an order) is created through the API in a
 * second, so every test creates its own data and runs alone, in any order.
 */

/** Key and shape of the session kept by the auth store (src/stores/auth.ts). */
const SESSION_KEY = 'mini-ecommerce.session'

export interface Account {
  email: string
  password: string
  token: string
  user: { id: number; email: string; role: string }
}

interface CatalogProduct {
  id: number
  name: string
  price: number
  stock: number
  variants: { id: number; label: string; stock: number }[]
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** A new customer account, with a unique email, created through the API. */
      newCustomer(): Chainable<Account>
      /** Logs in through the API, for the accounts of the seeds. */
      apiLogin(email: string, password: string): Chainable<Account>
      /** The manager of BDE Sciences created by the seeds, logged in through the API. */
      loginManager(): Chainable<Account>
      /** Opens the site already logged in as this account. */
      signIn(account: Account): Chainable<void>
      /** A seeded product, found by the start of its name. */
      product(name: string): Chainable<CatalogProduct>
      /** A paid order of the customer (test card), through the API: its id. */
      placeOrder(account: Account, items: object[]): Chainable<number>
    }
  }
}

Cypress.Commands.add('apiLogin', (email: string, password: string) =>
  cy
    .request('POST', '/api/auth/login', { email, password })
    .then(({ body }) => ({ email, password, token: body.accessToken, user: body.user }) as Account),
)

Cypress.Commands.add('loginManager', () =>
  cy
    .env<{ managerPassword: string }>(['managerPassword'])
    .then(({ managerPassword }) => cy.apiLogin(Cypress.expose('managerEmail'), managerPassword)),
)

Cypress.Commands.add('newCustomer', () => {
  const email = `e2e-${Date.now()}-${Cypress._.random(1e6)}@example.com`
  const password = 'e2e-password-2026'
  return cy
    .request('POST', '/api/auth/register', {
      email,
      password,
      firstName: 'Camille',
      lastName: 'Test',
    })
    .then(({ body }) => ({ email, password, token: body.accessToken, user: body.user }) as Account)
})

Cypress.Commands.add('signIn', (account: Account) => {
  cy.visit('/', {
    onBeforeLoad(win) {
      win.localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ token: account.token, user: account.user }),
      )
    },
  })
})

Cypress.Commands.add('product', (name: string) =>
  cy
    .request({ url: '/api/products', qs: { q: name } })
    .then(({ body }) => (body as CatalogProduct[]).find((p) => p.name.startsWith(name))!),
)

Cypress.Commands.add('placeOrder', (account: Account, items: object[]) =>
  cy
    .request({
      method: 'POST',
      url: '/api/orders',
      headers: { Authorization: `Bearer ${account.token}` },
      body: { items, paymentToken: 'tok_visa' },
    })
    .then(({ body }) => (body as { id: number }[])[0].id),
)
