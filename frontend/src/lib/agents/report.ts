import { AgentWarning, MasterContainer } from "@/types/master-container";
import { computeEngineeringMetrics } from "@/lib/engineering";

/**
 * Agent 5 / Report Writer:
 * Collects all numbers and warnings from the Master Container.
 * Uses Groq LLM (when GROQ_API_KEY is configured) to write surrounding sentences
 * while strictly sourcing every number from the container JSON.
 */
export async function runReportAgent(
  container: MasterContainer
): Promise<MasterContainer> {
  const { inputs, outputs } = container;
  const allWarnings: AgentWarning[] = [
    ...outputs.dieline.warnings,
    ...outputs.artwork.warnings,
    ...outputs.mockup.warnings,
  ];

  const engineering = computeEngineeringMetrics(container, 1000);
  const factSheet = {
    project_id: container.meta.project_id,
    product: inputs.product,
    structure: inputs.structure,
    engineering,
    brand: inputs.brand,
    content: {
      target_market: inputs.content.target_market,
      pao_months: inputs.content.pao_months,
    },
    style: inputs.style,
    print_finish: inputs.print_finish,
    presentation: inputs.presentation,
    flat_size_mm: outputs.dieline.flat_size_mm,
    warnings: allWarnings.map((w) => w.message),
  };

  let reportMarkdown = [
    `# Packaging Specification Report (${container.meta.project_id})`,
    `- **Product:** ${inputs.product.type} (${inputs.product.envelope_mm.l}×${inputs.product.envelope_mm.w}×${inputs.product.envelope_mm.h} mm)`,
    `- **Box Structure:** ${inputs.structure.template_id?.toUpperCase()} | Internal: ${inputs.structure.internal_dims_mm.l}×${inputs.structure.internal_dims_mm.w}×${inputs.structure.internal_dims_mm.d} mm | Caliper: ${inputs.structure.caliper_mm} mm`,
    `- **McKee Engineering & Cost:** BCT ${engineering.bctLbf} lbf | Safety Factor ${engineering.safetyFactor}x (85% RH) | Stack ${engineering.stackingLimit} high | Sheet ${engineering.sheetAreaSqM} m² | Est. $${engineering.estimatedUnitCostUsd.toFixed(2)}/unit @ 1,000`,
    `- **Flat Dieline Size:** ${outputs.dieline.flat_size_mm?.w ?? 0}×${outputs.dieline.flat_size_mm?.h ?? 0} mm`,
    `- **Brand & Copy:** ${inputs.brand.brand_name} — ${inputs.brand.product_name} (${inputs.brand.volume})`,
    `- **Regulatory Standard:** ${inputs.content.target_market ?? "Unspecified"} (${
      (inputs.content.target_market ?? "").toLowerCase().includes("india")
        ? "CDSCO Cosmetics Rules 2020 & BIS / Legal Metrology"
        : (inputs.content.target_market ?? "").toLowerCase().includes("european")
          ? "EU Regulation (EC) No 1223/2009 (CPNP & estimated 'e' mark)"
          : (inputs.content.target_market ?? "").toLowerCase().includes("united kingdom")
            ? "UK Cosmetics Regulation (OPSS / SCPN)"
            : (inputs.content.target_market ?? "").toLowerCase().includes("global")
              ? "ISO 22716 Global GMP"
              : "US FDA & MoCRA Dual Net Contents + INCI"
    }) | PAO ${inputs.content.pao_months ?? "12M"}`,
    `- **Art Direction:** ${inputs.style.font_style} | ${inputs.style.layout_style} | Palette: ${inputs.style.primary_hex}, ${inputs.style.secondary_hex}, ${inputs.style.text_hex}`,
    `- **Finishes & Lighting:** ${inputs.print_finish.surface_finish}, ${inputs.print_finish.embellishments}, ${inputs.presentation.lighting}`,
    allWarnings.length > 0
      ? `\n## Warnings\n${allWarnings.map((w) => `- ${w.message}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          temperature: 0.2,
          messages: [
            {
              role: "system",
              content:
                "You are a packaging engineering technical writer. Write a concise, professional specification report from the provided JSON. Every number, dimension, and warning MUST come strictly from the JSON.",
            },
            {
              role: "user",
              content: JSON.stringify(factSheet, null, 2),
            },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const llmText = data.choices?.[0]?.message?.content?.trim();
        if (llmText) {
          reportMarkdown = llmText;
        }
      }
    } catch {
      // Fall back to deterministic report if Groq request fails
    }
  }

  return {
    ...container,
    outputs: {
      ...container.outputs,
      report: {
        status: "done",
        built_from: {
          product: inputs.product.version,
          structure: inputs.structure.version,
          brand: inputs.brand.version,
          content: inputs.content.version,
          style: inputs.style.version,
          print_finish: inputs.print_finish.version,
          presentation: inputs.presentation.version,
        },
        files: {
          report_md: reportMarkdown,
        },
      },
    },
  };
}
