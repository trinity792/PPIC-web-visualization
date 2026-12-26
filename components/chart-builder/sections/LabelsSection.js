"use client";

/**
 * LabelsSection.js — the Text tab's Title and subtitle and Source and notes
 * groups.
 *
 * A blank title keeps the one the chart builds from its data, shown as the
 * placeholder, so it keeps up when the data changes; a typed one stays as typed.
 * Axis labels are in the Style tab's axis groups, and the key is under Legend.
 *
 * Exports (no props):
 *   default        — Title and subtitle
 *   SourceSection  — Source and notes, the gray box under the chart
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - lib/visualization/deriveLabels.js (the placeholder text)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the toggle row, text
 *     input, and number field patterns
 */

import React from "react";

import { INPUT_CLASS, ToggleField } from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import { TextSizeInput } from "@/components/chart-builder/sections/TypographySection";
import { useStyleSettings } from "@/components/chart-builder/sections/useStyleSettings";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/components/ui/utils";
import { deriveLabels } from "@/lib/visualization/deriveLabels";
import { showsSourceBox } from "@/lib/visualization/models/sharedSettings";

// Label key, its name, its show switch's key, its text size's key.
const TITLE_FIELDS = [
  ["title", "Title", "showTitle", "titleFontSize"],
  ["subtitle", "Subtitle", "showSubtitle", "subtitleFontSize"],
];

export default function LabelsSection() {
  const { config, schema, chartType, appearance, setAppearance, setLabel } = useStyleSettings();
  const automatic = deriveLabels(config, schema);

  return (
    <SettingGroup
      label="Title and subtitle"
      summary={appearance.showTitle === false ? "No title" : config.labels?.title || automatic.title}
    >
      {TITLE_FIELDS.map(([key, name, showKey, sizeKey]) => {
        const shown = appearance[showKey] !== false;
        return (
          <React.Fragment key={key}>
            <ToggleField
              id={`label-${key}-visible`}
              label={name}
              ariaLabel={`Show ${name.toLowerCase()}`}
              checked={shown}
              onChange={(on) => setAppearance(showKey, on)}
            />
            {shown ? (
              <div className="flex items-center gap-2">
                <Input
                  id={`label-${key}`}
                  aria-label={name}
                  value={config.labels?.[key] || ""}
                  placeholder={automatic[key] || name}
                  onChange={(event) => setLabel(key, event.target.value)}
                  className={cn(INPUT_CLASS, "flex-1")}
                />
                {/* The data table's text has no size settings. */}
                {chartType === "dataTable" ? null : (
                  <TextSizeInput settingKey={sizeKey} ariaLabel={`${name} size`} />
                )}
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
    </SettingGroup>
  );
}

export function SourceSection() {
  const { config, appearance, setAppearance, setLabel } = useStyleSettings();
  const shown = showsSourceBox(appearance);

  return (
    <SettingGroup label="Source and notes" summary={shown ? "On" : "Off"}>
      <ToggleField
        id="appearance-show-source"
        label="Show source and notes"
        checked={shown}
        onChange={(on) => setAppearance("showSource", on)}
      />
      {shown ? (
        <Textarea
          id="appearance-footnote"
          aria-label="Notes"
          value={config.labels?.footnote || ""}
          placeholder="Optional source note shown beneath the chart"
          onChange={(event) => setLabel("footnote", event.target.value)}
          className={cn(INPUT_CLASS, "h-auto min-h-16 py-2")}
        />
      ) : null}
    </SettingGroup>
  );
}
