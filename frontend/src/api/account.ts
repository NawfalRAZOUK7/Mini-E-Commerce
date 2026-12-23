import { api, requestFile } from './http'

/** GET /api/account/export (#124): every data the platform keeps about me, as a JSON file. */
export function exportMyData(): Promise<Blob> {
  return requestFile('/account/export', 'application/json')
}

/** DELETE /api/account (#124): anonymises my account; my password confirms it. */
export function deleteMyAccount(password: string): Promise<void> {
  return api.delete('/account', { password })
}
