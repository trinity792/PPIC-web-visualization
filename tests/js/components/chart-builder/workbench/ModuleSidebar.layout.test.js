/**
 * The sidebar's height at each screen size. Class assertions are deliberate here:
 * the CSS positioning is the behavior that prevents sidebar intrinsic height
 * from growing the desktop chart row, and jsdom cannot perform layout.
 */

import React from "react";

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/chart-builder/chartConfigStore", () => ({
  useChartConfig: () => ({
    config: { chartType: "line", filters: { locations: [] } },
    dispatch: vi.fn(),
    schema: { id: "widgets", label: "Widgets", fields: {}, subsets: {} },
  }),
}));
vi.mock("@/lib/visualization/sidebarSections", () => ({
  SIDEBAR_TABS: [{ value: "data", label: "Data" }],
  visibleSectionsFor: () => [],
}));

import ModuleSidebar from "@/components/chart-builder/workbench/ModuleSidebar";

// The sidebar always mounts inside the workbench's page shell, so the shell is
// part of what these assertions are about: the groups under the tabs, not
// <main>, own the scroll. Rendering it bare would leave `closest("main")` null.
function renderInShell() {
  return render(
    <main>
      <ModuleSidebar />
    </main>,
  );
}

describe("ModuleSidebar layout", () => {
  it("keeps the height clamp classes after the split", () => {
    renderInShell();
    const sidebar = screen.getByRole("complementary", { name: /chart controls/i });
    const cell = sidebar.parentElement;

    expect(cell).toHaveClass("lg:relative", "lg:h-full");
    expect(sidebar).toHaveClass("lg:absolute", "lg:inset-0", "overflow-hidden");
  });

  it("keeps natural static flow below the lg breakpoint", () => {
    renderInShell();
    const sidebar = screen.getByRole("complementary", { name: /chart controls/i });
    expect(sidebar).toHaveClass("static");
    expect(sidebar).not.toHaveClass("absolute", "inset-0", "overflow-y-auto");
  });

  it("scrolls only the groups, so the mode switch and tabs stay in view", () => {
    const { container } = renderInShell();
    const scroller = container.querySelector("[data-slot='scroll-area']");
    expect(screen.getByRole("tabpanel")).toContainElement(scroller);
    expect(scroller).not.toContainElement(screen.getByRole("tablist"));
    expect(scroller).not.toContainElement(screen.getByRole("switch", { name: /advanced mode/i }));
    expect(container.querySelector("main")).not.toHaveClass("overflow-y-auto");
  });
});
