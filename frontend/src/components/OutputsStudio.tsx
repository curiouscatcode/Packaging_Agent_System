"use client";

import * as React from "react";
import { MasterContainer } from "@/types/master-container";
import { MockupRenderParams } from "@/lib/agents/mockup";
import { Box3DPreview } from "@/components/Box3DPreview";
import { convertDielineSvgToDxf } from "@/lib/dxf";
import {
  X,
  DownloadSimple,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  Copy,
} from "@phosphor-icons/react";

interface OutputsStudioProps {
  container: MasterContainer;
  activeTab: "dieline" | "artwork" | "mockup" | "report";
  onTabChange: (tab: "dieline" | "artwork" | "mockup" | "report") => void;
  onClose: () => void;
  onDownloadDieline: () => void;
  darkMode?: boolean;
}

export function OutputsStudio({
  container,
  activeTab,
  onTabChange,
  onClose,
  onDownloadDieline,
  darkMode = false,
}: OutputsStudioProps) {
  const [zoom, setZoom] = React.useState(1);
  const [paperCanvas, setPaperCanvas] = React.useState(true);
  const [copiedReport, setCopiedReport] = React.useState(false);

  const renderParams = container.outputs.mockup
    .render_params as MockupRenderParams | null;
  const dims = renderParams?.dimensions_mm ?? {
    l: container.inputs.structure.internal_dims_mm.l ?? 90,
    w: container.inputs.structure.internal_dims_mm.w ?? 90,
    d: container.inputs.structure.internal_dims_mm.d ?? 230,
  };

  const allWarnings = [
    ...container.outputs.dieline.warnings,
    ...container.outputs.artwork.warnings,
    ...container.outputs.mockup.warnings,
  ];

  const downloadArtworkSvg = () => {
    const svg = container.outputs.artwork.files.artwork_svg;
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${container.meta.project_id}-artwork-2d.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyReport = async () => {
    const md = container.outputs.report.files.report_md;
    if (!md) return;
    await navigator.clipboard.writeText(md);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#faf9f9] text-[#1f1f1f]">
      {/* Top Studio Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#e5e3e3] bg-[#ffffff] px-5">
        <div className="flex items-center gap-4">
          <div>
            <span className="text-sm font-medium text-[#1f1f1f]">Outputs Studio</span>
            <span className="ml-3 font-mono text-xs text-[#444746]">
              {container.meta.project_id} · {dims.l}×{dims.w}×{dims.d} mm
            </span>
          </div>

          <nav className="flex items-center gap-1 rounded-full bg-[#f2f0f0] p-1">
            {(
              [
                ["dieline", "1. Dieline CAD"],
                ["artwork", "2. 2D Artwork"],
                ["mockup", "3. 3D Mockup"],
                ["report", "4. Spec Report"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                  activeTab === id
                    ? "bg-[#ffffff] text-[#1f1f1f] shadow-xs"
                    : "text-[#444746] hover:text-[#1f1f1f]"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 rounded-full bg-[#f2f0f0] px-3.5 py-1.5 text-xs font-medium text-[#1f1f1f] hover:bg-[#e5e3e3]"
        >
          <X size={14} weight="bold" />
          <span>Back to Editor</span>
        </button>
      </header>

      {/* Main Full-Viewport Canvas */}
      <main className="flex flex-1 min-h-0 flex-col overflow-hidden">
        {(activeTab === "dieline" || activeTab === "artwork") && (
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#e5e3e3] bg-[#ffffff] px-5 text-xs">
            <div className="flex items-center gap-4 text-[#444746]">
              {activeTab === "dieline" ? (
                <>
                  <span>
                    Flat Size:{" "}
                    <strong className="font-mono text-[#1f1f1f]">
                      {container.outputs.dieline.flat_size_mm?.w ?? 0} ×{" "}
                      {container.outputs.dieline.flat_size_mm?.h ?? 0} mm
                    </strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-3 bg-[#F43F5E] inline-block" /> Cut line
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-3 border-b-2 border-dashed border-[#10B981] inline-block" />{" "}
                    Crease / Fold
                  </span>
                </>
              ) : (
                <>
                  <span>
                    Print Net:{" "}
                    <strong className="font-mono text-[#1f1f1f]">
                      {container.inputs.brand.brand_name}
                    </strong>
                  </span>
                  <span>
                    Ingredients Font:{" "}
                    <strong className="font-mono text-[#1f1f1f]">
                      {String(
                        (container.outputs.artwork.placements?.back as Record<string, unknown> | undefined)
                          ?.ingredients_font_mm ?? "—"
                      )}{" "}
                      mm
                    </strong>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaperCanvas((v) => !v)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  paperCanvas
                    ? "bg-[#f2f0f0] text-[#1f1f1f]"
                    : "bg-[#1f1f1f] text-[#ffffff]"
                }`}
              >
                {paperCanvas ? "Paper View" : "Dark CAD"}
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(1))))}
                className="rounded-full bg-[#f2f0f0] p-1.5 text-[#1f1f1f] hover:bg-[#e5e3e3]"
                title="Zoom out"
              >
                <MagnifyingGlassMinus size={14} />
              </button>
              <span className="font-mono text-xs text-[#1f1f1f] w-12 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(1))))}
                className="rounded-full bg-[#f2f0f0] p-1.5 text-[#1f1f1f] hover:bg-[#e5e3e3]"
                title="Zoom in"
              >
                <MagnifyingGlassPlus size={14} />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="rounded-full bg-[#f2f0f0] px-3 py-1 text-xs font-medium text-[#1f1f1f] hover:bg-[#e5e3e3]"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={activeTab === "dieline" ? onDownloadDieline : downloadArtworkSvg}
                className="ml-2 flex items-center gap-1.5 rounded-full bg-[#9dd2ff] px-4 py-1.5 text-xs font-medium text-[#000000] hover:bg-[#8ac7fa]"
              >
                <DownloadSimple size={14} />
                <span>Download SVG</span>
              </button>
              {activeTab === "dieline" && (
                <button
                  type="button"
                  onClick={() => {
                    const svg = container.outputs.dieline.files.dieline_svg;
                    if (!svg) return;
                    const dxf = convertDielineSvgToDxf(
                      svg,
                      container.outputs.dieline.flat_size_mm?.h ?? 300
                    );
                    const blob = new Blob([dxf], { type: "application/dxf" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${container.meta.project_id}-dieline.dxf`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-[#e5e3e3] bg-[#f2f0f0] px-3.5 py-1.5 text-xs font-medium text-[#1f1f1f] hover:bg-[#e5e3e3]"
                >
                  <DownloadSimple size={14} />
                  <span>Download DXF</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6">
          {activeTab === "dieline" && (
            <div
              className={`flex h-full min-h-[480px] items-center justify-center rounded-[28px] border border-[#e5e3e3] p-6 overflow-auto transition-colors ${
                paperCanvas ? "bg-[#ffffff]" : "bg-[#181818]"
              }`}
            >
              {container.outputs.dieline.files.dieline_svg ? (
                <div
                  className="transition-transform duration-200 origin-center flex items-center justify-center w-full h-full [&>svg]:max-h-[calc(100vh-13rem)] [&>svg]:w-auto [&>svg]:h-auto"
                  style={{ transform: `scale(${zoom})` }}
                  dangerouslySetInnerHTML={{
                    __html: container.outputs.dieline.files.dieline_svg,
                  }}
                />
              ) : (
                <p className="text-sm text-zinc-400">
                  Run the pipeline to generate the 1:1 CAD Dieline.
                </p>
              )}
            </div>
          )}

          {activeTab === "artwork" && (
            <div
              className={`flex h-full min-h-[480px] items-center justify-center rounded-[28px] border border-[#e5e3e3] p-6 overflow-auto transition-colors ${
                paperCanvas ? "bg-[#ffffff]" : "bg-[#181818]"
              }`}
            >
              {container.outputs.artwork.files.artwork_svg ? (
                <div
                  className="transition-transform duration-200 origin-center flex items-center justify-center w-full h-full [&>svg]:max-h-[calc(100vh-13rem)] [&>svg]:w-auto [&>svg]:h-auto"
                  style={{ transform: `scale(${zoom})` }}
                  dangerouslySetInnerHTML={{
                    __html: container.outputs.artwork.files.artwork_svg,
                  }}
                />
              ) : (
                <p className="text-sm text-zinc-400">
                  Run the pipeline to generate the 2D Print Artwork.
                </p>
              )}
            </div>
          )}

          {activeTab === "mockup" && (
            <Box3DPreview
              container={container}
              maxPx={290}
              heightClass="h-[520px]"
              darkMode={darkMode}
            />
          )}

          {activeTab === "report" && (
            <div className="mx-auto max-w-4xl flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#444746]">
                  Generated from Master Container v{container.inputs.structure.version}
                </span>
                <button
                  type="button"
                  onClick={copyReport}
                  className="flex items-center gap-1.5 rounded-full bg-[#f2f0f0] px-3.5 py-1.5 text-xs font-medium text-[#1f1f1f] hover:bg-[#e5e3e3]"
                >
                  <Copy size={14} />
                  <span>{copiedReport ? "Copied" : "Copy Report"}</span>
                </button>
              </div>

              {allWarnings.length > 0 && (
                <div className="rounded-[20px] border border-amber-300 bg-amber-50 p-4">
                  <div className="text-xs font-semibold text-amber-900 mb-1.5">
                    Logged Warnings ({allWarnings.length})
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-amber-800">
                    {allWarnings.map((w, i) => (
                      <li key={i}>
                        [{w.agent}] {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <pre className="whitespace-pre-wrap rounded-[28px] border border-[#e5e3e3] bg-[#ffffff] p-6 text-sm text-[#1f1f1f] leading-relaxed font-sans">
                {container.outputs.report.files.report_md ??
                  "Run the pipeline to generate the Specification Report."}
              </pre>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
