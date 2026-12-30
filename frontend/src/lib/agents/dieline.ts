import { AgentWarning, MasterContainer } from "@/types/master-container";

export interface PanelBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Agent 2: Geometry / Dieline Math Engine (100% deterministic, no LLM, no randomness).
 * Computes crease allowances from `caliper_mm`, generates template-specific CAD geometry
 * (`ste`, `rte`, `auto_lock`), optional inner insert dieline, and exact `panel_registry`.
 */
export function runDielineAgent(container: MasterContainer): MasterContainer {
  const { product, structure } = container.inputs;
  const warnings: AgentWarning[] = [];

  const l = structure.internal_dims_mm.l ?? 90;
  const w = structure.internal_dims_mm.w ?? 90;
  const d = structure.internal_dims_mm.d ?? 230;
  const caliper = structure.caliper_mm ?? 0.5;
  const template = structure.template_id ?? "rte";

  // Caliper fold compensation: each 90-deg fold consumes ~1.5x board thickness
  const foldAllowance = Number((caliper * 1.5).toFixed(2));
  const panelL = Number((l + foldAllowance).toFixed(2));
  const panelW = Number((w + foldAllowance).toFixed(2));
  const panelD = Number((d + foldAllowance * 2).toFixed(2));

  const glueTab = Math.max(12, Math.min(20, Number((panelW * 0.25).toFixed(1))));
  const dustFlapH = Number((panelW * 0.55).toFixed(1));
  const tuckTongue = Math.max(15, Number((panelW * 0.22).toFixed(1)));
  const topFlapTotal = Number((panelW + tuckTongue).toFixed(1));
  const bottomFlapTotal =
    template === "auto_lock"
      ? Number((panelW * 0.72).toFixed(1))
      : Number((panelW + tuckTongue).toFixed(1));

  const topAllowance = Math.max(topFlapTotal, dustFlapH);
  const bottomAllowance = Math.max(bottomFlapTotal, dustFlapH);
  const margin = 36;

  const flatW = Number((glueTab + panelL * 2 + panelW * 2).toFixed(2));
  const flatH = Number((panelD + topAllowance + bottomAllowance).toFixed(2));

  const bodyY = topAllowance;

  // Panel X positions: Glue Tab -> Front -> Side Right -> Back -> Side Left
  const xGlue = 0;
  const xFront = glueTab;
  const xSideR = glueTab + panelL;
  const xBack = glueTab + panelL + panelW;
  const xSideL = glueTab + panelL * 2 + panelW;

  const topTuckX = template === "rte" ? xBack : xFront;
  const bottomTuckX = xFront;

  const panelRegistry: Record<string, PanelBounds> = {
    glue_tab: { x: xGlue, y: bodyY, w: glueTab, h: panelD },
    front: { x: xFront, y: bodyY, w: panelL, h: panelD },
    side_right: { x: xSideR, y: bodyY, w: panelW, h: panelD },
    back: { x: xBack, y: bodyY, w: panelL, h: panelD },
    side_left: {
      x: xSideL,
      y: bodyY,
      w: panelW,
      h: panelD,
    },
    top_flap: { x: topTuckX, y: bodyY - topFlapTotal, w: panelL, h: topFlapTotal },
    bottom_flap: {
      x: bottomTuckX,
      y: bodyY + panelD,
      w: panelL,
      h: bottomFlapTotal,
    },
  };

  if (product.fragile && template !== "auto_lock") {
    warnings.push({
      agent: "dieline",
      field: "structure.template_id",
      message: `Fragile product paired with ${template.toUpperCase()}; Auto-Lock bottom is recommended for heavier glass protection.`,
    });
  }

  // Helper for tuck-end flap with rounded tongue
  const tuckFlapPath = (x: number, y: number, pw: number, dir: "up" | "down") => {
    const sign = dir === "up" ? -1 : 1;
    const base = y;
    const foldY = y + sign * panelW;
    const tipY = y + sign * topFlapTotal;
    const r = 6;
    return `
      <path d="M ${x} ${base} L ${x} ${foldY} L ${x + r} ${tipY} L ${x + pw - r} ${tipY} L ${x + pw} ${foldY} L ${x + pw} ${base}" class="cut" />
      <line x1="${x}" y1="${foldY}" x2="${x + pw}" y2="${foldY}" class="crease" />
      <line x1="${x}" y1="${base}" x2="${x + pw}" y2="${base}" class="crease" />
    `;
  };

  // Helper for dust flap on side panels
  const dustFlapPath = (x: number, y: number, pw: number, dir: "up" | "down") => {
    const sign = dir === "up" ? -1 : 1;
    const tipY = y + sign * dustFlapH;
    const inset = 5;
    return `
      <path d="M ${x} ${y} L ${x + inset} ${tipY} L ${x + pw - inset} ${tipY} L ${x + pw} ${y}" class="cut" />
      <line x1="${x}" y1="${y}" x2="${x + pw}" y2="${y}" class="crease" />
    `;
  };

  // Bottom flaps depend on template
  const bottomFlapsSvg =
    template === "auto_lock"
      ? `
        <!-- Auto-Lock Crash-Lock Bottom Flaps -->
        <path d="M ${xFront} ${bodyY + panelD} L ${xFront + 8} ${bodyY + panelD + bottomFlapTotal} L ${xFront + panelL - 8} ${bodyY + panelD + bottomFlapTotal} L ${xFront + panelL} ${bodyY + panelD}" class="cut" />
        <line x1="${xFront}" y1="${bodyY + panelD}" x2="${xFront + panelL}" y2="${bodyY + panelD}" class="crease" />
        <line x1="${xFront}" y1="${bodyY + panelD}" x2="${xFront + panelL * 0.5}" y2="${bodyY + panelD + bottomFlapTotal * 0.65}" class="crease" />

        <path d="M ${xSideR} ${bodyY + panelD} L ${xSideR + 6} ${bodyY + panelD + dustFlapH} L ${xSideR + panelW - 6} ${bodyY + panelD + dustFlapH} L ${xSideR + panelW} ${bodyY + panelD}" class="cut" />
        <line x1="${xSideR}" y1="${bodyY + panelD}" x2="${xSideR + panelW}" y2="${bodyY + panelD}" class="crease" />

        <path d="M ${xBack} ${bodyY + panelD} L ${xBack + 8} ${bodyY + panelD + bottomFlapTotal} L ${xBack + panelL - 8} ${bodyY + panelD + bottomFlapTotal} L ${xBack + panelL} ${bodyY + panelD}" class="cut" />
        <line x1="${xBack}" y1="${bodyY + panelD}" x2="${xBack + panelL}" y2="${bodyY + panelD}" class="crease" />
        <line x1="${xBack + panelL}" y1="${bodyY + panelD}" x2="${xBack + panelL * 0.5}" y2="${bodyY + panelD + bottomFlapTotal * 0.65}" class="crease" />

        <path d="M ${xSideL} ${bodyY + panelD} L ${xSideL + 6} ${bodyY + panelD + dustFlapH} L ${xSideL + panelW - 6} ${bodyY + panelD + dustFlapH} L ${xSideL + panelW} ${bodyY + panelD}" class="cut" />
        <line x1="${xSideL}" y1="${bodyY + panelD}" x2="${xSideL + panelW}" y2="${bodyY + panelD}" class="crease" />
      `
      : `
        ${tuckFlapPath(bottomTuckX, bodyY + panelD, panelL, "down")}
        ${dustFlapPath(xSideR, bodyY + panelD, panelW, "down")}
        ${dustFlapPath(xSideL, bodyY + panelD, panelW, "down")}
      `;

  const insertCutout =
    structure.insert.required && structure.insert.cutout_diameter_mm
      ? product.cross_section === "square"
        ? (() => {
            const cutL = Math.min(panelL - 6, product.envelope_mm.l ?? l - 10);
            const cutW = Math.min(panelW - 6, product.envelope_mm.w ?? w - 10);
            const cx = (panelL - cutL) / 2;
            const cy = (panelW - cutW) / 2;
            return `<g transform="translate(${margin}, ${flatH + margin * 2.2})">
    <rect x="0" y="0" width="${panelL}" height="${panelW}" class="cut" />
    <rect x="${cx}" y="${cy}" width="${cutL}" height="${cutW}" rx="2" class="cut" />
    <text x="${panelL + 8}" y="${panelW / 2 + 3}" class="label">SQUARE INSERT: ${panelL}×${panelW} mm | CUTOUT ${cutL}×${cutW} mm</text>
  </g>`;
          })()
        : `<g transform="translate(${margin}, ${flatH + margin * 2.2})">
    <rect x="0" y="0" width="${panelL}" height="${panelW}" class="cut" />
    <circle cx="${panelL / 2}" cy="${panelW / 2}" r="${
            structure.insert.cutout_diameter_mm / 2
          }" class="cut" />
    <line x1="0" y1="${panelW / 2}" x2="${panelL}" y2="${panelW / 2}" class="dim" />
    <text x="${panelL + 8}" y="${panelW / 2 + 3}" class="label">ROUND INSERT: ${panelL}×${panelW} mm | Ø ${
            structure.insert.cutout_diameter_mm
          } mm</text>
  </g>`
      : "";

  const totalSvgH =
    structure.insert.required && structure.insert.cutout_diameter_mm
      ? Number((flatH + panelW + margin * 3.4).toFixed(2))
      : Number((flatH + margin * 2).toFixed(2));
  const totalSvgW = Number((flatW + margin * 2).toFixed(2));

  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSvgW} ${totalSvgH}" width="100%" height="100%" data-flat-width-mm="${flatW}" data-flat-height-mm="${flatH}">
  <style>
    .cut { stroke: #F43F5E; stroke-width: 1.5; fill: none; vector-effect: non-scaling-stroke; }
    .crease { stroke: #10B981; stroke-width: 1.3; stroke-dasharray: 5,3; fill: none; vector-effect: non-scaling-stroke; }
    .dim { stroke: #71717A; stroke-width: 0.9; stroke-dasharray: 2,2; fill: none; vector-effect: non-scaling-stroke; }
    .label { font-family: monospace; font-size: 7.5px; fill: #A1A1AA; }
    .panel-tag { font-family: monospace; font-size: ${Math.min(6.5, Math.max(4.2, Math.min(panelL, panelW) / 14)).toFixed(1)}px; fill: #A1A1AA; text-anchor: middle; }
  </style>
  <g transform="translate(${margin}, ${margin})">
    <text x="0" y="-18" class="label">1:1 CAD DIELINE | ${template.toUpperCase()} | ${product.type ?? "Product"} (${product.cross_section ?? "round"})</text>
    <text x="0" y="-8" class="label">INTERNAL ${l}×${w}×${d} mm | CALIPER ${caliper} mm | FLAT ${flatW}×${flatH} mm</text>

    <!-- Glue Tab -->
    <path d="M ${glueTab} ${bodyY} L 0 ${bodyY + 8} L 0 ${bodyY + panelD - 8} L ${glueTab} ${bodyY + panelD}" class="cut" />
    <line x1="${glueTab}" y1="${bodyY}" x2="${glueTab}" y2="${bodyY + panelD}" class="crease" />

    <!-- Main Body Outer Cut & Vertical Creases -->
    <line x1="${xFront}" y1="${bodyY}" x2="${xSideL + panelW}" y2="${bodyY}" class="crease" />
    <line x1="${xFront}" y1="${bodyY + panelD}" x2="${xSideL + panelW}" y2="${bodyY + panelD}" class="crease" />
    <line x1="${xSideR}" y1="${bodyY}" x2="${xSideR}" y2="${bodyY + panelD}" class="crease" />
    <line x1="${xBack}" y1="${bodyY}" x2="${xBack}" y2="${bodyY + panelD}" class="crease" />
    <line x1="${xSideL}" y1="${bodyY}" x2="${xSideL}" y2="${bodyY + panelD}" class="crease" />
    <line x1="${xSideL + panelW}" y1="${bodyY}" x2="${xSideL + panelW}" y2="${bodyY + panelD}" class="cut" />

    <!-- Top Flaps -->
    ${tuckFlapPath(topTuckX, bodyY, panelL, "up")}
    ${dustFlapPath(xSideR, bodyY, panelW, "up")}
    ${dustFlapPath(xSideL, bodyY, panelW, "up")}

    <!-- Bottom Flaps -->
    ${bottomFlapsSvg}

    <!-- Panel Labels -->
    <text x="${xFront + panelL / 2}" y="${bodyY + panelD / 2 - 3}" class="panel-tag">FRONT<tspan x="${xFront + panelL / 2}" dy="8">${panelL}×${panelD}</tspan></text>
    <text x="${xSideR + panelW / 2}" y="${bodyY + panelD / 2 - 3}" class="panel-tag">SIDE R<tspan x="${xSideR + panelW / 2}" dy="8">${panelW}×${panelD}</tspan></text>
    <text x="${xBack + panelL / 2}" y="${bodyY + panelD / 2 - 3}" class="panel-tag">BACK<tspan x="${xBack + panelL / 2}" dy="8">${panelL}×${panelD}</tspan></text>
    <text x="${xSideL + panelW / 2}" y="${bodyY + panelD / 2 - 3}" class="panel-tag">SIDE L<tspan x="${xSideL + panelW / 2}" dy="8">${panelW}×${panelD}</tspan></text>
  </g>
  ${insertCutout}
</svg>`;

  return {
    ...container,
    outputs: {
      ...container.outputs,
      dieline: {
        status: "done",
        built_from: {
          product: product.version,
          structure: structure.version,
        },
        files: {
          dieline_svg: svgContent,
        },
        panel_registry: panelRegistry,
        flat_size_mm: { w: flatW, h: flatH },
        warnings,
      },
    },
  };
}
