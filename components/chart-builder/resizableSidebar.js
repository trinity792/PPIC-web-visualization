"use client";

/**
 * resizableSidebar.js — the desktop width of both chart-editor sidebars.
 *
 * The reader drags the handle between the sidebar and the chart, or focuses it
 * and presses the left and right arrow keys. The width is remembered.
 *
 * Exports:
 *   useResizableSidebarWidth() — { width, applyWidth(next) }
 *   SidebarResizeHandle        — width {number}, onWidth {(next) => void}
 *   clampSidebarWidth, and the width limits
 *
 * Data sources:
 *   - The saved width in localStorage (`wizardSidebarWidth`)
 *
 * UI Kit reference:
 *   - Implements the "Editor Sidebar" resize handle
 */

import React, { useEffect, useState } from "react";

import { cn } from "@/components/ui/utils";

export const SIDEBAR_WIDTH_KEY = "wizardSidebarWidth";
export const DEFAULT_SIDEBAR_WIDTH = 360;
export const MIN_SIDEBAR_WIDTH = 288;
export const MAX_SIDEBAR_WIDTH = 680;
// How far one press of an arrow key moves the edge.
const KEY_STEP = 16;

export function clampSidebarWidth(value) {
  if (!Number.isFinite(value)) return DEFAULT_SIDEBAR_WIDTH;
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, value));
}

export function useResizableSidebarWidth() {
  const [width, setWidth] = useState(DEFAULT_SIDEBAR_WIDTH);

  // Restore the persisted width after hydration to avoid an SSR mismatch.
  useEffect(() => {
    const saved = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
    if (saved) setWidth(clampSidebarWidth(saved));
  }, []);

  function applyWidth(next) {
    const clamped = clampSidebarWidth(next);
    setWidth(clamped);
    window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
  }

  return { width, applyWidth };
}

export function SidebarResizeHandle({ width, onWidth }) {
  const [dragging, setDragging] = useState(false);

  function onPointerDown(event) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    setDragging(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    function onMove(moveEvent) {
      onWidth(startWidth + (moveEvent.clientX - startX));
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function onKeyDown(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    onWidth(width + (event.key === "ArrowRight" ? KEY_STEP : -KEY_STEP));
  }

  // Both callers separate the sidebar from the preview with a 16px gap (gap-4);
  // the handle fills that gap exactly so its grip sits centred between the cards.
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label="Resize panel"
      aria-orientation="vertical"
      aria-valuenow={Math.round(width)}
      aria-valuemin={MIN_SIDEBAR_WIDTH}
      aria-valuemax={MAX_SIDEBAR_WIDTH}
      data-dragging={dragging || undefined}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className="group absolute inset-y-0 -right-4 z-10 hidden w-4 cursor-col-resize touch-none items-center justify-center outline-none lg:flex"
    >
      {dragging ? (
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-ppic-brand" />
      ) : null}
      <span
        aria-hidden="true"
        className={cn(
          "rounded-full transition-colors group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50",
          dragging
            ? "h-14 w-1.5 bg-ppic-brand"
            : "h-10 w-1 bg-switch-background group-hover:bg-ppic-brand",
        )}
      />
    </div>
  );
}
