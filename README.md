# GlassCheck

Pixel-level contrast testing and tuning lab for translucent UI (`backdrop-filter: blur()`, frosted glass, and Liquid Glass surfaces).

## Features

- **Worst-Case Pixel Sampling:** Evaluates every grid point behind a frosted component in real time and pinpoints the lowest-contrast coordinate using **WCAG 2.1** and **APCA (Lc)** math.
- **1-Click Auto-Fix Contrast:** Solves for the minimum tint opacity needed to pass AA/AAA readability thresholds without turning glass opaque.
- **Interactive Workbench:** Drag components across high-contrast wallpapers, upload custom images, toggle Before/After split views, and stress-test against scrolling document content.
- **macOS Accessibility Simulation:** Live previews for `prefers-reduced-transparency` and `prefers-contrast: more`.
- **Production Exports:** Copy-paste CSS (`backdrop-filter`), SwiftUI (`.ultraThinMaterial`), concentric border-radius values, and 2x Retina Audit PNG reports.

## Local Development

```bash
npm install
npm run dev