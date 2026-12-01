# Tiger Spin

A mobile-friendly arcade-style spin game with animated characters, a 3 × 3 symbol board, and a game lobby. Play in a browser or download the Android APK.

**Android APK:** [Download Tiger Spin](https://tiger-spin.pages.dev/assets/TigerSpin.apk)  
**Play online:** [tiger-spin.pages.dev](https://tiger-spin.pages.dev/)

## About the app

Tiger Spin opens from an arcade lobby with themed game cards and character artwork. The spin cabinet uses five paylines across three reels. Matching symbols trigger animated win celebrations, and Tiger Wild matches can unlock bonus spins.

This is a **practice game with virtual credits**. Balances, points, and rewards shown in the interface are for the game experience; they are not real-money earnings or withdrawable funds.

## Features

- Responsive mobile and desktop layouts with a loading screen for game launches.
- Spin controls with adjustable bets, auto spin, and turbo mode.
- Big Win, Mega Win, and Super Mega Win celebrations.
- Ten bonus spins after a winning Tiger Wild line; a full board of Tiger Wild symbols triggers the top celebration.
- Sound, haptic, and visual-effects settings.
- Promotion pages for video tasks, daily check-ins, and sharing the arcade.
- Local browser storage for practice progress and preferences.

The lobby has several themed game cards. They open the Tiger Spin game cabinet with the selected character theme.

## Run locally

Requires Node.js and npm.

```bash
npm install
npm run dev
```

To create a production build, run `npm run build`.

## Artwork

Vite generates self-contained `.png.svg` and `.webp.svg` wrappers from the original raster artwork before development and builds. These preserve the original pixels and transparency; they are not traced vectors. Existing native SVG files remain unchanged. Run `node scripts/generate-svg-assets.mjs` to generate the files manually.
