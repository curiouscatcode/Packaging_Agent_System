import { AgentError, MasterContainer } from "@/types/master-container";

export interface MockupRenderParams {
  dimensions_mm: { l: number; w: number; d: number };
  template_id: string;
  material: {
    surface_finish: string;
    roughness: number;
    metalness: number;
    clearcoat: number;
    foil_emboss: boolean;
  };
  lighting: {
    preset: string;
    ambient_intensity: number;
    key_light_color: string;
    key_light_intensity: number;
  };
  colors: {
    primary_hex: string;
    secondary_hex: string;
    text_hex: string;
  };
}

/**
 * Agent 4: 3D Presentation Engine (Deterministic render parameter builder).
 * Reads `dieline`, `artwork`, `print_finish`, and `presentation`—nothing hardcoded.
 */
export function runMockupAgent(container: MasterContainer): MasterContainer {
  const { inputs, outputs } = container;

  if (outputs.dieline.status !== "done" || outputs.artwork.status !== "done") {
    const err: AgentError = {
      agent: "mockup",
      field: "outputs.artwork",
      message: "Dieline and Artwork must complete before 3D Mockup can run.",
    };
    return {
      ...container,
      meta: { ...container.meta, status: "failed" },
      run: { ...container.run, errors: [...container.run.errors, err] },
    };
  }

  const finish = inputs.print_finish.surface_finish ?? "matte";
  const isGlossy = finish === "glossy";
  const isSoftTouch = finish === "soft_touch";

  const lightingPreset = inputs.presentation.lighting ?? "clinical";
  const isWarm = lightingPreset === "warm_sunlight";

  const dims = inputs.structure.internal_dims_mm;

  const renderParams: MockupRenderParams = {
    dimensions_mm: {
      l: dims.l ?? 90,
      w: dims.w ?? 90,
      d: dims.d ?? 230,
    },
    template_id: inputs.structure.template_id ?? "rte",
    material: {
      surface_finish: finish,
      roughness: isGlossy ? 0.15 : isSoftTouch ? 0.85 : 0.6,
      metalness: inputs.print_finish.embellishments === "foil" ? 0.85 : 0.05,
      clearcoat: isGlossy ? 0.9 : 0.0,
      foil_emboss: inputs.print_finish.embellishments === "foil",
    },
    lighting: {
      preset: lightingPreset,
      ambient_intensity: isWarm ? 0.65 : 0.85,
      key_light_color: isWarm ? "#FFE8C2" : "#FFFFFF",
      key_light_intensity: isWarm ? 1.2 : 1.4,
    },
    colors: {
      primary_hex: inputs.style.primary_hex ?? "#D4A017",
      secondary_hex: inputs.style.secondary_hex ?? "#F4F1EA",
      text_hex: inputs.style.text_hex ?? "#181818",
    },
  };

  return {
    ...container,
    outputs: {
      ...container.outputs,
      mockup: {
        status: "done",
        built_from: {
          dieline_structure: inputs.structure.version,
          artwork_brand: inputs.brand.version,
          artwork_content: inputs.content.version,
          artwork_style: inputs.style.version,
          print_finish: inputs.print_finish.version,
          presentation: inputs.presentation.version,
        },
        files: {
          render_config: JSON.stringify(renderParams),
        },
        render_params: renderParams as unknown as Record<string, unknown>,
        warnings: [],
      },
    },
  };
}
