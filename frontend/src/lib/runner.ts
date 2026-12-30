import {
  AgentError,
  MasterContainer,
} from "@/types/master-container";
import { runPreflight } from "./preflight";

export type AgentRunnerStep = (
  container: MasterContainer
) => Promise<MasterContainer> | MasterContainer;

export interface PipelineHandlers {
  runDieline?: AgentRunnerStep;
  runArtwork?: AgentRunnerStep;
  runMockup?: AgentRunnerStep;
  runReport?: AgentRunnerStep;
}

function isStale(
  builtFrom: Record<string, number>,
  requiredVersions: Record<string, number>
): boolean {
  for (const [key, version] of Object.entries(requiredVersions)) {
    if ((builtFrom[key] ?? 0) < version) {
      return true;
    }
  }
  return false;
}

function appendLog(
  container: MasterContainer,
  actor: string,
  action: string
): MasterContainer {
  return {
    ...container,
    run: {
      ...container.run,
      log: [
        ...container.run.log,
        { timestamp: new Date().toISOString(), actor, action },
      ],
    },
  };
}

/**
 * Deterministic pipeline runner (plain code, no LLM).
 * Checks preflight, then runs only stale downstream agents in order.
 */
export async function runPipeline(
  initial: MasterContainer,
  handlers: PipelineHandlers = {}
): Promise<MasterContainer> {
  let current = appendLog(initial, "runner", "Starting preflight check");

  const preflight = runPreflight(current);
  if (!preflight.ok) {
    return {
      ...current,
      meta: { ...current.meta, status: "failed" },
      run: {
        ...current.run,
        current_step: "preflight",
        errors: preflight.errors,
        log: [
          ...current.run.log,
          {
            timestamp: new Date().toISOString(),
            actor: "preflight",
            action: `Blocked with ${preflight.errors.length} error(s)`,
          },
        ],
      },
    };
  }

  current = {
    ...current,
    meta: { ...current.meta, status: "running" },
    run: { ...current.run, errors: [] },
  };

  const { inputs } = current;

  const steps: Array<{
    name: string;
    shouldRun: (c: MasterContainer) => boolean;
    handler?: AgentRunnerStep;
  }> = [
    {
      name: "dieline",
      shouldRun: (c) =>
        c.outputs.dieline.status !== "done" ||
        isStale(c.outputs.dieline.built_from, {
          product: inputs.product.version,
          structure: inputs.structure.version,
        }),
      handler: handlers.runDieline,
    },
    {
      name: "artwork",
      shouldRun: (c) =>
        c.outputs.artwork.status !== "done" ||
        isStale(c.outputs.artwork.built_from, {
          dieline_product: inputs.product.version,
          dieline_structure: inputs.structure.version,
          brand: inputs.brand.version,
          content: inputs.content.version,
          style: inputs.style.version,
          print_finish: inputs.print_finish.version,
        }),
      handler: handlers.runArtwork,
    },
    {
      name: "mockup",
      shouldRun: (c) =>
        c.outputs.mockup.status !== "done" ||
        isStale(c.outputs.mockup.built_from, {
          dieline_structure: inputs.structure.version,
          artwork_brand: inputs.brand.version,
          artwork_content: inputs.content.version,
          artwork_style: inputs.style.version,
          print_finish: inputs.print_finish.version,
          presentation: inputs.presentation.version,
        }),
      handler: handlers.runMockup,
    },
    {
      name: "report",
      shouldRun: (c) =>
        c.outputs.report.status !== "done" ||
        isStale(c.outputs.report.built_from, {
          product: inputs.product.version,
          structure: inputs.structure.version,
          brand: inputs.brand.version,
          content: inputs.content.version,
          style: inputs.style.version,
          print_finish: inputs.print_finish.version,
          presentation: inputs.presentation.version,
        }),
      handler: handlers.runReport,
    },
  ];

  for (const step of steps) {
    if (!step.shouldRun(current) || !step.handler) {
      continue;
    }

    current = appendLog(current, "runner", `Running ${step.name}`);
    current = {
      ...current,
      run: { ...current.run, current_step: step.name },
    };

    try {
      current = await step.handler(current);
      if (current.run.errors.length > 0) {
        return {
          ...current,
          meta: { ...current.meta, status: "failed" },
        };
      }
    } catch (err) {
      const agentError: AgentError = {
        agent: step.name as AgentError["agent"],
        field: step.name,
        message: err instanceof Error ? err.message : "Unknown agent error",
      };
      return {
        ...current,
        meta: { ...current.meta, status: "failed" },
        run: {
          ...current.run,
          errors: [...current.run.errors, agentError],
        },
      };
    }
  }

  return appendLog(
    {
      ...current,
      meta: { ...current.meta, status: "done" },
      run: { ...current.run, current_step: null },
    },
    "runner",
    "Pipeline completed"
  );
}
