// #110: load test of the shop, through Nginx as a browser would use it.
//
//   docker compose --profile load run --rm k6
//
// Two scenarios at the same time:
//   - visitors: more and more of them browse the catalog (pages, a product, the
//     categories), up to VUS, then leave;
//   - customers: a steady number of checkouts per second, each paid with the test card.
// Setup: the manager of the seeds puts a product on sale with a huge stock (removed
// at the end), and a few customers sign up and log in. The limit of #94 allows 10
// sign-ups and 10 logins a minute per IP: wait a minute between two runs.
// The metrics go to Prometheus (remote write), the dashboard is "Load test (k6)".
import http from 'k6/http'
import { check, fail, group, sleep } from 'k6'

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8081'
const API = `${BASE_URL}/api`
const VUS = Number(__ENV.VUS || 20)
const CUSTOMERS = 8
const JSON_HEADERS = { 'Content-Type': 'application/json' }

export const options = {
  scenarios: {
    visitors: {
      executor: 'ramping-vus',
      exec: 'browse',
      stages: [
        { duration: '30s', target: VUS },
        { duration: '1m', target: VUS },
        { duration: '15s', target: 0 },
      ],
    },
    customers: {
      executor: 'constant-arrival-rate',
      exec: 'buy',
      rate: 2,
      timeUnit: '1s',
      duration: '1m30s',
      preAllocatedVUs: 5,
      maxVUs: 20,
      startTime: '10s',
    },
  },
  // The goals of #110: a run that misses one fails (exit code 99)
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{scenario:customers}': ['p(95)<500'],
  },
}

function json(res) {
  try {
    return res.json()
  } catch {
    return null
  }
}

function auth(token) {
  return { headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` } }
}

export function setup() {
  const managerLogin = http.post(
    `${API}/auth/login`,
    JSON.stringify({
      email: __ENV.MANAGER_EMAIL || 'manager@mini-ecommerce.local',
      password: __ENV.MANAGER_PASSWORD,
    }),
    { headers: JSON_HEADERS },
  )
  if (managerLogin.status !== 200) fail(`manager login: ${managerLogin.status}`)
  const manager = json(managerLogin).accessToken

  // Its own product: the checkouts never empty the stock of the seeds
  const created = http.post(
    `${API}/products`,
    JSON.stringify({ name: `Produit test de charge ${Date.now()}`, price: 5, stock: 1000000 }),
    auth(manager),
  )
  if (created.status !== 201) fail(`product: ${created.status} ${created.body}`)
  const productId = json(created).id

  const run = Date.now()
  const tokens = []
  for (let i = 0; i < CUSTOMERS; i++) {
    const email = `k6-${run}-${i}@example.com`
    const password = 'k6-password-2026'
    const signup = http.post(
      `${API}/auth/register`,
      JSON.stringify({ email, password, firstName: 'Charge', lastName: `K6 ${i}` }),
      { headers: JSON_HEADERS },
    )
    if (signup.status !== 201) fail(`sign-up ${i}: ${signup.status} (wait a minute: #94)`)
    const login = http.post(`${API}/auth/login`, JSON.stringify({ email, password }), {
      headers: JSON_HEADERS,
    })
    if (login.status !== 200) fail(`login ${i}: ${login.status} (wait a minute: #94)`)
    tokens.push(json(login).accessToken)
  }
  return { manager, productId, tokens }
}

/** A visitor: a page of the catalog, a search, a product, the categories. */
export function browse() {
  group('catalog', () => {
    const page = http.get(`${API}/products?limit=12&page=1`, { tags: { name: 'GET /products' } })
    check(page, { 'catalog 200': (r) => r.status === 200 })
    const products = json(page) || []

    const search = http.get(`${API}/products?q=mug`, { tags: { name: 'GET /products?q' } })
    check(search, { 'search 200': (r) => r.status === 200 })

    if (products.length > 0) {
      const one = products[Math.floor(Math.random() * products.length)]
      const product = http.get(`${API}/products/${one.id}`, { tags: { name: 'GET /products/:id' } })
      check(product, { 'product 200': (r) => r.status === 200 })
    }

    const categories = http.get(`${API}/categories`, { tags: { name: 'GET /categories' } })
    check(categories, { 'categories 200': (r) => r.status === 200 })
  })
  // Reading the page before the next click
  sleep(1 + Math.random())
}

/** A customer: their orders, then a paid checkout of the product of the setup. */
export function buy(data) {
  const token = data.tokens[Math.floor(Math.random() * data.tokens.length)]
  group('checkout', () => {
    const order = http.post(
      `${API}/orders`,
      JSON.stringify({
        items: [{ productId: data.productId, quantity: 1 }],
        paymentToken: 'tok_visa',
      }),
      { ...auth(token), tags: { name: 'POST /orders' } },
    )
    check(order, { 'checkout 201': (r) => r.status === 201 })

    const mine = http.get(`${API}/orders/me`, { ...auth(token), tags: { name: 'GET /orders/me' } })
    check(mine, { 'my orders 200': (r) => r.status === 200 })
  })
}

/** The product of the test leaves the catalog (its orders stay). */
export function teardown(data) {
  http.del(`${API}/products/${data.productId}`, null, auth(data.manager))
}

/** Short table for the terminal, the summary of the CI run and the results folder. */
export function handleSummary(data) {
  const m = data.metrics
  const ms = (v) => `${Math.round(v)} ms`
  const pct = (v) => `${(v * 100).toFixed(2)} %`
  const passed = Object.values(data.metrics).every((metric) =>
    Object.values(metric.thresholds || {}).every((t) => t.ok),
  )
  const lines = [
    `### ${passed ? '✅' : '❌'} Load test (k6)`,
    '',
    '| Measure | Value | Goal |',
    '|---|---|---|',
    `| Requests | ${m.http_reqs.values.count} (${m.http_reqs.values.rate.toFixed(1)}/s) | |`,
    `| Duration p95 (all) | ${ms(m.http_req_duration.values['p(95)'])} | < 500 ms |`,
    `| Duration p95 (checkout) | ${ms(m['http_req_duration{scenario:customers}'].values['p(95)'])} | < 500 ms |`,
    `| Duration median | ${ms(m.http_req_duration.values.med)} | |`,
    `| Failed requests | ${pct(m.http_req_failed.values.rate)} | < 1 % |`,
    `| Checks passed | ${pct(m.checks.values.rate)} | > 99 % |`,
    `| Visitors at most | ${m.vus_max.values.max} | |`,
    '',
  ]
  const text = lines.join('\n') + '\n'
  return {
    stdout: text,
    '/results/summary.md': text,
    '/results/summary.json': JSON.stringify(data, null, 2),
  }
}
