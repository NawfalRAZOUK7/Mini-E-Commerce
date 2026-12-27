import { escapeHtml, type Mail } from './order-ready.mail';

/**
 * #113: the email with the link to choose a new password. The link carries its
 * secret after "#": a browser never sends that part to a server, so it stays
 * out of the logs of Nginx and of the API.
 */
export function passwordResetMail(
  user: { email: string; firstName: string },
  link: string,
  minutes: number,
): Mail {
  const text = [
    `Bonjour ${user.firstName},`,
    '',
    'Tu as demandé à changer ton mot de passe sur Mini E-Commerce.',
    `Choisis-en un nouveau avec ce lien, valable ${minutes} minutes :`,
    link,
    '',
    'Si ce n’est pas toi, ignore cet email : ton mot de passe ne change pas.',
    '',
    'Mini E-Commerce, la boutique des associations de l’UPPA',
  ].join('\n');

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="fr"><body style="margin:0;padding:24px;background:#f5f6fb;font-family:Arial,sans-serif;color:#0b1020">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:24px">
<p>Bonjour ${e(user.firstName)},</p>
<p>Tu as demandé à changer ton mot de passe sur Mini E-Commerce.</p>
<p style="text-align:center;margin:24px 0"><a href="${e(link)}" style="display:inline-block;background:#0b1020;color:#fff;text-decoration:none;border-radius:999px;padding:12px 24px;font-weight:bold">Choisir un nouveau mot de passe</a></p>
<p style="color:#5b6378;font-size:14px">Le lien est valable ${minutes} minutes. Si ce n’est pas toi, ignore cet email : ton mot de passe ne change pas.</p>
</div></body></html>`;

  return {
    to: user.email,
    subject: 'Choisis un nouveau mot de passe',
    text,
    html,
  };
}
