"use client";

/**
 * EditorSidebar.js — the whole chart editor sidebar, shared by both editor
 * shells: the Advanced mode switch, any messages, the chart type, and the Data,
 * Style, and Text tabs.
 *
 * On a desktop only the groups under the tabs scroll; everything above them
 * stays in place. On a narrow screen the sidebar takes its natural height.
 *
 * `ModuleSidebar` and the wizard's `EditStep` both mount this; they differ only
 * in the capability set they wrap it in (`EditorCapabilitiesProvider`) and the
 * props below. Presets, saved views, and the activity log are at the end of the
 * Data tab, and show only when their capability is true AND Advanced Mode is on:
 * a capability says a block may exist at all (a fact about the surface);
 * Advanced Mode says this reader wants to see it right now.
 *
 * Props:
 *   toggleId {string}        — id of the Advanced mode switch, unique per surface
 *   note     {ReactNode}     — a short message above the chart types
 *   only     {Array<string>} — restrict the registry to these group values
 *   exclude  {Array<string>} — drop these group values
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - lib/visualization/sidebarSections.js (the tabs and groups)
 *   - components/chart-builder/editorCapabilities.js (what this surface supports)
 *   - components/chart-builder/advancedMode.js (whether the reader wants it now)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" pattern: tabs over setting groups
 */

import React, { useState } from "react";

import { FooterActions } from "@/components/chart-builder/ChartSidebar";
import { ExportConfigButton } from "@/components/chart-builder/ConfigActions";
import EditorActivityLog from "@/components/chart-builder/EditorActivityLog";
import ValidationNotice from "@/components/chart-builder/ValidationNotice";
import {
  AdvancedModeBoundary,
  AdvancedModeToggle,
  useAdvancedMode,
} from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import { useEditorCapabilities } from "@/components/chart-builder/editorCapabilities";
import PresetSection from "@/components/chart-builder/sections/PresetSection";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/components/ui/utils";
import { SIDEBAR_TABS, visibleSectionsFor } from "@/lib/visualization/sidebarSections";

const TAB_CLASS = cn(
  "h-9 flex-1 cursor-pointer rounded-none border-0 border-b-2 border-transparent px-1 pt-1.5 pb-1 text-sm font-normal text-muted-foreground hover:text-foreground",
  "data-[state=active]:border-ppic-brand data-[state=active]:bg-transparent data-[state=active]:font-bold data-[state=active]:text-foreground",
);

const SCROLL_CLASS = cn(
  "min-h-0 flex-1",
  // Radix sizes this inner wrapper to its widest line, which would stop long
  // names from truncating.
  "[&>[data-slot=scroll-area-viewport]>div]:block!",
  "[&_[data-slot=scroll-area-scrollbar]]:w-2 [&_[data-slot=scroll-area-scrollbar]]:border-0 [&_[data-slot=scroll-area-scrollbar]]:p-0.5",
  "[&_[data-slot=scroll-area-thumb]]:bg-switch-background",
);

export default function EditorSidebar({ toggleId = "advanced-mode", ...props }) {
  return (
    <AdvancedModeBoundary>
      <SidebarBody toggleId={toggleId} {...props} />
    </AdvancedModeBoundary>
  );
}

// ── Tightly coupled sub-components ───────────────────────────────────

/** Split out only so the Advanced Mode provider can wrap it. */
function SidebarBody({ toggleId, note, only, exclude }) {
  const { config, schema } = useChartConfig();
  const { advanced } = useAdvancedMode();
  const [tab, setTab] = useState(SIDEBAR_TABS[0].value);
  const sections = visibleSectionsFor(config, schema, { only, exclude, advanced });
  const sectionsOn = (name) => sections.filter((section) => section.tab === name);

  return (
    <div className="flex min-w-0 flex-col lg:h-full lg:min-h-0">
      <AdvancedModeToggle id={toggleId} className="px-4 pt-3" />
      <div className="grid shrink-0 gap-2 overflow-y-auto px-4 pt-2 empty:hidden lg:max-h-48">
        <ValidationNotice />
        {note}
      </div>
      {sectionsOn("top").map(({ value, Component }) => (
        <Component key={value} />
      ))}
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-0 lg:min-h-0 lg:flex-1">
        <TabsList
          aria-label="Chart settings"
          className="h-auto w-full shrink-0 rounded-none border-b bg-transparent px-4 py-0"
        >
          {SIDEBAR_TABS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value} className={cn(TAB_CLASS, "-mb-px")}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {SIDEBAR_TABS.map(({ value, emptyText }) => {
          const groups = sectionsOn(value);
          return (
            // Every tab stays mounted, so a draft or a closed group is as the
            // reader left it when they come back.
            <TabsContent
              key={value}
              value={value}
              forceMount
              className="min-w-0 data-[state=inactive]:hidden lg:flex lg:min-h-0 lg:flex-col"
            >
              <ScrollArea type="auto" className={SCROLL_CLASS}>
                {groups.map(({ value: group, Component }) => (
                  <Component key={group} />
                ))}
                {!groups.length && emptyText ? (
                  <p className="m-0 px-4 py-4 text-sm leading-5 text-muted-foreground">
                    {emptyText}
                  </p>
                ) : null}
                {value === "data" ? <EditorTools /> : null}
              </ScrollArea>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

/** The capability-gated tools at the end of the Data tab. */
function EditorTools() {
  const { advanced } = useAdvancedMode();
  const capabilities = useEditorCapabilities();
  // A capability is a rule, not a tier: it must be true even before Advanced
  // Mode is considered, and Advanced Mode alone (with the capability absent)
  // must never be enough either.
  const shows = (capability) => capabilities[capability] && advanced;

  return (
    <>
      {shows("presets") ? (
        <SettingGroup label="Presets">
          <PresetSection />
        </SettingGroup>
      ) : null}
      {shows("savedViews") ? (
        <SettingGroup label="Saved views">
          <FooterActions />
          <ExportConfigButton />
        </SettingGroup>
      ) : null}
      {shows("activityLog") ? (
        <div className="px-4 py-3">
          <EditorActivityLog />
        </div>
      ) : null}
    </>
  );
}
