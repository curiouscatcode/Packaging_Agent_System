export type ProjectStatus = "collecting" | "ready" | "running" | "done" | "failed";
export type IndustryCategory = "cosmetics" | "supplements" | "food" | "retail";
export type FrontPattern =
  | "none"
  | "color_band"
  | "arch"
  | "foil_frame"
  | "botanical"
  | "grid";
export type BoxTemplateId = "ste" | "rte" | "auto_lock";
export type CrossSection = "round" | "square";
export type SurfaceFinish = "matte" | "glossy" | "soft_touch";
export type Embellishments = "foil" | "emboss" | "none";
export type PresentationLighting = "clinical" | "warm_sunlight";
export type AgentOutputStatus = "idle" | "stale" | "running" | "done" | "failed";

export interface ProductInput {
  type: string | null;
  envelope_mm: {
    l: number | null;
    w: number | null;
    h: number | null;
  };
  cross_section: CrossSection | null;
  fragile: boolean | null;
  version: number;
}

export interface StructureInput {
  template_id: BoxTemplateId | null;
  internal_dims_mm: {
    l: number | null;
    w: number | null;
    d: number | null;
  };
  caliper_mm: number | null;
  insert: {
    required: boolean | null;
    cutout_diameter_mm: number | null;
  };
  version: number;
}

export interface BrandInput {
  brand_name: string | null;
  product_name: string | null;
  volume: string | null;
  logo_file: string | null;
  logo_data_url?: string | null;
  callout_badge?: string | null;
  hero_image_url?: string | null;
  version: number;
}

export interface ContentInput {
  industry?: IndustryCategory;
  ingredients: string | null;
  directions: string | null;
  target_market: string | null;
  pao_months: string | null;
  gtin: string | null;
  mrp?: string | null;
  mfg_date?: string | null;
  expiry_date?: string | null;
  batch_code?: string | null;
  manufacturer_info?: string | null;
  country_of_origin?: string | null;
  version: number;
}

export interface StyleInput {
  primary_hex: string | null;
  secondary_hex: string | null;
  text_hex: string | null;
  font_style: string | null;
  layout_style: string | null;
  front_pattern?: FrontPattern;
  version: number;
}

export interface PrintFinishInput {
  surface_finish: SurfaceFinish | null;
  embellishments: Embellishments | null;
  version: number;
}

export interface PresentationInput {
  lighting: PresentationLighting | null;
  version: number;
}

export interface MasterContainerInputs {
  product: ProductInput;
  structure: StructureInput;
  brand: BrandInput;
  content: ContentInput;
  style: StyleInput;
  print_finish: PrintFinishInput;
  presentation: PresentationInput;
}

export interface AgentWarning {
  agent: "preflight" | "dieline" | "artwork" | "mockup" | "report";
  field?: string;
  message: string;
}

export interface AgentError {
  agent: "preflight" | "dieline" | "artwork" | "mockup" | "report";
  field: string;
  message: string;
  options?: string[];
}

export interface RunLogEntry {
  timestamp: string;
  actor: string;
  action: string;
}

export interface MasterContainer {
  meta: {
    project_id: string;
    schema_version: string;
    units: "mm";
    status: ProjectStatus;
  };
  inputs: MasterContainerInputs;
  outputs: {
    dieline: {
      status: AgentOutputStatus | null;
      built_from: Record<string, number>;
      files: Record<string, string>;
      panel_registry: Record<string, unknown> | null;
      flat_size_mm: { w: number; h: number } | null;
      warnings: AgentWarning[];
    };
    artwork: {
      status: AgentOutputStatus | null;
      built_from: Record<string, number>;
      files: Record<string, string>;
      placements: Record<string, unknown> | null;
      masks: Record<string, unknown> | null;
      warnings: AgentWarning[];
    };
    mockup: {
      status: AgentOutputStatus | null;
      built_from: Record<string, number>;
      files: Record<string, string>;
      render_params: Record<string, unknown> | null;
      warnings: AgentWarning[];
    };
    report: {
      status: AgentOutputStatus | null;
      built_from: Record<string, number>;
      files: Record<string, string>;
    };
  };
  run: {
    current_step: string | null;
    errors: AgentError[];
    log: RunLogEntry[];
  };
}

/**
 * Updates a specific input group in the Master Container and bumps its version by 1.
 */
export function updateInputGroup<K extends keyof MasterContainerInputs>(
  container: MasterContainer,
  group: K,
  patch: Partial<MasterContainerInputs[K]>
): MasterContainer {
  const currentGroup = container.inputs[group];
  const merged: Record<string, unknown> = { ...currentGroup };
  for (const [key, val] of Object.entries(patch as Record<string, unknown>)) {
    const existing = merged[key];
    if (
      val &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      existing &&
      typeof existing === "object" &&
      !Array.isArray(existing)
    ) {
      merged[key] = { ...existing, ...val };
    } else if (val !== undefined) {
      merged[key] = val;
    }
  }
  return {
    ...container,
    inputs: {
      ...container.inputs,
      [group]: {
        ...(merged as unknown as MasterContainerInputs[K]),
        version: currentGroup.version + 1,
      },
    },
  };
}

/**
 * Finds the first null field in inputs for Agent 1's TODS checklist loop.
 */
export function findFirstNullInput(inputs: MasterContainerInputs): string | null {
  const checks: Array<[string, unknown]> = [
    ["product.type", inputs.product.type],
    ["product.envelope_mm.l", inputs.product.envelope_mm.l],
    ["product.envelope_mm.w", inputs.product.envelope_mm.w],
    ["product.envelope_mm.h", inputs.product.envelope_mm.h],
    ["product.cross_section", inputs.product.cross_section],
    ["structure.template_id", inputs.structure.template_id],
    ["structure.internal_dims_mm.l", inputs.structure.internal_dims_mm.l],
    ["structure.internal_dims_mm.w", inputs.structure.internal_dims_mm.w],
    ["structure.internal_dims_mm.d", inputs.structure.internal_dims_mm.d],
    ["structure.caliper_mm", inputs.structure.caliper_mm],
    ["brand.brand_name", inputs.brand.brand_name],
    ["brand.product_name", inputs.brand.product_name],
    ["brand.volume", inputs.brand.volume],
    ["content.ingredients", inputs.content.ingredients],
    ["content.directions", inputs.content.directions],
    ["style.primary_hex", inputs.style.primary_hex],
    ["style.secondary_hex", inputs.style.secondary_hex],
    ["style.text_hex", inputs.style.text_hex],
    ["style.font_style", inputs.style.font_style],
    ["style.layout_style", inputs.style.layout_style],
    ["print_finish.surface_finish", inputs.print_finish.surface_finish],
    ["print_finish.embellishments", inputs.print_finish.embellishments],
    ["presentation.lighting", inputs.presentation.lighting],
  ];

  for (const [path, value] of checks) {
    if (value === null || value === "") {
      return path;
    }
  }
  return null;
}

export function createInitialMasterContainer(): MasterContainer {
  return {
    meta: {
      project_id: "SKU-4471",
      schema_version: "0.1",
      units: "mm",
      status: "ready",
    },
    inputs: {
      product: {
        type: "Glass bottle container",
        envelope_mm: { l: 80, w: 80, h: 220 },
        cross_section: "round",
        fragile: true,
        version: 1,
      },
      structure: {
        template_id: "rte",
        internal_dims_mm: { l: 90, w: 90, d: 230 },
        caliper_mm: 0.5,
        insert: { required: true, cutout_diameter_mm: 76 },
        version: 1,
      },
      brand: {
        brand_name: "Lumière Botanics",
        product_name: "Hydrating Night Cream",
        volume: "50 ml / 1.7 fl oz",
        logo_file: "lumiere-logo.svg",
        version: 1,
      },
      content: {
        industry: "cosmetics",
        ingredients:
          "Aqua, Glycerin, Butylene Glycol, Squalane, Niacinamide, Sodium Hyaluronate, Ceramide NP, Tocopherol, Phenoxyethanol",
        directions:
          "Apply a pea sized amount to clean skin each evening. Avoid contact with eyes.",
        target_market: "United States (FDA and MoCRA)",
        pao_months: "12M",
        gtin: "0850012345678",
        version: 1,
      },
      style: {
        primary_hex: "#D4A017",
        secondary_hex: "#F4F1EA",
        text_hex: "#181818",
        font_style: "Geometric Sans",
        layout_style: "Minimal",
        front_pattern: "none",
        version: 1,
      },
      print_finish: {
        surface_finish: "matte",
        embellishments: "foil",
        version: 1,
      },
      presentation: {
        lighting: "clinical",
        version: 1,
      },
    },
    outputs: {
      dieline: {
        status: "idle",
        built_from: {},
        files: {},
        panel_registry: null,
        flat_size_mm: null,
        warnings: [],
      },
      artwork: {
        status: "idle",
        built_from: {},
        files: {},
        placements: null,
        masks: null,
        warnings: [],
      },
      mockup: {
        status: "idle",
        built_from: {},
        files: {},
        render_params: null,
        warnings: [],
      },
      report: {
        status: "idle",
        built_from: {},
        files: {},
      },
    },
    run: {
      current_step: null,
      errors: [],
      log: [],
    },
  };
}
