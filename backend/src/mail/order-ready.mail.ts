import type { AdminOrderResponse } from '../orders/order.response';
import { itemTitle } from '../orders/order.response';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Text from the database goes into HTML: < > & " ' must stay text. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const euros = (amount: number) => `${amount.toFixed(2).replace('.', ',')} €`;

/** #112: the email a customer gets when their order is READY. */
export function orderReadyMail(
  order: AdminOrderResponse,
  pickupCode: string | null,
): Mail {
  const place = order.association.pickupLocation ?? 'auprès de l’association';
  const lines = order.items.map(
    (item) => `${item.quantity} × ${itemTitle(item)}`,
  );
  const code = pickupCode
    ? `${pickupCode.slice(0, 3)} ${pickupCode.slice(3)}`
    : null;

  const text = [
    `Bonjour ${order.customer.firstName},`,
    '',
    `Ta commande n° ${order.id} chez ${order.association.name} est prête.`,
    `Retrait : ${place}.`,
    ...(code ? ['', `Code de retrait : ${code}`] : []),
    '',
    ...lines,
    `Total : ${euros(order.totalAmount)}`,
    '',
    'Montre le QR code de la commande (Mes commandes) ou donne ce code à l’association.',
    '',
    'Mini E-Commerce, la boutique des associations de l’UPPA',
  ].join('\n');

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="fr"><body style="margin:0;padding:24px;background:#f5f6fb;font-family:Arial,sans-serif;color:#0b1020">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:24px">
<p>Bonjour ${e(order.customer.firstName)},</p>
<p>Ta commande <strong>n° ${order.id}</strong> chez <strong>${e(order.association.name)}</strong> est prête.</p>
<p>Retrait : ${e(place)}.</p>
${code ? `<p style="background:#c8f25c;border-radius:12px;padding:16px;font-size:24px;font-weight:bold;letter-spacing:4px;text-align:center">${e(code)}</p>` : ''}
<ul>${lines.map((line) => `<li>${e(line)}</li>`).join('')}</ul>
<p>Total : <strong>${e(euros(order.totalAmount))}</strong></p>
<p style="color:#5b6378;font-size:14px">Montre le QR code de la commande (Mes commandes) ou donne ce code à l’association.</p>
</div></body></html>`;

  return {
    to: order.customer.email,
    subject: `Ta commande n° ${order.id} est prête`,
    text,
    html,
  };
}
