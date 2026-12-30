import {
  AgentError,
  AgentWarning,
  MasterContainer,
  findFirstNullInput,
} from "@/types/master-container";

const HEX_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

export interface PreflightResult {
  ok: boolean;
  errors: AgentError[];
  warnings: AgentWarning[];
}

/**
 * Runs deterministic preflight checks before the agent pipeline starts.
 * Hard checks block the run; soft warnings only inform the user.
 */
export function runPreflight(container: MasterContainer): PreflightResult {
  const errors: AgentError[] = [];
  const warnings: AgentWarning[] = [];
  const { product, structure, brand, content, style } = container.inputs;

  // 1. No required field is empty
  const firstNull = findFirstNullInput(container.inputs);
  if (firstNull) {
    errors.push({
      agent: "preflight",
      field: firstNull,
      message: `Required field "${firstNull}" is missing.`,
      options: ["Fill in the missing field in the form or chat"],
    });
  }

  // 2. Logo file exists
  if (!brand.logo_file || brand.logo_file.trim() === "") {
    errors.push({
      agent: "preflight",
      field: "brand.logo_file",
      message: "Logo file is missing.",
      options: ["Upload an SVG, PNG, or PDF logo in Brand & Compliance"],
    });
  }

  // 3. Hex codes are valid
  const hexFields: Array<[string, string | null]> = [
    ["style.primary_hex", style.primary_hex],
    ["style.secondary_hex", style.secondary_hex],
    ["style.text_hex", style.text_hex],
  ];
  for (const [field, hex] of hexFields) {
    if (hex && !HEX_REGEX.test(hex)) {
      errors.push({
        agent: "preflight",
        field,
        message: `Invalid hex color "${hex}" for ${field}.`,
        options: ["Pick a valid hex color swatch"],
      });
    }
  }

  // 4. Bottle fits the box and the insert
  const pL = product.envelope_mm.l ?? 0;
  const pW = product.envelope_mm.w ?? 0;
  const pH = product.envelope_mm.h ?? 0;
  const bL = structure.internal_dims_mm.l ?? 0;
  const bW = structure.internal_dims_mm.w ?? 0;
  const bD = structure.internal_dims_mm.d ?? 0;

  if (pL > bL || pW > bW || pH > bD) {
    errors.push({
      agent: "preflight",
      field: "structure.internal_dims_mm",
      message: `Product (${pL}×${pW}×${pH} mm) exceeds internal box dimensions (${bL}×${bW}×${bD} mm).`,
      options: ["Increase box internal dimensions", "Reduce product envelope"],
    });
  }

  if (structure.insert.required && structure.insert.cutout_diameter_mm !== null) {
    const cutout = structure.insert.cutout_diameter_mm;
    if (cutout > Math.min(bL, bW)) {
      errors.push({
        agent: "preflight",
        field: "structure.insert.cutout_diameter_mm",
        message: `Insert cutout (${cutout} mm) is wider than the box (${Math.min(bL, bW)} mm).`,
        options: ["Widen the box", "Reduce insert cutout diameter"],
      });
    }
  }

  // 5. Rough soft warning if text looks very long for the box (never blocks)
  const panelAreaApprox = bL * bD;
  const totalCopyLength =
    (content.ingredients?.length ?? 0) + (content.directions?.length ?? 0);
  if (panelAreaApprox > 0 && totalCopyLength > 260 && bL < 50) {
    warnings.push({
      agent: "preflight",
      field: "content.ingredients",
      message:
        "Ingredient and directions copy is long for a narrow panel. Agent 3 will verify exact fit during the run.",
    });
  }

  // 6. Market-specific & industry-specific compliance advisory checks (soft warnings)
  const market = (content.target_market ?? "").toLowerCase();
  const vol = (brand.volume ?? "").toLowerCase();
  const industry = content.industry ?? "cosmetics";

  if (industry === "supplements") {
    const dirLower = (content.directions ?? "").toLowerCase();
    if (!dirLower.includes("not intended to diagnose") && !dirLower.includes("fda")) {
      warnings.push({
        agent: "preflight",
        field: "content.directions",
        message:
          "Supplements making structure/function claims require the statutory DSHEA FDA disclaimer.",
      });
    }
  } else if (industry === "food") {
    const dirLower = (content.directions ?? "").toLowerCase();
    if (market.includes("india") && !dirLower.includes("fssai")) {
      warnings.push({
        agent: "preflight",
        field: "content.directions",
        message:
          "India food packaging requires a 14-digit FSSAI License Number and Veg/Non-Veg mark.",
      });
    }
  } else if (industry === "retail") {
    const dirLower = (content.directions ?? "").toLowerCase();
    if (!dirLower.includes("ce") && !dirLower.includes("fcc")) {
      warnings.push({
        agent: "preflight",
        field: "content.directions",
        message:
          "Retail electronics packaging should declare applicable CE, FCC, RoHS, or WEEE disposal marks.",
      });
    }
  }

  if (market.includes("united states") || market.includes("fda")) {
    if (!vol.includes("oz")) {
      warnings.push({
        agent: "preflight",
        field: "brand.volume",
        message:
          "US FDA / MoCRA requires dual net-quantity declaration (both ml/g and fl oz/oz).",
      });
    }
  } else if (market.includes("european union") || market.includes("cpnp")) {
    if (!/\b(ml|g)\b/.test(vol)) {
      warnings.push({
        agent: "preflight",
        field: "brand.volume",
        message:
          "EU CPNP requires metric net quantity (ml or g) with the estimated 'e' mark.",
      });
    }
  } else if (market.includes("india") || market.includes("cdsco")) {
    if (!/\b(ml|g)\b/.test(vol)) {
      warnings.push({
        agent: "preflight",
        field: "brand.volume",
        message:
          "India Legal Metrology & CDSCO require metric net quantity (ml/g).",
      });
    }
    if (!content.mrp || !content.mfg_date || !content.expiry_date || !content.batch_code || !content.manufacturer_info) {
      warnings.push({
        agent: "preflight",
        field: "content.mrp",
        message:
          "India Legal Metrology requires MRP (incl. of all taxes), Mfg Date, Expiry/Best Before, Batch No., and Manufacturer/Importer address.",
      });
    }
  }

  if (!content.batch_code || !content.manufacturer_info) {
    warnings.push({
      agent: "preflight",
      field: "content.batch_code",
      message:
        "Most markets (US, EU GPSR, UK, India) require a Batch/Lot code and Manufacturer/Responsible Person address for traceability.",
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}
