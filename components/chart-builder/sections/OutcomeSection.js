"use client";

/**
 * OutcomeSection.js — the Data tab's Measure group: which variable is plotted,
 * and how its values are expressed.
 *
 * A pasted table gets one dropdown per role its chart type declares, so a forest
 * plot asks for a study and its confidence bounds and a line asks for its x
 * column and values. A module gets its outcome (and, for a scatter or bubble,
 * the measures on the other axes). Both then get the transformation.
 *
 * Whether pasted column names are periods, the benchmark, and how a measure
 * combines across places show in Advanced Mode only.
 *
 * An older view keeps its own path here: it asks for each role the chart type
 * does not already imply, and names the group that owns the ones it does
 * (`impliedRoleHint`).
 *
 * Geographic level is deliberately absent: it belongs to GeographySection, which
 * also owns the place selection it drives.
 *
 * Props:
 *   None.
 *
 * Data sources:
 *   - Chart configuration and module schema from ChartConfigProvider
 *   - The module schema's `measureGroups` (headings in the outcome menu)
 *   - lib/visualization/inlineMapping.js for bring-your-own-data columns
 *   - lib/visualization/impliedRoles.js for what the chart type infers
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" setting group with the select, toggle row,
 *     and draggable list-row patterns
 */

import { outcomeFor, readOutcomes } from "@/lib/visualization/questionSpec";
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";

import { ChevronDown, GripVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/components/ui/utils";

import { useAdvancedMode } from "@/components/chart-builder/advancedMode";
import { useChartConfig } from "@/components/chart-builder/chartConfigStore";
import {
  FieldNote,
  FieldRow,
  INPUT_CLASS,
  MENU_CLASS,
  SelectField,
  ToggleField,
  TRIGGER_CLASS,
} from "@/components/chart-builder/sections/controls";
import { SettingGroup } from "@/components/chart-builder/sections/primitives";
import TransformSection from "@/components/chart-builder/sections/TransformSection";
import { tabValues } from "@/lib/tabular/toSeries";
import {
  CATALOG_ROLE_FOR_BINDING,
  getChartType,
} from "@/lib/visualization/chartRegistry";
import {
  FIELD_KINDS,
  isMeasure,
  supportsRole,
} from "@/lib/visualization/fieldTypes";
import { deriveLabels } from "@/lib/visualization/deriveLabels";
import { impliedBindings, impliedRoleHint } from "@/lib/visualization/impliedRoles";
import { bindableFields, bindingColumns, inlineFields } from "@/lib/visualization/inlineMapping";
import { parseDateToken } from "@/lib/tabular/columnTypes";
import { roleLabel } from "@/lib/visualization/roleLabels";
import { calculationOptionsFor, getCalculation } from "@/lib/data/visualization/calculationRegistry";

const NONE = "__none__";

/**
 * "Map your columns" for a pasted table on the v3 path: one select per role
 * the chart type declares, offering only the columns of an accepted kind. The
 * outcome is not a separate choice here - it is whichever column the chart's
 * measure role points at, so this grid is the whole encoding question.
 */
function InlineRoles({ config, dispatch, advanced }) {
  const chartType = config.presentation?.chartType;
  const chart = getChartType(chartType);
  const table = config.question?.dataset?.inline;
  const bindings = config.question?.dataset?.bindings || {};
  if (!chart || !table) return null;
  const fields = inlineFields(table);
  const roles = [...chart.requiredRoles, ...chart.optionalRoles].filter(
    (role) => !(chart.hiddenRoles || []).includes(role),
  );
  return (
    <>
      {roles.map((role) => {
        if (role === chart.multiValueRole) {
          return (
            <ValueColumnSelect
              key={role}
              role={role}
              chartType={chartType}
              fields={fields}
              accepted={chart.roleConstraints[role] || []}
              bindings={bindings}
              dispatch={dispatch}
              advanced={advanced}
            />
          );
        }
        // Years across the top replace the x column on a line chart.
        if (role === "x" && chartType === "line" && bindings.valuesArePeriods) return null;
        const accepted = chart.roleConstraints[role] || [];
        const required = chart.requiredRoles.includes(role);
        const options = Object.entries(fields).filter(
          ([, field]) => !accepted.length || accepted.includes(field.kind),
        );
        return (
          <SelectField
            key={role}
            id={`v3-role-${role}`}
            label={roleLabel(role, chartType)}
            value={bindings[role] || (required ? undefined : NONE)}
            placeholder="Choose a column"
            options={[
              ...(required ? [] : [{ value: NONE, label: "None" }]),
              ...options.map(([name]) => ({ value: name, label: name })),
            ]}
            onChange={(value) =>
              dispatch({ type: "SET_BINDING", role, column: value === NONE ? null : value })
            }
          />
        );
      })}
    </>
  );
}

/**
 * A value-list role: a dropdown with one checked item per number column, in
 * table order, each checked column drawn as its own series. It stays open
 * while choosing multiple outcomes, keeping the sidebar compact.
 * On a line chart whose checked columns are all named like periods, a switch
 * reads them as the time axis instead (years across the top).
 */
function ValueColumnSelect({ role, chartType, fields, accepted, bindings, dispatch, advanced }) {
  const options = Object.entries(fields)
    .filter(([, field]) => !accepted.length || accepted.includes(field.kind))
    .map(([name]) => name);
  const binding = bindings[role];
  const chosen = useMemo(() => bindingColumns(binding), [binding]);
  // Summarize alphabetically without changing the chart's series order.
  const sortedChosen = useMemo(() => [...chosen].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })), [chosen]);
  const summaryRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(sortedChosen.length);
  const hiddenCount = Math.max(0, sortedChosen.length - visibleCount);

  useLayoutEffect(() => {
    const element = summaryRef.current;
    let disposed = false;
    let context;
    function fitSummary() {
      if (disposed || !element) return;
      const available = element.clientWidth;
      let count = sortedChosen.length;
      if (available > 0 && count > 1) {
        context ||= document.createElement("canvas").getContext("2d");
        if (context) {
          const style = getComputedStyle(element);
          context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const spacing = Number.parseFloat(style.letterSpacing) || 0;
          while (count > 1) {
            const remaining = sortedChosen.length - count;
            const text = sortedChosen.slice(0, count).join(", ") + (remaining ? `, +${remaining}` : "");
            if (context.measureText(text).width + Math.max(0, text.length - 1) * spacing <= available) break;
            count -= 1;
          }
        }
      }
      setVisibleCount(count);
    }
    fitSummary();
    const observer = new ResizeObserver(fitSummary);
    observer.observe(element);
    // A web font can change text widths without changing the button's width.
    document.fonts?.ready.then(fitSummary);
    return () => { disposed = true; observer.disconnect(); };
  }, [sortedChosen]);
  const setColumns = (columns) =>
    dispatch({ type: "SET_BINDING", role, columns: options.filter((name) => columns.includes(name)) });
  const periodHeaders = chosen.length > 1 && chosen.every((name) => parseDateToken(name));
  const label = roleLabel(role, chartType);
  const id = `v3-role-${role}`;

  return (
    <>
      <FieldRow label={label} htmlFor={id}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-label={label}
            className={TRIGGER_CLASS}
          >
            <span ref={summaryRef} className="flex min-w-0 flex-1 text-left" title={sortedChosen.join(", ") || undefined}>
              <span className="truncate">
                {sortedChosen.length ? sortedChosen.slice(0, visibleCount).join(", ") : "Choose columns"}
              </span>
              {hiddenCount > 0 ? <span className="shrink-0">, +{hiddenCount}</span> : null}
            </span>
            <ChevronDown aria-hidden="true" className="size-4 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" aria-label={label} className={cn(MENU_CLASS, "w-(--radix-dropdown-menu-trigger-width)")}>
          <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setColumns(options); }}>
            Select all
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {options.map((name) => (
            <DropdownMenuCheckboxItem
              key={name}
              checked={chosen.includes(name)}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(checked) =>
                setColumns(checked ? [...chosen, name] : chosen.filter((column) => column !== name))
              }
              className="whitespace-normal break-words"
            >
              {name}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      </FieldRow>
      {advanced && chartType === "line" && (periodHeaders || bindings.valuesArePeriods) ? (
        <ToggleField
          id="v3-values-are-periods"
          label="Columns are periods"
          checked={Boolean(bindings.valuesArePeriods)}
          onChange={(value) => dispatch({ type: "SET_BINDING", role: "valuesArePeriods", value })}
        />
      ) : null}
    </>
  );
}

/**
 * The outcome menu's headings, from the module's `measureGroups`. Measures no
 * group names follow under "Other"; a module without groups gets one plain list.
 */
function measureMenu(measures, groups) {
  const option = ([id, field]) => ({ value: id, label: field.label || id });
  if (!groups?.length) return [{ label: null, options: measures.map(option) }];
  const byId = new Map(measures);
  const named = new Set(groups.flatMap(({ measures: ids }) => ids));
  return [
    ...groups.map(({ label, measures: ids }) => ({
      label,
      options: ids.filter((id) => byId.has(id)).map((id) => option([id, byId.get(id)])),
    })),
    { label: "Other", options: measures.filter(([id]) => !named.has(id)).map(option) },
  ].filter(({ options }) => options.length);
}

function V3Outcome({ config, dispatch, schema, advanced, editorModel }) {
  const inline = config.question?.dataset?.kind === "inline";
  const measureId = outcomeFor(config.question)?.measureId;
  const measure =
    schema.fields?.[measureId] ||
    (inline && measureId ? { unit: outcomeFor(config.question)?.unit || "number" } : {});
  const calculation = config.question?.calculation || { id: "actual", params: {} };
  const modelCalculations = editorModel?.calculations || config.editorModel?.calculations || [];
  let calculations = calculationOptionsFor({ id: measureId, ...measure });
  if (modelCalculations.length) {
    calculations = calculations.filter((id) => modelCalculations.includes(id));
  }
  calculations = calculations.filter(
    (id) => !["sum", "weightedMean", "averageSelectedYears"].includes(id),
  );
  if (!advanced) {
    calculations = calculations.filter((id) => !["benchmarkDifference", "ranking"].includes(id));
  }
  const measures = Object.entries(schema.fields || {}).filter(([, field]) => isMeasure(field));
  const extras = getChartType(config.presentation?.chartType)?.additionalOutcomeRoles || [];
  const outcomes = readOutcomes(config.question);
  const outcomeRoles = [{ role: "y", label: extras.length ? "Vertical axis" : "Outcome" }, ...extras];
  calculations = calculations.filter((id) => outcomes.every((entry) => calculationOptionsFor({ id: entry.measureId, ...(schema.fields?.[entry.measureId] || entry) }).includes(id)));
  const benchmarkAllowed =
    advanced &&
    (editorModel?.calculations || config.editorModel?.calculations || calculations).includes(
      "benchmarkDifference",
    );
  const baseYears =
    editorModel?.time?.availablePeriods ||
    config.editorModel?.time?.availablePeriods ||
    schema.time?.availablePeriods ||
    [];
  const defaultBaseYear =
    calculation.params?.baseYear ??
    config.question?.time?.startYear ??
    baseYears[0];

  function selectCalculation(id) {
    dispatch({
      type: "SET_CALCULATION",
      calculation: {
        id,
        params:
          id === "indexed" && defaultBaseYear != null
            ? { baseYear: defaultBaseYear }
            : {},
      },
    });
  }

  return (
    <SettingGroup
      label="Measure"
      summary={
        inline
          ? deriveLabels(config, schema).title
          : outcomes
              .map((entry) => schema.fields?.[entry.measureId]?.label || entry.measureId)
              .filter(Boolean)
              .join(", ")
      }
    >
      {inline ? (
        <InlineRoles config={config} dispatch={dispatch} advanced={advanced} />
      ) : (
        outcomeRoles.map(({ role, label }) => (
          <SelectField
            key={role}
            id={`v3-outcome-${role}`}
            label={label}
            value={outcomeFor(config.question, role)?.measureId || ""}
            placeholder="Select a measure"
            groups={measureMenu(
              measures.filter(([id]) => !outcomes.some((entry) => entry.role !== role && entry.measureId === id)),
              schema.measureGroups,
            )}
            onChange={(value) =>
              dispatch({ type: "SET_OUTCOME", ...(role !== "y" ? { role } : {}), outcome: { measureId: value } })
            }
          />
        ))
      )}
      {inline && !measureId ? null : (
        <SelectField
          id="v3-calculation"
          label="Transformation"
          value={calculation.id}
          options={calculations.map((id) => ({ value: id, label: getCalculation(id)?.label || id }))}
          onChange={selectCalculation}
        />
      )}
      {calculation.id === "indexed" && baseYears.length ? (
        <SelectField
          id="v3-base-year"
          label="Base year"
          value={defaultBaseYear != null ? String(defaultBaseYear) : ""}
          placeholder="Choose a year"
          options={baseYears.map((year) => ({ value: String(year), label: String(year) }))}
          onChange={(value) => {
            const baseYear = baseYears.find((period) => String(period) === value) ?? value;
            dispatch({
              type: "SET_CALCULATION",
              calculation: {
                ...calculation,
                params: { ...(calculation.params || {}), baseYear },
              },
            });
          }}
        />
      ) : null}
      {benchmarkAllowed ? (
        <FieldRow label="Benchmark" htmlFor="v3-benchmark">
          <Input id="v3-benchmark" className={INPUT_CLASS} />
        </FieldRow>
      ) : null}
      {advanced && measure.aggregation && measure.aggregation !== "notAllowed" ? (
        // How the measure combines across places and periods, said as a
        // sentence rather than a bare "Sum".
        <FieldNote>
          {measure.aggregation === "weightedMean"
            ? `Combined values are a weighted mean${measure.weightField ? `, weighted by ${measure.weightField.toLowerCase()}` : ""}.`
            : "Combined values are added together."}
        </FieldNote>
      ) : null}
    </SettingGroup>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────

/**
 * Fields the encoding dropdowns bind to: a module's curated catalog, or — for
 * the standalone bring-your-own-data tool — the pasted/uploaded table's columns
 * (schema.inlineOnly). Modules keep their own catalog even in "Your data" mode.
 */
export { bindableFields };

// Re-exported so existing importers (ValidationNotice, PreviewPane) keep working.
export { roleLabel };

/**
 * The roles this chart type binds, in the order the section renders them.
 *
 * Read from the chart-type descriptor only, never from the active preset: a
 * preset's encoding list describes the chart it was written for, and honouring
 * it after a chart-type switch is what hid roles before.
 *
 * Group is appended for chart types that do not declare it, because the sidebar
 * offers grouping everywhere even where the descriptor treats it as
 * a chart-specific extra.
 *
 * A role the chart type implies AND the schema resolves is dropped from the
 * dropdown grid entirely — it renders as a hint sentence instead (see the
 * section body). A role the chart type implies but the schema cannot resolve
 * (byod: no temporal field, no geography field) stays a real dropdown, per
 * impliedRoles.js's "omit rather than guess" contract. A descriptor can also
 * place its Color binding in Appearance; this changes only where the control is
 * rendered, not the binding stored in config.
 */
function rolesFor(config, schema, { advanced = false } = {}) {
  const chart = getChartType(config.chartType);
  if (!chart) return [];
  const declared = [...chart.requiredRoles, ...chart.optionalRoles].filter(
    (role) => !(chart.hiddenRoles || []).includes(role),
  );
  const withGroup = declared.includes("group") ? declared : [...declared, "group"];
  const implied = impliedBindings(config.chartType, schema);
  return withGroup.filter(
    (role) =>
      !implied[role] &&
      !(role === "color" && chart.colorBindingSection === "appearance") &&
      // Only the pasted-data path reads a Series binding (toSeries.js,
      // exportTable.js). It has no effect on a module, so it is behind
      // Advanced Mode there.
      (role !== "series" || advanced),
  );
}

/** Accepted field kinds for a role, defaulting Group to any dimension. */
function acceptedKinds(chart, role) {
  return chart.roleConstraints[role] || (role === "group" ? [FIELD_KINDS.DIMENSION] : []);
}

// ── Section ──────────────────────────────────────────────────────────

export default function OutcomeSection() {
  const { config, dispatch, schema, editorModel } = useChartConfig();
  const { advanced } = useAdvancedMode();
  if (config.version === 3) {
    return (
      <V3Outcome
        config={config}
        dispatch={dispatch}
        schema={schema}
        advanced={advanced}
        editorModel={editorModel}
      />
    );
  }
  const chart = getChartType(config.chartType);
  // Outcome can also be mounted solely to host inherited transform or
  // stratification controls (notably on a data table). In that case, do not
  // manufacture encoding and tab controls the chart type never declared.
  const hasEncodingControls = Boolean(chart?.sidebarSections?.includes("encodings"));
  const roles = hasEncodingControls ? rolesFor(config, schema, { advanced }) : [];
  const implied = hasEncodingControls
    ? impliedBindings(config.chartType, schema)
    : {};
  // A diverging bar is `appearance.diverging` on a plain `bar`,
  // not a separate chart type.
  const diverging = Boolean(config.appearance?.diverging);

  // Inline (byod) fields carry no measure catalog, so only the kind filter
  // applies; module fields also honor the per-field catalog-role restriction.
  const catalog = bindableFields(schema, config);
  const inline = catalog !== schema.fields;

  return (
    <SettingGroup label="Measure" summary={deriveLabels(config, schema).title}>
      {hasEncodingControls ? (
        <div className="grid grid-cols-2 gap-3">
          {roles.map((role) => {
            const accepted = acceptedKinds(chart, role);
            const catalogRole = CATALOG_ROLE_FOR_BINDING[role];
            const fields = Object.entries(catalog)
              .filter(([name, field]) => {
                if (!accepted.includes(field.kind)) return false;
                if (inline) return true;
                if (
                  role === "group" &&
                  (field.cardinality === "high" || name === "Source")
                ) {
                  return false;
                }
                // Outside Advanced Mode, a measure must list this
                // role among its catalog `chartRoles` — the curation decision
                // made per module in the schema files. In Advanced Mode this
                // becomes an escape hatch rather than a wall: every field of
                // the accepted kind is offered, and `ROLE_NOT_IN_CATALOG`
                // (validation.js) tells the reader why the curation existed.
                return (
                  !isMeasure(field) ||
                  !catalogRole ||
                  supportsRole(field, catalogRole) ||
                  advanced
                );
              })
              .sort(([, a], [, b]) =>
                role === "group"
                  ? Number(Boolean(b.isGroup)) - Number(Boolean(a.isGroup))
                  : 0,
              );
            const required = chart.requiredRoles.includes(role);

            return (
              <div className="grid gap-2" key={role}>
                <Label htmlFor={`binding-${role}`}>
                  {roleLabel(role, config.chartType)}
                  {required ? <span className="text-destructive">*</span> : null}
                </Label>
                <Select
                  value={config.bindings[role] || NONE}
                  onValueChange={(field) =>
                    dispatch({
                      type: "SET_BINDING",
                      role,
                      field: field === NONE ? null : field,
                    })
                  }
                >
                  <SelectTrigger id={`binding-${role}`}>
                    <SelectValue placeholder="Not set" />
                  </SelectTrigger>
                  <SelectContent>
                    {!required ? (
                      <SelectItem value={NONE}>Not set</SelectItem>
                    ) : null}
                    {fields.map(([name, field]) => (
                      <SelectItem key={name} value={name}>
                        {field.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Implied roles render as a sentence, not a disabled control: a disabled
          Select invites a click and then explains nothing, where a sentence
          naming the section that owns the setting is what a reader can act on. */}
      {Object.keys(implied).map((role) => (
        <p key={role} className="text-sm text-muted-foreground">
          {impliedRoleHint(role, config, schema)}
        </p>
      ))}

      {/* Orientation is the one degree of freedom Settings Reframing keeps as an
          explicit control: a bar/diverging-bar chart still lets the reader pick
          vertical vs. horizontal, because unlike category it is not implied by
          anything already chosen elsewhere. Plain `bar` defaults vertical and a
          diverging one defaults horizontal, so turning Diverging on below must
          NOT flip this control to match — the reader owns
          orientation directly, and silently moving a control they can see is
          precisely the auto-binding behaviour the workbench withdrew. A reader
          who wants a horizontal diverging bar sets orientation themselves, and
          the diverging presets keep supplying orientation: "horizontal" for
          the case where nobody wants to. */}
      {config.chartType === "bar" ? (
        <div className="grid gap-2">
          <Label htmlFor="appearance-orientation">Orientation</Label>
          <Select
            value={config.appearance?.orientation || (diverging ? "horizontal" : "vertical")}
            onValueChange={(value) =>
              dispatch({ type: "SET_APPEARANCE", key: "orientation", value })
            }
          >
            <SelectTrigger id="appearance-orientation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="horizontal">Horizontal</SelectItem>
              <SelectItem value="vertical">Vertical</SelectItem>
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {/* Bar absorbs Diverging Bar: a variant flag, not a
          separate chart type, matching how `pie` already varies through
          `hole`. */}
      {config.chartType === "bar" ? (
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="appearance-diverging">Diverging bars</Label>
          <Switch
            id="appearance-diverging"
            checked={diverging}
            onCheckedChange={(checked) =>
              dispatch({ type: "SET_APPEARANCE", key: "diverging", value: checked })
            }
          />
        </div>
      ) : null}

      <TransformSection />

      {hasEncodingControls ? <TabFilterControl /> : null}

    </SettingGroup>
  );
}

// ── Tightly coupled sub-components ───────────────────────────────────

/**
 * Split the chart into tabs by one dimension's values — a filter the reader
 * operates, rather than one the author pins. The order list below controls the
 * tab order on the rendered chart.
 */
function TabFilterControl() {
  const { config, dispatch, schema } = useChartConfig();
  const [dragged, setDragged] = useState(null);
  const table = config.data?.inline;
  const inline = config.data?.source === "inline" && table;
  const columns = inline
    ? (table.columns || [])
        .filter((column) => ["group", "text", "date"].includes(column.type))
        .map((column) => ({
          name: column.name,
          label: column.name,
          isGroup: column.type === "group",
        }))
        .sort((a, b) => Number(b.isGroup) - Number(a.isGroup))
    : Object.entries(schema.fields || {})
        .filter(
          ([, field]) =>
            field.kind === FIELD_KINDS.DIMENSION && field.cardinality !== "high",
        )
        .map(([name, field]) => ({ name, label: field.label || name, isGroup: false }));
  if (!columns.length) return null;

  const tabColumn = config.filters?.tabColumn || null;
  const fieldValues =
    (schema.filterDimensions || []).find(
      (dimension) => dimension.column === tabColumn,
    )?.values || schema.fields?.[tabColumn]?.values || [];
  const moduleOptions = config.tabOptions?.length
    ? config.tabOptions
    : fieldValues.map((value) => String(value));
  const options = inline
    ? tabValues(table, tabColumn, config.filters?.tabOrder)
    : [
        ...(config.filters?.tabOrder || []).filter((value) =>
          moduleOptions.includes(value),
        ),
        ...moduleOptions.filter(
          (value) => !(config.filters?.tabOrder || []).includes(value),
        ),
      ];

  function move(source, targetIndex) {
    const sourceIndex = options.indexOf(source);
    if (sourceIndex === -1 || sourceIndex === targetIndex) return;
    const next = [...options];
    next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, source);
    dispatch({ type: "SET_FILTER", key: "tabOrder", value: next });
  }

  function drop(event, target) {
    event.preventDefault();
    const source = dragged || event.dataTransfer?.getData("text/plain");
    if (source) move(source, options.indexOf(target));
    setDragged(null);
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor="axis-tab-column">Add tabs</Label>
      <Select
        value={tabColumn || NONE}
        onValueChange={(value) =>
          dispatch({
            type: "SET_FILTER",
            key: "tabColumn",
            value: value === NONE ? null : value,
          })
        }
      >
        <SelectTrigger id="axis-tab-column">
          <SelectValue placeholder="None" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>None</SelectItem>
          {columns.map((column) => (
            <SelectItem key={column.name} value={column.name}>
              {column.label}{column.isGroup ? " (Group)" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {tabColumn && options.length > 1 ? (
        <div className="grid gap-2 rounded-lg border bg-card p-3">
          <div className="grid gap-1">
            <span className="text-sm font-medium">Order tabs</span>
            <span className="text-xs text-muted-foreground">
              Drag values, or focus a handle and use the arrow keys.
            </span>
          </div>
          <div className="grid gap-1.5">
            {options.map((option, index) => (
              <div
                key={option}
                draggable
                onDragStart={(event) => {
                  setDragged(option);
                  event.dataTransfer?.setData("text/plain", option);
                  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => setDragged(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => drop(event, option)}
                className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5"
              >
                <button
                  type="button"
                  aria-label={`Drag to reorder ${option}. Use arrow keys to move it.`}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" && index > 0) {
                      event.preventDefault();
                      move(option, index - 1);
                    }
                    if (event.key === "ArrowDown" && index < options.length - 1) {
                      event.preventDefault();
                      move(option, index + 1);
                    }
                  }}
                  className="cursor-grab text-muted-foreground active:cursor-grabbing"
                >
                  <GripVertical aria-hidden="true" className="size-4" />
                </button>
                <span className="min-w-0 flex-1 truncate text-sm">{option}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
