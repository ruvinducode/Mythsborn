# Mythsborn — TypeScript + Vite Edition

Real-world modular TypeScript + Vite architecture for **Mythsborn (Sakura World)**.

> The original HTML/JS game in the parent folder remains **100% untouched**.

## Quick Start

```bash
cd mythsborn
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start fast Vite dev server with HMR (`http://localhost:5173`)
- `npm run typecheck` — Run strict TypeScript type-checking (`tsc --noEmit`)
- `npm run build` — Type-check + build optimized production bundle into `dist/`
- `npm run preview` — Preview the production build locally

## Architecture

```text
mythsborn/
├── index.html                  # Clean semantic HTML shell (HUD + SVG layer + Canvas mounts)
├── package.json                # Vite + TypeScript tooling & scripts
├── tsconfig.json               # Strict TypeScript config + path aliases
├── vite.config.ts              # Bundler & alias configuration
├── public/
│   ├── audios/                 # Combat, soldier & death voice MP3s
│   └── Boss 1 Audios /         # Boss Kurogane voice MP3s
└── src/
    ├── main.ts                 # Clean game entry point & bootstrap
    ├── config/                 # World constants, areas & surface definitions
    ├── types/                  # Strict TypeScript interfaces & module declarations
    ├── utils/                  # Shared math & blink helpers
    ├── core/                   # Engine loop, input, viewport, sky renderer, save & audio facades
    ├── player/                 # Typed Kael PlayerController + combat & aerial combo modules
    ├── world/                  # Ground, rivers, obstacles, vines, atmosphere, bastion/ & pagoda/
    ├── enemies/                # Bandits, Crimson Shinobi, Shadow Lieutenant, Boss Fight & rigs/
    ├── story/                  # Elara rescue & Red Macaw guide
    ├── prefabs/                # Procedural trees, flowers, foliage & clouds
    ├── systems/                # Deterministic module loader & typed world systems factory
    └── ui/                     # Stylesheet & typed HUD controller
```
