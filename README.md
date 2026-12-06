# GlassCheck

Samples the worst-case pixels behind `backdrop-filter` surfaces and scores the text on top with WCAG 2.1 and APCA, entirely in the browser.

## What it does

- Reads real backdrop pixels under the glass with Canvas 2D and grades the lowest-contrast sample, not the average one, so a highlight scrolling behind a card can't quietly fail you.
- Reports both WCAG 2.1 contrast ratios and APCA `Lc` for the same text, and marks the failing hotspot on the stage.
- Tunes blur, tint opacity, saturation, and the specular edge live, alongside type weight and size.
- Auto-Fix solves for the minimum tint opacity that clears your target without turning the glass opaque.
- Exports CSS with `backdrop-filter` plus `prefers-reduced-transparency` and `prefers-contrast` fallbacks, and keeps concentric border radii intact as `R_inner = max(0, R_outer - Padding)`.

Nothing is uploaded. Image decoding, sampling, and PNG export all run client-side.

## Local development

```bash
git clone https://github.com/hezohaib/glasscheck.git
cd glasscheck
npm install
npm run dev
```

```bash
npm run build
```

`npm run dev` serves the workbench at `http://localhost:4321`. `npm run build` type-checks with `astro check` and writes the static bundle to `dist/`.

## Author & license

Made by [Zohaib](https://iamzohaib.me). Source at [github.com/hezohaib/glasscheck](https://github.com/hezohaib/glasscheck).

Released under the MIT License; see [LICENSE](./LICENSE).
