import { api, requestFile } from './http'
import type { AuthResponse, User } from './types'

/** PATCH /api/account (#87): changes my name; the email and the role cannot change. */
export function updateProfile(profile: { firstName: string; lastName: string }): Promise<User> {
  return api.patch<User>('/account', profile)
}

/**
 * POST /api/account/password (#87): my other sessions end; this one goes on
 * with the new token returned.
 */
export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<AuthResponse> {
  return api.post<AuthResponse>('/account/password', { currentPassword, newPassword })
}

/** GET /api/account/export (#124): every data the platform keeps about me, as a JSON file. */
export function exportMyData(): Promise<Blob> {
  return requestFile('/account/export', 'application/json')
}

/** DELETE /api/account (#124): anonymises my account; my password confirms it. */
export function deleteMyAccount(password: string): Promise<void> {
  return api.delete('/account', { password })
}

/**
 * POST /api/auth/forgot-password (#113): emails a link if an account uses this
 * address. The answer is the same either way, so it says nothing about the email.
 */
export function requestPasswordReset(email: string): Promise<void> {
  return api.post('/auth/forgot-password', { email })
}

/** POST /api/auth/reset-password (#113): the secret of the link and the new password. */
export function resetPassword(token: string, newPassword: string): Promise<void> {
  return api.post('/auth/reset-password', { token, newPassword })
}
