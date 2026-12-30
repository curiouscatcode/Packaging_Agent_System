# Packaging Agent System (Cartonix)

An experimental **deterministic packaging engineering, compliance, and 3D preview system** built with Next.js, TypeScript, Tailwind CSS, Three.js, and Groq (`openai/gpt-oss-120b`).

> **Project status:** Engineering prototype / portfolio project — not a commercial SaaS product or factory-certified prepress replacement.

---

## Core Idea

Instead of letting an LLM hallucinate box dimensions or truncate regulatory text, every module reads and writes to a single typed JSON state (`MasterContainer` in `frontend/src/types/master-container.ts`):

- **Agent 1 — Chat Copilot (`POST /api/chat`):** Multi-turn conversational editor (Groq `openai/gpt-oss-120b` with a deterministic offline fallback) that updates `container.inputs` and turns pipeline errors into plain-English questions.
- **Preflight (`preflight.ts`):** Blocks runs if the product envelope exceeds box internal dimensions, insert cutout exceeds box width, hex colors are invalid, or required fields are missing. Emits non-blocking warnings for regional/industry rules.
- **Incremental Runner (`runner.ts`):** Tracks per-group `version` numbers (`built_from`) so changing colors/copy only re-runs Artwork → Mockup → Report, while changing finish/lighting only re-runs Mockup → Report.
- **Agent 2 — Dieline CAD (`dieline.ts` + `dxf.ts`):** Deterministic 1:1 millimeter SVG + AutoCAD ASCII DXF (`CUT` and `CREASE` layers) for **Straight Tuck End (`ste`)**, **Reverse Tuck End (`rte`)**, and **Auto-Lock Bottom (`auto_lock`)**, plus round/square insert cutouts.
- **Agent 3 — 2D Artwork (`artwork.ts` + `barcode.ts`):** Wraps compliance copy and shrinks font down to `1.8 mm` (halting with a recoverable error if it still overflows—never truncating user text). Renders a 3mm bleed guide, glue-tab keep-out zone, 3mm inner safe zones, scannable EAN-13 barcode, uploaded logo/hero image, optional front patterns, and market/industry marks.
- **Agent 4 — 3D WebGL Mockup (`Box3DPreview.tsx`):** Interactive Three.js folding carton with `OrbitControls`, dynamic `CanvasTexture` panels, 3-point studio lighting, articulated top lid revealing the inner container + insert, and 1-click PNG export.
- **Agent 5 — Spec Report (`report.ts` + `engineering.ts`):** Combines live McKee Box Compression Strength (BCT), 85% RH safety factor, pallet stacking limit, sheet area, and estimated unit cost with Groq-written summary prose.

---

## Screenshots

### Workspace & 1-Click Complex Demo
![Editor Workspace](./demo/01-editor-complex-demo.png)

### 1. Dieline CAD (`SVG` & `DXF`)
![Dieline CAD](./demo/02-dieline-cad.png)

### 2. 2D Print Artwork (`3mm Bleed`, `Safe Zones`, `EAN-13`, `Compliance`)
![2D Artwork](./demo/03-2d-artwork.png)

### 3. Three.js WebGL 3D Mockup (Closed & Open Lid)
![3D Mockup Closed](./demo/04-3d-mockup-closed.png)
![3D Mockup Open Lid](./demo/05-3d-mockup-open-lid.png)

### 4. Specification Report
![Spec Report](./demo/06-spec-report.png)

---

## What Is Implemented

- **4 Industry Presets (`industries.ts`):** `Cosmetics & Skincare`, `Supplements & Nutraceuticals`, `Food & Beverage`, and `General Retail & Electronics` (swapping field labels, boxed Nutrition/Supplement tables, PAO jars, Veg/Non-Veg dot, and CE/WEEE icons).
- **Regional Compliance & Traceability:** Target markets for **United States (FDA/MoCRA)**, **European Union (CPNP)**, **United Kingdom (OPSS)**, **India (CDSCO/BIS/FSSAI/Legal Metrology)**, and **Global (ISO 22716)**, with `MRP`, `Mfg Date`, `Expiry / Best Before`, `Batch Code`, `Country of Origin`, and `Manufacturer Address` fields.
- **Art Direction Controls:** 1-click palette harmonies, live WCAG Text-on-Box contrast ratio check, native color picker + editable `#HEX`, optional front patterns (`Color Band`, `Arch`, `Foil Frame`, `Botanical`, `Clinical Grid`), callout badge, and hero product image upload.
- **Local Persistence & Exports:** Multi-project + per-project chat history saved in browser `localStorage`, `#share=` URL hash sharing, and exports for `SVG`, `DXF`, `JSON`, `Markdown`, `3D PNG`, and browser print-to-PDF proof sheets.

---

## Known Limitations

- **Prepress:** Print PDF uses browser `window.print()` rather than a multi-layer CMYK/spot-color vector PDF (`pdf-lib`), and SVG fonts are not outlined to paths.
- **CAD Scope:** Supports `STE`, `RTE`, and `Auto-Lock` only (no `FEFCO 0427` mailers, rigid two-piece boxes, or die-cut windows), and geometric tolerances have not been physically die-cut tested.
- **Persistence & Testing:** Projects and chat histories live in browser `localStorage` (no cloud database/auth), and there is no automated `vitest` / Playwright test suite yet.

---

## Running Locally

```bash
cd frontend
npm install
cp .env.local.example .env.local
# Add your GROQ_API_KEY in frontend/.env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> Note: The deterministic CAD, 2D artwork, 3D mockup, and offline chat fallback still run if `GROQ_API_KEY` is omitted, while full conversational parsing and LLM-written spec reports require a valid Groq key.
