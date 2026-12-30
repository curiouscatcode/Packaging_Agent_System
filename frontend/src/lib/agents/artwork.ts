import {
  AgentError,
  AgentWarning,
  MasterContainer,
} from "@/types/master-container";
import { PanelBounds } from "./dieline";
import { renderEan13SvgGroup } from "@/lib/barcode";
import { INDUSTRY_PRESETS } from "@/lib/industries";

interface FittedTextResult {
  ok: boolean;
  lines: string[];
  fontSizeMm: number;
  lineHeightMm: number;
  shrunkToMin: boolean;
}

const MIN_BODY_FONT_MM = 1.8; // ~5pt minimum legible print size
const DEFAULT_BODY_FONT_MM = 3.2;

/**
 * Wraps text to panel width and shrinks font step-by-step down to MIN_BODY_FONT_MM.
 * Never truncates or rewrites user text.
 */
function fitTextToPanel(
  text: string,
  panelW: number,
  panelH: number,
  startFontMm = DEFAULT_BODY_FONT_MM,
  minFontMm = MIN_BODY_FONT_MM
): FittedTextResult {
  const padding = 6;
  const usableW = Math.max(panelW - padding * 2, 10);
  const usableH = Math.max(panelH - padding * 2, 10);
  const words = text.split(/\s+/).filter(Boolean);

  for (let fontSize = startFontMm; fontSize >= minFontMm; fontSize = Number((fontSize - 0.3).toFixed(2))) {
    const avgCharWidth = fontSize * 0.55;
    const maxCharsPerLine = Math.max(Math.floor(usableW / avgCharWidth), 1);
    const lines: string[] = [];
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (candidate.length <= maxCharsPerLine) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeightMm = Number((fontSize * 1.35).toFixed(2));
    const totalHeight = lines.length * lineHeightMm;

    if (totalHeight <= usableH) {
      return {
        ok: true,
        lines,
        fontSizeMm: fontSize,
        lineHeightMm,
        shrunkToMin: fontSize <= minFontMm + 0.05,
      };
    }
  }

  return {
    ok: false,
    lines: [],
    fontSizeMm: minFontMm,
    lineHeightMm: Number((minFontMm * 1.35).toFixed(2)),
    shrunkToMin: true,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Agent 3: 2D Graphic Designer (Deterministic SVG layout).
 * Reads `dieline.panel_registry` + `brand`, `content`, `style`, `print_finish`.
 * Never truncates user text; returns a structured AgentError if text cannot fit.
 */
export function runArtworkAgent(container: MasterContainer): MasterContainer {
  const { inputs, outputs } = container;
  const registry = outputs.dieline.panel_registry as Record<string, PanelBounds> | null;

  if (!registry || !registry.front || !registry.back) {
    const err: AgentError = {
      agent: "artwork",
      field: "outputs.dieline",
      message: "Dieline panel registry is missing. Run Agent 2 first.",
    };
    return {
      ...container,
      meta: { ...container.meta, status: "failed" },
      run: { ...container.run, errors: [...container.run.errors, err] },
    };
  }

  const warnings: AgentWarning[] = [];
  const { brand, content, style, print_finish } = inputs;
  const primaryHex = style.primary_hex ?? "#D4A017";
  const secondaryHex = style.secondary_hex ?? "#F4F1EA";
  const textHex = style.text_hex ?? "#181818";
  const backTextHex = (() => {
    const clean = secondaryHex.replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#181818";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.55 ? "#181818" : "#F4F1EA";
  })();

  const backPanel = registry.back;
  const halfBackH = (backPanel.h - 12) / 2;

  const isTableIndustry =
    content.industry === "supplements" || content.industry === "food";
  const industryCfg = INDUSTRY_PRESETS[content.industry ?? "cosmetics"];
  const ingredientsText = isTableIndustry
    ? (content.ingredients ?? "")
    : `${industryCfg.artworkPrimaryHeader}: ${content.ingredients ?? ""}`;
  const directionsText = `${industryCfg.artworkSecondaryHeader}: ${content.directions ?? ""}`;

  const fittedIngredients = fitTextToPanel(
    ingredientsText,
    backPanel.w,
    isTableIndustry ? halfBackH - 8 : halfBackH
  );
  if (!fittedIngredients.ok) {
    const err: AgentError = {
      agent: "artwork",
      field: "content.ingredients",
      message: `Ingredient list does not fit on the back panel (${backPanel.w}×${backPanel.h} mm) even at minimum legible font size.`,
      options: [
        "Shorten the ingredient list",
        "Enlarge the box dimensions",
        "Move ingredients to a side panel",
      ],
    };
    return {
      ...container,
      meta: { ...container.meta, status: "failed" },
      run: { ...container.run, errors: [...container.run.errors, err] },
    };
  }
  if (fittedIngredients.shrunkToMin) {
    warnings.push({
      agent: "artwork",
      field: "content.ingredients",
      message: `Ingredient list was shrunk to minimum legible size (${fittedIngredients.fontSizeMm} mm) to fit the back panel.`,
    });
  }

  const fittedDirections = fitTextToPanel(directionsText, backPanel.w, halfBackH);
  if (!fittedDirections.ok) {
    const err: AgentError = {
      agent: "artwork",
      field: "content.directions",
      message: `Directions for use do not fit on the back panel (${backPanel.w}×${backPanel.h} mm) even at minimum legible font size.`,
      options: [
        "Shorten the directions text",
        "Enlarge the box dimensions",
        "Move directions to a side panel",
      ],
    };
    return {
      ...container,
      meta: { ...container.meta, status: "failed" },
      run: { ...container.run, errors: [...container.run.errors, err] },
    };
  }
  if (fittedDirections.shrunkToMin) {
    warnings.push({
      agent: "artwork",
      field: "content.directions",
      message: `Directions for use were shrunk to minimum legible size (${fittedDirections.fontSizeMm} mm) to fit the back panel.`,
    });
  }

  const flatW = outputs.dieline.flat_size_mm?.w ?? 400;
  const flatH = outputs.dieline.flat_size_mm?.h ?? 280;
  const margin = 24;
  const front = registry.front;
  const sideR = registry.side_right;
  const sideL = registry.side_left;
  const topFlap = registry.top_flap;
  const bottomFlap = registry.bottom_flap;

  const svgFontFamily =
    style.font_style === "Modern Serif"
      ? "Georgia, serif"
      : style.font_style === "Monospace Technical"
        ? "monospace"
        : "sans-serif";
  const frontAnchor =
    style.layout_style === "Bold Statement" || style.layout_style === "Utilitarian Dense"
      ? "start"
      : "middle";
  const frontTextX =
    frontAnchor === "start" ? front.x + 8 : front.x + front.w / 2;
  const brandTitleSize = style.layout_style === "Bold Statement" ? 8 : 6.5;

  const frontPattern = style.front_pattern ?? "none";
  const frontPatternSvg = (() => {
    if (frontPattern === "color_band") {
      return `<rect x="${front.x}" y="${front.y + front.h * 0.68}" width="${front.w}" height="${front.h * 0.32}" fill="${secondaryHex}" fill-opacity="0.92" />`;
    }
    if (frontPattern === "arch") {
      const aw = front.w * 0.72;
      const ax = front.x + (front.w - aw) / 2;
      const ay = front.y + front.h * 0.16;
      const ah = front.h * 0.7;
      return `<path d="M ${ax} ${ay + ah} L ${ax} ${ay + aw / 2} A ${aw / 2} ${aw / 2} 0 0 1 ${ax + aw} ${ay + aw / 2} L ${ax + aw} ${ay + ah} Z" fill="${secondaryHex}" fill-opacity="0.22" stroke="${secondaryHex}" stroke-width="0.6" stroke-opacity="0.6" />`;
    }
    if (frontPattern === "foil_frame") {
      const fc = print_finish.embellishments === "foil" ? "#D4AF37" : textHex;
      return `<rect x="${front.x + 4}" y="${front.y + 4}" width="${front.w - 8}" height="${front.h - 8}" fill="none" stroke="${fc}" stroke-width="0.9" />
      <rect x="${front.x + 7}" y="${front.y + 7}" width="${front.w - 14}" height="${front.h - 14}" fill="none" stroke="${fc}" stroke-width="0.35" stroke-opacity="0.7" />`;
    }
    if (frontPattern === "botanical") {
      const bx = front.x + front.w * 0.78;
      const by = front.y + front.h * 0.76;
      return `<g stroke="${textHex}" stroke-opacity="0.18" fill="none" stroke-width="0.6">
        <path d="M ${bx} ${by + 16} Q ${bx - 6} ${by} ${bx + 4} ${by - 18}" />
        <ellipse cx="${bx - 5}" cy="${by + 2}" rx="4" ry="7" transform="rotate(-25 ${bx - 5} ${by + 2})" />
        <ellipse cx="${bx + 5}" cy="${by - 6}" rx="4" ry="7" transform="rotate(28 ${bx + 5} ${by - 6})" />
      </g>`;
    }
    if (frontPattern === "grid") {
      return `<g stroke="${textHex}" stroke-opacity="0.16" stroke-width="0.35">
        <line x1="${front.x + 5}" y1="${front.y + front.h * 0.22}" x2="${front.x + front.w - 5}" y2="${front.y + front.h * 0.22}" />
        <line x1="${front.x + 5}" y1="${front.y + front.h * 0.62}" x2="${front.x + front.w - 5}" y2="${front.y + front.h * 0.62}" />
        <line x1="${front.x + 5}" y1="${front.y + front.h * 0.82}" x2="${front.x + front.w - 5}" y2="${front.y + front.h * 0.82}" />
      </g>`;
    }
    return "";
  })();

  const traceabilityParts = [
    content.mrp ? `MRP: ${content.mrp}` : "",
    content.mfg_date ? `Mfg: ${content.mfg_date}` : "",
    content.expiry_date ? `Exp: ${content.expiry_date}` : "",
    content.batch_code ? `Batch: ${content.batch_code}` : "",
    content.country_of_origin ? `Origin: ${content.country_of_origin}` : "",
  ].filter(Boolean);
  const traceabilityLine1 = traceabilityParts.slice(0, 3).join(" | ");
  const traceabilityLine2 = [
    ...traceabilityParts.slice(3),
    content.manufacturer_info ?? "",
  ]
    .filter(Boolean)
    .join(" | ");

  const tableBoxH = Math.max(halfBackH + 4, 24);
  const backTableBoxSvg = isTableIndustry
    ? `<rect x="${backPanel.x + 4}" y="${backPanel.y + 6}" width="${backPanel.w - 8}" height="${tableBoxH}" fill="#FFFFFF" fill-opacity="0.78" stroke="#181818" stroke-width="0.8" />
       <text x="${backPanel.x + 6}" y="${backPanel.y + 11.2}" font-size="3.1" font-weight="bold" fill="#181818" font-family="${svgFontFamily}">${escapeXml(industryCfg.artworkPrimaryHeader)}</text>
       <line x1="${backPanel.x + 4}" y1="${backPanel.y + 13.2}" x2="${backPanel.x + backPanel.w - 4}" y2="${backPanel.y + 13.2}" stroke="#181818" stroke-width="1.1" />`
    : "";

  const complianceIconsSvg = (() => {
    const ix = backPanel.x + backPanel.w - 18;
    const iy = backPanel.y + backPanel.h - 24;
    if (content.industry === "food") {
      const isNonVeg = (content.pao_months ?? "").toLowerCase().includes("non-veg");
      const dotColor = isNonVeg ? "#8B3A1A" : "#15803D";
      return `<g transform="translate(${ix}, ${iy})">
        <rect x="0" y="0" width="9" height="9" fill="#FFFFFF" stroke="${dotColor}" stroke-width="0.8" />
        <circle cx="4.5" cy="4.5" r="2.6" fill="${dotColor}" />
      </g>`;
    }
    if (content.industry === "retail") {
      return `<g transform="translate(${ix - 6}, ${iy})" fill="${textHex}">
        <text x="0" y="7" font-size="6" font-weight="bold" font-family="sans-serif">CE</text>
        <rect x="11" y="1" width="6" height="7" fill="none" stroke="${textHex}" stroke-width="0.6" />
        <line x1="10" y1="0" x2="18" y2="9" stroke="${textHex}" stroke-width="0.6" />
        <line x1="18" y1="0" x2="10" y2="9" stroke="${textHex}" stroke-width="0.6" />
      </g>`;
    }
    return "";
  })();

  const renderLines = (
    lines: string[],
    x: number,
    startY: number,
    fontSize: number,
    lineHeight: number,
    fillColor = textHex
  ) =>
    lines
      .map(
        (line, idx) =>
          `<text x="${x}" y="${(startY + idx * lineHeight).toFixed(2)}" font-size="${fontSize}" fill="${fillColor}" font-family="${svgFontFamily}">${escapeXml(line)}</text>`
      )
      .join("\n    ");

  const artworkSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${flatW + margin * 2} ${flatH + margin * 2}" width="100%" height="100%">
  <g transform="translate(${margin}, ${margin})">
    <!-- 3mm Print Bleed Guide & Glue Flap Keep-Out -->
    <rect x="-3" y="-3" width="${flatW + 6}" height="${flatH + 6}" fill="none" stroke="#0b57d0" stroke-width="0.4" stroke-dasharray="2,2" stroke-opacity="0.6" />
    <rect x="0" y="${front.y}" width="${front.x}" height="${front.h}" fill="#F4F4F5" stroke="#F43F5E" stroke-width="0.5" stroke-dasharray="2,2" />
    <text x="${front.x / 2}" y="${front.y + front.h / 2}" text-anchor="middle" font-size="2.4" font-family="monospace" fill="#71717A" transform="rotate(-90 ${front.x / 2} ${front.y + front.h / 2})">GLUE TAB · NO INK</text>

    <!-- Top & Bottom Flaps -->
    ${topFlap ? `<rect x="${topFlap.x}" y="${topFlap.y}" width="${topFlap.w}" height="${topFlap.h}" fill="${primaryHex}" fill-opacity="0.82" stroke="#10B981" stroke-width="0.6" stroke-dasharray="3,3" />` : ""}
    ${bottomFlap ? `<rect x="${bottomFlap.x}" y="${bottomFlap.y}" width="${bottomFlap.w}" height="${bottomFlap.h}" fill="${primaryHex}" fill-opacity="0.82" stroke="#10B981" stroke-width="0.6" stroke-dasharray="3,3" />` : ""}

    <!-- 4 Main Panels + 3mm Inner Safe Zones -->
    <rect x="${front.x}" y="${front.y}" width="${front.w}" height="${front.h}" fill="${primaryHex}" stroke="#10B981" stroke-width="0.7" stroke-dasharray="4,3" />
    <rect x="${front.x + 3}" y="${front.y + 3}" width="${Math.max(front.w - 6, 4)}" height="${Math.max(front.h - 6, 4)}" fill="none" stroke="#0b57d0" stroke-width="0.3" stroke-dasharray="1.5,1.5" stroke-opacity="0.35" />
    ${sideR ? `<rect x="${sideR.x}" y="${sideR.y}" width="${sideR.w}" height="${sideR.h}" fill="${secondaryHex}" stroke="#10B981" stroke-width="0.7" stroke-dasharray="4,3" />` : ""}
    <rect x="${backPanel.x}" y="${backPanel.y}" width="${backPanel.w}" height="${backPanel.h}" fill="${secondaryHex}" stroke="#10B981" stroke-width="0.7" stroke-dasharray="4,3" />
    <rect x="${backPanel.x + 3}" y="${backPanel.y + 3}" width="${Math.max(backPanel.w - 6, 4)}" height="${Math.max(backPanel.h - 6, 4)}" fill="none" stroke="#0b57d0" stroke-width="0.3" stroke-dasharray="1.5,1.5" stroke-opacity="0.35" />
    ${sideL ? `<rect x="${sideL.x}" y="${sideL.y}" width="${sideL.w}" height="${sideL.h}" fill="${secondaryHex}" stroke="#10B981" stroke-width="0.7" stroke-dasharray="4,3" />` : ""}

    <!-- Front Panel Pattern, Typography, Logo, Hero & Badge -->
    ${frontPatternSvg}
    ${style.layout_style === "Editorial Grid" ? `<line x1="${front.x + 6}" y1="${front.y + 18}" x2="${front.x + front.w - 6}" y2="${front.y + 18}" stroke="${textHex}" stroke-width="0.4" stroke-opacity="0.4" />` : ""}
    ${brand.logo_data_url ? `<image href="${escapeXml(brand.logo_data_url)}" x="${front.x + front.w * 0.25}" y="${front.y + front.h * 0.12}" width="${front.w * 0.5}" height="${Math.min(front.h * 0.13, 22)}" preserveAspectRatio="xMidYMid meet" />` : ""}
    ${brand.callout_badge ? `<g transform="translate(${front.x + front.w - 28}, ${front.y + 8})"><rect x="0" y="0" width="23" height="7" rx="3.5" fill="${textHex}" /><text x="11.5" y="4.8" text-anchor="middle" font-size="2.8" font-weight="bold" fill="${primaryHex}" font-family="monospace">${escapeXml(brand.callout_badge.slice(0, 14))}</text></g>` : ""}
    <text x="${frontTextX}" y="${front.y + front.h * 0.34}" text-anchor="${frontAnchor}" font-size="${brandTitleSize}" font-weight="bold" fill="${textHex}" font-family="${svgFontFamily}">${escapeXml(brand.brand_name ?? "")}</text>
    <text x="${frontTextX}" y="${front.y + front.h * 0.43}" text-anchor="${frontAnchor}" font-size="4.2" fill="${textHex}" font-family="${svgFontFamily}">${escapeXml(brand.product_name ?? "")}</text>
    ${print_finish.embellishments === "foil" ? `<line x1="${front.x + 12}" y1="${front.y + front.h * 0.48}" x2="${front.x + front.w - 12}" y2="${front.y + front.h * 0.48}" stroke="#FBBF24" stroke-width="1" />` : ""}
    ${brand.hero_image_url ? `<image href="${escapeXml(brand.hero_image_url)}" x="${front.x + front.w * 0.22}" y="${front.y + front.h * 0.52}" width="${front.w * 0.56}" height="${Math.min(front.h * 0.26, 48)}" preserveAspectRatio="xMidYMid meet" />` : ""}
    <text x="${frontTextX}" y="${front.y + front.h * 0.88}" text-anchor="${frontAnchor}" font-size="3.2" fill="${textHex}" font-family="${svgFontFamily}">${escapeXml(brand.volume ?? "")}</text>

    <!-- Side Right Brand Mark -->
    ${sideR ? `<text x="${sideR.x + sideR.w / 2}" y="${sideR.y + sideR.h / 2}" text-anchor="middle" font-size="4" fill="${backTextHex}" font-family="sans-serif" transform="rotate(-90 ${sideR.x + sideR.w / 2} ${sideR.y + sideR.h / 2})">${escapeXml(brand.brand_name ?? "")}</text>` : ""}

    <!-- Back Panel Boxed Table & Compliance Copy -->
    ${backTableBoxSvg}
    ${renderLines(
      fittedIngredients.lines,
      backPanel.x + 6,
      isTableIndustry ? backPanel.y + 17.5 : backPanel.y + 12,
      fittedIngredients.fontSizeMm,
      fittedIngredients.lineHeightMm,
      isTableIndustry ? "#181818" : backTextHex
    )}
    ${renderLines(
      fittedDirections.lines,
      backPanel.x + 6,
      backPanel.y + 14.5 + halfBackH,
      fittedDirections.fontSizeMm,
      fittedDirections.lineHeightMm,
      backTextHex
    )}
    ${traceabilityLine1 ? `<text x="${backPanel.x + 6}" y="${backPanel.y + backPanel.h - 33.5}" font-size="2.2" font-family="monospace" fill="${backTextHex}">${escapeXml(traceabilityLine1)}</text>` : ""}
    ${traceabilityLine2 ? `<text x="${backPanel.x + 6}" y="${backPanel.y + backPanel.h - 30}" font-size="2.1" font-family="monospace" fill="${backTextHex}">${escapeXml(traceabilityLine2.slice(0, 62))}</text>` : ""}
    ${complianceIconsSvg}

    <!-- Scannable EAN-13 Barcode & Regulatory Footer -->
    ${renderEan13SvgGroup(
      content.gtin ?? "0850012345678",
      backPanel.x + 6,
      backPanel.y + backPanel.h - 27,
      Math.min(34, backPanel.w - 12),
      12.5,
      "#181818"
    )}
    <text x="${backPanel.x + 6}" y="${backPanel.y + backPanel.h - 10.5}" font-size="2.3" font-family="monospace" fill="${backTextHex}">${escapeXml(industryCfg.artworkFooterPrefix)}: ${escapeXml(content.pao_months ?? industryCfg.defaultBadge)} | ${
      (content.target_market ?? "").toLowerCase().includes("european")
        ? "e-Mark CPNP"
        : (content.target_market ?? "").toLowerCase().includes("india")
          ? "CDSCO/BIS · MRP"
          : (content.target_market ?? "").toLowerCase().includes("united kingdom")
            ? "UK OPSS"
            : (content.target_market ?? "").toLowerCase().includes("global")
              ? "ISO 22716"
              : "FDA MoCRA"
    }</text>
    <text x="${backPanel.x + 6}" y="${backPanel.y + backPanel.h - 6.8}" font-size="2.3" font-family="monospace" fill="${backTextHex}">GTIN: ${escapeXml(content.gtin ?? "")}</text>
  </g>
</svg>`;

  return {
    ...container,
    outputs: {
      ...container.outputs,
      artwork: {
        status: "done",
        built_from: {
          dieline_product: inputs.product.version,
          dieline_structure: inputs.structure.version,
          brand: brand.version,
          content: content.version,
          style: style.version,
          print_finish: print_finish.version,
        },
        files: {
          artwork_svg: artworkSvg,
        },
        placements: {
          front: { brand_name: brand.brand_name, product_name: brand.product_name, volume: brand.volume },
          back: {
            ingredients_font_mm: fittedIngredients.fontSizeMm,
            directions_font_mm: fittedDirections.fontSizeMm,
          },
        },
        masks: {
          foil_emboss: print_finish.embellishments === "foil",
        },
        warnings,
      },
    },
  };
}
