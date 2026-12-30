/**
 * Deterministic EAN-13 / GTIN-13 Barcode SVG generator.
 * Produces scannable guard bars, L/G/R parity-encoded modules, and human-readable digits.
 */

const L_CODES = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];

const G_CODES = [
  "0100111", "0110011", "0011011", "0100001", "0011101",
  "0111001", "0000101", "0010001", "0001001", "0010111",
];

const R_CODES = [
  "1110010", "1100110", "1101100", "1000010", "1011100",
  "1001110", "1010000", "1000100", "1001000", "1110100",
];

const FIRST_DIGIT_PARITY = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL",
];

function normalizeGtin13(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const base12 = digits.padStart(12, "0").slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(base12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return digits.length === 13 ? digits : `${base12}${check}`;
}

/**
 * Returns an SVG <g> group representing a crisp, scannable EAN-13 barcode
 * positioned at (x, y) with width `widthMm` and height `heightMm`.
 */
export function renderEan13SvgGroup(
  gtinRaw: string,
  x: number,
  y: number,
  widthMm = 32,
  heightMm = 14,
  inkColor = "#181818"
): string {
  const code = normalizeGtin13(gtinRaw || "0850012345678");
  const firstDigit = Number(code[0]);
  const parityPattern = FIRST_DIGIT_PARITY[firstDigit] ?? "LLLLLL";

  let bits = "101"; // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(code[i]);
    bits += parityPattern[i - 1] === "L" ? L_CODES[d] : G_CODES[d];
  }
  bits += "01010"; // Center guard
  for (let i = 7; i <= 12; i++) {
    const d = Number(code[i]);
    bits += R_CODES[d];
  }
  bits += "101"; // Right guard (total 95 modules)

  const quietModules = 8;
  const totalModules = bits.length + quietModules * 2;
  const modW = widthMm / totalModules;
  const barAreaH = heightMm - 3.2;

  const rects: string[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") {
      const isGuard =
        i < 3 || (i >= 45 && i < 50) || i >= bits.length - 3;
      const barH = isGuard ? barAreaH + 1.2 : barAreaH;
      const rx = (x + (quietModules + i) * modW).toFixed(3);
      rects.push(
        `<rect x="${rx}" y="${(y + 0.8).toFixed(2)}" width="${(modW * 1.02).toFixed(3)}" height="${barH.toFixed(2)}" fill="${inkColor}" />`
      );
    }
  }

  return `<g>
    <rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${widthMm.toFixed(2)}" height="${heightMm.toFixed(2)}" fill="#FFFFFF" rx="0.8" />
    ${rects.join("")}
    <text x="${(x + widthMm / 2).toFixed(2)}" y="${(y + heightMm - 0.8).toFixed(2)}" text-anchor="middle" font-size="2.6" font-family="monospace" fill="${inkColor}" letter-spacing="0.4">${code}</text>
  </g>`;
}
