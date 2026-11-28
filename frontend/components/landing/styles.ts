import type React from "react";

// Landing-only styles, injected as a <style> tag by landing.tsx (this project's Turbopack CSS rule
// treats every .css file as plain global CSS, so CSS modules are not available). All classes prefixed "lp-".

/** Colour tokens – set inline on the page root so they never depend on the <style> tag. */
export const LANDING_VARS = {
  "--forest": "#0d3b2e",
  "--forest-deep": "#082a20",
  "--mint": "#eef4ef",
  "--ink": "#13241d",
  "--amber": "#f2b43c",
  "--red": "#d4452b",
  background: "#eef4ef",
  color: "#13241d",
} as React.CSSProperties;

export const LANDING_CSS = String.raw`
/* path that draws itself with --p (0..1) */
.lp-draw { stroke-dasharray: 1; stroke-dashoffset: calc(1 - var(--p, 0)); }

/* hand-drawn underline that writes itself in */
.lp-scribble path { stroke-dasharray: 1; stroke-dashoffset: 1; animation: lp-write 0.9s 0.5s cubic-bezier(0.6, 0, 0.3, 1) forwards; }
@keyframes lp-write { to { stroke-dashoffset: 0; } }

.lp-arch { animation: lp-rise 1.1s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
@keyframes lp-rise { from { clip-path: inset(100% 0 0 0 round 999px 999px 24px 24px); } to { clip-path: inset(0 0 0 0 round 999px 999px 24px 24px); } }

.lp-bob { animation: lp-bob 7s ease-in-out infinite; }
@keyframes lp-bob { 50% { transform: translateY(-8px) rotate(-2deg); } }

@media (prefers-reduced-motion: reduce) {
  .lp-scribble path, .lp-arch, .lp-bob { animation: none; stroke-dashoffset: 0; }
}
`;
