# GlassCheck

A browser tool for testing whether text stays readable over CSS `backdrop-filter` glass cards. Upload a wallpaper, tweak blur and tint values, and see real-time WCAG 2.1 and APCA scores before you write any code.

## Features

- Samples the actual pixels behind a glass card to find the lowest-contrast spot under your text
- Calculates both WCAG 2.1 contrast ratios and APCA (`Lc`) scores live as you drag sliders
- Lets you adjust blur, tint color, opacity, saturation, and border glow in real time
- Includes an Auto-Fix option that nudges tint opacity until your text passes contrast targets
- Exports ready-to-paste CSS
- Runs completely in the browser, with no backend and no images uploaded to a server

## Getting Started

```bash
git clone https://github.com/hezohaib/glasscheck.git
cd glasscheck
npm install
npm run dev
```

`npm run dev` starts the local Astro dev server. To build for production:

```bash
npm run build
```

`npm run build` type-checks the project with `astro check` and writes the static site to `dist/`. Run `npm run preview` to serve that build locally.

## Author & License

Built by [Zohaib](https://iamzohaib.me). Source is on [GitHub](https://github.com/hezohaib/glasscheck).

Released under the MIT License; see [LICENSE](./LICENSE).
