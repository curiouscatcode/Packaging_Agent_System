import { NextRequest, NextResponse } from "next/server";
import {
  MasterContainer,
  MasterContainerInputs,
  findFirstNullInput,
} from "@/types/master-container";

type InputUpdates = Partial<{
  [K in keyof MasterContainerInputs]: Partial<MasterContainerInputs[K]>;
}>;

type ChatHistoryItem = { role: string; content: string };

function extractDeterministicUpdates(
  userMessage: string,
  container: MasterContainer,
  history: ChatHistoryItem[] = []
): { updates: InputUpdates; summaries: string[]; clarification?: string } {
  const lower = userMessage.toLowerCase().trim();
  const updates: InputUpdates = {};
  const summaries: string[] = [];
  let clarification: string | undefined;

  const lastAssistant =
    [...history].reverse().find((m) => m.role === "assistant")?.content.toLowerCase() ?? "";

  // Context-aware follow-ups when answering a clarification question
  if (lastAssistant.includes("current product type is")) {
    if (lower.includes("compact")) {
      updates.product = { type: "Cosmetics compact" };
      summaries.push("Product type set to Cosmetics compact");
      return { updates, summaries };
    }
    if (lower.includes("jar") || lower.includes("rigid")) {
      updates.product = { type: "Rigid plastic jar" };
      summaries.push("Product type set to Rigid plastic jar");
      return { updates, summaries };
    }
    if (lower.includes("canister") || lower.includes("aluminum")) {
      updates.product = { type: "Aluminum canister" };
      summaries.push("Product type set to Aluminum canister");
      return { updates, summaries };
    }
    if (lower.includes("bottle") || lower.includes("500ml")) {
      updates.product = { type: "Glass bottle container" };
      summaries.push("Product type set to Glass bottle container");
      return { updates, summaries };
    }
    if (userMessage.trim().length > 1) {
      updates.product = { type: userMessage.trim() };
      summaries.push(`Product type set to "${userMessage.trim()}"`);
      return { updates, summaries };
    }
  }

  if (lastAssistant.includes("current brand name is") && userMessage.trim().length > 0) {
    updates.brand = { brand_name: userMessage.trim() };
    summaries.push(`Brand name set to "${userMessage.trim()}"`);
    return { updates, summaries };
  }

  // 1. Cross section
  if (
    lower.includes("cross section") ||
    lower.includes("cross-section") ||
    /\b(square|round|circular|cylindrical|rectangular)\b/.test(lower)
  ) {
    let nextCross: "round" | "square" | null = null;
    if (lower.includes("square") || lower.includes("rectangular")) {
      nextCross = "square";
    } else if (
      lower.includes("round") ||
      lower.includes("circular") ||
      lower.includes("cylindrical")
    ) {
      nextCross = "round";
    } else if (lower.includes("cross section") || lower.includes("cross-section")) {
      nextCross = container.inputs.product.cross_section === "round" ? "square" : "round";
    }
    if (nextCross) {
      updates.product = { ...(updates.product ?? {}), cross_section: nextCross };
      summaries.push(`Cross section set to ${nextCross}`);
    }
  }

  // 2. Product type
  if (lower.includes("serum")) {
    updates.product = { ...(updates.product ?? {}), type: "Dropper serum bottle (30ml)" };
    summaries.push("Product type set to Dropper serum bottle (30ml)");
  } else if (lower.includes("jar") || lower.includes("heavy cosmetic")) {
    updates.product = { ...(updates.product ?? {}), type: "Heavy cosmetic glass jar (50ml)" };
    summaries.push("Product type set to Heavy cosmetic glass jar (50ml)");
  } else if (lower.includes("tube")) {
    updates.product = { ...(updates.product ?? {}), type: "Aluminum squeeze tube (75ml)" };
    summaries.push("Product type set to Aluminum squeeze tube (75ml)");
  } else if (lower.includes("glass bottle") || (lower.includes("product type") && lower.includes("bottle"))) {
    updates.product = { ...(updates.product ?? {}), type: "Glass bottle container (500ml)" };
    summaries.push("Product type set to Glass bottle container (500ml)");
  }

  // 3. Fragile handling
  if (lower.includes("fragile")) {
    const isOff =
      lower.includes("not fragile") ||
      lower.includes("non-fragile") ||
      lower.includes("disable") ||
      lower.includes("off") ||
      lower.includes("false");
    updates.product = { ...(updates.product ?? {}), fragile: !isOff };
    summaries.push(`Fragile handling ${!isOff ? "enabled" : "disabled"}`);
  }

  // 4. Dimensions (e.g. "100x100x240", "length 100", "box width 110")
  const triplet = lower.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
  const isBoxDim = lower.includes("box") || lower.includes("internal");
  if (triplet) {
    const l = Number(triplet[1]);
    const w = Number(triplet[2]);
    const h = Number(triplet[3]);
    if (isBoxDim) {
      updates.structure = {
        ...(updates.structure ?? {}),
        internal_dims_mm: { l, w, d: h },
      };
      summaries.push(`Box internal dimensions set to ${l}×${w}×${h} mm`);
    } else {
      updates.product = {
        ...(updates.product ?? {}),
        envelope_mm: { l, w, h },
      };
      summaries.push(`Product dimensions set to ${l}×${w}×${h} mm`);
    }
  } else {
    const lenMatch = lower.match(/\blength\b[^0-9]{0,15}(\d+(?:\.\d+)?)/);
    const widMatch = lower.match(/\bwidth\b[^0-9]{0,15}(\d+(?:\.\d+)?)/);
    const hgtMatch = lower.match(/\b(?:height|depth)\b[^0-9]{0,15}(\d+(?:\.\d+)?)/);
    if (lenMatch || widMatch || hgtMatch) {
      if (isBoxDim) {
        const cur = container.inputs.structure.internal_dims_mm;
        const nextDims = {
          l: lenMatch ? Number(lenMatch[1]) : cur.l,
          w: widMatch ? Number(widMatch[1]) : cur.w,
          d: hgtMatch ? Number(hgtMatch[1]) : cur.d,
        };
        updates.structure = { ...(updates.structure ?? {}), internal_dims_mm: nextDims };
        summaries.push(`Box internal dimensions updated (${nextDims.l}×${nextDims.w}×${nextDims.d} mm)`);
      } else {
        const cur = container.inputs.product.envelope_mm;
        const nextDims = {
          l: lenMatch ? Number(lenMatch[1]) : cur.l,
          w: widMatch ? Number(widMatch[1]) : cur.w,
          h: hgtMatch ? Number(hgtMatch[1]) : cur.h,
        };
        updates.product = { ...(updates.product ?? {}), envelope_mm: nextDims };
        summaries.push(`Product dimensions updated (${nextDims.l}×${nextDims.w}×${nextDims.h} mm)`);
      }
    }
  }

  // 5. Box template
  if (lower.includes("auto lock") || lower.includes("auto-lock") || lower.includes("autolock")) {
    updates.structure = { ...(updates.structure ?? {}), template_id: "auto_lock" };
    summaries.push("Box template set to Auto Lock Bottom");
  } else if (lower.includes("straight tuck") || /\bste\b/.test(lower)) {
    updates.structure = { ...(updates.structure ?? {}), template_id: "ste" };
    summaries.push("Box template set to Straight Tuck End");
  } else if (lower.includes("reverse tuck") || /\brte\b/.test(lower)) {
    updates.structure = { ...(updates.structure ?? {}), template_id: "rte" };
    summaries.push("Box template set to Reverse Tuck End");
  }

  // 6. Insert
  if (lower.includes("insert")) {
    const disable =
      lower.includes("no insert") ||
      lower.includes("remove") ||
      lower.includes("disable") ||
      lower.includes("off") ||
      lower.includes("without");
    updates.structure = {
      ...(updates.structure ?? {}),
      insert: { ...container.inputs.structure.insert, required: !disable },
    };
    summaries.push(`Interior insert ${!disable ? "enabled" : "disabled"}`);
  }

  // 7. Brand & Content
  const brandMatch = userMessage.match(/\bbrand(?:\s+name)?\s+(?:to|is|=|:)\s+["']?([^"'\n.]+)["']?/i);
  if (brandMatch) {
    updates.brand = { ...(updates.brand ?? {}), brand_name: brandMatch[1].trim() };
    summaries.push(`Brand name set to "${brandMatch[1].trim()}"`);
  }
  const prodNameMatch = userMessage.match(/\bproduct\s+name\s+(?:to|is|=|:)\s+["']?([^"'\n.]+)["']?/i);
  if (prodNameMatch) {
    updates.brand = { ...(updates.brand ?? {}), product_name: prodNameMatch[1].trim() };
    summaries.push(`Product name set to "${prodNameMatch[1].trim()}"`);
  }
  const volMatch = userMessage.match(/\b(?:volume|net\s+weight)\s+(?:to|is|=|:)\s+["']?([^"'\n.]+)["']?/i);
  if (volMatch) {
    updates.brand = { ...(updates.brand ?? {}), volume: volMatch[1].trim() };
    summaries.push(`Volume set to "${volMatch[1].trim()}"`);
  }
  const paoMatch = lower.match(/\b(6|9|12|18|24|36)\s*m(?:onths?)?\b/);
  if (paoMatch && (lower.includes("pao") || lower.includes("period"))) {
    const paoVal = `${paoMatch[1]}M`;
    updates.content = { ...(updates.content ?? {}), pao_months: paoVal };
    summaries.push(`PAO set to ${paoVal}`);
  }

  // 8. Style (Font, Layout, Colors)
  if (lower.includes("serif")) {
    updates.style = { ...(updates.style ?? {}), font_style: "Modern Serif" };
    summaries.push("Font style set to Modern Serif");
  } else if (lower.includes("monospace") || lower.includes("mono")) {
    updates.style = { ...(updates.style ?? {}), font_style: "Monospace Technical" };
    summaries.push("Font style set to Monospace Technical");
  } else if (lower.includes("grotesque")) {
    updates.style = { ...(updates.style ?? {}), font_style: "Grotesque Bold" };
    summaries.push("Font style set to Grotesque Bold");
  } else if (lower.includes("geometric")) {
    updates.style = { ...(updates.style ?? {}), font_style: "Geometric Sans" };
    summaries.push("Font style set to Geometric Sans");
  }

  if (lower.includes("editorial")) {
    updates.style = { ...(updates.style ?? {}), layout_style: "Editorial Grid" };
    summaries.push("Layout style set to Editorial Grid");
  } else if (lower.includes("bold statement")) {
    updates.style = { ...(updates.style ?? {}), layout_style: "Bold Statement" };
    summaries.push("Layout style set to Bold Statement");
  } else if (lower.includes("utilitarian") || lower.includes("dense")) {
    updates.style = { ...(updates.style ?? {}), layout_style: "Utilitarian Dense" };
    summaries.push("Layout style set to Utilitarian Dense");
  } else if (lower.includes("minimal") && lower.includes("layout")) {
    updates.style = { ...(updates.style ?? {}), layout_style: "Minimal" };
    summaries.push("Layout style set to Minimal");
  }

  const hexMatches = userMessage.match(/#[0-9a-fA-F]{6}\b/g);
  if (hexMatches && hexMatches.length > 0) {
    const hex = hexMatches[0].toUpperCase();
    if (lower.includes("secondary")) {
      updates.style = { ...(updates.style ?? {}), secondary_hex: hex };
      summaries.push(`Secondary color set to ${hex}`);
    } else if (lower.includes("text")) {
      updates.style = { ...(updates.style ?? {}), text_hex: hex };
      summaries.push(`Text color set to ${hex}`);
    } else {
      updates.style = { ...(updates.style ?? {}), primary_hex: hex };
      summaries.push(`Primary color set to ${hex}`);
    }
  } else if (lower.includes("emerald") || lower.includes("teal")) {
    updates.style = { ...(updates.style ?? {}), primary_hex: "#2A9D8F" };
    summaries.push("Primary color set to #2A9D8F");
  } else if (lower.includes("gold") || lower.includes("amber")) {
    updates.style = { ...(updates.style ?? {}), primary_hex: "#D4A017" };
    summaries.push("Primary color set to #D4A017");
  } else if (lower.includes("navy")) {
    updates.style = { ...(updates.style ?? {}), primary_hex: "#264653" };
    summaries.push("Primary color set to #264653");
  } else if (lower.includes("coral") || lower.includes("terracotta")) {
    updates.style = { ...(updates.style ?? {}), primary_hex: "#E76F51" };
    summaries.push("Primary color set to #E76F51");
  }

  // 9. Print finish & embellishments
  if (lower.includes("gloss")) {
    updates.print_finish = { ...(updates.print_finish ?? {}), surface_finish: "glossy" };
    summaries.push("Surface finish set to High gloss UV");
  } else if (lower.includes("soft touch") || lower.includes("soft-touch")) {
    updates.print_finish = { ...(updates.print_finish ?? {}), surface_finish: "soft_touch" };
    summaries.push("Surface finish set to Matte soft touch");
  } else if (lower.includes("matte") || lower.includes("kraft") || lower.includes("uncoated")) {
    updates.print_finish = { ...(updates.print_finish ?? {}), surface_finish: "matte" };
    summaries.push("Surface finish set to Uncoated natural kraft (matte)");
  }

  if (lower.includes("foil") || lower.includes("emboss")) {
    const off =
      lower.includes("no foil") ||
      lower.includes("remove foil") ||
      lower.includes("disable") ||
      lower.includes("off");
    const embVal = off ? "none" : lower.includes("emboss") && !lower.includes("foil") ? "emboss" : "foil";
    updates.print_finish = { ...(updates.print_finish ?? {}), embellishments: embVal };
    summaries.push(`Embellishments set to ${embVal}`);
  }

  // 10. 3D Lighting
  if (lower.includes("lighting") || lower.includes("light") || lower.includes("sunlight") || lower.includes("softbox")) {
    const nextLighting =
      lower.includes("warm") || lower.includes("sun")
        ? "warm_sunlight"
        : lower.includes("clinical") || lower.includes("studio") || lower.includes("softbox")
          ? "clinical"
          : container.inputs.presentation.lighting === "clinical"
            ? "warm_sunlight"
            : "clinical";
    updates.presentation = { lighting: nextLighting };
    summaries.push(
      `3D lighting switched to ${
        nextLighting === "warm_sunlight" ? "Warm sunset glow" : "Studio softbox (clinical)"
      }`
    );
  }

  if (summaries.length === 0) {
    if (lower.includes("product type")) {
      clarification = `Current product type is "${container.inputs.product.type}". What would you like to change it to? (Cosmetics compact, Glass bottle container, Rigid plastic jar, or Aluminum canister)`;
    } else if (lower.includes("template") || lower.includes("box style")) {
      clarification = `Current box template is "${container.inputs.structure.template_id}". Which template would you like? (Straight Tuck End, Reverse Tuck End, or Auto Lock Bottom)`;
    } else if (lower.includes("font")) {
      clarification = `Current font style is "${container.inputs.style.font_style}". Which font style would you like? (Geometric Sans, Modern Serif, Monospace Technical, or Grotesque Bold)`;
    } else if (lower.includes("layout")) {
      clarification = `Current layout style is "${container.inputs.style.layout_style}". Which layout style would you like? (Minimal, Editorial Grid, Bold Statement, or Utilitarian Dense)`;
    } else if (lower.includes("finish")) {
      clarification = `Current surface finish is "${container.inputs.print_finish.surface_finish}". Which finish would you like? (Matte soft touch, High gloss UV, or Uncoated natural kraft)`;
    } else if (lower.includes("color") || lower.includes("palette")) {
      clarification = `Current colors are Primary ${container.inputs.style.primary_hex}, Secondary ${container.inputs.style.secondary_hex}, Text ${container.inputs.style.text_hex}. Specify a color name or hex code (e.g. "primary color to #2A9D8F" or "emerald").`;
    } else if (lower.includes("dimension") || lower.includes("size")) {
      const p = container.inputs.product.envelope_mm;
      const b = container.inputs.structure.internal_dims_mm;
      clarification = `Current product dimensions are ${p.l}×${p.w}×${p.h} mm and box internal dimensions are ${b.l}×${b.w}×${b.d} mm. Specify new dimensions (e.g. "90x90x240" or "box length 110").`;
    } else if (lower.includes("brand")) {
      clarification = `Current brand name is "${container.inputs.brand.brand_name}". What would you like to change it to? (e.g. "brand name to Aura Botanics")`;
    }
  }

  return { updates, summaries, clarification };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      history?: ChatHistoryItem[];
      container?: MasterContainer;
    };

    const container = body.container;
    const userMessage = body.message ?? "";
    const history = Array.isArray(body.history) ? body.history : [];

    if (!container) {
      return NextResponse.json(
        { error: "MasterContainer is required." },
        { status: 400 }
      );
    }

    const firstNull = findFirstNullInput(container.inputs);
    const activeError = container.run.errors[0];

    const deterministic = extractDeterministicUpdates(userMessage, container, history);
    let updates: InputUpdates = deterministic.updates;

    let reply = "";
    if (deterministic.summaries.length > 0) {
      reply = `${deterministic.summaries.join(". ")}. Master Container updated.`;
    } else if (deterministic.clarification) {
      reply = deterministic.clarification;
    } else if (activeError) {
      const opts = activeError.options?.join(" | ") ?? "Adjust input in the panel";
      reply = `${activeError.message} Options: ${opts}.`;
    } else if (firstNull) {
      reply = `Next missing field is "${firstNull}". Please provide a value or update it in the right-hand panel.`;
    } else {
      reply =
        "All required fields are complete. You can run the pipeline now to generate the dieline, 2D artwork, 3D mockup, and specification report.";
    }

    const apiKey = process.env.GROQ_API_KEY?.trim();
    let llmStatus: "ok" | "missing_key" | "error" = apiKey ? "error" : "missing_key";
    let llmError: string | undefined;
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
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content: `You are Agent 1, a packaging consultant (Task-Oriented Dialogue System).
Use the conversation history and current MasterContainer inputs to understand the user's intent in context.
If the user is answering a previous question (e.g. choosing a product type, template, font, dimension, or brand name) or gives a partial option name (e.g. "heavy cosmetic glass" -> "Heavy cosmetic glass jar (50ml)"), apply that update immediately in "updates".
If the user asks to change a field without specifying what to change it to, ask a concise clarifying question with the current value and available options.
Return ONLY valid JSON:
{
  "reply": "concise friendly response",
  "updates": {
    // ONLY include groups/fields that the user asked to change or fill in.
    // product: { type: "Cosmetics compact"|"Glass bottle container"|"Rigid plastic jar"|"Aluminum canister"|string, envelope_mm: { l, w, h }, cross_section: "round"|"square", fragile: boolean }
    // structure: { template_id: "ste"|"rte"|"auto_lock", internal_dims_mm: { l, w, d }, caliper_mm: 0.4|0.5|0.6|3.2, insert: { required: boolean, cutout_diameter_mm: number } }
    // brand: { brand_name, product_name, volume, callout_badge }
    // content: { industry: "cosmetics"|"supplements"|"food"|"retail", ingredients, directions, target_market: "United States (FDA and MoCRA)"|"European Union (CPNP Compliance)"|"United Kingdom (OPSS)"|"India (CDSCO and BIS)"|"Global Export Standard", pao_months: string, gtin, mrp, mfg_date, expiry_date, batch_code, manufacturer_info, country_of_origin }
    // style: { primary_hex, secondary_hex, text_hex, font_style: "Geometric Sans"|"Modern Serif"|"Monospace Technical"|"Grotesque Bold", layout_style: "Minimal"|"Editorial Grid"|"Bold Statement"|"Utilitarian Dense", front_pattern: "none"|"color_band"|"arch"|"foil_frame"|"botanical"|"grid" }
    // print_finish: { surface_finish: "matte"|"glossy"|"soft_touch", embellishments: "foil"|"emboss"|"none" }
    // presentation: { lighting: "clinical"|"warm_sunlight" }
  }
}`,
              },
              {
                role: "user",
                content: JSON.stringify({
                  history,
                  userMessage,
                  firstNull,
                  activeError,
                  currentInputs: container.inputs,
                }),
              },
            ],
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const raw = data.choices?.[0]?.message?.content?.trim();
          if (raw) {
            const parsed = JSON.parse(raw) as {
              reply?: string;
              updates?: InputUpdates;
            };
            if (parsed.reply) reply = parsed.reply;
            if (parsed.updates && typeof parsed.updates === "object") {
              updates = parsed.updates;
            } else {
              updates = {};
            }
            llmStatus = "ok";
          }
        } else {
          llmError = `HTTP ${res.status}: ${await res.text()}`;
        }
      } catch (e) {
        llmStatus = "error";
        llmError = e instanceof Error ? e.message : String(e);
      }
    }

    return NextResponse.json({
      reply,
      updates,
      firstNull,
      hasErrors: container.run.errors.length > 0,
      llmStatus,
      llmError,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
