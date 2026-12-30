import { MasterContainer } from "@/types/master-container";

export interface EngineeringMetrics {
  bctLbf: number;
  safetyFactor: number;
  stackingLimit: number;
  sheetAreaSqM: number;
  estimatedUnitCostUsd: number;
  ectLbPerIn: number;
  boardLabel: string;
}

/**
 * Deterministic McKee Box Compression Strength (BCT) & Unit Cost estimator.
 * Derived strictly from MasterContainer dimensions, caliper, template, and finishes.
 */
export function computeEngineeringMetrics(
  container: MasterContainer,
  quantity = 1000
): EngineeringMetrics {
  const l = container.inputs.structure.internal_dims_mm.l ?? 90;
  const w = container.inputs.structure.internal_dims_mm.w ?? 90;
  const d = container.inputs.structure.internal_dims_mm.d ?? 230;
  const caliperMm = container.inputs.structure.caliper_mm ?? 0.5;
  const templateId = container.inputs.structure.template_id ?? "rte";
  const insertRequired = Boolean(container.inputs.structure.insert.required);
  const finish = container.inputs.print_finish.surface_finish ?? "matte";
  const emb = container.inputs.print_finish.embellishments ?? "none";

  // Map caliper / board grade to ECT (lb/in) & base material cost per m²
  let ectLbPerIn = 23;
  let baseCostPerSqM = 1.65;
  let boardLabel = "SBS board (0.5 mm)";

  if (caliperMm >= 3.0) {
    ectLbPerIn = 32;
    baseCostPerSqM = 2.15;
    boardLabel = "32 ECT C Flute";
  } else if (caliperMm >= 0.6) {
    ectLbPerIn = 26;
    baseCostPerSqM = 1.85;
    boardLabel = "Kraft folding boxboard (0.6 mm)";
  } else if (caliperMm <= 0.4) {
    ectLbPerIn = 19;
    baseCostPerSqM = 1.45;
    boardLabel = "44 ECT / Thin SBS (0.4 mm)";
  }

  // McKee simplified formula: BCT = 5.87 * ECT * sqrt(caliper_in * perimeter_in)
  const perimeterIn = (2 * (l + w)) / 25.4;
  const caliperIn = caliperMm / 25.4;
  const templateMultiplier =
    templateId === "auto_lock" ? 1.12 : templateId === "ste" ? 1.0 : 1.02;
  const insertMultiplier = insertRequired ? 1.15 : 1.0;

  const rawBct =
    5.87 * ectLbPerIn * Math.sqrt(Math.max(caliperIn * perimeterIn, 0.01)) *
    templateMultiplier *
    insertMultiplier;
  const bctLbf = Math.round(Math.max(rawBct, 65));

  // Assume typical filled cosmetic carton weight ~1.2 lb, 85% RH derating (0.65)
  const humidityFactor = 0.65;
  const assumedUnitLoadLbf = container.inputs.product.fragile ? 18 : 24;
  const safetyFactor = Number(
    Math.min(Math.max((bctLbf * humidityFactor) / (assumedUnitLoadLbf * 4), 1.4), 9.9).toFixed(1)
  );

  // Stacking limit: higher BCT & safety factor allow taller pallet stacks
  const stackingLimit = Math.max(
    2,
    Math.min(10, Math.floor((bctLbf * humidityFactor) / 52))
  );

  // Flat blank area estimate (m²)
  const flatW = (l + w) * 2 + 16;
  const flatH = d + w * 2 + 30;
  const sheetAreaSqM = Number(((flatW * flatH) / 1_000_000).toFixed(3));

  // Unit cost estimate factoring volume discount, finish, foil/emboss, and insert
  const volumeFactor =
    quantity >= 10000 ? 0.68 : quantity >= 2500 ? 0.82 : 1.0;
  const finishAdder = finish === "soft_touch" ? 0.14 : finish === "glossy" ? 0.09 : 0.04;
  const embAdder = emb === "foil" ? 0.18 : emb === "emboss" ? 0.12 : 0;
  const insertAdder = insertRequired ? 0.22 : 0;
  const dieSetupAmortized = 180 / Math.max(quantity, 100);

  const estimatedUnitCostUsd = Number(
    (
      (sheetAreaSqM * baseCostPerSqM * 1.45 + finishAdder + embAdder + insertAdder) *
        volumeFactor +
      dieSetupAmortized
    ).toFixed(2)
  );

  return {
    bctLbf,
    safetyFactor,
    stackingLimit,
    sheetAreaSqM,
    estimatedUnitCostUsd,
    ectLbPerIn,
    boardLabel,
  };
}
