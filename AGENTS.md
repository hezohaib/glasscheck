# AGENTS.md

## Project Overview
GlassCheck is a client-side web application for testing and tuning translucent UI readability (`backdrop-filter: blur()`, frosted glass, and Liquid Glass surfaces) using real-time Canvas 2D pixel sampling, WCAG 2.1 luminance ratios, and APCA perceptual contrast (`Lc`).

## Tech Stack
- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";`)
- **Icons:** `lucide-react` (use sparingly)

## Commands
- `npm run dev` — Start local Vite dev server
- `npm run build` — Type-check and create production bundle in `dist/`
- `npm run lint` — Run linter checks

## Architecture
- `src/App.tsx` — Main state container and scrollable page layout (`TopBar` -> `HeroSection` -> `#lab` Workbench -> `ComponentsShowcase` -> `Footer`).
- `src/components/WorkbenchStage.tsx` — Interactive desktop stage with draggable glass components, Before/After split view, scrolling document stress-test, and worst-case hotspot marker.
- `src/components/ControlsSidebar.tsx` — Glass physics sliders, typography controls, concentric radius inputs, and macOS accessibility toggles.
- `src/components/ComponentsShowcase.tsx` — Component directory detailing testable UI surfaces and core audit modules.
- `src/components/GlassMockupContent.tsx` — Realistic macOS UI mockups (`control-center`, `navbar`, `music-player`, `notifications`).
- `src/components/CodeExportModal.tsx` — Generates CSS, SwiftUI, and concentric radius snippets.
- `src/utils/pixelSampler.ts` — Offscreen Canvas 2D pixel sampler computing worst-case WCAG and APCA scores.
- `src/utils/contrast.ts` — sRGB linearization, WCAG 2.1 contrast ratio, and APCA `Lc` math.
- `src/utils/autoFixContrast.ts` — Solver that finds the minimum readable tint opacity.
- `src/utils/codeGenerator.ts` — CSS, SwiftUI, and `R_inner = max(0, R_outer - Padding)` generators.
- `src/utils/auditCardExport.ts` — Exports 2x Retina Audit PNG summary cards.

## UI & Design Rules (Strict)
1. **Pitch-Black OLED Theme:** Keep the primary background `#000000`, elevated cards `#050505`, interactive surfaces `#0a0a0a`, active states `#141414`, and borders `border-zinc-900`. Do not introduce blue, indigo, or slate-tinted dark backgrounds.
2. **Flat Developer Controls:** Use crisp `rounded-md` buttons with plain text labels. Avoid pill buttons (`rounded-full`) and decorative icons inside standard action buttons.
3. **Functional Status Colors Only:** Reserve emerald/rose/amber colors strictly for live WCAG/APCA pass/fail telemetry and hotspot indicators.
4. **Zero Backend Dependencies:** All image loading, pixel sampling, and PNG exports must run 100% client-side in the browser.