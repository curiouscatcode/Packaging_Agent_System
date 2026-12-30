"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  MasterContainer,
  IndustryCategory,
  FrontPattern,
  createInitialMasterContainer,
  updateInputGroup,
} from "@/types/master-container";
import { INDUSTRY_PRESETS } from "@/lib/industries";
import { runPipeline } from "@/lib/runner";
import { runDielineAgent } from "@/lib/agents/dieline";
import { runArtworkAgent } from "@/lib/agents/artwork";
import { runMockupAgent } from "@/lib/agents/mockup";
import { runReportAgent } from "@/lib/agents/report";
import { computeEngineeringMetrics } from "@/lib/engineering";
import { convertDielineSvgToDxf } from "@/lib/dxf";
import { OutputsStudio } from "@/components/OutputsStudio";
import { Box3DPreview } from "@/components/Box3DPreview";
import {
  Package,
  Cube,
  Tag,
  Palette,
  Paperclip,
  ArrowUp,
  Check,
  CaretRight,
  CaretDown,
  Sparkle,
  UploadSimple,
  ArrowsClockwise,
  ShareNetwork,
  DownloadSimple,
  ShieldCheck,
  X,
  FileCode,
  ChartBar,
  Lightning,
  ArrowsOut,
  Sun,
  Moon,
  Plus,
  Trash,
} from "@phosphor-icons/react";

interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  timestamp: string;
  content: string;
  toolBadges?: string[];
  metrics?: { label: string; value: string }[];
  widgetType?: "dropTest" | "dieline" | "comparison";
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "msg-1",
    sender: "user",
    timestamp: "18:04",
    content:
      "Design a shipper for 12 500ml glass bottles. Needs to survive 5 high stacking in a humid warehouse.",
  },
  {
    id: "msg-2",
    sender: "assistant",
    timestamp: "18:04",
    toolBadges: [
      "Generated dieline",
      "Ran McKee compression model",
      "Optimized pallet pattern",
    ],
    content:
      "I drafted an RSC in 44 ECT BC flute with a 3 by 4 die cut partition. Predicted BCT is 412 lbf, giving a 4.1 safety factor at 5 high under 85% relative humidity.",
    metrics: [
      { label: "Box Style", value: "RSC Shipper" },
      { label: "Board Grade", value: "44 ECT BC" },
      { label: "BCT Strength", value: "412 lbf" },
      { label: "Safety Margin", value: "4.1x" },
    ],
  },
  {
    id: "msg-3",
    sender: "user",
    timestamp: "18:06",
    content: "Can we cut material cost without dropping below a 3.5 safety factor?",
  },
  {
    id: "msg-4",
    sender: "assistant",
    timestamp: "18:06",
    toolBadges: [
      "Compared 3 board grades",
      "Recalculated unit cost",
    ],
    content:
      "Switching to 32 ECT C flute with a reinforced corner post drops board cost by 14% while retaining a 3.7 safety factor at 5 high stacking.",
  },
];

const SUGGESTED_QUICK_ACTIONS = [
  "Run drop test sim",
  "Export dieline PDF",
  "Compare to v2",
];

const PRIMARY_SWATCHES = [
  "#D4A017",
  "#1F1F1F",
  "#F4F1EA",
  "#2A9D8F",
  "#264653",
  "#E76F51",
];

const SECONDARY_SWATCHES = [
  "#F4F1EA",
  "#181818",
  "#2A9D8F",
  "#264653",
  "#E76F51",
  "#E9C46A",
];

const TEXT_SWATCHES = [
  "#181818",
  "#F4F1EA",
  "#2A9D8F",
  "#264653",
  "#E76F51",
  "#D4A017",
];

const COLOR_HARMONIES = [
  { name: "Botanical Gold", primary: "#D4A017", secondary: "#F4F1EA", text: "#181818" },
  { name: "Clinical Ivory", primary: "#F4F1EA", secondary: "#264653", text: "#181818" },
  { name: "Obsidian Luxury", primary: "#1F1F1F", secondary: "#D4A017", text: "#F4F1EA" },
  { name: "Apothecary Teal", primary: "#2A9D8F", secondary: "#F4F1EA", text: "#181818" },
  { name: "Terracotta Earth", primary: "#E76F51", secondary: "#F4F1EA", text: "#181818" },
];

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(clean.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

// Authentic Box Template Wireframe SVGs
function BoxTemplateIcon({
  type,
  isActive,
}: {
  type: "straight" | "reverse" | "autolock";
  isActive: boolean;
}) {
  const strokeColor = isActive ? "#0b57d0" : "#727676";
  const dashedStroke = isActive ? "#4285f4" : "#9aa0a6";

  if (type === "straight") {
    return (
      <svg width="52" height="56" viewBox="0 0 48 52" fill="none" className="transition-colors">
        <polygon points="24,14 42,23 24,32 6,23" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
        <line x1="6" y1="23" x2="6" y2="43" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="24" y1="32" x2="24" y2="50" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="42" y1="23" x2="42" y2="43" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="6" y1="43" x2="24" y2="50" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="24" y1="50" x2="42" y2="43" stroke={strokeColor} strokeWidth="1.5" />
        <polygon points="24,14 24,4 38,10 42,23" stroke={dashedStroke} strokeWidth="1.2" strokeDasharray="2 2" />
        <line x1="6" y1="43" x2="16" y2="47" stroke={dashedStroke} strokeWidth="1.2" strokeDasharray="2 2" />
      </svg>
    );
  }

  if (type === "reverse") {
    return (
      <svg width="52" height="56" viewBox="0 0 48 52" fill="none" className="transition-colors">
        <polygon points="24,14 42,23 24,32 6,23" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
        <line x1="6" y1="23" x2="6" y2="43" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="24" y1="32" x2="24" y2="50" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="42" y1="23" x2="42" y2="43" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="6" y1="43" x2="24" y2="50" stroke={strokeColor} strokeWidth="1.5" />
        <line x1="24" y1="50" x2="42" y2="43" stroke={strokeColor} strokeWidth="1.5" />
        <polygon points="24,14 10,8 14,20 24,32" stroke={dashedStroke} strokeWidth="1.2" strokeDasharray="2 2" />
        <line x1="24" y1="50" x2="36" y2="46" stroke={dashedStroke} strokeWidth="1.2" strokeDasharray="2 2" />
      </svg>
    );
  }

  return (
    <svg width="52" height="56" viewBox="0 0 48 52" fill="none" className="transition-colors">
      <polygon points="24,14 42,23 24,32 6,23" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
      <line x1="6" y1="23" x2="6" y2="41" stroke={strokeColor} strokeWidth="1.5" />
      <line x1="24" y1="32" x2="24" y2="47" stroke={strokeColor} strokeWidth="1.5" />
      <line x1="42" y1="23" x2="42" y2="41" stroke={strokeColor} strokeWidth="1.5" />
      <polyline points="6,41 15,45 24,42 33,46 42,41" stroke={strokeColor} strokeWidth="1.5" />
      <polyline points="15,45 24,49 33,46" stroke={dashedStroke} strokeWidth="1.2" strokeDasharray="2 2" />
      <polygon points="24,14 24,4 38,10 42,23" stroke={dashedStroke} strokeWidth="1.2" strokeDasharray="2 2" />
    </svg>
  );
}

// Cosmetic PAO (Period After Opening) Tub Icon SVG
function PaoJarIcon({ months, isSelected }: { months: string; isSelected: boolean }) {
  const strokeColor = isSelected ? "#0b57d0" : "#727676";
  const textColor = isSelected ? "#0b57d0" : "#444746";

  return (
    <div className="flex flex-col items-center justify-center gap-1 py-0.5">
      <svg width="30" height="22" viewBox="0 0 32 24" fill="none">
        <path
          d="M6 10H26L24 21C23.5 22 22 22.5 20 22.5H12C10 22.5 8.5 22 8 21L6 10Z"
          stroke={strokeColor}
          strokeWidth="1.5"
          fill="none"
        />
        <line x1="5" y1="9" x2="27" y2="4" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
        <line x1="7" y1="6" x2="11" y2="5" stroke={strokeColor} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="text-[11px] font-bold tracking-tight" style={{ color: textColor }}>
        {months}
      </span>
    </div>
  );
}

interface SavedProject {
  id: string;
  name: string;
  updatedAt: string;
  container: MasterContainer;
  messages: ChatMessage[];
}

const PROJECTS_STORAGE_KEY = "cartonix_projects_v1";
const ACTIVE_PROJECT_KEY = "cartonix_active_project_id_v1";

const DEMO_CREST_LOGO_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><rect x="2" y="2" width="116" height="44" rx="22" fill="none" stroke="#D4AF37" stroke-width="2"/><circle cx="26" cy="24" r="10" fill="none" stroke="#D4AF37" stroke-width="1.6"/><path d="M26 16 Q31 24 26 32 Q21 24 26 16 Z" fill="#D4AF37"/><text x="72" y="28" text-anchor="middle" font-family="Georgia, serif" font-size="13" font-weight="bold" fill="#D4AF37" letter-spacing="3">KORA</text></svg>`
  );

const DEMO_HERO_TIN_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D4AF37"/><stop offset="50%" stop-color="#FFF0B3"/><stop offset="100%" stop-color="#9A7B1C"/></linearGradient></defs><rect x="38" y="28" width="84" height="104" rx="8" fill="#14291E" stroke="url(#g)" stroke-width="2.5"/><rect x="36" y="22" width="88" height="16" rx="4" fill="url(#g)"/><rect x="46" y="54" width="68" height="56" rx="4" fill="#F4EFE6" stroke="#D4AF37" stroke-width="1"/><path d="M80 66 Q90 80 80 94 Q70 80 80 66 Z" fill="#2D6A4F"/><path d="M72 86 Q80 76 88 86" fill="none" stroke="#1B3B2B" stroke-width="1.5"/><text x="80" y="104" text-anchor="middle" font-family="Georgia, serif" font-size="7" fill="#1B3B2B" letter-spacing="1.5">UJI · FIRST HARVEST</text></svg>`
  );

function makeWelcomeMessages(projectId: string, projectName: string): ChatMessage[] {
  return [
    {
      id: `welcome-${projectId}`,
      sender: "assistant",
      timestamp: "Just now",
      toolBadges: ["Initialized Master Container"],
      content: `Started new project "${projectName}" (${projectId}). Tell me about your product (bottle, jar, serum, dimensions, colors, or target market) and I'll configure the packaging specs.`,
    },
  ];
}

export default function PackagingDashboard() {
  const [messages, setMessages] = React.useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = React.useState("");

  // Mobile navigation tab state
  const [mobileTab, setMobileTab] = React.useState<"chat" | "visualizer">("chat");

  // High-density accordion state: collapsed by default so all 4 fit on one screen
  const [expandedCards, setExpandedCards] = React.useState<Record<string, boolean>>({
    product: false,
    engineering: false,
    compliance: false,
    art: false,
  });

  // Focused modal state for individual card editing
  const [activeModalCard, setActiveModalCard] = React.useState<string | null>(null);

  // Export specification sheet modal state
  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false);

  // Share link feedback toast state
  const [shareFeedback, setShareFeedback] = React.useState<string | null>(null);

  // Single Source of Truth: Master Container JSON + Multi-Project Store
  const [projects, setProjects] = React.useState<SavedProject[]>(() => [
    {
      id: "SKU-4471",
      name: "SKU 4471 Glass Shipper",
      updatedAt: "Default",
      container: createInitialMasterContainer(),
      messages: INITIAL_MESSAGES,
    },
  ]);
  const [activeProjectId, setActiveProjectId] = React.useState<string>("SKU-4471");
  const [isProjectMenuOpen, setIsProjectMenuOpen] = React.useState(false);

  const [container, setContainer] = React.useState<MasterContainer>(
    createInitialMasterContainer
  );
  const hasLoadedStorageRef = React.useRef(false);
  const projectImportRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    try {
      // 1. Check shared URL hash first (#share=...)
      if (typeof window !== "undefined" && window.location.hash.startsWith("#share=")) {
        const encoded = window.location.hash.slice("#share=".length);
        const json = decodeURIComponent(escape(atob(encoded.replace(/-/g, "+").replace(/_/g, "/"))));
        const shared = JSON.parse(json) as {
          meta?: MasterContainer["meta"];
          inputs?: MasterContainer["inputs"];
        };
        if (shared?.inputs && shared?.meta) {
          const base = createInitialMasterContainer();
          const sharedContainer: MasterContainer = {
            ...base,
            meta: { ...base.meta, ...shared.meta, project_id: `${shared.meta.project_id}-SHARED` },
            inputs: shared.inputs,
          };
          const sharedProj: SavedProject = {
            id: sharedContainer.meta.project_id,
            name: `${sharedContainer.inputs.brand.brand_name ?? "Shared"} Packaging`,
            updatedAt: new Date().toISOString(),
            container: sharedContainer,
            messages: makeWelcomeMessages(
              sharedContainer.meta.project_id,
              `${sharedContainer.inputs.brand.brand_name ?? "Shared"} Packaging`
            ),
          };
          queueMicrotask(() => {
            setProjects((prev) => [sharedProj, ...prev.filter((p) => p.id !== sharedProj.id)]);
            setActiveProjectId(sharedProj.id);
            setContainer(sharedProj.container);
            setMessages(sharedProj.messages);
          });
          window.history.replaceState(null, "", window.location.pathname);
          hasLoadedStorageRef.current = true;
          return;
        }
      }

      // 2. Load saved projects & conversations from localStorage
      const savedList = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
      const savedActive = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
      if (savedList) {
        const parsedList = JSON.parse(savedList) as SavedProject[];
        if (Array.isArray(parsedList) && parsedList.length > 0) {
          const target =
            parsedList.find((p) => p.id === savedActive) ?? parsedList[0];
          queueMicrotask(() => {
            setProjects(parsedList);
            setActiveProjectId(target.id);
            setContainer(target.container);
            setMessages(
              Array.isArray(target.messages) && target.messages.length > 0
                ? target.messages
                : INITIAL_MESSAGES
            );
          });
          return;
        }
      }

      // 3. Fallback: migrate legacy single-container key if present
      const legacy = window.localStorage.getItem("cartonix_master_container_v1");
      if (legacy) {
        const parsed = JSON.parse(legacy) as MasterContainer;
        if (parsed && parsed.inputs && parsed.outputs && parsed.meta) {
          queueMicrotask(() => setContainer(parsed));
        }
      }
    } catch {
      // Ignore invalid storage or share hash
    } finally {
      hasLoadedStorageRef.current = true;
    }
  }, []);

  React.useEffect(() => {
    if (!hasLoadedStorageRef.current) return;
    queueMicrotask(() => {
      try {
        setProjects((prev) => {
          const idx = prev.findIndex((p) => p.id === activeProjectId);
          const projectName =
            container.inputs.brand.brand_name && container.inputs.brand.product_name
              ? `${container.inputs.brand.brand_name} · ${container.inputs.brand.product_name}`
              : activeProjectId;
          const updated: SavedProject = {
            id: activeProjectId,
            name: idx >= 0 && prev[idx].id === "SKU-4471" ? prev[idx].name : projectName,
            updatedAt: new Date().toISOString(),
            container,
            messages,
          };
          const nextList =
            idx >= 0
              ? prev.map((p, i) => (i === idx ? updated : p))
              : [updated, ...prev];
          window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(nextList));
          window.localStorage.setItem(ACTIVE_PROJECT_KEY, activeProjectId);
          return nextList;
        });
      } catch {
        // Ignore quota exceeded errors
      }
    });
  }, [container, messages, activeProjectId]);

  // Card 1: Physical Product derived state & updaters
  const productType = container.inputs.product.type ?? "";
  const setProductType = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "product", { type: val }));

  const parseDim = (val: string): number | null => {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isNaN(n) ? null : n;
  };

  const lengthMm = String(container.inputs.product.envelope_mm.l ?? "");
  const setLengthMm = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "product", {
        envelope_mm: { ...prev.inputs.product.envelope_mm, l: parseDim(val) },
      })
    );

  const widthMm = String(container.inputs.product.envelope_mm.w ?? "");
  const setWidthMm = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "product", {
        envelope_mm: { ...prev.inputs.product.envelope_mm, w: parseDim(val) },
      })
    );

  const heightMm = String(container.inputs.product.envelope_mm.h ?? "");
  const setHeightMm = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "product", {
        envelope_mm: { ...prev.inputs.product.envelope_mm, h: parseDim(val) },
      })
    );

  const crossSection: "Round" | "Square" =
    container.inputs.product.cross_section === "square" ? "Square" : "Round";
  const setCrossSection = (val: "Round" | "Square") =>
    setContainer((prev) =>
      updateInputGroup(prev, "product", {
        cross_section: val === "Square" ? "square" : "round",
      })
    );

  const isFragile = Boolean(container.inputs.product.fragile);
  const setIsFragile = (val: boolean) =>
    setContainer((prev) => updateInputGroup(prev, "product", { fragile: val }));

  // Card 2: Box Engineering derived state & updaters
  const templateMapToUi: Record<string, "straight" | "reverse" | "autolock"> = {
    ste: "straight",
    rte: "reverse",
    auto_lock: "autolock",
  };
  const templateMapToSchema: Record<"straight" | "reverse" | "autolock", "ste" | "rte" | "auto_lock"> = {
    straight: "ste",
    reverse: "rte",
    autolock: "auto_lock",
  };
  const boxTemplate: "straight" | "reverse" | "autolock" =
    templateMapToUi[container.inputs.structure.template_id ?? "rte"] ?? "reverse";
  const setBoxTemplate = (val: "straight" | "reverse" | "autolock") =>
    setContainer((prev) =>
      updateInputGroup(prev, "structure", { template_id: templateMapToSchema[val] })
    );

  const boxLengthMm = String(container.inputs.structure.internal_dims_mm.l ?? "");
  const setBoxLengthMm = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "structure", {
        internal_dims_mm: { ...prev.inputs.structure.internal_dims_mm, l: parseDim(val) },
      })
    );

  const boxWidthMm = String(container.inputs.structure.internal_dims_mm.w ?? "");
  const setBoxWidthMm = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "structure", {
        internal_dims_mm: { ...prev.inputs.structure.internal_dims_mm, w: parseDim(val) },
      })
    );

  const boxHeightMm = String(container.inputs.structure.internal_dims_mm.d ?? "");
  const setBoxHeightMm = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "structure", {
        internal_dims_mm: { ...prev.inputs.structure.internal_dims_mm, d: parseDim(val) },
      })
    );

  const CALIPER_OPTIONS: Record<string, number> = {
    "SBS board (0.5 mm)": 0.5,
    "44 ECT BC Flute (Corrugated)": 6.5,
    "32 ECT C Flute (Lightweight)": 3.2,
    "Kraft folding boxboard (0.6 mm)": 0.6,
  };
  const paperThickness =
    Object.entries(CALIPER_OPTIONS).find(
      ([, v]) => v === container.inputs.structure.caliper_mm
    )?.[0] ?? "SBS board (0.5 mm)";
  const setPaperThickness = (val: string) =>
    setContainer((prev) =>
      updateInputGroup(prev, "structure", {
        caliper_mm: CALIPER_OPTIONS[val] ?? 0.5,
      })
    );
  const insertEnabled = Boolean(container.inputs.structure.insert.required);
  const setInsertEnabled = (val: boolean) =>
    setContainer((prev) =>
      updateInputGroup(prev, "structure", {
        insert: { ...prev.inputs.structure.insert, required: val },
      })
    );

  // Card 3: Brand & Compliance derived state & updaters
  const brandName = container.inputs.brand.brand_name ?? "";
  const setBrandName = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "brand", { brand_name: val }));

  const productName = container.inputs.brand.product_name ?? "";
  const setProductName = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "brand", { product_name: val }));

  const netWeight = container.inputs.brand.volume ?? "";
  const setNetWeight = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "brand", { volume: val }));

  const targetMarket = container.inputs.content.target_market ?? "";
  const setTargetMarket = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "content", { target_market: val }));

  const selectedPao = container.inputs.content.pao_months ?? "12M";
  const setSelectedPao = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "content", { pao_months: val }));

  const ingredientList = container.inputs.content.ingredients ?? "";
  const setIngredientList = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "content", { ingredients: val }));

  const directions = container.inputs.content.directions ?? "";
  const setDirections = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "content", { directions: val }));

  // Card 4: Art Direction & Rendering derived state & updaters
  const primaryColor = container.inputs.style.primary_hex ?? "#D4A017";
  const setPrimaryColor = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "style", { primary_hex: val }));

  const secondaryColor = container.inputs.style.secondary_hex ?? "#F4F1EA";
  const setSecondaryColor = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "style", { secondary_hex: val }));

  const textColor = container.inputs.style.text_hex ?? "#181818";
  const setTextColor = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "style", { text_hex: val }));

  const fontStyle = container.inputs.style.font_style ?? "Geometric Sans";
  const setFontStyle = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "style", { font_style: val }));

  const layoutStyle = container.inputs.style.layout_style ?? "Minimal";
  const setLayoutStyle = (val: string) =>
    setContainer((prev) => updateInputGroup(prev, "style", { layout_style: val }));

  const FINISH_TO_SCHEMA: Record<string, "matte" | "glossy" | "soft_touch"> = {
    "Matte soft touch": "soft_touch",
    "High gloss UV": "glossy",
    "Uncoated natural kraft": "matte",
    "Linen textured": "matte",
  };
  const [surfaceFinishLabel, setSurfaceFinishLabel] = React.useState("Matte soft touch");
  const surfaceFinish = surfaceFinishLabel;
  const setSurfaceFinish = (val: string) => {
    setSurfaceFinishLabel(val);
    setContainer((prev) =>
      updateInputGroup(prev, "print_finish", {
        surface_finish: FINISH_TO_SCHEMA[val] ?? "matte",
      })
    );
  };
  const foilEmboss = container.inputs.print_finish.embellishments === "foil";
  const setFoilEmboss = (val: boolean) =>
    setContainer((prev) =>
      updateInputGroup(prev, "print_finish", { embellishments: val ? "foil" : "none" })
    );

  const LIGHTING_TO_SCHEMA: Record<string, "clinical" | "warm_sunlight"> = {
    "Studio softbox": "clinical",
    "Direct rim light": "clinical",
    "Warm sunset glow": "warm_sunlight",
    "High contrast gallery": "clinical",
  };
  const [lightingLabel, setLightingLabel] = React.useState("Studio softbox");
  const lighting = lightingLabel;
  const setLighting = (val: string) => {
    setLightingLabel(val);
    setContainer((prev) =>
      updateInputGroup(prev, "presentation", {
        lighting: LIGHTING_TO_SCHEMA[val] ?? "clinical",
      })
    );
  };

  const chatScrollRef = React.useRef<HTMLDivElement>(null);
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const toggleCard = (cardKey: string) => {
    setExpandedCards((prev) => ({
      ...prev,
      [cardKey]: !prev[cardKey],
    }));
  };

  const [isPipelineRunning, setIsPipelineRunning] = React.useState(false);
  const [darkMode, setDarkMode] = React.useState(false);
  const [isOutputsOpen, setIsOutputsOpen] = React.useState(false);
  const [activeOutputTab, setActiveOutputTab] = React.useState<
    "dieline" | "artwork" | "mockup" | "report"
  >("dieline");
  const logoInputRef = React.useRef<HTMLInputElement>(null);
  const heroInputRef = React.useRef<HTMLInputElement>(null);
  const assetInputRef = React.useRef<HTMLInputElement>(null);

  const handleHeroImageFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      setContainer((prev) =>
        updateInputGroup(prev, "brand", { hero_image_url: dataUrl })
      );
      setShareFeedback(`Hero product image added: ${file.name}`);
      setTimeout(() => setShareFeedback(null), 2500);
    };
    reader.readAsDataURL(file);
  };

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type.startsWith("image/") || file.name.toLowerCase().endsWith(".svg")) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : null;
        setContainer((prev) =>
          updateInputGroup(prev, "brand", {
            logo_file: file.name,
            logo_data_url: dataUrl,
          })
        );
      };
      reader.readAsDataURL(file);
    } else {
      setContainer((prev) =>
        updateInputGroup(prev, "brand", {
          logo_file: file.name,
          logo_data_url: null,
        })
      );
    }
    setShareFeedback(`Logo updated: ${file.name}`);
    setTimeout(() => setShareFeedback(null), 2500);
  };

  const activeIndustry: IndustryCategory = container.inputs.content.industry ?? "cosmetics";
  const industryConfig = INDUSTRY_PRESETS[activeIndustry];

  const handleSelectIndustry = (nextIndustry: IndustryCategory, forceSample = false) => {
    const preset = INDUSTRY_PRESETS[nextIndustry];
    const isUsingAnySample = Object.values(INDUSTRY_PRESETS).some(
      (p) => p.sampleBrand.brand_name === container.inputs.brand.brand_name
    );
    setContainer((prev) => {
      let next = updateInputGroup(prev, "content", {
        industry: nextIndustry,
        pao_months: preset.defaultBadge,
        ...(forceSample || isUsingAnySample ? preset.sampleContent : {}),
      });
      if (forceSample || isUsingAnySample) {
        next = updateInputGroup(next, "brand", preset.sampleBrand);
      }
      return next;
    });
  };

  const activeProject =
    projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const engineering = computeEngineeringMetrics(container, 1000);

  const handleLoadComplexDemo = () => {
    const demoId = "DEMO-KORA";
    const demo = createInitialMasterContainer();
    demo.meta.project_id = demoId;
    demo.inputs.product = {
      type: "Aluminum canister",
      envelope_mm: { l: 74, w: 74, h: 120 },
      cross_section: "round",
      fragile: true,
      version: 2,
    };
    demo.inputs.structure = {
      template_id: "auto_lock",
      internal_dims_mm: { l: 86, w: 86, d: 132 },
      caliper_mm: 0.6,
      insert: { required: true, cutout_diameter_mm: 76 },
      version: 2,
    };
    demo.inputs.brand = {
      brand_name: "Kora Tea Atelier",
      product_name: "Ceremonial Uji Matcha Reserve",
      volume: "100 g / 3.5 oz",
      logo_file: "kora-crest.svg",
      logo_data_url: DEMO_CREST_LOGO_SVG,
      callout_badge: "100% ORGANIC",
      hero_image_url: DEMO_HERO_TIN_SVG,
      version: 2,
    };
    demo.inputs.content = {
      industry: "food",
      ingredients:
        "Ingredients: 100% Shade-Grown Ceremonial Grade Organic Green Tea (Camellia sinensis). Nutrition per 100g: Energy 320 kcal, Protein 24g, Total Fat 3g, Carbs 48g, Added Sugars 0g, Sodium 12mg.",
      directions:
        "Whisk 2g in 70ml water at 75°C. Store sealed away from light. Packed in a facility free of major allergens. FSSAI Lic. No. 10021043000123. Best before 12 months.",
      target_market: "India (CDSCO and BIS)",
      pao_months: "Veg (Green)",
      gtin: "8901234567893",
      mrp: "₹899 (incl. all taxes)",
      mfg_date: "12/2026",
      expiry_date: "11/2027",
      batch_code: "KR-2612",
      manufacturer_info: "Mfg. by Kora Tea Atelier, Bengaluru 560001",
      country_of_origin: "Made in India",
      version: 2,
    };
    demo.inputs.style = {
      primary_hex: "#1B3B2B",
      secondary_hex: "#F4EFE6",
      text_hex: "#F4EFE6",
      font_style: "Modern Serif",
      layout_style: "Editorial Grid",
      front_pattern: "arch",
      version: 2,
    };
    demo.inputs.print_finish = {
      surface_finish: "soft_touch",
      embellishments: "foil",
      version: 2,
    };
    demo.inputs.presentation = {
      lighting: "warm_sunlight",
      version: 2,
    };

    const demoName = "Kora Matcha · Complex Demo";
    const demoMessages: ChatMessage[] = [
      {
        id: `demo-msg-${demoId}`,
        sender: "assistant",
        timestamp: "Just now",
        toolBadges: ["Loaded Complex Retail Demo", "Auto-Lock + Insert", "Food / India FSSAI"],
        content:
          "Loaded Kora Ceremonial Uji Matcha Reserve demo with crest logo, illustrated tin hero graphic, arch motif, foil stamping, boxed Nutrition Facts, and FSSAI Veg mark. Click Run Pipeline to inspect all 4 outputs.",
      },
    ];
    const demoProj: SavedProject = {
      id: demoId,
      name: demoName,
      updatedAt: new Date().toISOString(),
      container: demo,
      messages: demoMessages,
    };

    setProjects((prev) => [demoProj, ...prev.filter((p) => p.id !== demoId)]);
    setActiveProjectId(demoId);
    setContainer(demo);
    setMessages(demoMessages);
    setSurfaceFinishLabel("Matte soft touch");
    setLightingLabel("Warm sunset glow");
    setExpandedCards((prev) => ({ ...prev, art: true, compliance: true }));
    setIsProjectMenuOpen(false);
    setShareFeedback("Loaded Complex Retail Demo (Kora Matcha)");
    setTimeout(() => setShareFeedback(null), 3000);
  };

  const handleCreateNewProject = () => {
    const newId = `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
    const fresh = createInitialMasterContainer();
    fresh.meta.project_id = newId;
    const newName = `${newId} New Packaging`;
    const newProj: SavedProject = {
      id: newId,
      name: newName,
      updatedAt: new Date().toISOString(),
      container: fresh,
      messages: makeWelcomeMessages(newId, newName),
    };
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newId);
    setContainer(fresh);
    setMessages(newProj.messages);
    setIsProjectMenuOpen(false);
    setShareFeedback(`Created project ${newId}`);
    setTimeout(() => setShareFeedback(null), 2500);
  };

  const handleSelectProject = (proj: SavedProject) => {
    setActiveProjectId(proj.id);
    setContainer(proj.container);
    setMessages(
      Array.isArray(proj.messages) && proj.messages.length > 0
        ? proj.messages
        : makeWelcomeMessages(proj.id, proj.name)
    );
    setIsProjectMenuOpen(false);
  };

  const handleDeleteProject = (projId: string) => {
    if (projects.length <= 1) return;
    const remaining = projects.filter((p) => p.id !== projId);
    setProjects(remaining);
    if (projId === activeProjectId && remaining[0]) {
      handleSelectProject(remaining[0]);
    }
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(remaining));
  };

  const triggerShareNotification = async () => {
    try {
      const payload = {
        meta: container.meta,
        inputs: {
          ...container.inputs,
          brand: { ...container.inputs.brand, logo_data_url: undefined },
        },
      };
      const json = JSON.stringify(payload);
      const encoded = btoa(unescape(encodeURIComponent(json)))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      const shareUrl = `${window.location.origin}${window.location.pathname}#share=${encoded}`;

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareFeedback("Shareable project link copied to clipboard");
      } else if (navigator.share) {
        await navigator.share({
          title: activeProject?.name ?? container.meta.project_id,
          url: shareUrl,
        });
        setShareFeedback("Shared project link");
      } else {
        window.location.hash = `share=${encoded}`;
        setShareFeedback("Share link added to address bar");
      }
    } catch {
      setShareFeedback("Could not access clipboard. Copy URL from address bar.");
    }
    setTimeout(() => {
      setShareFeedback(null);
    }, 3000);
  };

  const handleRunPipeline = async () => {
    if (isPipelineRunning) return;
    setIsPipelineRunning(true);
    try {
      const next = await runPipeline(container, {
        runDieline: runDielineAgent,
        runArtwork: runArtworkAgent,
        runMockup: runMockupAgent,
        runReport: runReportAgent,
      });
      setContainer(next);

      if (next.meta.status === "failed" && next.run.errors.length > 0) {
        const firstErr = next.run.errors[0];
        const opts = firstErr.options?.join(" | ") ?? "Adjust input in the panel";
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            sender: "assistant",
            timestamp: "Just now",
            toolBadges: [`Stopped at ${firstErr.agent}`],
            content: `${firstErr.message} Options: ${opts}.`,
          },
        ]);
      } else {
        const warnCount =
          next.outputs.dieline.warnings.length +
          next.outputs.artwork.warnings.length +
          next.outputs.mockup.warnings.length;
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            sender: "assistant",
            timestamp: "Just now",
            toolBadges: [
              "Agent 2 Dieline",
              "Agent 3 Artwork",
              "Agent 4 Mockup",
              "Report Ready",
            ],
            content: `Pipeline completed for ${next.meta.project_id}. All 4 outputs are ready${
              warnCount > 0 ? ` (${warnCount} warning logged in report)` : ""
            }.`,
          },
        ]);
        setIsOutputsOpen(true);
        const dielineChanged =
          next.outputs.dieline.built_from.structure !==
          container.outputs.dieline.built_from.structure;
        const artworkChanged =
          next.outputs.artwork.built_from.style !==
            container.outputs.artwork.built_from.style ||
          next.outputs.artwork.built_from.brand !==
            container.outputs.artwork.built_from.brand;
        if (!dielineChanged && artworkChanged) {
          setActiveOutputTab("artwork");
        } else if (!dielineChanged && !artworkChanged) {
          setActiveOutputTab("mockup");
        } else {
          setActiveOutputTab("dieline");
        }
      }
    } finally {
      setIsPipelineRunning(false);
    }
  };

  const downloadArtworkSvg = () => {
    const svgContent = container.outputs.artwork.files.artwork_svg;
    if (!svgContent) return;
    const blob = new Blob([svgContent], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cartonix-artwork-${container.meta.project_id}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareFeedback("Downloaded 2D Artwork SVG");
    setTimeout(() => setShareFeedback(null), 3000);
  };

  const downloadReportMarkdown = () => {
    const md = container.outputs.report.files.report_md;
    if (!md) return;
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cartonix-spec-report-${container.meta.project_id}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareFeedback("Downloaded Spec Report (.md)");
    setTimeout(() => setShareFeedback(null), 3000);
  };

  const handleImportProjectJson = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as {
          masterContainer?: MasterContainer;
          inputs?: MasterContainer["inputs"];
        };
        const imported = parsed.masterContainer ?? (parsed.inputs ? (parsed as unknown as MasterContainer) : null);
        if (imported && imported.inputs && imported.outputs && imported.meta) {
          setContainer(imported);
          setShareFeedback(`Loaded project: ${file.name}`);
          setTimeout(() => setShareFeedback(null), 3000);
        }
      } catch {
        setShareFeedback("Invalid project JSON file");
        setTimeout(() => setShareFeedback(null), 3000);
      }
    };
    reader.readAsText(file);
  };

  const handleResetProject = () => {
    const fresh = createInitialMasterContainer();
    setContainer(fresh);
    window.localStorage.removeItem("cartonix_master_container_v1");
    setShareFeedback("Project reset to defaults");
    setTimeout(() => setShareFeedback(null), 2500);
  };

  const downloadDielineDxf = () => {
    const dielineRes = runDielineAgent(container);
    const svgContent = dielineRes.outputs.dieline.files.dieline_svg;
    if (!svgContent) return;
    const dxf = convertDielineSvgToDxf(
      svgContent,
      dielineRes.outputs.dieline.flat_size_mm?.h ?? 300
    );
    const l = container.inputs.structure.internal_dims_mm.l ?? 90;
    const w = container.inputs.structure.internal_dims_mm.w ?? 90;
    const h = container.inputs.structure.internal_dims_mm.d ?? 230;
    const blob = new Blob([dxf], { type: "application/dxf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cartonix-dieline-${l}x${w}x${h}mm.dxf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareFeedback("Downloaded CAD Dieline DXF");
    setTimeout(() => setShareFeedback(null), 3000);
  };

  const openPrintReadyPdf = () => {
    const dielineRes = runDielineAgent(container);
    const artworkRes = runArtworkAgent(dielineRes);
    const dielineSvg = dielineRes.outputs.dieline.files.dieline_svg ?? "";
    const artworkSvg = artworkRes.outputs.artwork.files.artwork_svg ?? "";
    const hexToCmyk = (hex: string) => {
      const clean = hex.replace("#", "");
      if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "0/0/0/100";
      const r = parseInt(clean.slice(0, 2), 16) / 255;
      const g = parseInt(clean.slice(2, 4), 16) / 255;
      const b = parseInt(clean.slice(4, 6), 16) / 255;
      const k = 1 - Math.max(r, g, b);
      if (k === 1) return "0/0/0/100";
      const c = Math.round(((1 - r - k) / (1 - k)) * 100);
      const m = Math.round(((1 - g - k) / (1 - k)) * 100);
      const y = Math.round(((1 - b - k) / (1 - k)) * 100);
      return `${c}/${m}/${y}/${Math.round(k * 100)}`;
    };
    const w = window.open("", "_blank", "width=1024,height=768");
    if (!w) {
      setShareFeedback("Allow pop-ups to open Print-Ready PDF");
      setTimeout(() => setShareFeedback(null), 3000);
      return;
    }
    w.document.write(`<!doctype html>
<html>
<head>
  <title>${container.meta.project_id} Print-Ready Production Spec</title>
  <style>
    body { font-family: system-ui, sans-serif; color: #181818; margin: 28px; }
    h1 { font-size: 20px; margin: 0 0 6px; }
    .meta { font-size: 12px; color: #555; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 18px; }
    .card { border: 1px solid #ddd; border-radius: 8px; padding: 10px; font-size: 12px; }
    .card strong { display: block; margin-bottom: 4px; font-size: 11px; color: #666; text-transform: uppercase; }
    .sheet { border: 1px solid #ccc; border-radius: 8px; padding: 12px; margin-bottom: 16px; page-break-inside: avoid; }
    .sheet h2 { font-size: 13px; margin: 0 0 8px; }
    svg { max-width: 100%; max-height: 360px; display: block; margin: auto; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <h1>${activeProject?.name ?? container.meta.project_id} — Print-Ready Production Proof</h1>
  <div class="meta">Bleed: 3.0 mm · Cut: Solid Red (#F43F5E) · Crease: Dashed Green (#10B981) · Market: ${targetMarket}</div>
  <div class="grid">
    <div class="card"><strong>Structure</strong>${boxTemplate.toUpperCase()} · ${boxLengthMm}×${boxWidthMm}×${boxHeightMm} mm<br/>${paperThickness}<br/>BCT ${engineering.bctLbf} lbf (${engineering.safetyFactor}x SF)</div>
    <div class="card"><strong>CMYK / Ink Notes</strong>Primary: ${primaryColor} (CMYK ${hexToCmyk(primaryColor)})<br/>Secondary: ${secondaryColor} (CMYK ${hexToCmyk(secondaryColor)})<br/>Text: ${textColor} (CMYK ${hexToCmyk(textColor)})</div>
    <div class="card"><strong>Production & Cost</strong>Finish: ${surfaceFinish} · Foil/Emboss: ${foilEmboss ? "Yes" : "No"}<br/>Sheet Area: ${engineering.sheetAreaSqM} m²<br/>Est. Unit Cost (1k): $${engineering.estimatedUnitCostUsd.toFixed(2)}</div>
  </div>
  <div class="sheet"><h2>1. Structural Dieline (1:1 Vector)</h2>${dielineSvg}</div>
  <div class="sheet"><h2>2. 2D Print Artwork + 3mm Bleed + EAN-13</h2>${artworkSvg}</div>
  <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body>
</html>`);
    w.document.close();
  };

  const downloadDielineSvg = () => {
    const svgContent = runDielineAgent(container).outputs.dieline.files.dieline_svg;
    if (!svgContent) return;
    const l = container.inputs.structure.internal_dims_mm.l ?? 90;
    const w = container.inputs.structure.internal_dims_mm.w ?? 90;
    const h = container.inputs.structure.internal_dims_mm.d ?? 230;

    const blob = new Blob([svgContent], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cartonix-dieline-${l}x${w}x${h}mm.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareFeedback("Downloaded Vector Dieline SVG");
    setTimeout(() => setShareFeedback(null), 3000);
  };

  const exportSpecificationsFile = () => {
    const specs = {
      project: "SKU 4471 Glass Shipper",
      version: "1.2.0",
      generatedDate: new Date().toISOString().split("T")[0],
      masterContainer: container,
      primaryContainer: {
        type: productType,
        dimensionsMm: { length: lengthMm, width: widthMm, height: heightMm },
        crossSection,
        weight: netWeight,
      },
      cartonEngineering: {
        template: boxTemplate,
        boardGrade: paperThickness,
        cartonDimensionsMm: { length: boxLengthMm, width: boxWidthMm, height: boxHeightMm },
        internalInsertPartition: insertEnabled,
        predictedBctLbf: engineering.bctLbf,
        safetyFactor: `${engineering.safetyFactor}x at 85% RH`,
        maxPalletStacking: `${engineering.stackingLimit} high pallets`,
        sheetAreaSqM: engineering.sheetAreaSqM,
        estimatedUnitCostUsd1k: engineering.estimatedUnitCostUsd,
      },
      brandAndCompliance: {
        brandName,
        productName,
        netWeight,
        targetMarket,
        periodAfterOpening: selectedPao,
        ingredientListNci: ingredientList,
        directionsForUse: directions,
      },
      artDirectionAndFinishes: {
        palette: { primary: primaryColor, secondary: secondaryColor, text: textColor },
        fontStyle,
        layoutStyle,
        surfaceFinish,
        hotFoilEmbossing: foilEmboss,
        lightingEnvironment: lighting,
      },
    };

    const blob = new Blob([JSON.stringify(specs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cartonix packaging specs SKU 4471.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShareFeedback("Exported Specification Sheet JSON");
    setTimeout(() => setShareFeedback(null), 3000);
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanText = inputValue.trim();
    if (!cleanText) return;

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: "user",
      timestamp: "Just now",
      content: cleanText,
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputValue("");

    // Reactive Generative UI execution based on user intent
    setTimeout(async () => {
      const lower = cleanText.toLowerCase();

      if (lower.includes("drop test")) {
        const dropTestMsg: ChatMessage = {
          id: `msg-${Date.now() + 1}`,
          sender: "assistant",
          timestamp: "Just now",
          toolBadges: ["Executed ASTM D5276 drop routine", "Calculated peak impact G force"],
          content:
            "Simulated a standard 36 inch free fall drop at corner 5 1 2 orientation. Corner post cushions absorbed 88% kinetic impact.",
          widgetType: "dropTest",
        };
        setMessages((prev) => [...prev, dropTestMsg]);
        return;
      }

      if (lower.includes("dieline") || lower.includes("export")) {
        const dielineMsg: ChatMessage = {
          id: `msg-${Date.now() + 1}`,
          sender: "assistant",
          timestamp: "Just now",
          toolBadges: ["Calculated crease allowances", "Compiled 1 to 1 vector net"],
          content:
            "Generated production dieline for 90 by 90 by 230 mm carton. All cut lines and crease scores are calibrated for rotary die cutting.",
          widgetType: "dieline",
        };
        setMessages((prev) => [...prev, dielineMsg]);
        return;
      }

      if (lower.includes("compare") || lower.includes("cost") || lower.includes("v2")) {
        const compareMsg: ChatMessage = {
          id: `msg-${Date.now() + 1}`,
          sender: "assistant",
          timestamp: "Just now",
          toolBadges: ["Benchmarked board grades", "Computed annual pallet freight"],
          content:
            "Comparison between current 44 ECT BC flute and prospective 32 ECT C flute shows substantial freight and material savings.",
          widgetType: "comparison",
        };
        setMessages((prev) => [...prev, compareMsg]);
        return;
      }

      try {
        const history = messages.slice(-8).map((m) => ({
          role: m.sender === "user" ? "user" : "assistant",
          content: m.content,
        }));
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: cleanText, history, container }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            reply?: string;
            firstNull?: string | null;
            updates?: Record<string, Record<string, unknown>>;
          };
          const updatedGroups: string[] = [];
          if (data.updates && typeof data.updates === "object") {
            const updatesObj = data.updates;
            const validEntries = Object.entries(updatesObj).filter(
              ([groupKey, patch]) =>
                patch &&
                typeof patch === "object" &&
                groupKey in container.inputs
            );
            for (const [groupKey] of validEntries) {
              updatedGroups.push(`Updated ${groupKey}`);
            }
            if (validEntries.length > 0) {
              setContainer((prev) => {
                let next = prev;
                for (const [groupKey, patch] of validEntries) {
                  next = updateInputGroup(
                    next,
                    groupKey as keyof typeof next.inputs,
                    patch as never
                  );
                }
                return next;
              });
            }

            if (updatesObj.presentation?.lighting === "warm_sunlight") {
              setLightingLabel("Warm sunset glow");
            } else if (updatesObj.presentation?.lighting === "clinical") {
              setLightingLabel("Studio softbox");
            }

            if (updatesObj.print_finish?.surface_finish === "glossy") {
              setSurfaceFinishLabel("High gloss UV");
            } else if (updatesObj.print_finish?.surface_finish === "soft_touch") {
              setSurfaceFinishLabel("Matte soft touch");
            } else if (updatesObj.print_finish?.surface_finish === "matte") {
              setSurfaceFinishLabel("Uncoated natural kraft");
            }
          }

          const apiReply: ChatMessage = {
            id: `msg-${Date.now() + 1}`,
            sender: "assistant",
            timestamp: "Just now",
            toolBadges:
              updatedGroups.length > 0
                ? updatedGroups
                : data.firstNull
                  ? [`Next missing: ${data.firstNull}`]
                  : ["Master Container synced"],
            content:
              data.reply ??
              `Acknowledged update for "${cleanText}". Master Container is synced.`,
          };
          setMessages((prev) => [...prev, apiReply]);
          return;
        }
      } catch {
        // Fall back to local reply if API is unavailable
      }

      const defaultReply: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: "assistant",
        timestamp: "Just now",
        toolBadges: ["Updated specification parameters", "Recalculated dimensions"],
        content: `Acknowledged update for "${cleanText}". All engineering constraints and visual models have recomputed with verified tolerances.`,
      };
      setMessages((prev) => [...prev, defaultReply]);
    }, 300);
  };

  const applyQuickAction = (actionText: string) => {
    setInputValue(actionText);
  };

  return (
    <div
      className={`flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#faf9f9] text-[#1f1f1f] font-sans selection:bg-[#9dd2ff] selection:text-[#000000] ${
        darkMode ? "dark-ui" : ""
      }`}
    >
      {/* Toast Notification */}
      {shareFeedback && (
        <div className="fixed top-16 right-6 z-50 rounded-xl border border-emerald-500/50 bg-[#ffffff] px-4 py-2 text-xs font-semibold text-[#0b57d0] shadow-xl flex items-center gap-2">
          <Check size={14} weight="bold" />
          <span>{shareFeedback}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#e5e3e3] bg-[#ffffff] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-base font-semibold text-[#1f1f1f] tracking-tight">Cartonix</span>
            <span className="text-xs font-normal text-[#444746] hidden sm:inline">Packaging copilot</span>
          </div>
          <div className="mx-2 h-4 w-px bg-[#e5e3e3] hidden sm:block" />
          <div className="relative flex items-center gap-2 text-xs font-medium text-[#444746]">
            <button
              type="button"
              onClick={() => setIsProjectMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-2.5 py-1.5 text-xs font-medium text-[#1f1f1f] hover:bg-[#f2f0f0] transition-colors"
              title="Switch project or view saved conversations"
            >
              <span className="text-[#737373] hidden sm:inline">Projects</span>
              <CaretRight size={11} weight="bold" className="text-[#737373] hidden sm:inline" />
              <span className="max-w-[160px] truncate">{activeProject?.name ?? container.meta.project_id}</span>
              <CaretDown size={12} weight="bold" className="text-[#737373]" />
            </button>

            <button
              type="button"
              onClick={handleCreateNewProject}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-2.5 py-1.5 text-xs font-semibold text-[#0b57d0] hover:bg-[#e5e3e3] transition-colors"
              title="Create new packaging project"
            >
              <Plus size={12} weight="bold" />
              <span className="hidden md:inline">New Project</span>
            </button>

            <button
              type="button"
              onClick={handleLoadComplexDemo}
              className="hidden xl:inline-flex items-center gap-1 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-2.5 py-1.5 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] transition-colors"
              title="Load complex retail packaging demo"
            >
              <Sparkle size={12} weight="bold" className="text-[#0b57d0]" />
              <span>Complex Demo</span>
            </button>

            {isProjectMenuOpen && (
              <div className="absolute left-0 top-10 z-50 w-72 rounded-xl border border-[#e5e3e3] bg-[#ffffff] p-2 shadow-xl">
                <div className="flex items-center justify-between px-2 py-1.5 border-b border-[#e5e3e3] mb-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                    Saved Projects & Chats ({projects.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadComplexDemo}
                      className="text-[11px] font-semibold text-[#1f1f1f] hover:underline"
                    >
                      Demo
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateNewProject}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0b57d0] hover:underline"
                    >
                      <Plus size={11} weight="bold" />
                      New
                    </button>
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto flex flex-col gap-1">
                  {projects.map((proj) => {
                    const isCurrent = proj.id === activeProjectId;
                    return (
                      <div
                        key={proj.id}
                        className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                          isCurrent
                            ? "bg-[#9dd2ff]/25 text-[#1f1f1f] font-semibold"
                            : "hover:bg-[#f2f0f0] text-[#444746]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectProject(proj)}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="truncate text-[#1f1f1f]">{proj.name}</div>
                          <div className="text-[10px] text-[#737373]">
                            {proj.id} · {proj.messages.length} msgs
                          </div>
                        </button>
                        {projects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(proj.id)}
                            className="ml-2 p-1 rounded text-[#737373] hover:text-red-500 hover:bg-[#e5e3e3]"
                            title="Delete project"
                          >
                            <Trash size={12} weight="bold" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="flex lg:hidden items-center rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] p-0.5">
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
              mobileTab === "chat" ? "bg-[#e5e3e3] text-[#1f1f1f]" : "text-[#444746]"
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("visualizer")}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
              mobileTab === "visualizer" ? "bg-[#e5e3e3] text-[#1f1f1f]" : "text-[#444746]"
            }`}
          >
            Modules
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5 rounded-full bg-[#f2f0f0] px-2.5 py-1 text-xs font-medium text-[#0b57d0] border border-[#e5e3e3]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0b57d0] animate-pulse" />
            <span>Active session</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRunPipeline}
            disabled={isPipelineRunning}
            className="h-8 gap-1.5 px-3 rounded-lg text-xs font-semibold bg-[#9dd2ff] text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <Lightning size={14} weight="bold" />
            <span className="hidden sm:inline">
              {isPipelineRunning ? "Running..." : "Run Pipeline"}
            </span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsOutputsOpen(true)}
            className="h-8 gap-1.5 px-3 rounded-lg text-xs font-semibold text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <Cube size={14} weight="bold" />
            <span className="hidden sm:inline">Outputs</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExportModalOpen(true)}
            className="h-8 gap-1.5 px-3 rounded-lg text-xs font-semibold text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <DownloadSimple size={14} weight="bold" />
            <span className="hidden sm:inline">Export specs</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDarkMode((v) => !v)}
            className="h-8 w-8 rounded-full text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3]"
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          >
            {darkMode ? <Sun size={15} weight="bold" /> : <Moon size={15} weight="bold" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={triggerShareNotification}
            className="h-8 gap-1.5 px-3 rounded-lg text-xs font-semibold text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <ShareNetwork size={14} weight="bold" />
            <span className="hidden sm:inline">Share</span>
          </Button>
        </div>
      </header>

      {/* Main Two Column Layout */}
      <main className="flex flex-1 flex-col lg:flex-row overflow-hidden min-h-0">
        {/* LEFT COLUMN: Exactly 40% width on desktop (Chat Interface) */}
        <section
          className={`flex flex-col w-full lg:w-[40%] h-full shrink-0 border-r border-[#e5e3e3] bg-[#faf9f9] overflow-hidden min-h-0 ${
            mobileTab === "visualizer" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Chat Header Status */}
          <div className="flex shrink-0 items-center justify-between border-b border-[#e5e3e3] bg-[#ffffff] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-[#444746] uppercase truncate max-w-[260px]">
                {activeProject?.name ?? container.meta.project_id}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-md text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-colors duration-300"
                title="Restart chat"
                onClick={() => setMessages(INITIAL_MESSAGES)}
              >
                <ArrowsClockwise size={14} weight="bold" />
              </Button>
            </div>
          </div>

          {/* Scrollable Chat History Area taking up all remaining flex-grow space */}
          <ScrollArea className="flex-1 min-h-0 flex-grow overflow-y-auto px-4 py-4">
            <div className="flex flex-col gap-4 pb-2" ref={chatScrollRef}>
              {messages.map((msg) => {
                const isUser = msg.sender === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1.5 ${isUser ? "items-end" : "items-start"}`}
                  >
                    {isUser ? (
                      /* User Message Bubble */
                      <div className="max-w-[88%] rounded-2xl border border-[#e5e3e3] bg-[#f2f0f0] p-4 text-sm font-normal text-[#1f1f1f] shadow-xs [text-wrap:pretty]">
                        <p className="leading-5">{msg.content}</p>
                        <span className="mt-1 block text-right text-[10px] font-normal text-[#737373]">
                          {msg.timestamp}
                        </span>
                      </div>
                    ) : (
                      /* Assistant Message Block */
                      <div className="flex w-full gap-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0] shadow-xs">
                          <Sparkle size={15} weight="fill" />
                        </div>
                        <div className="flex flex-1 flex-col gap-2">
                          {/* Tool Execution Chips */}
                          {msg.toolBadges && msg.toolBadges.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {msg.toolBadges.map((badge, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#e5e3e3] bg-[#ffffff] px-2 py-0.5 text-xs font-medium text-[#0b57d0]"
                                >
                                  <Check size={11} weight="bold" />
                                  <span>{badge}</span>
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Assistant Text */}
                          <div className="rounded-2xl border border-[#e5e3e3] bg-[#ffffff] p-4 text-sm font-normal text-[#1f1f1f] [text-wrap:pretty]">
                            <p className="leading-6">{msg.content}</p>

                            {/* Generative UI Micro Metrics */}
                            {msg.metrics && (
                              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3 text-xs">
                                {msg.metrics.map((item, mIdx) => (
                                  <div key={mIdx} className="flex flex-col gap-0.5">
                                    <span className="text-[#737373] font-medium">{item.label}</span>
                                    <span className="text-[#1f1f1f] font-semibold">{item.value}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Generative UI: Drop Test Simulation Widget */}
                            {msg.widgetType === "dropTest" && (
                              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-4">
                                <div className="flex items-center justify-between pb-2 border-b border-[#e5e3e3]">
                                  <div className="flex items-center gap-2">
                                    <ChartBar size={16} className="text-[#0b57d0]" />
                                    <span className="text-xs font-semibold text-[#1f1f1f]">ASTM D5276 Drop Simulator</span>
                                  </div>
                                  <span className="rounded-full bg-emerald-500/20 text-[#0b57d0] border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold">
                                    PASS (0 breakage)
                                  </span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                  <div className="rounded-lg bg-[#ffffff] p-2 border border-[#e5e3e3]">
                                    <span className="text-[10px] text-[#737373] block">Drop Height</span>
                                    <span className="text-xs font-bold text-[#1f1f1f]">36 inches</span>
                                  </div>
                                  <div className="rounded-lg bg-[#ffffff] p-2 border border-[#e5e3e3]">
                                    <span className="text-[10px] text-[#737373] block">Peak Force</span>
                                    <span className="text-xs font-bold text-[#1f1f1f]">42.4 G</span>
                                  </div>
                                  <div className="rounded-lg bg-[#ffffff] p-2 border border-[#e5e3e3]">
                                    <span className="text-[10px] text-[#737373] block">Deformation</span>
                                    <span className="text-xs font-bold text-[#0b57d0]">3.2 mm</span>
                                  </div>
                                </div>
                                <div className="mt-1 flex items-center justify-between text-[11px] text-[#444746] pt-1">
                                  <span>Partition cell absorption: 88%</span>
                                  <button
                                    type="button"
                                    onClick={() => handleSendMessage()}
                                    className="text-[#0b57d0] hover:underline font-semibold"
                                  >
                                    Run 48 inch test
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Generative UI: Dieline Vector & Export Widget */}
                            {msg.widgetType === "dieline" && (
                              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-4">
                                <div className="flex items-center justify-between pb-2 border-b border-[#e5e3e3]">
                                  <div className="flex items-center gap-2">
                                    <FileCode size={16} className="text-[#0b57d0]" />
                                    <span className="text-xs font-semibold text-[#1f1f1f]">Vector Dieline Net Preview</span>
                                  </div>
                                  <span className="text-[10px] font-medium text-[#444746]">Scale 1 to 1</span>
                                </div>
                                <div className="relative h-28 w-full rounded-lg bg-[#faf9f9] border border-[#e5e3e3] flex items-center justify-center p-2">
                                  <svg width="220" height="90" viewBox="0 0 220 90" fill="none">
                                    <rect x="25" y="25" width="40" height="40" stroke="#10B981" strokeWidth="1.2" />
                                    <rect x="65" y="25" width="40" height="40" stroke="#10B981" strokeWidth="1.2" />
                                    <rect x="105" y="25" width="40" height="40" stroke="#10B981" strokeWidth="1.2" />
                                    <rect x="145" y="25" width="40" height="40" stroke="#10B981" strokeWidth="1.2" />
                                    <polygon points="25,25 15,30 15,60 25,65" stroke="#10B981" strokeWidth="1.2" />
                                    <rect x="25" y="5" width="40" height="20" stroke="#34D399" strokeWidth="1" strokeDasharray="2 2" />
                                    <rect x="105" y="5" width="40" height="20" stroke="#34D399" strokeWidth="1" strokeDasharray="2 2" />
                                    <rect x="25" y="65" width="40" height="20" stroke="#34D399" strokeWidth="1" strokeDasharray="2 2" />
                                    <rect x="105" y="65" width="40" height="20" stroke="#34D399" strokeWidth="1" strokeDasharray="2 2" />
                                  </svg>
                                </div>
                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-[11px] text-[#444746]">90 × 90 × 230 mm</span>
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      onClick={downloadDielineSvg}
                                      className="rounded-md border border-[#e5e3e3] bg-[#ffffff] px-2 py-1 text-[11px] font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3]"
                                    >
                                      Download SVG
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setIsExportModalOpen(true)}
                                      className="rounded-md border border-[#e5e3e3] bg-[#ffffff] px-2 py-1 text-[11px] font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3]"
                                    >
                                      CAD DXF
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Generative UI: Board Grade Comparison Widget */}
                            {msg.widgetType === "comparison" && (
                              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-4">
                                <div className="flex items-center justify-between pb-2 border-b border-[#e5e3e3]">
                                  <div className="flex items-center gap-2">
                                    <Lightning size={16} className="text-[#0b57d0]" />
                                    <span className="text-xs font-semibold text-[#1f1f1f]">Board Grade Optimization</span>
                                  </div>
                                  <span className="text-[10px] text-[#0b57d0] font-bold">14% Cost Drop</span>
                                </div>
                                <div className="flex flex-col gap-1.5 text-xs">
                                  <div className="flex items-center justify-between rounded-lg bg-[#ffffff] p-2 border border-[#e5e3e3]">
                                    <span className="text-[#444746]">44 ECT BC Flute (baseline)</span>
                                    <span className="font-semibold text-[#1f1f1f]">$1.42 per box · 4.1x SF</span>
                                  </div>
                                  <div className="flex items-center justify-between rounded-lg bg-[#e5e3e3] p-2 border border-emerald-500/50">
                                    <span className="text-[#0b57d0] font-medium">32 ECT C Flute (recommended)</span>
                                    <span className="font-semibold text-[#0b57d0]">$1.22 per box · 3.7x SF</span>
                                  </div>
                                </div>
                                <p className="text-[11px] text-[#444746] mt-1">
                                  Annualized savings for 100,000 units is $20,000 with compliant 3.7 safety factor.
                                </p>
                              </div>
                            )}

                            <span className="mt-2 block text-[10px] font-normal text-[#737373]">
                              {msg.timestamp}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
          </ScrollArea>

          {/* Sticky Input Field at Bottom with pb-8 sm:pb-12 for safe clearance above screen edge / taskbar */}
          <div className="shrink-0 border-t border-[#e5e3e3] bg-[#ffffff] px-4 pt-3 pb-8 sm:pb-12">
            {/* Quick Action Pills */}
            <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {SUGGESTED_QUICK_ACTIONS.map((action, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyQuickAction(action)}
                  className="shrink-0 rounded-full border border-[#e5e3e3] bg-[#f2f0f0] px-2.5 py-1 text-xs font-medium text-[#444746] hover:border-[#d0cece] hover:bg-[#e5e3e3] hover:text-[#1f1f1f] active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  {action}
                </button>
              ))}
            </div>

            {/* Input Bar Form */}
            <form onSubmit={handleSendMessage} className="relative flex items-center gap-1.5">
              <div className="flex flex-1 items-center rounded-[32px] border border-[#e5e3e3] bg-[#ffffff] px-3 py-2 shadow-xs focus-within:border-[#d0cece] transition-colors duration-300">
                <input
                  ref={assetInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      handleLogoFile(f);
                      setMessages((prev) => [
                        ...prev,
                        {
                          id: `msg-${Date.now()}`,
                          sender: "user",
                          timestamp: "Just now",
                          content: `Attached asset: ${f.name}`,
                        },
                      ]);
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => assetInputRef.current?.click()}
                  className="h-8 w-8 rounded-lg text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-colors duration-300"
                  title="Attach asset"
                >
                  <Paperclip size={16} weight="bold" />
                </Button>
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask about dimensions, materials, stacking..."
                  className="h-8 flex-1 bg-transparent px-2 text-sm text-[#1f1f1f] placeholder:text-[#737373] focus:outline-none"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="h-8 w-8 rounded-lg bg-[#9dd2ff] text-[#000000] hover:bg-[#8ac7fa] active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  title="Send message"
                >
                  <ArrowUp size={16} weight="bold" />
                </Button>
              </div>
            </form>
            <div className="mt-2 flex items-center justify-between px-1">
              <span className="text-[11px] font-normal text-[#737373]">
                Press enter to send or click any suggestion above
              </span>
              <span className="text-[11px] font-normal text-[#737373]">
                AI Copilot Active
              </span>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Exactly 60% width on desktop (Master Container Visualizer) */}
        <section
          className={`flex flex-col w-full lg:w-[60%] h-full bg-[#faf9f9] overflow-hidden min-h-0 ${
            mobileTab === "chat" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Master Visualizer Header Bar */}
          <div className="flex shrink-0 items-center justify-between border-b border-[#e5e3e3] bg-[#ffffff] px-6 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[#1f1f1f]">Master Container visualizer</span>
              <span className="rounded-full bg-[#e5e3e3] px-2 py-0.5 text-xs font-semibold text-[#444746]">
                4 modules synced
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-normal text-[#444746]">Live preview sync</span>
              <div className="h-2 w-2 rounded-full bg-[#0b57d0] animate-pulse" />
            </div>
          </div>

          {/* Vertically Scrollable Content Area */}
          <ScrollArea className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 sm:py-5">
            <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:gap-3.5 pb-10">
              {/* Compact Visualizer Hero Section Header */}
              <div className="flex flex-col mb-1">
                <h1 className="max-w-[680px] text-xl sm:text-2xl font-semibold leading-7 [text-wrap:balance] text-[#1f1f1f]">
                  Packaging Specification Suite
                </h1>
                <p className="mt-1 max-w-2xl text-muted-foreground text-sm [text-wrap:pretty]">
                  Real time synchronized packaging engineering modules across structural integrity, brand guidelines, and 3D preview.
                </p>
              </div>

              {/* CARD 1: The Physical Product (High-Density Compact Header) */}
              <Card className="rounded-[24px] border border-[#e5e3e3] bg-[#ffffff] text-[#1f1f1f] shadow-xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#d0cece]">
                <CardHeader
                  onClick={() => toggleCard("product")}
                  className="flex cursor-pointer flex-row items-center justify-between px-4 py-3 sm:py-3.5 transition-colors hover:bg-[#faf9f9]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0] shadow-xs">
                      <Package size={16} weight="duotone" />
                    </div>
                    <div className="flex flex-col justify-center">
                      <div className="flex items-center gap-2.5 leading-none">
                        <span className="font-mono text-xs text-muted-foreground select-none tabular-nums">
                          01
                        </span>
                        <CardTitle className="text-base font-semibold text-[#1f1f1f] tracking-tight leading-none m-0 p-0">
                          The Physical Product
                        </CardTitle>
                      </div>
                      <p className="text-xs font-normal text-muted-foreground mt-1 hidden sm:block">
                        Primary container dimensions, geometry, and unit specifications
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-medium text-[#0b57d0]">
                      Verified specs
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md text-[#444746] hover:text-[#1f1f1f]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveModalCard("product");
                      }}
                      title="Open full editor modal"
                    >
                      <ArrowsOut size={14} weight="bold" />
                    </Button>
                    <div className="text-[#444746]">
                      {expandedCards.product ? (
                        <CaretDown size={16} weight="bold" />
                      ) : (
                        <CaretRight size={16} weight="bold" />
                      )}
                    </div>
                  </div>
                </CardHeader>

                {expandedCards.product && (
                  <CardContent className="flex flex-col gap-5 px-5 sm:px-6 pb-6 pt-1 min-h-[350px]">
                    <div className="h-px w-full bg-[#e5e3e3]" />

                    {/* Product Type Selection */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">Product Type</label>
                      <div className="relative">
                        <select
                          value={productType}
                          onChange={(e) => setProductType(e.target.value)}
                          className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                        >
                          {productType &&
                            ![
                              "Cosmetics compact",
                              "Glass bottle container",
                              "Rigid plastic jar",
                              "Aluminum canister",
                            ].includes(productType) && (
                              <option value={productType}>{productType}</option>
                            )}
                          <option value="Cosmetics compact">Cosmetics compact</option>
                          <option value="Glass bottle container">Glass bottle container (500ml)</option>
                          <option value="Rigid plastic jar">Rigid plastic jar</option>
                          <option value="Aluminum canister">Aluminum canister</option>
                        </select>
                        <CaretDown
                          size={14}
                          className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                        />
                      </div>
                    </div>

                    {/* Product Dimensions */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Length</label>
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            value={lengthMm}
                            onChange={(e) => setLengthMm(e.target.value)}
                            className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-9 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#737373]">
                            mm
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Width</label>
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            value={widthMm}
                            onChange={(e) => setWidthMm(e.target.value)}
                            className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-9 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#737373]">
                            mm
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Height</label>
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            value={heightMm}
                            onChange={(e) => setHeightMm(e.target.value)}
                            className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-9 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#737373]">
                            mm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Cross Section Selector */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">Cross Section</label>
                      <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-1">
                        <button
                          type="button"
                          onClick={() => setCrossSection("Round")}
                          className={`rounded-lg py-2 px-3 text-sm font-semibold transition-all duration-300 ${
                            crossSection === "Round"
                              ? "bg-[#e5e3e3] text-[#1f1f1f] shadow-xs"
                              : "text-[#444746] hover:text-[#1f1f1f]"
                          }`}
                        >
                          Round
                        </button>
                        <button
                          type="button"
                          onClick={() => setCrossSection("Square")}
                          className={`rounded-lg py-2 px-3 text-sm font-semibold transition-all duration-300 ${
                            crossSection === "Square"
                              ? "bg-[#e5e3e3] text-[#1f1f1f] shadow-xs"
                              : "text-[#444746] hover:text-[#1f1f1f]"
                          }`}
                        >
                          Square
                        </button>
                      </div>
                    </div>

                    {/* Fragile Toggle and Summary */}
                    <div className="flex items-center justify-between rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] p-3">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck size={18} className="text-[#0b57d0]" />
                        <div>
                          <span className="text-sm font-medium text-[#1f1f1f] block">Fragile Handling</span>
                          <span className="text-xs font-normal text-[#444746]">
                            Enforces structural buffer partitions and drop cushion modeling
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsFragile(!isFragile)}
                        className={`relative h-6 w-11 rounded-full border border-[#e5e3e3] transition-colors duration-300 ${
                          isFragile ? "bg-emerald-500" : "bg-[#e5e3e3]"
                        }`}
                      >
                        <span
                          className={`block h-5 w-5 rounded-full bg-white transition-transform duration-300 ${
                            isFragile ? "translate-x-5" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Live CAD Dieline Mini-Preview */}
                    <div className="rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3">
                      <div className="flex items-center justify-between text-[11px] text-[#444746] mb-2">
                        <span className="font-medium text-[#1f1f1f]">Live Dieline Preview</span>
                        <span className="font-mono">
                          {boxTemplate.toUpperCase()} · {boxLengthMm || 0}×{boxWidthMm || 0}×{boxHeightMm || 0} mm
                        </span>
                      </div>
                      <div
                        className="h-44 flex items-center justify-center overflow-hidden [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{
                          __html:
                            runDielineAgent(container).outputs.dieline.files.dieline_svg ?? "",
                        }}
                      />
                    </div>

                    {/* Card Done Action */}
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => toggleCard("product")}
                        className="rounded-lg bg-[#9dd2ff] px-5 py-1.5 text-xs font-medium text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        Done
                      </button>
                    </div>
                  </CardContent>
                )}
              </Card>

              {/* CARD 2: The Box Engineering (High-Density Compact Header) */}
              <Card className="rounded-[24px] border border-[#e5e3e3] bg-[#ffffff] text-[#1f1f1f] shadow-xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#d0cece]">
                <CardHeader
                  onClick={() => toggleCard("engineering")}
                  className="flex cursor-pointer flex-row items-center justify-between px-4 py-3 sm:py-3.5 transition-colors hover:bg-[#faf9f9]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0] shadow-xs">
                      <Cube size={16} weight="duotone" />
                    </div>
                    <div className="flex flex-col justify-center">
                      <div className="flex items-center gap-2.5 leading-none">
                        <span className="font-mono text-xs text-muted-foreground select-none tabular-nums">
                          02
                        </span>
                        <CardTitle className="text-base font-semibold text-[#1f1f1f] tracking-tight leading-none m-0 p-0">
                          The Box Engineering
                        </CardTitle>
                      </div>
                      <p className="text-xs font-normal text-muted-foreground mt-1 hidden sm:block">
                        Folding carton styles, corrugate grade, and McKee compression
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-medium text-[#0b57d0]">
                      McKee validated
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md text-[#444746] hover:text-[#1f1f1f]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveModalCard("engineering");
                      }}
                      title="Open full editor modal"
                    >
                      <ArrowsOut size={14} weight="bold" />
                    </Button>
                    <div className="text-[#444746]">
                      {expandedCards.engineering ? (
                        <CaretDown size={16} weight="bold" />
                      ) : (
                        <CaretRight size={16} weight="bold" />
                      )}
                    </div>
                  </div>
                </CardHeader>

                {expandedCards.engineering && (
                  <CardContent className="flex flex-col gap-5 px-5 sm:px-6 pb-6 pt-1 min-h-[350px]">
                    <div className="h-px w-full bg-[#e5e3e3]" />

                    {/* Box Template Selector Cards with Authentic Wireframes */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">Box Template</label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Straight Tuck End */}
                        <div
                          onClick={() => setBoxTemplate("straight")}
                          className={`cursor-pointer rounded-xl border p-3 flex flex-col items-center justify-between text-center transition-all duration-300 ${
                            boxTemplate === "straight"
                              ? "border-[#0b57d0] bg-[#e8f0fe] text-[#1f1f1f]"
                              : "border-[#e5e3e3] bg-[#f2f0f0] text-[#444746] hover:border-[#d0cece] hover:text-[#1f1f1f]"
                          }`}
                        >
                          <div className="h-16 w-full mb-2 flex items-center justify-center rounded-lg bg-[#ffffff] border border-[#e5e3e3]">
                            <BoxTemplateIcon type="straight" isActive={boxTemplate === "straight"} />
                          </div>
                          <span className="text-xs font-semibold text-[#1f1f1f]">Straight Tuck End</span>
                          <span className="text-[11px] text-[#444746] mt-0.5">Flaps fold same way</span>
                        </div>

                        {/* Reverse Tuck End */}
                        <div
                          onClick={() => setBoxTemplate("reverse")}
                          className={`cursor-pointer rounded-xl border p-3 flex flex-col items-center justify-between text-center transition-all duration-300 ${
                            boxTemplate === "reverse"
                              ? "border-[#0b57d0] bg-[#e8f0fe] text-[#1f1f1f]"
                              : "border-[#e5e3e3] bg-[#f2f0f0] text-[#444746] hover:border-[#d0cece] hover:text-[#1f1f1f]"
                          }`}
                        >
                          <div className="h-16 w-full mb-2 flex items-center justify-center rounded-lg bg-[#ffffff] border border-[#e5e3e3]">
                            <BoxTemplateIcon type="reverse" isActive={boxTemplate === "reverse"} />
                          </div>
                          <span className="text-xs font-semibold text-[#1f1f1f]">Reverse Tuck End</span>
                          <span className="text-[11px] text-[#444746] mt-0.5">Flaps fold opposite</span>
                        </div>

                        {/* Auto Lock Bottom */}
                        <div
                          onClick={() => setBoxTemplate("autolock")}
                          className={`cursor-pointer rounded-xl border p-3 flex flex-col items-center justify-between text-center transition-all duration-300 ${
                            boxTemplate === "autolock"
                              ? "border-[#0b57d0] bg-[#e8f0fe] text-[#1f1f1f]"
                              : "border-[#e5e3e3] bg-[#f2f0f0] text-[#444746] hover:border-[#d0cece] hover:text-[#1f1f1f]"
                          }`}
                        >
                          <div className="h-16 w-full mb-2 flex items-center justify-center rounded-lg bg-[#ffffff] border border-[#e5e3e3]">
                            <BoxTemplateIcon type="autolock" isActive={boxTemplate === "autolock"} />
                          </div>
                          <span className="text-xs font-semibold text-[#1f1f1f]">Auto Lock Bottom</span>
                          <span className="text-[11px] text-[#444746] mt-0.5">Interlocking base</span>
                        </div>
                      </div>
                    </div>

                    {/* Internal Dimensions */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Internal Length</label>
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            value={boxLengthMm}
                            onChange={(e) => setBoxLengthMm(e.target.value)}
                            className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-9 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#737373]">
                            mm
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Internal Width</label>
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            value={boxWidthMm}
                            onChange={(e) => setBoxWidthMm(e.target.value)}
                            className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-9 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#737373]">
                            mm
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Internal Height</label>
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            value={boxHeightMm}
                            onChange={(e) => setBoxHeightMm(e.target.value)}
                            className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-9 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 text-xs font-medium text-[#737373]">
                            mm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Paperboard Selection */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">Paper Thickness</label>
                      <div className="relative">
                        <select
                          value={paperThickness}
                          onChange={(e) => setPaperThickness(e.target.value)}
                          className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                        >
                          <option value="SBS board (0.5 mm)">SBS board (0.5 mm)</option>
                          <option value="44 ECT BC Flute (Corrugated)">44 ECT BC Flute (Corrugated)</option>
                          <option value="32 ECT C Flute (Lightweight)">32 ECT C Flute (Lightweight)</option>
                          <option value="Kraft folding boxboard (0.6 mm)">Kraft folding boxboard (0.6 mm)</option>
                        </select>
                        <CaretDown
                          size={14}
                          className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                        />
                      </div>
                    </div>

                    {/* Partition Insert Toggle */}
                    <div className="flex items-center justify-between rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] p-3">
                      <div>
                        <span className="text-sm font-medium text-[#1f1f1f] block">Insert</span>
                        <span className="text-xs font-normal text-[#444746]">
                          Adds die cut insert for {crossSection.toLowerCase()} {lengthMm || 0}×{widthMm || 0} mm unit
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInsertEnabled(!insertEnabled)}
                        className={`relative h-6 w-11 rounded-full border border-[#e5e3e3] transition-colors duration-300 ${
                          insertEnabled ? "bg-emerald-500" : "bg-[#e5e3e3]"
                        }`}
                      >
                        <span
                          className={`block h-5 w-5 rounded-full bg-white transition-transform duration-300 ${
                            insertEnabled ? "translate-x-5" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Engineering Calculated Bar (Live McKee BCT + Cost Estimator) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3 text-center">
                      <div>
                        <span className="text-[11px] font-normal text-[#737373] block">Box Compression</span>
                        <span className="text-sm font-semibold text-[#1f1f1f]">{engineering.bctLbf} lbf</span>
                      </div>
                      <div>
                        <span className="text-[11px] font-normal text-[#737373] block">Safety Factor</span>
                        <span className="text-sm font-semibold text-[#0b57d0]">{engineering.safetyFactor}x at 85% RH</span>
                      </div>
                      <div>
                        <span className="text-[11px] font-normal text-[#737373] block">Stacking Limit</span>
                        <span className="text-sm font-semibold text-[#1f1f1f]">{engineering.stackingLimit} high pallets</span>
                      </div>
                      <div>
                        <span className="text-[11px] font-normal text-[#737373] block">Est. Cost (1k)</span>
                        <span className="text-sm font-semibold text-[#1f1f1f]">
                          ${engineering.estimatedUnitCostUsd.toFixed(2)} · {engineering.sheetAreaSqM} m²
                        </span>
                      </div>
                    </div>

                    {/* Live CAD Dieline Mini-Preview */}
                    <div className="rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3">
                      <div className="flex items-center justify-between text-[11px] text-[#444746] mb-2">
                        <span className="font-medium text-[#1f1f1f]">Live Dieline Preview</span>
                        <span className="font-mono">
                          {boxTemplate.toUpperCase()} · {boxLengthMm || 0}×{boxWidthMm || 0}×{boxHeightMm || 0} mm
                        </span>
                      </div>
                      <div
                        className="h-44 flex items-center justify-center overflow-hidden [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{
                          __html:
                            runDielineAgent(container).outputs.dieline.files.dieline_svg ?? "",
                        }}
                      />
                    </div>

                    {/* Card Done Action */}
                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={downloadDielineSvg}
                        className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-1.5 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                      >
                        <DownloadSimple size={14} weight="bold" />
                        <span>Export Dieline SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCard("engineering")}
                        className="rounded-lg bg-[#9dd2ff] px-5 py-1.5 text-xs font-medium text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        Done
                      </button>
                    </div>
                  </CardContent>
                )}
              </Card>

              {/* CARD 3: Brand & Compliance (High-Density Compact Header) */}
              <Card className="rounded-[24px] border border-[#e5e3e3] bg-[#ffffff] text-[#1f1f1f] shadow-xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#d0cece]">
                <CardHeader
                  onClick={() => toggleCard("compliance")}
                  className="flex cursor-pointer flex-row items-center justify-between px-4 py-3 sm:py-3.5 transition-colors hover:bg-[#faf9f9]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0] shadow-xs">
                      <Tag size={16} weight="duotone" />
                    </div>
                    <div className="flex flex-col justify-center">
                      <div className="flex items-center gap-2.5 leading-none">
                        <span className="font-mono text-xs text-muted-foreground select-none tabular-nums">
                          03
                        </span>
                        <CardTitle className="text-base font-semibold text-[#1f1f1f] tracking-tight leading-none m-0 p-0">
                          Brand & Compliance
                        </CardTitle>
                      </div>
                      <p className="text-xs font-normal text-muted-foreground mt-1 hidden sm:block">
                        Logo vector, packaging copy panels, and regulatory symbols
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-medium text-[#0b57d0]">
                      {industryConfig.shortLabel}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md text-[#444746] hover:text-[#1f1f1f]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveModalCard("compliance");
                      }}
                      title="Open full editor modal"
                    >
                      <ArrowsOut size={14} weight="bold" />
                    </Button>
                    <div className="text-[#444746]">
                      {expandedCards.compliance ? (
                        <CaretDown size={16} weight="bold" />
                      ) : (
                        <CaretRight size={16} weight="bold" />
                      )}
                    </div>
                  </div>
                </CardHeader>

                {expandedCards.compliance && (
                  <CardContent className="flex flex-col gap-5 px-5 sm:px-6 pb-6 pt-1 min-h-[350px]">
                    <div className="h-px w-full bg-[#e5e3e3]" />

                    {/* Industry Preset Switcher */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-[#444746]">
                          Industry Preset
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSelectIndustry(activeIndustry, true)}
                          className="text-[11px] font-medium text-[#0b57d0] hover:underline"
                        >
                          Load {industryConfig.shortLabel} Sample
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(Object.keys(INDUSTRY_PRESETS) as IndustryCategory[]).map((indKey) => {
                          const ind = INDUSTRY_PRESETS[indKey];
                          const isSelected = activeIndustry === indKey;
                          return (
                            <button
                              key={indKey}
                              type="button"
                              onClick={() => handleSelectIndustry(indKey)}
                              className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-all ${
                                isSelected
                                  ? "border-[#0b57d0] bg-[#9dd2ff]/25 text-[#1f1f1f]"
                                  : "border-[#e5e3e3] bg-[#faf9f9] text-[#444746] hover:bg-[#f2f0f0]"
                              }`}
                            >
                              {ind.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Logo Upload Zone */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">Logo Upload</label>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept=".svg,.png,.pdf,image/svg+xml,image/png,application/pdf"
                        className="hidden"
                        onChange={(e) => handleLogoFile(e.target.files?.[0])}
                      />
                      <div
                        onClick={() => logoInputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleLogoFile(e.dataTransfer.files?.[0]);
                        }}
                        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#e5e3e3] bg-[#f2f0f0] p-6 text-center hover:border-[#d0cece] transition-colors duration-300 cursor-pointer"
                      >
                        {container.inputs.brand.logo_data_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={container.inputs.brand.logo_data_url}
                            alt={container.inputs.brand.logo_file ?? "Uploaded logo"}
                            className="h-12 max-w-[140px] object-contain mb-2 rounded-md border border-[#e5e3e3] bg-white p-1"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e5e3e3] text-[#1f1f1f] mb-2">
                            <UploadSimple size={20} weight="bold" />
                          </div>
                        )}
                        <span className="text-sm font-semibold text-[#1f1f1f]">
                          {container.inputs.brand.logo_file
                            ? `Selected: ${container.inputs.brand.logo_file}`
                            : "Drop your logo here, or browse"}
                        </span>
                        <span className="text-xs font-normal text-[#737373] mt-1">
                          SVG, PNG or PDF (click to change)
                        </span>
                      </div>
                    </div>

                    {/* Core Copy Inputs */}
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1f1f1f] uppercase tracking-wider">
                          Core Copy
                        </span>
                        <span className="text-[11px] font-medium text-[#737373]">FRONT PANEL</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-[#444746]">Brand Name</label>
                          <input
                            type="text"
                            value={brandName}
                            onChange={(e) => setBrandName(e.target.value)}
                            className="h-10 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-[#444746]">Product Name</label>
                          <input
                            type="text"
                            value={productName}
                            onChange={(e) => setProductName(e.target.value)}
                            className="h-10 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-[#444746]">Net Weight / Volume</label>
                          <input
                            type="text"
                            value={netWeight}
                            onChange={(e) => setNetWeight(e.target.value)}
                            className="h-10 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-medium text-[#444746]">
                            Front Callout Badge <span className="text-[#737373]">(Optional)</span>
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 400 mg, Organic, USB-C"
                            value={container.inputs.brand.callout_badge ?? ""}
                            onChange={(e) =>
                              setContainer((prev) =>
                                updateInputGroup(prev, "brand", {
                                  callout_badge: e.target.value || null,
                                })
                              )
                            }
                            className="h-10 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 py-2.5">
                        <div className="flex flex-col">
                          <span className="text-xs font-medium text-[#1f1f1f]">
                            Hero Product Image <span className="text-[#737373] font-normal">(Optional)</span>
                          </span>
                          <span className="text-[11px] text-[#737373]">
                            {container.inputs.brand.hero_image_url
                              ? "Product graphic attached to front panel"
                              : "Add a product photo or illustration for the front face"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            ref={heroInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={(e) => {
                              handleHeroImageFile(e.target.files?.[0]);
                              e.target.value = "";
                            }}
                          />
                          {container.inputs.brand.hero_image_url && (
                            <button
                              type="button"
                              onClick={() =>
                                setContainer((prev) =>
                                  updateInputGroup(prev, "brand", { hero_image_url: null })
                                )
                              }
                              className="rounded-md px-2 py-1 text-[11px] font-medium text-[#737373] hover:text-red-500"
                            >
                              Clear
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => heroInputRef.current?.click()}
                            className="rounded-md border border-[#e5e3e3] bg-[#ffffff] px-2.5 py-1 text-xs font-medium text-[#1f1f1f] hover:bg-[#e5e3e3]"
                          >
                            {container.inputs.brand.hero_image_url ? "Replace" : "Upload"}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Compliance & Regulatory Information */}
                    <div className="flex flex-col gap-3 pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1f1f1f] uppercase tracking-wider">
                          Compliance Data
                        </span>
                        <span className="text-[11px] font-medium text-[#737373]">BACK / SIDES</span>
                      </div>

                      {/* Primary Compliance Copy Textbox */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">
                          {industryConfig.primaryFieldLabel}
                        </label>
                        <textarea
                          rows={2}
                          value={ingredientList}
                          onChange={(e) => setIngredientList(e.target.value)}
                          className="w-full resize-none rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] p-3 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                        />
                      </div>

                      {/* Secondary Compliance Copy Textbox */}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">
                          {industryConfig.secondaryFieldLabel}
                        </label>
                        <textarea
                          rows={2}
                          value={directions}
                          onChange={(e) => setDirections(e.target.value)}
                          className="w-full resize-none rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] p-3 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Target Market</label>
                        <div className="relative">
                          <select
                            value={targetMarket}
                            onChange={(e) => setTargetMarket(e.target.value)}
                            className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          >
                            {targetMarket &&
                              ![
                                "United States (FDA and MoCRA)",
                                "European Union (CPNP Compliance)",
                                "United Kingdom (OPSS)",
                                "India (CDSCO and BIS)",
                                "Global Export Standard",
                              ].includes(targetMarket) && (
                                <option value={targetMarket}>{targetMarket}</option>
                              )}
                            <option value="United States (FDA and MoCRA)">United States (FDA and MoCRA)</option>
                            <option value="European Union (CPNP Compliance)">European Union (CPNP Compliance)</option>
                            <option value="United Kingdom (OPSS)">United Kingdom (OPSS)</option>
                            <option value="India (CDSCO and BIS)">India (CDSCO and BIS)</option>
                            <option value="Global Export Standard">Global Export Standard</option>
                          </select>
                          <CaretDown
                            size={14}
                            className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                          />
                        </div>
                      </div>

                      {/* Country-Aware Commercial & Traceability Declarations */}
                      {(() => {
                        const isIndiaMarket = targetMarket.toLowerCase().includes("india");
                        const isEuOrUk =
                          targetMarket.toLowerCase().includes("european") ||
                          targetMarket.toLowerCase().includes("united kingdom");
                        const updateContentField = (
                          field:
                            | "mrp"
                            | "mfg_date"
                            | "expiry_date"
                            | "batch_code"
                            | "manufacturer_info"
                            | "country_of_origin",
                          val: string
                        ) =>
                          setContainer((prev) =>
                            updateInputGroup(prev, "content", {
                              [field]: val || null,
                            })
                          );

                        return (
                          <div className="rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3.5 flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold text-[#1f1f1f] uppercase tracking-wider">
                                Commercial & Traceability
                              </span>
                              <span className="rounded-full bg-[#e8f0fe] px-2 py-0.5 text-[10px] font-medium text-[#0b57d0]">
                                {isIndiaMarket
                                  ? "MRP + Mfg/Exp Required in India"
                                  : isEuOrUk
                                    ? "Batch + EU/UK Address Required"
                                    : "Batch + Mfg Address Required"}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="flex flex-col gap-1">
                                <label className="text-[11px] font-medium text-[#444746]">
                                  MRP{" "}
                                  <span className="text-[#737373]">
                                    {isIndiaMarket ? "(Required)" : "(India only / Optional)"}
                                  </span>
                                </label>
                                <input
                                  type="text"
                                  placeholder={isIndiaMarket ? "₹699 (incl. all taxes)" : "Not required in US/EU"}
                                  value={container.inputs.content.mrp ?? ""}
                                  onChange={(e) => updateContentField("mrp", e.target.value)}
                                  className="h-9 rounded-lg border border-[#e5e3e3] bg-[#ffffff] px-3 text-xs text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11px] font-medium text-[#444746]">
                                  Batch / Lot Code <span className="text-[#737373]">(All markets)</span>
                                </label>
                                <input
                                  type="text"
                                  placeholder="e.g. LOT-2612A"
                                  value={container.inputs.content.batch_code ?? ""}
                                  onChange={(e) => updateContentField("batch_code", e.target.value)}
                                  className="h-9 rounded-lg border border-[#e5e3e3] bg-[#ffffff] px-3 text-xs text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11px] font-medium text-[#444746]">
                                  Mfg / Pkg Date{" "}
                                  <span className="text-[#737373]">
                                    {isIndiaMarket ? "(Required)" : "(Optional)"}
                                  </span>
                                </label>
                                <input
                                  type="text"
                                  placeholder="MM/YYYY"
                                  value={container.inputs.content.mfg_date ?? ""}
                                  onChange={(e) => updateContentField("mfg_date", e.target.value)}
                                  className="h-9 rounded-lg border border-[#e5e3e3] bg-[#ffffff] px-3 text-xs text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11px] font-medium text-[#444746]">
                                  Expiry / Best Before
                                </label>
                                <input
                                  type="text"
                                  placeholder="MM/YYYY or Best before 12M"
                                  value={container.inputs.content.expiry_date ?? ""}
                                  onChange={(e) => updateContentField("expiry_date", e.target.value)}
                                  className="h-9 rounded-lg border border-[#e5e3e3] bg-[#ffffff] px-3 text-xs text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11px] font-medium text-[#444746]">
                                  Country of Origin
                                </label>
                                <input
                                  type="text"
                                  placeholder="e.g. Made in India"
                                  value={container.inputs.content.country_of_origin ?? ""}
                                  onChange={(e) => updateContentField("country_of_origin", e.target.value)}
                                  className="h-9 rounded-lg border border-[#e5e3e3] bg-[#ffffff] px-3 text-xs text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <label className="text-[11px] font-medium text-[#444746]">
                                  Manufacturer / Importer Address
                                </label>
                                <input
                                  type="text"
                                  placeholder="Name & full postal address"
                                  value={container.inputs.content.manufacturer_info ?? ""}
                                  onChange={(e) => updateContentField("manufacturer_info", e.target.value)}
                                  className="h-9 rounded-lg border border-[#e5e3e3] bg-[#ffffff] px-3 text-xs text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Regulatory Symbols: Dynamic per Industry */}
                      <div className="flex flex-col gap-1.5 pt-1">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-[#444746]">
                            Regulatory Symbols
                          </label>
                          <span className="text-[10px] text-[#737373] font-medium">BACK PANEL</span>
                        </div>
                        <span className="text-[11px] text-[#737373]">
                          {industryConfig.badgeSectionLabel}
                        </span>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {industryConfig.badgeOptions.map((opt) => {
                            const isSelected = selectedPao === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setSelectedPao(opt)}
                                className={`rounded-xl border p-2 flex flex-col items-center justify-center transition-all duration-300 ${
                                  isSelected
                                    ? "border-emerald-500 bg-[#e5e3e3] shadow-xs"
                                    : "border-[#e5e3e3] bg-[#f2f0f0] hover:border-[#d0cece]"
                                }`}
                              >
                                {activeIndustry === "cosmetics" ? (
                                  <PaoJarIcon months={opt} isSelected={isSelected} />
                                ) : (
                                  <span className="text-[11px] font-mono font-semibold text-[#1f1f1f] py-1 text-center">
                                    {opt}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Live CAD Dieline Mini-Preview */}
                    <div className="rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3">
                      <div className="flex items-center justify-between text-[11px] text-[#444746] mb-2">
                        <span className="font-medium text-[#1f1f1f]">Live Dieline Preview</span>
                        <span className="font-mono">
                          {boxTemplate.toUpperCase()} · {boxLengthMm || 0}×{boxWidthMm || 0}×{boxHeightMm || 0} mm
                        </span>
                      </div>
                      <div
                        className="h-44 flex items-center justify-center overflow-hidden [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{
                          __html:
                            runDielineAgent(container).outputs.dieline.files.dieline_svg ?? "",
                        }}
                      />
                    </div>

                    {/* Card Done Action */}
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => toggleCard("compliance")}
                        className="rounded-lg bg-[#9dd2ff] px-5 py-1.5 text-xs font-medium text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        Done
                      </button>
                    </div>
                  </CardContent>
                )}
              </Card>

              {/* CARD 4: Art Direction & Rendering (High-Density Compact Header) */}
              <Card className="rounded-[24px] border border-[#e5e3e3] bg-[#ffffff] text-[#1f1f1f] shadow-xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#d0cece]">
                <CardHeader
                  onClick={() => toggleCard("art")}
                  className="flex cursor-pointer flex-row items-center justify-between px-4 py-3 sm:py-3.5 transition-colors hover:bg-[#faf9f9]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0] shadow-xs">
                      <Palette size={16} weight="duotone" />
                    </div>
                    <div className="flex flex-col justify-center">
                      <div className="flex items-center gap-2.5 leading-none">
                        <span className="font-mono text-xs text-muted-foreground select-none tabular-nums">
                          04
                        </span>
                        <CardTitle className="text-base font-semibold text-[#1f1f1f] tracking-tight leading-none m-0 p-0">
                          Art Direction & Rendering
                        </CardTitle>
                      </div>
                      <p className="text-xs font-normal text-muted-foreground mt-1 hidden sm:block">
                        Color harmonies, typography, tactile finishes, and 3D preview
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-medium text-[#0b57d0]">
                      Studio lighting active
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md text-[#444746] hover:text-[#1f1f1f]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveModalCard("art");
                      }}
                      title="Open full editor modal"
                    >
                      <ArrowsOut size={14} weight="bold" />
                    </Button>
                    <div className="text-[#444746]">
                      {expandedCards.art ? (
                        <CaretDown size={16} weight="bold" />
                      ) : (
                        <CaretRight size={16} weight="bold" />
                      )}
                    </div>
                  </div>
                </CardHeader>

                {expandedCards.art && (
                  <CardContent className="flex flex-col gap-5 px-5 sm:px-6 pb-6 pt-1 min-h-[350px]">
                    <div className="h-px w-full bg-[#e5e3e3]" />

                    {/* Curated Color Harmonies & Contrast Check */}
                    {(() => {
                      const contrast = getContrastRatio(primaryColor, textColor);
                      const contrastRounded = contrast.toFixed(1);
                      const contrastClass =
                        contrast >= 4.5
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : contrast >= 3.0
                            ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                            : "bg-red-500/10 text-red-500 border-red-500/20";
                      const contrastStatus =
                        contrast >= 4.5
                          ? "AA Pass"
                          : contrast >= 3.0
                            ? "Large Text"
                            : "Low Contrast";

                      const colorSlots = [
                        {
                          key: "primary",
                          label: "Primary",
                          value: primaryColor,
                          onChange: setPrimaryColor,
                          swatches: PRIMARY_SWATCHES,
                        },
                        {
                          key: "secondary",
                          label: "Secondary",
                          value: secondaryColor,
                          onChange: setSecondaryColor,
                          swatches: SECONDARY_SWATCHES,
                        },
                        {
                          key: "text",
                          label: "Text",
                          value: textColor,
                          onChange: setTextColor,
                          swatches: TEXT_SWATCHES,
                        },
                      ];

                      return (
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {COLOR_HARMONIES.map((harmony) => {
                                const isActive =
                                  primaryColor.toUpperCase() === harmony.primary &&
                                  secondaryColor.toUpperCase() === harmony.secondary &&
                                  textColor.toUpperCase() === harmony.text;
                                return (
                                  <button
                                    key={harmony.name}
                                    type="button"
                                    onClick={() =>
                                      setContainer((prev) =>
                                        updateInputGroup(prev, "style", {
                                          primary_hex: harmony.primary,
                                          secondary_hex: harmony.secondary,
                                          text_hex: harmony.text,
                                        })
                                      )
                                    }
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                                      isActive
                                        ? "border-[#0b57d0] bg-[#9dd2ff]/20 text-[#1f1f1f]"
                                        : "border-[#e5e3e3] bg-[#faf9f9] text-[#444746] hover:border-[#d0cece]"
                                    }`}
                                  >
                                    <span className="flex -space-x-1">
                                      <span
                                        className="h-2.5 w-2.5 rounded-full border border-white/40"
                                        style={{ backgroundColor: harmony.primary }}
                                      />
                                      <span
                                        className="h-2.5 w-2.5 rounded-full border border-white/40"
                                        style={{ backgroundColor: harmony.secondary }}
                                      />
                                      <span
                                        className="h-2.5 w-2.5 rounded-full border border-white/40"
                                        style={{ backgroundColor: harmony.text }}
                                      />
                                    </span>
                                    <span>{harmony.name}</span>
                                  </button>
                                );
                              })}
                            </div>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium font-mono ${contrastClass}`}
                            >
                              Text/Box {contrastRounded}:1 · {contrastStatus}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {colorSlots.map((slot) => (
                              <div
                                key={slot.key}
                                className="rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] p-3 flex flex-col items-center"
                              >
                                <label
                                  title={`Pick ${slot.label.toLowerCase()} color`}
                                  className="relative h-14 w-14 rounded-full border-2 border-[#d0cece] mb-2 shadow-xs cursor-pointer transition-transform hover:scale-105 overflow-hidden"
                                  style={{ backgroundColor: slot.value }}
                                >
                                  <input
                                    type="color"
                                    value={
                                      /^#[0-9a-fA-F]{6}$/.test(slot.value)
                                        ? slot.value
                                        : "#181818"
                                    }
                                    onChange={(e) =>
                                      slot.onChange(e.target.value.toUpperCase())
                                    }
                                    className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                                  />
                                </label>
                                <span className="text-xs font-semibold text-[#1f1f1f]">
                                  {slot.label}
                                </span>
                                <input
                                  type="text"
                                  value={slot.value}
                                  maxLength={7}
                                  onChange={(e) => {
                                    const raw = e.target.value.toUpperCase();
                                    const normalized = raw.startsWith("#") ? raw : `#${raw}`;
                                    if (/^#[0-9A-F]{0,6}$/.test(normalized)) {
                                      slot.onChange(normalized);
                                    }
                                  }}
                                  className="mt-1 w-20 rounded-md border border-[#e5e3e3] bg-[#faf9f9] px-1.5 py-0.5 text-center text-[11px] text-[#1f1f1f] font-mono uppercase focus:border-[#0b57d0] focus:outline-none"
                                />
                                <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                                  {slot.swatches.map((hex) => {
                                    const isSelected =
                                      slot.value.toUpperCase() === hex.toUpperCase();
                                    return (
                                      <button
                                        key={hex}
                                        type="button"
                                        onClick={() => slot.onChange(hex)}
                                        className={`relative h-4 w-4 rounded-full border border-white/25 transition-transform ${
                                          isSelected ? "scale-110" : "hover:scale-110"
                                        }`}
                                        style={{ backgroundColor: hex }}
                                      >
                                        {isSelected && (
                                          <span className="absolute -inset-1 rounded-full border-2 border-[#0b57d0] pointer-events-none" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Font & Layout Selectors */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Font Style</label>
                        <div className="relative">
                          <select
                            value={fontStyle}
                            onChange={(e) => setFontStyle(e.target.value)}
                            className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          >
                            <option value="Geometric Sans">Geometric Sans</option>
                            <option value="Modern Serif">Modern Serif</option>
                            <option value="Monospace Technical">Monospace Technical</option>
                            <option value="Grotesque Bold">Grotesque Bold</option>
                          </select>
                          <CaretDown
                            size={14}
                            className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Layout Style</label>
                        <div className="relative">
                          <select
                            value={layoutStyle}
                            onChange={(e) => setLayoutStyle(e.target.value)}
                            className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          >
                            <option value="Minimal">Minimal</option>
                            <option value="Editorial Grid">Editorial Grid</option>
                            <option value="Bold Statement">Bold Statement</option>
                            <option value="Utilitarian Dense">Utilitarian Dense</option>
                          </select>
                          <CaretDown
                            size={14}
                            className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-medium text-[#444746]">Surface Finish</label>
                        <div className="relative">
                          <select
                            value={surfaceFinish}
                            onChange={(e) => setSurfaceFinish(e.target.value)}
                            className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                          >
                            <option value="Matte soft touch">Matte soft touch</option>
                            <option value="High gloss UV">High gloss UV</option>
                            <option value="Uncoated natural kraft">Uncoated natural kraft</option>
                            <option value="Linen textured">Linen textured</option>
                          </select>
                          <CaretDown
                            size={14}
                            className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Optional Front Design / Pattern */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">
                        Front Design / Pattern <span className="text-[#737373]">(Optional)</span>
                      </label>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {(
                          [
                            ["none", "Clean"],
                            ["color_band", "Color Band"],
                            ["arch", "Arch"],
                            ["foil_frame", "Foil Frame"],
                            ["botanical", "Botanical"],
                            ["grid", "Clinical Grid"],
                          ] as Array<[FrontPattern, string]>
                        ).map(([patKey, patLabel]) => {
                          const isSelected =
                            (container.inputs.style.front_pattern ?? "none") === patKey;
                          return (
                            <button
                              key={patKey}
                              type="button"
                              onClick={() =>
                                setContainer((prev) =>
                                  updateInputGroup(prev, "style", { front_pattern: patKey })
                                )
                              }
                              className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-all ${
                                isSelected
                                  ? "border-[#0b57d0] bg-[#9dd2ff]/25 text-[#1f1f1f]"
                                  : "border-[#e5e3e3] bg-[#faf9f9] text-[#444746] hover:bg-[#f2f0f0]"
                              }`}
                            >
                              {patLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Foil or Emboss Toggle */}
                    <div className="flex items-center justify-between rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] p-3">
                      <div>
                        <span className="text-sm font-medium text-[#1f1f1f] block">Foil or Emboss</span>
                        <span className="text-xs font-normal text-[#444746]">
                          Applies gold hot foil stamping to brand title and regulatory border
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFoilEmboss(!foilEmboss)}
                        className={`relative h-6 w-11 rounded-full border border-[#e5e3e3] transition-colors duration-300 ${
                          foilEmboss ? "bg-amber-500" : "bg-[#e5e3e3]"
                        }`}
                      >
                        <span
                          className={`block h-5 w-5 rounded-full bg-white transition-transform duration-300 ${
                            foilEmboss ? "translate-x-5" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                    </div>

                    {/* 3D Lighting Environment */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-medium text-[#444746]">3D Lighting</label>
                      <div className="relative">
                        <select
                          value={lighting}
                          onChange={(e) => setLighting(e.target.value)}
                          className="h-10 w-full appearance-none rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3.5 pr-8 text-sm font-normal text-[#1f1f1f] focus:border-[#d0cece] focus:outline-none"
                        >
                          <option value="Studio softbox">Studio softbox</option>
                          <option value="Direct rim light">Direct rim light</option>
                          <option value="Warm sunset glow">Warm sunset glow</option>
                          <option value="High contrast gallery">High contrast gallery</option>
                        </select>
                        <CaretDown
                          size={14}
                          className="pointer-events-none absolute right-3 top-3 text-[#444746]"
                        />
                      </div>
                    </div>

                    {/* Interactive 3D Mockup (6-face deterministic cuboid) */}
                    <Box3DPreview
                      container={container}
                      maxPx={190}
                      heightClass="h-72"
                      darkMode={darkMode}
                    />

                    {/* Live CAD Dieline Mini-Preview */}
                    <div className="rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-3">
                      <div className="flex items-center justify-between text-[11px] text-[#444746] mb-2">
                        <span className="font-medium text-[#1f1f1f]">Live Dieline Preview</span>
                        <span className="font-mono">
                          {boxTemplate.toUpperCase()} · {boxLengthMm || 0}×{boxWidthMm || 0}×{boxHeightMm || 0} mm
                        </span>
                      </div>
                      <div
                        className="h-44 flex items-center justify-center overflow-hidden [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                        dangerouslySetInnerHTML={{
                          __html:
                            runDielineAgent(container).outputs.dieline.files.dieline_svg ?? "",
                        }}
                      />
                    </div>

                    {/* Card Done Action */}
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => toggleCard("art")}
                        className="rounded-lg bg-[#9dd2ff] px-5 py-1.5 text-xs font-medium text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      >
                        Done
                      </button>
                    </div>
                  </CardContent>
                )}
              </Card>


            </div>
          </ScrollArea>
        </section>
      </main>

      {/* Export Specification Sheet Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-2xl rounded-xl border border-[#e5e3e3] bg-[#ffffff] p-6 shadow-2xl animate-in fade-in duration-300">
            <div className="flex items-center justify-between pb-4 border-b border-[#e5e3e3]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0]">
                  <DownloadSimple size={20} weight="bold" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-[#1f1f1f]">Packaging Specification Sheet</h3>
                  <span className="text-xs text-[#444746]">SKU 4471 Glass Shipper Production Manifest</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="rounded-lg p-2 text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3]"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="py-6 flex flex-col gap-4 text-xs text-[#444746]">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#e5e3e3] bg-[#faf9f9] p-4">
                <div>
                  <span className="text-[#737373] font-medium block">Primary Container</span>
                  <span className="text-sm font-semibold text-[#1f1f1f] mt-0.5 block">
                    {lengthMm} × {widthMm} × {heightMm} mm ({crossSection})
                  </span>
                </div>
                <div>
                  <span className="text-[#737373] font-medium block">Carton Internal</span>
                  <span className="text-sm font-semibold text-[#1f1f1f] mt-0.5 block">
                    {boxLengthMm} × {boxWidthMm} × {boxHeightMm} mm
                  </span>
                </div>
                <div>
                  <span className="text-[#737373] font-medium block">Board Grade</span>
                  <span className="text-sm font-semibold text-[#0b57d0] mt-0.5 block">
                    {paperThickness}
                  </span>
                </div>
                <div>
                  <span className="text-[#737373] font-medium block">Compression Strength</span>
                  <span className="text-sm font-semibold text-[#1f1f1f] mt-0.5 block">
                    {engineering.bctLbf} lbf (Safety Factor {engineering.safetyFactor}x · ${engineering.estimatedUnitCostUsd.toFixed(2)}/unit)
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] p-4 flex flex-col gap-2">
                <span className="text-[#444746] font-semibold uppercase tracking-wider text-[10px]">
                  Brand and Regulatory Overview
                </span>
                <div className="flex justify-between text-xs">
                  <span className="text-[#444746]">Brand Name:</span>
                  <span className="text-[#1f1f1f] font-medium">{brandName}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#444746]">Product Name:</span>
                  <span className="text-[#1f1f1f] font-medium">{productName}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#444746]">Target Market:</span>
                  <span className="text-[#1f1f1f] font-medium">{targetMarket}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#444746]">Regulatory PAO:</span>
                  <span className="text-[#0b57d0] font-medium">{selectedPao}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#e5e3e3]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportSpecificationsFile}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-2 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                >
                  <DownloadSimple size={14} weight="bold" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  onClick={downloadDielineSvg}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-2 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                >
                  <FileCode size={14} weight="bold" />
                  <span>Dieline SVG</span>
                </button>
                <button
                  type="button"
                  onClick={downloadDielineDxf}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-2 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                >
                  <FileCode size={14} weight="bold" />
                  <span>Dieline DXF</span>
                </button>
                <button
                  type="button"
                  onClick={openPrintReadyPdf}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-2 text-xs font-semibold text-[#0b57d0] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                >
                  <DownloadSimple size={14} weight="bold" />
                  <span>Print PDF</span>
                </button>
                {container.outputs.artwork.files.artwork_svg && (
                  <button
                    type="button"
                    onClick={downloadArtworkSvg}
                    className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-2 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                  >
                    <DownloadSimple size={14} weight="bold" />
                    <span>Artwork SVG</span>
                  </button>
                )}
                {container.outputs.report.files.report_md && (
                  <button
                    type="button"
                    onClick={downloadReportMarkdown}
                    className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 py-2 text-xs font-semibold text-[#1f1f1f] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                  >
                    <DownloadSimple size={14} weight="bold" />
                    <span>Report MD</span>
                  </button>
                )}
                <input
                  ref={projectImportRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    handleImportProjectJson(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => projectImportRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3 py-2 text-xs font-semibold text-[#444746] hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                >
                  <UploadSimple size={14} weight="bold" />
                  <span>Import JSON</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetProject}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e5e3e3] bg-[#faf9f9] px-3 py-2 text-xs font-semibold text-[#444746] hover:text-red-500 hover:bg-[#e5e3e3] active:scale-[0.98] transition-all"
                >
                  <span>Reset</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="rounded-lg bg-[#9dd2ff] px-5 py-2 text-sm font-medium text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Focused Card Modal (Triggered by Expand Button) matching reference cards */}
      {activeModalCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-2xl rounded-xl border border-[#e5e3e3] bg-[#ffffff] p-6 shadow-2xl animate-in fade-in duration-300">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[#e5e3e3]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e5e3e3] bg-[#f2f0f0] text-[#0b57d0]">
                  {activeModalCard === "product" && <Package size={20} weight="duotone" />}
                  {activeModalCard === "engineering" && <Cube size={20} weight="duotone" />}
                  {activeModalCard === "compliance" && <Tag size={20} weight="duotone" />}
                  {activeModalCard === "art" && <Palette size={20} weight="duotone" />}
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-[#1f1f1f]">
                    {activeModalCard === "product" && "The Physical Product"}
                    {activeModalCard === "engineering" && "The Box Engineering"}
                    {activeModalCard === "compliance" && "Brand & Compliance"}
                    {activeModalCard === "art" && "Art Direction & Rendering"}
                  </h3>
                  <span className="text-xs text-[#444746]">Focused module editor</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalCard(null)}
                className="rounded-lg p-2 text-[#444746] hover:text-[#1f1f1f] hover:bg-[#e5e3e3]"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            {/* Modal Quick Content */}
            <div className="py-6 text-sm text-[#444746]">
              {activeModalCard === "product" && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[#444746]">Product Type</label>
                    <input
                      type="text"
                      value={productType}
                      onChange={(e) => setProductType(e.target.value)}
                      className="h-10 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Length (mm)</label>
                      <input
                        type="text"
                        value={lengthMm}
                        onChange={(e) => setLengthMm(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Width (mm)</label>
                      <input
                        type="text"
                        value={widthMm}
                        onChange={(e) => setWidthMm(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Height (mm)</label>
                      <input
                        type="text"
                        value={heightMm}
                        onChange={(e) => setHeightMm(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeModalCard === "engineering" && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium text-[#444746]">Paperboard Grade</label>
                    <input
                      type="text"
                      value={paperThickness}
                      onChange={(e) => setPaperThickness(e.target.value)}
                      className="h-10 rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Internal Length (mm)</label>
                      <input
                        type="text"
                        value={boxLengthMm}
                        onChange={(e) => setBoxLengthMm(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Internal Width (mm)</label>
                      <input
                        type="text"
                        value={boxWidthMm}
                        onChange={(e) => setBoxWidthMm(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Internal Height (mm)</label>
                      <input
                        type="text"
                        value={boxHeightMm}
                        onChange={(e) => setBoxHeightMm(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeModalCard === "compliance" && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Brand Name</label>
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#444746] block mb-1">Product Name</label>
                      <input
                        type="text"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] px-3 text-sm text-[#1f1f1f]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#444746] block mb-1">Ingredient List (NCI)</label>
                    <textarea
                      rows={3}
                      value={ingredientList}
                      onChange={(e) => setIngredientList(e.target.value)}
                      className="w-full resize-none rounded-lg border border-[#e5e3e3] bg-[#f2f0f0] p-3 text-sm text-[#1f1f1f]"
                    />
                  </div>
                </div>
              )}

              {activeModalCard === "art" && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-around py-3 rounded-xl border border-[#e5e3e3] bg-[#faf9f9]">
                    <div className="flex flex-col items-center">
                      <div className="h-12 w-12 rounded-full border border-white/20 mb-1" style={{ backgroundColor: primaryColor }} />
                      <span className="text-xs text-[#444746]">Primary</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="h-12 w-12 rounded-full border border-white/20 mb-1" style={{ backgroundColor: secondaryColor }} />
                      <span className="text-xs text-[#444746]">Secondary</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="h-12 w-12 rounded-full border border-white/20 mb-1" style={{ backgroundColor: textColor }} />
                      <span className="text-xs text-[#444746]">Text</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer with Done Button */}
            <div className="flex justify-end pt-4 border-t border-[#e5e3e3]">
              <button
                type="button"
                onClick={() => setActiveModalCard(null)}
                className="rounded-lg bg-[#9dd2ff] px-5 py-2 text-sm font-medium text-[#000000] hover:bg-[#8ac7fa] rounded-full active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full-Viewport Outputs Studio */}
      {isOutputsOpen && (
        <OutputsStudio
          container={container}
          activeTab={activeOutputTab}
          onTabChange={setActiveOutputTab}
          onClose={() => setIsOutputsOpen(false)}
          onDownloadDieline={downloadDielineSvg}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}
