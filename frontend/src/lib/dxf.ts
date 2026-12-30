/**
 * Minimal deterministic ASCII DXF exporter for packaging dielines.
 * Parses SVG <line>, <rect>, and <path> (M/L/H/V/Z) primitives into DXF LINE entities
 * separated into CUT (color 1 / red) and CREASE (color 3 / green) layers in mm.
 */

interface DxfSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  layer: "CUT" | "CREASE";
}

function parsePathSegments(d: string, layer: "CUT" | "CREASE", maxH: number): DxfSegment[] {
  const segs: DxfSegment[] = [];
  const tokens = d.match(/[MLHVZmlhvz]|-?\d*\.?\d+/g) ?? [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = "";
  let i = 0;

  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[MLHVZmlhvz]$/.test(t)) {
      cmd = t;
      i++;
      if (cmd === "Z" || cmd === "z") {
        if (cx !== sx || cy !== sy) {
          segs.push({ x1: cx, y1: maxH - cy, x2: sx, y2: maxH - sy, layer });
        }
        cx = sx;
        cy = sy;
      }
      continue;
    }

    if (cmd === "M" || cmd === "m") {
      const nx = Number(tokens[i++]);
      const ny = Number(tokens[i++]);
      cx = cmd === "m" ? cx + nx : nx;
      cy = cmd === "m" ? cy + ny : ny;
      sx = cx;
      sy = cy;
      cmd = cmd === "m" ? "l" : "L";
    } else if (cmd === "L" || cmd === "l") {
      const nx = Number(tokens[i++]);
      const ny = Number(tokens[i++]);
      const tx = cmd === "l" ? cx + nx : nx;
      const ty = cmd === "l" ? cy + ny : ny;
      segs.push({ x1: cx, y1: maxH - cy, x2: tx, y2: maxH - ty, layer });
      cx = tx;
      cy = ty;
    } else if (cmd === "H" || cmd === "h") {
      const nx = Number(tokens[i++]);
      const tx = cmd === "h" ? cx + nx : nx;
      segs.push({ x1: cx, y1: maxH - cy, x2: tx, y2: maxH - cy, layer });
      cx = tx;
    } else if (cmd === "V" || cmd === "v") {
      const ny = Number(tokens[i++]);
      const ty = cmd === "v" ? cy + ny : ny;
      segs.push({ x1: cx, y1: maxH - cy, x2: cx, y2: maxH - ty, layer });
      cy = ty;
    } else {
      i++;
    }
  }
  return segs;
}

export function convertDielineSvgToDxf(svg: string, flatH = 300): string {
  const segments: DxfSegment[] = [];

  // Extract <line ... />
  const lineMatches = svg.matchAll(/<line\s+([^>]+?)\/?>/g);
  for (const m of lineMatches) {
    const attrs = m[1];
    const x1 = Number(attrs.match(/x1="([^"]+)"/)?.[1] ?? 0);
    const y1 = Number(attrs.match(/y1="([^"]+)"/)?.[1] ?? 0);
    const x2 = Number(attrs.match(/x2="([^"]+)"/)?.[1] ?? 0);
    const y2 = Number(attrs.match(/y2="([^"]+)"/)?.[1] ?? 0);
    const isCrease = /dasharray|10B981|22C55E/i.test(attrs);
    segments.push({
      x1,
      y1: flatH - y1,
      x2,
      y2: flatH - y2,
      layer: isCrease ? "CREASE" : "CUT",
    });
  }

  // Extract <rect ... />
  const rectMatches = svg.matchAll(/<rect\s+([^>]+?)\/?>/g);
  for (const m of rectMatches) {
    const attrs = m[1];
    const x = Number(attrs.match(/\bx="([^"]+)"/)?.[1] ?? 0);
    const y = Number(attrs.match(/\by="([^"]+)"/)?.[1] ?? 0);
    const w = Number(attrs.match(/width="([^"]+)"/)?.[1] ?? 0);
    const h = Number(attrs.match(/height="([^"]+)"/)?.[1] ?? 0);
    if (w <= 0 || h <= 0) continue;
    const isCrease = /dasharray|10B981|22C55E/i.test(attrs);
    const layer: "CUT" | "CREASE" = isCrease ? "CREASE" : "CUT";
    segments.push(
      { x1: x, y1: flatH - y, x2: x + w, y2: flatH - y, layer },
      { x1: x + w, y1: flatH - y, x2: x + w, y2: flatH - (y + h), layer },
      { x1: x + w, y1: flatH - (y + h), x2: x, y2: flatH - (y + h), layer },
      { x1: x, y1: flatH - (y + h), x2: x, y2: flatH - y, layer }
    );
  }

  // Extract <path ... />
  const pathMatches = svg.matchAll(/<path\s+([^>]+?)\/?>/g);
  for (const m of pathMatches) {
    const attrs = m[1];
    const d = attrs.match(/\bd="([^"]+)"/)?.[1];
    if (!d) continue;
    const isCrease = /dasharray|10B981|22C55E/i.test(attrs);
    segments.push(...parsePathSegments(d, isCrease ? "CREASE" : "CUT", flatH));
  }

  const lines: string[] = [
    "0", "SECTION",
    "2", "HEADER",
    "9", "$INSUNITS",
    "70", "4",
    "0", "ENDSEC",
    "0", "SECTION",
    "2", "TABLES",
    "0", "TABLE",
    "2", "LAYER",
    "70", "2",
    "0", "LAYER", "2", "CUT", "70", "0", "62", "1", "6", "CONTINUOUS",
    "0", "LAYER", "2", "CREASE", "70", "0", "62", "3", "6", "DASHED",
    "0", "ENDTAB",
    "0", "ENDSEC",
    "0", "SECTION",
    "2", "ENTITIES",
  ];

  for (const seg of segments) {
    lines.push(
      "0", "LINE",
      "8", seg.layer,
      "62", seg.layer === "CUT" ? "1" : "3",
      "10", seg.x1.toFixed(3),
      "20", seg.y1.toFixed(3),
      "30", "0.0",
      "11", seg.x2.toFixed(3),
      "21", seg.y2.toFixed(3),
      "31", "0.0"
    );
  }

  lines.push("0", "ENDSEC", "0", "EOF");
  return lines.join("\n");
}
