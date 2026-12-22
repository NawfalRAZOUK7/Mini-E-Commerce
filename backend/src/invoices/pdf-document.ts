/**
 * Minimal PDF writer (PDF 1.4, one A4 page, the 14 standard fonts): enough for an
 * invoice without adding a dependency. Coordinates are in points from the TOP left
 * corner (converted to the PDF bottom-left origin when written).
 */

export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;

export type Font = 'regular' | 'bold';
export type Rgb = [number, number, number];

const FONT_NAMES: Record<Font, string> = { regular: 'F1', bold: 'F2' };

/** Unicode characters outside Latin-1 that WinAnsiEncoding knows (byte 0x80-0x9F). */
const WIN_ANSI: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  '„': 0x84,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
  œ: 0x9c,
  Œ: 0x8c,
  '\u202f': 0x20, // narrow no-break space (French number formats)
};

/** The text as WinAnsi bytes (one char per byte); unknown characters become "?". */
export function toWinAnsi(text: string): string {
  let out = '';
  for (const char of text) {
    const code = char.codePointAt(0) ?? 63;
    const mapped = WIN_ANSI[char];
    if (mapped !== undefined) out += String.fromCharCode(mapped);
    else if (code >= 0x20 && code <= 0xff && !(code >= 0x7f && code < 0xa0))
      out += char;
    else out += '?';
  }
  return out;
}

/** A PDF literal string: ( ) and \ are escaped. */
function literal(text: string): string {
  return `(${toWinAnsi(text).replace(/[\\()]/g, (c) => `\\${c}`)})`;
}

/**
 * Advance widths of Helvetica (thousandths of the font size) for the characters
 * that matter when right-aligning prices; other characters use an average.
 */
const WIDTHS: Record<string, number> = {
  ' ': 278,
  ',': 278,
  '.': 278,
  '-': 333,
  '€': 556,
  '×': 584,
};
const DIGIT_WIDTH = 556;
const AVERAGE_WIDTH = { regular: 520, bold: 560 } as const;

export function textWidth(text: string, size: number, font: Font): number {
  let units = 0;
  for (const char of text) {
    if (/\d/.test(char)) units += DIGIT_WIDTH;
    else units += WIDTHS[char] ?? AVERAGE_WIDTH[font];
  }
  return (units * size) / 1000;
}

const n = (value: number) => (Math.round(value * 100) / 100).toString();
const colour = ([r, g, b]: Rgb) => `${n(r / 255)} ${n(g / 255)} ${n(b / 255)}`;

export class PdfDocument {
  private readonly ops: string[] = [];

  constructor(private readonly title: string) {}

  text(
    x: number,
    y: number,
    text: string,
    options: {
      size?: number;
      font?: Font;
      colour?: Rgb;
      align?: 'left' | 'right';
    } = {},
  ): this {
    const size = options.size ?? 10;
    const font = options.font ?? 'regular';
    const left =
      options.align === 'right' ? x - textWidth(text, size, font) : x;
    this.ops.push(
      `BT /${FONT_NAMES[font]} ${n(size)} Tf ${colour(options.colour ?? [11, 16, 32])} rg ` +
        `${n(left)} ${n(PAGE_HEIGHT - y)} Td ${literal(text)} Tj ET`,
    );
    return this;
  }

  rect(x: number, y: number, width: number, height: number, fill: Rgb): this {
    this.ops.push(
      `${colour(fill)} rg ${n(x)} ${n(PAGE_HEIGHT - y - height)} ${n(width)} ${n(height)} re f`,
    );
    return this;
  }

  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    stroke: Rgb,
    width = 0.5,
  ): this {
    this.ops.push(
      `${colour(stroke)} RG ${n(width)} w ${n(x1)} ${n(PAGE_HEIGHT - y1)} m ${n(x2)} ${n(PAGE_HEIGHT - y2)} l S`,
    );
    return this;
  }

  /** The finished file: objects, cross-reference table and trailer, byte offsets exact. */
  toBuffer(): Buffer {
    const content = this.ops.join('\n');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        '/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
      `<< /Title ${literal(this.title)} /Producer (Mini E-Commerce) >>`,
    ];

    // Latin-1 keeps one byte per character, so string lengths are byte offsets
    let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const offsets: number[] = [];
    objects.forEach((body, index) => {
      offsets.push(out.length);
      out += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const offset of offsets) {
      out += `${offset.toString().padStart(10, '0')} 00000 n \n`;
    }
    out +=
      `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\n` +
      `startxref\n${xref}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
  }
}
