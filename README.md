# GlassCheck

Pixel-level contrast testing and tuning workbench for translucent UI (`backdrop-filter: blur()`), frosted glass, and Liquid Glass surfaces.

**[Launch Live Workbench →](https://glasscheckui.vercel.app/)**

[![GlassCheck — Translucent UI & Contrast Lab](./public/og-image.png)](https://glasscheckui.vercel.app/)

## Features

- **Worst-Case Pixel Sampling:** Samples every grid point behind a frosted surface in real time via Canvas 2D and pinpoints the lowest-contrast coordinate using **WCAG 2.1** and **APCA (Lc)** math.
- **1-Click Auto-Fix Contrast:** Solves for the minimum tint opacity required to hit AA/AAA readability thresholds without turning translucent glass completely opaque.
- **Interactive Workbench:** Drag live UI mockups (Control Center, Navbar, Music Widget, Alerts) across high-contrast wallpapers, upload custom backdrops, compare with Before/After split views, and stress-test over scrolling content.
- **macOS Accessibility Simulation:** Live previews for `prefers-reduced-transparency` and `prefers-contrast: more`.
- **Production Exports:** Copy-paste CSS (`backdrop-filter`), SwiftUI (`.ultraThinMaterial`), concentric border-radius tokens, and 2x Retina Audit PNG reports.
- **100% Client-Side:** Zero backend dependencies — all image decoding, pixel sampling, and PNG generation run locally in the browser.

## Tech Stack

- **Framework:** [Astro](https://astro.build/) (static pre-rendered output) + React 19
- **Styling:** Tailwind CSS v4
- **Engine:** TypeScript + HTML5 Canvas 2D API

## Local Development

```bash
npm install
npm run dev