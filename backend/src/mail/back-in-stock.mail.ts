import { escapeHtml, type Mail } from './order-ready.mail';

/** #125: the email to a customer who asked to be told when a product is back. */
export function backInStockMail(
  user: { email: string; firstName: string },
  product: { name: string; associationName: string },
  link: string,
): Mail {
  const text = [
    `Bonjour ${user.firstName},`,
    '',
    `« ${product.name} » (${product.associationName}) est de nouveau disponible.`,
    `Le stock peut partir vite : ${link}`,
    '',
    'Tu reçois cet email une seule fois, comme tu l’as demandé sur la page du produit.',
    '',
    'Mini E-Commerce, la boutique des associations de l’UPPA',
  ].join('\n');

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="fr"><body style="margin:0;padding:24px;background:#f5f6fb;font-family:Arial,sans-serif;color:#0b1020">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:24px">
<p>Bonjour ${e(user.firstName)},</p>
<p><strong>${e(product.name)}</strong> (${e(product.associationName)}) est de nouveau disponible.</p>
<p style="text-align:center;margin:24px 0"><a href="${e(link)}" style="display:inline-block;background:#0b1020;color:#fff;text-decoration:none;border-radius:999px;padding:12px 24px;font-weight:bold">Voir le produit</a></p>
<p style="color:#5b6378;font-size:14px">Tu reçois cet email une seule fois, comme tu l’as demandé sur la page du produit.</p>
</div></body></html>`;

  return {
    to: user.email,
    subject: `De retour : ${product.name}`,
    text,
    html,
  };
}
