"use client";

/**
 * EditStep.js — the standalone Visualization Tool's "Edit" step.
 *
 * Mounts the same `EditorSidebar` (`sections/EditorSidebar.js`) as the module
 * workbench, so a control added for one surface appears on the other. Presets,
 * saved views, and the activity log are its capability blocks, shown in Advanced
 * Mode.
 *
 * What still sets this shell apart from the module workbench:
 *   - its own capability set (`STANDALONE_CAPABILITIES`) — presets, saved
 *     views, trace layers, and the activity log are standalone-tool-only,
 *     with no module-workbench equivalent (see `ModuleSidebar`'s doc comment
 *     for why per capability); multi-chart applies to both.
 *   - a View Chart / Edit Data toggle below the preview (EditPreview.js), so a
 *     misread table is fixed beside its chart.
 *   - a one-line note above the chart types saying why the tool chose the chart a
 *     pasted table opened on; it is derived
 *     by ranking the table again, so nothing about it is saved, and it goes
 *     away once the reader picks another chart type.
 *
 * Advanced Mode is one boolean, scoped to this step so the switch and
 * everything it gates stay together.
 *
 * Props:
 *   (none — reads useChartConfig())
 *
 * Data sources:
 *   - components/chart-builder/sections/EditorSidebar.js (the shared sidebar)
 */

import React, { useMemo } from "react";

import { AdvancedModeProvider } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { inlineTableOf } from "@/lib/visualization/inlineQuestion";
import { profileTable, rankInlineCharts } from "@/lib/visualization/inlineProfile";
import {
  EditorCapabilitiesProvider,
  STANDALONE_CAPABILITIES,
} from "@/components/chart-builder/editorCapabilities";
import EditorSidebar from "@/components/chart-builder/sections/EditorSidebar";

import EditPreview from "@/components/chart-builder/wizard/EditPreview";
import { EditDataProvider, useEditData } from "@/components/chart-builder/wizard/EditDataContext";
import { Button } from "@/components/ui/button";
import StepShell from "@/components/chart-builder/wizard/StepShell";

export default function EditStep() {
  return (
    <EditorCapabilitiesProvider capabilities={STANDALONE_CAPABILITIES}>
      <AdvancedModeProvider>
        {/* View Chart / Edit Data, and the "Fix in data" links that open it. */}
        <EditDataProvider>
          <EditStepBody />
        </EditDataProvider>
      </AdvancedModeProvider>
    </EditorCapabilitiesProvider>
  );
}

// ── Tightly coupled sub-components ───────────────────────────────────

/**
 * Why a pasted table opened on its chart: the top-ranked candidate's reason,
 * shown while that is still the chart drawn.
 */
function ChartChoiceNote({ config }) {
  const table = config.question?.dataset?.kind === "inline" ? inlineTableOf(config) : null;
  const top = useMemo(() => (table ? rankInlineCharts(profileTable(table))[0] : null), [table]);
  const edit = useEditData();
  if (!top || top.chartType !== config.presentation?.chartType) return null;
  return (
    <p className="m-0 text-xs leading-snug text-muted-foreground">
      {top.reason}
      {edit ? (
        <>
          {" "}
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => edit.openData()}
          >
            Not right? Edit data
          </Button>
        </>
      ) : null}
    </p>
  );
}

/** The step's own content, split out only so the providers can wrap it. */
function EditStepBody() {
  const { config } = useChartConfig();

  // Import lives on the Import step, where a config arrives alongside the data;
  // exporting one is with the saved-view tools in the sidebar's Data tab.
  return (
    <StepShell flush preview={<EditPreview />}>
      <EditorSidebar toggleId="standalone-advanced-mode" note={<ChartChoiceNote config={config} />} />
    </StepShell>
  );
}
