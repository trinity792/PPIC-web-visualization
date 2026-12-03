import { expect, it } from "vitest";
import { adaptObservations } from "@/lib/visualization/adapters";
import { geometryFor, input } from "@/tests/fixtures/visualization-v3/renderer";
// Owner decisions 2026-10-12 (renderer plan L): maps color places by discrete
// class (quantile, 5 by default) as PPIC's published maps do, with Continuous
// as a choice; the key is drawn by ChartKey in the PPIC frame, not by Plotly's
// colorbar. The fixture's two places hold 50,000 and 2,520,000; the class
// cases use ten places valued 10 to 100, enough for five quantile classes.
// Owner, 2026-11-25: maps start at the palest published orange, not the guide
// example's near-white neutral, which read as "no data" next to the gray land
// of the base layer. Five published shades, palest to darkest.
const GUIDE_MAP_CLASSES = ["#F9E1D9", "#FFCEBD", "#E9632A", "#CA4F1A", "#8F3811"];
function tenPlaces(type, appearance = {}) {
  const base = input(type);
  const row = base.observations[0];
  const observations = Array.from({ length: 10 }, (_, index) => ({ ...row, geographyId: `06${index}`, geographyLabel: `Place ${index}`, value: (index + 1) * 10 }));
  const points = Object.fromEntries(observations.map(entry => [entry.geographyId, [-120, 36]]));
  return { ...base, observations, appearance, geometry: type === "symbolMap" ? { geojson: base.geometry.geojson, points } : geometryFor(observations.map(entry => entry.geographyId)) };
}
// Building Permits' "Rest of US" sums 49 states and has no shape. It draws
// nothing, so it must not stretch the color scale for the places that do draw.
it("leaves a row with no shape out of the map and its color scale", () => {
  const base = tenPlaces("choroplethMap", { classification: "continuous" });
  const row = base.observations[0];
  const figure = adaptObservations({ ...base, observations: [...base.observations, { ...row, geographyId: "Rest of US", geographyLabel: "Rest of US", value: 1000000 }] });
  expect(figure.data[0].locations).not.toContain("Rest of US");
  expect(figure.data[0].locations).toHaveLength(10);
  expect(figure.data[0].zmax).toBe(100);
  expect(figure.summary).toContain("10 places");
});
it("draws the rows as given when there are no shapes to compare them with", () => {
  const figure = adaptObservations({ ...tenPlaces("choroplethMap"), geometry: null });
  expect(figure.data[0].locations).toHaveLength(10);
});
it.each(["choroplethMap", "symbolMap"])("uses Proxima Nova and the guide's colors: %s", type => {
  const figure = adaptObservations(input(type));
  expect(figure.layout.font).toMatchObject({ family: "proxima-nova, sans-serif", color: "#6C7075" });
  if(type === "symbolMap") expect(figure.data[0].line).toMatchObject({ color: "#6C7075", width: 1 });
});
it("defaults to the guide's five orange map classes", () => {
  const figure = adaptObservations(tenPlaces("choroplethMap"));
  expect(figure.key.entries.map(entry => entry.color)).toEqual(GUIDE_MAP_CLASSES);
  // z keeps the real values; the stepped scale colors each by its class.
  expect(figure.data[0].z).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  expect(figure.data[0].colorscale[0]).toEqual([0, "#F9E1D9"]);
  expect(figure.data[0].colorscale.at(-1)).toEqual([1, "#8F3811"]);
  expect(figure.data[0].showscale).toBe(false);
});
it("draws the guide's orange ramp when Continuous is chosen", () => {
  const scale = adaptObservations(tenPlaces("choroplethMap", { classification: "continuous" })).data[0].colorscale;
  expect(scale).toEqual([[0, "#F9E1D9"], [0.25, "#FFCEBD"], [0.5, "#E9632A"], [0.75, "#CA4F1A"], [1, "#8F3811"]]);
});
it("labels classes as the guide's key does", () => {
  const figure = adaptObservations(tenPlaces("choroplethMap"));
  expect(figure.key.entries.map(entry => entry.label)).toEqual(["< 30", "30 – 49", "50 – 69", "70 – 89", "> 89"]);
  expect(figure.key.title).toBe("Population");
});
it("draws the chosen number of classes", () => {
  const figure = adaptObservations(tenPlaces("choroplethMap", { bins: 3 }));
  expect(figure.key.entries.map(entry => entry.color)).toEqual(["#F9E1D9", "#E9632A", "#8F3811"]);
});
it.each(["choroplethMap", "symbolMap"])("reverses the ramp when Invert is on: %s", type => {
  const figure = adaptObservations(input(type, { appearance: { symbolGradient: true, classification: "continuous", colorScale: "diverging", divergingStops: ["#8F3811", "#ECE8E7", "#0F4880"], invertScale: true } }));
  const trace = figure.data.at(-1);
  expect(type === "symbolMap" ? trace.marker.colorscale : trace.colorscale).toEqual([[0,"#0F4880"],[0.5,"#ECE8E7"],[1,"#8F3811"]]);
  const classed = adaptObservations(tenPlaces(type, { symbolGradient: true, invertScale: true }));
  expect(classed.key.entries.map(entry => entry.color)).toEqual([...GUIDE_MAP_CLASSES].reverse());
});
it("colors symbols by value when Color gradient is on", () => {
  const gradient = adaptObservations(input("symbolMap", { appearance: { symbolGradient: true } })).data.at(-1).marker;
  const flat = adaptObservations(input("symbolMap", { appearance: { symbolGradient: false } })).data.at(-1).marker;
  const continuous = adaptObservations(input("symbolMap", { appearance: { symbolGradient: true, classification: "continuous" } })).data.at(-1).marker;
  expect(gradient.color).toEqual(["#F9E1D9", "#8F3811"]);
  expect(continuous.color).toEqual([50000, 2520000]);
  expect(flat.color).toBeTypeOf("string");
  expect(adaptObservations(input("symbolMap", { appearance: { symbolGradient: false } })).key).toBeNull();
});
it.each(["choroplethMap", "symbolMap"])("formats the color scale key with the chosen decimal places: %s", type => {
  const appearance = { symbolGradient: true, decimalPlaces: 1, verticalNumberType: "number" };
  expect(adaptObservations(tenPlaces(type, appearance)).key.entries[0].label).toBe("< 30.0");
  const continuous = adaptObservations(tenPlaces(type, { ...appearance, classification: "continuous" })).key.scale;
  expect([continuous.minLabel, continuous.maxLabel]).toEqual(["10.0", "100.0"]);
});
// Plotly's fitbounds fits a map inside the world's 2:1 frame, leaving empty
// bands; explicit ranges make the frame the places' own shape (2026-10-12).
it.each(["choroplethMap", "symbolMap"])("fits the map frame to the drawn places: %s", type => {
  const geo = adaptObservations(input(type)).layout.geo;
  expect(geo.projection).toEqual({ type: "mercator" });
  expect(geo.fitbounds).toBeUndefined();
  // The fixture's two counties span longitudes -123 to -118 and latitudes 34 to 38.
  expect(geo.lonaxis.range[0]).toBeLessThan(-123);
  expect(geo.lonaxis.range[1]).toBeGreaterThan(-118);
  expect(geo.lataxis.range[0]).toBeLessThan(34);
  expect(geo.lataxis.range[1]).toBeGreaterThan(38);
});
// Advanced Mode custom breaks (owner, 2026-10-12): the reader's own values
// set the classes; breaks that do not fit the class count fall back to quantiles.
it("draws the reader's custom class breaks", () => {
  const figure = adaptObservations(tenPlaces("choroplethMap", { classification: "custom", bins: 3, classBreaks: [25, 75] }));
  expect(figure.key.breaks).toEqual([25, 75]);
  expect(figure.key.entries.map(entry => entry.label)).toEqual(["< 25", "25 – 74", "> 74"]);
  const misfit = adaptObservations(tenPlaces("choroplethMap", { classification: "custom", bins: 3, classBreaks: [25] }));
  expect(misfit.key.breaks).toEqual(adaptObservations(tenPlaces("choroplethMap", { bins: 3 })).key.breaks);
});
// The frame sizes the drawing to the map so the key sits beside it.
it("reports the map's own shape", () => {
  expect(adaptObservations(input("choroplethMap")).aspectRatio).toBeGreaterThan(0);
});

// Owner, 2026-11-25: a metro map drew only the metros, so California outside
// them vanished and the frame cropped to the metros. Levels that don't cover
// the state draw a plain base layer (the county shapes) underneath, the frame
// fits the base, and the key names the base so it can't pass for the lowest
// class (the guide's near-white neutral).
function withBasemap(base, label = "Outside metro areas") {
  const basemap = { label, geojson: geometryFor(["06001", "06003", "06005"]) };
  basemap.geojson.features[0].geometry = { type: "Polygon", coordinates: [[[-124.5, 32.5], [-114, 32.5], [-114, 42], [-124.5, 32.5]]] };
  return { ...base, geometry: { geojson: base.geometry, basemap } };
}
it("draws the base layer first, uniform and silent on hover", () => {
  const figure = adaptObservations(withBasemap(tenPlaces("choroplethMap")));
  expect(figure.data).toHaveLength(2);
  const [base, data] = figure.data;
  expect(base.meta).toEqual({ role: "geography-background" });
  expect(base.locations).toEqual(["06001", "06003", "06005"]);
  expect(new Set(base.z)).toEqual(new Set([0]));
  expect(base.colorscale).toEqual([[0, "#F2F2F2"], [1, "#F2F2F2"]]);
  expect(base.marker.line).toEqual({ color: "#C2C9CC", width: 0.5 });
  expect(base.hoverinfo).toBe("skip");
  expect(base.showscale).toBe(false);
  expect(data.locations).toHaveLength(10);
});
it("fits the frame to the base layer, not just the drawn places", () => {
  const plain = adaptObservations(tenPlaces("choroplethMap"));
  const based = adaptObservations(withBasemap(tenPlaces("choroplethMap")));
  expect(based.layout.geo.lonaxis.range[0]).toBeLessThan(plain.layout.geo.lonaxis.range[0]);
  expect(based.layout.geo.lataxis.range[1]).toBeGreaterThan(plain.layout.geo.lataxis.range[1]);
});
it("names the base layer last in the key, outlined so its pale swatch shows", () => {
  const classed = adaptObservations(withBasemap(tenPlaces("choroplethMap")));
  expect(classed.key.entries.map(entry => entry.color)).toEqual([...GUIDE_MAP_CLASSES, "#F2F2F2"]);
  expect(classed.key.entries.at(-1)).toMatchObject({ id: "basemap", label: "Outside metro areas", outline: "#C2C9CC" });
  const continuous = adaptObservations(withBasemap(tenPlaces("choroplethMap", { classification: "continuous" })));
  expect(continuous.key.scale).toBeTruthy();
  expect(continuous.key.entries.map(entry => entry.label)).toEqual(["Outside metro areas"]);
});
it("leaves a map without a base layer exactly as before", () => {
  const figure = adaptObservations(tenPlaces("choroplethMap"));
  expect(figure.data).toHaveLength(1);
  expect(figure.key.entries.some(entry => entry.id === "basemap")).toBe(false);
});
it("draws a symbol map's base outlines from the base layer too", () => {
  const base = tenPlaces("symbolMap", { symbolGradient: true });
  const basemap = { label: "Outside metro areas", geojson: geometryFor(["06001"]) };
  const figure = adaptObservations({ ...base, geometry: { ...base.geometry, basemap } });
  const background = figure.data.filter(trace => trace.meta?.role === "geography-background");
  expect(background.length).toBeGreaterThanOrEqual(1);
  expect(figure.key.entries.at(-1)).toMatchObject({ id: "basemap", label: "Outside metro areas" });
});

// Owner, 2026-11-25: a shape the dataset doesn't cover (Bishop, on a Zillow
// metro map) answers a hover with "Not in dataset" instead of staying silent.
// Only when the map shows the whole level: with places picked, an unpicked
// shape is simply not shown, not missing from the data.
function withUncovered(base, geography) {
  const extra = { type: "Feature", properties: { GEOID: "13860", NAME: "Bishop" }, geometry: { type: "Polygon", coordinates: [[[-119, 36], [-117, 36], [-117, 38], [-119, 36]]] } };
  return { ...base, geography, geometry: { ...base.geometry, features: [...base.geometry.features, extra] } };
}
it("says a shape with no data row is not in the dataset when the whole level is shown", () => {
  const figure = adaptObservations(withUncovered(tenPlaces("choroplethMap"), { subset: "Metros", locations: [] }));
  const uncovered = figure.data.find(trace => trace.meta?.role === "not-in-dataset");
  expect(uncovered.locations).toEqual(["13860"]);
  expect(uncovered.text).toEqual(["Bishop"]);
  expect(uncovered.hovertemplate).toBe("<b>%{text}</b><br>Not in dataset<extra></extra>");
  expect(uncovered.colorscale).toEqual([[0, "#F2F2F2"], [1, "#F2F2F2"]]);
  // Drawn under the data, so it never covers a colored place.
  expect(figure.data.indexOf(uncovered)).toBeLessThan(figure.data.length - 1);
  expect(figure.data.at(-1).locations).toHaveLength(10);
});
it("stays silent about shapes the reader didn't pick", () => {
  const picked = adaptObservations(withUncovered(tenPlaces("choroplethMap"), { subset: "Metros", locations: ["Place 1"] }));
  expect(picked.data.some(trace => trace.meta?.role === "not-in-dataset")).toBe(false);
  const unknown = adaptObservations(withUncovered(tenPlaces("choroplethMap"), undefined));
  expect(unknown.data.some(trace => trace.meta?.role === "not-in-dataset")).toBe(false);
});

// Owner, 2026-11-25: county maps get the same base layer. Counties cover the
// state, so the base only shows where a county isn't drawn: one the reader
// didn't pick, or one the dataset doesn't cover. The key names the blank land
// by which of the two it is, and only when there is some.
function countyBase(base, geography) {
  const geojson = base.geometry;
  const basemap = { label: null, geojson: geometryFor(["060", "061", "062", "063", "064", "065", "066", "067", "068", "069", "06X"]) };
  basemap.geojson.features[10].geometry = { type: "Polygon", coordinates: [[[-124.5, 32.5], [-114, 32.5], [-114, 42], [-124.5, 32.5]]] };
  return { ...base, geography, geometry: { geojson, basemap } };
}
it("names unpicked counties 'Not selected' and zooms to the picked ones", () => {
  const whole = adaptObservations(countyBase(tenPlaces("choroplethMap"), { subset: "Counties", locations: [] }));
  const picked = adaptObservations(countyBase(tenPlaces("choroplethMap"), { subset: "Counties", locations: ["Place 1"] }));
  expect(picked.data[0].meta).toEqual({ role: "geography-background" });
  expect(picked.key.entries.at(-1)).toMatchObject({ id: "basemap", label: "Not selected", color: "#F2F2F2" });
  // Picked places keep the frame on themselves; the base shows around them.
  expect(picked.layout.geo.lonaxis.range[0]).toBeGreaterThan(whole.layout.geo.lonaxis.range[0]);
});
it("names uncovered counties 'Not in dataset' when the whole level is shown", () => {
  const figure = adaptObservations(countyBase(tenPlaces("choroplethMap"), { subset: "Counties", locations: [] }));
  expect(figure.key.entries.at(-1)).toMatchObject({ id: "basemap", label: "Not in dataset" });
});
it("adds no key entry when every county is drawn", () => {
  const base = tenPlaces("choroplethMap");
  const basemap = { label: null, geojson: base.geometry };
  const figure = adaptObservations({ ...base, geography: { subset: "Counties", locations: [] }, geometry: { geojson: base.geometry, basemap } });
  expect(figure.key.entries.some(entry => entry.id === "basemap")).toBe(false);
  expect(figure.data[0].meta).toEqual({ role: "geography-background" });
});
it("zooms a picked metro map to the picked metros too", () => {
  const whole = adaptObservations(withBasemap(tenPlaces("choroplethMap")));
  const picked = adaptObservations({ ...withBasemap(tenPlaces("choroplethMap")), geography: { subset: "Metros", locations: ["Place 1"] } });
  expect(picked.layout.geo.lonaxis.range[0]).toBeGreaterThan(whole.layout.geo.lonaxis.range[0]);
  expect(picked.key.entries.at(-1).label).toBe("Outside metro areas");
});
