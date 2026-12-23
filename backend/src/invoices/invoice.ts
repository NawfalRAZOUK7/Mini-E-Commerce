import { type AdminOrderResponse, itemTitle } from '../orders/order.response';
import { PAGE_WIDTH, PdfDocument, type Rgb } from './pdf-document';

/** Colours of the visual identity (D15). */
const BRAND: Rgb = [43, 75, 255];
const MUTED: Rgb = [78, 86, 110];
const LINE: Rgb = [221, 227, 240];
const SOFT: Rgb = [245, 247, 252];

const MARGIN = 50;
const RIGHT = PAGE_WIDTH - MARGIN;

/** 12.5 -> "12,50 €", always in cents (no floating-point surprise). */
export function euros(amount: number): string {
  const cents = Math.round(amount * 100);
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} €`;
}

/** Invoice number: one per order, stable, sortable (FAC-2026-000042). */
export function invoiceNumber(order: { id: number; createdAt: Date | string }) {
  const year = new Date(order.createdAt).getFullYear();
  return `FAC-${year}-${String(order.id).padStart(6, '0')}`;
}

const day = (date: Date | string) =>
  new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(date));

/** Cuts a text that would overflow its column. */
const fit = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** #89: the invoice of one order, as a PDF file. */
export function buildInvoice(order: AdminOrderResponse): Buffer {
  const number = invoiceNumber(order);
  const pdf = new PdfDocument(`Facture ${number}`);

  // Header band
  pdf.rect(0, 0, PAGE_WIDTH, 96, BRAND);
  pdf.text(MARGIN, 50, 'Mini E-Commerce', {
    size: 22,
    font: 'bold',
    colour: [255, 255, 255],
  });
  pdf.text(MARGIN, 72, 'La boutique des associations de l’université', {
    size: 10,
    colour: [220, 228, 255],
  });
  pdf.text(RIGHT, 50, 'FACTURE', {
    size: 20,
    font: 'bold',
    colour: [255, 255, 255],
    align: 'right',
  });
  pdf.text(RIGHT, 72, number, {
    size: 11,
    colour: [255, 255, 255],
    align: 'right',
  });

  // Seller, buyer, dates
  let y = 140;
  pdf.text(MARGIN, y, 'VENDU PAR', { size: 8, font: 'bold', colour: MUTED });
  pdf.text(300, y, 'FACTURÉ À', { size: 8, font: 'bold', colour: MUTED });
  y += 18;
  pdf.text(MARGIN, y, order.association.name, { size: 12, font: 'bold' });
  pdf.text(300, y, `${order.customer.firstName} ${order.customer.lastName}`, {
    size: 12,
    font: 'bold',
  });
  y += 16;
  pdf.text(
    MARGIN,
    y,
    fit(
      `Retrait : ${order.association.pickupLocation ?? 'local de l’association'}`,
      44,
    ),
    {
      colour: MUTED,
    },
  );
  pdf.text(300, y, order.customer.email, { colour: MUTED });

  y += 34;
  pdf.rect(MARGIN, y, RIGHT - MARGIN, 46, SOFT);
  const facts: [string, string][] = [
    ['Date', day(order.createdAt)],
    ['Commande', `n° ${order.id}`],
    ['Statut', STATUS[order.status]],
  ];
  facts.forEach(([label, value], index) => {
    const x = MARGIN + 14 + index * 165;
    pdf.text(x, y + 18, label.toUpperCase(), {
      size: 8,
      font: 'bold',
      colour: MUTED,
    });
    pdf.text(x, y + 34, value, { size: 11, font: 'bold' });
  });

  // Lines
  y += 80;
  const columns = { quantity: 360, unit: 450, total: RIGHT };
  pdf.text(MARGIN, y, 'ARTICLE', { size: 8, font: 'bold', colour: MUTED });
  pdf.text(columns.quantity, y, 'QTÉ', {
    size: 8,
    font: 'bold',
    colour: MUTED,
    align: 'right',
  });
  pdf.text(columns.unit, y, 'PRIX UNITAIRE', {
    size: 8,
    font: 'bold',
    colour: MUTED,
    align: 'right',
  });
  pdf.text(columns.total, y, 'TOTAL', {
    size: 8,
    font: 'bold',
    colour: MUTED,
    align: 'right',
  });
  y += 10;
  pdf.line(MARGIN, y, RIGHT, y, LINE, 1);

  for (const item of order.items) {
    y += 24;
    pdf.text(MARGIN, y, fit(itemTitle(item), 48), { size: 10.5 });
    pdf.text(columns.quantity, y, String(item.quantity), {
      size: 10.5,
      align: 'right',
    });
    pdf.text(columns.unit, y, euros(item.unitPrice), {
      size: 10.5,
      align: 'right',
    });
    pdf.text(columns.total, y, euros(item.unitPrice * item.quantity), {
      size: 10.5,
      font: 'bold',
      align: 'right',
    });
    y += 10;
    pdf.line(MARGIN, y, RIGHT, y, LINE);
  }

  // Total
  y += 34;
  pdf.text(columns.unit, y, 'Total TTC', {
    size: 12,
    font: 'bold',
    align: 'right',
  });
  pdf.text(columns.total, y, euros(order.totalAmount), {
    size: 16,
    font: 'bold',
    colour: BRAND,
    align: 'right',
  });

  // Payment
  y += 46;
  pdf.text(MARGIN, y, 'PAIEMENT', { size: 8, font: 'bold', colour: MUTED });
  y += 16;
  pdf.text(MARGIN, y, paymentLine(order), { size: 10.5 });

  // Footer
  pdf.line(MARGIN, 770, RIGHT, 770, LINE);
  pdf.text(
    MARGIN,
    788,
    'Paiement simulé : aucune somme n’a été débitée. Document généré par Mini E-Commerce.',
    {
      size: 8.5,
      colour: MUTED,
    },
  );
  pdf.text(
    MARGIN,
    802,
    'Projet DevOps, M1 SIGLIS, Université de Pau et des Pays de l’Adour.',
    {
      size: 8.5,
      colour: MUTED,
    },
  );

  return pdf.toBuffer();
}

const STATUS: Record<AdminOrderResponse['status'], string> = {
  CONFIRMED: 'Confirmée',
  READY: 'Prête',
  PICKED_UP: 'Retirée',
  CANCELLED: 'Annulée',
};

function paymentLine(order: AdminOrderResponse): string {
  const payment = order.payment;
  if (!payment) return 'Commande passée avant la mise en place des paiements.';
  const brand =
    payment.brand === 'mastercard'
      ? 'Mastercard'
      : payment.brand.charAt(0).toUpperCase() + payment.brand.slice(1);
  if (payment.status === 'REFUNDED') {
    return `Payée par carte ${brand}, remboursée le ${day(payment.refundedAt ?? order.createdAt)} (réf. ${payment.reference}).`;
  }
  return `Payée par carte ${brand} (réf. ${payment.reference}).`;
}
