# ASHWARD

A **1920×1080 HD-2D** pixel-art boss-rush game featuring a parry-based magic swordsman.  
The entire 60 Hz deterministic combat simulation is written in **[Blood](https://github.com/anomalyco/blood)** (`src/*.blood`) and compiled to standalone **WebAssembly** (`dist/ashward.wasm`, ~74 KB, zero external imports). Pixel-art character sheets and props render nearest-neighbor at crisp integer scale inside a full-viewport 1080p world with dynamic camera tracking, tapered HD slash ribbons, layered Sekiro/Dead Cells WebAudio SFX + adaptive procedural music, suppressed browser right-click, an `ESC` pause menu, and full Mouse/Keyboard/Gamepad keybind remapping.

## Deploy on Cloudflare Pages (Zero Build Step)

1. Connect **`sulthankris/ashward`** in Cloudflare Pages.
2. Leave **Build command** empty and set **Build output directory** to `dist`.
3. Every push to `main` automatically deploys live.

## Default Controls (100% Rebindable via `ESC` → Controls & Keybinds)

| Action | Default (Mouse + WASD) | Secondary / Alt | Gamepad |
|---|---|---|---|
| Move | `A` / `D` | `←` / `→` | Left Stick / D-Pad |
| Aim Up / Sky Cleave | `W` | `↑` | Up |
| Aim Down / Pogo / Ward | `S` | `↓` | Down |
| Jump | `Space` | `W` | A / Cross |
| 4-Hit Slash / **Hold** = Charged Cleave | **`LMB`** (Left Click) | `J` | X / Square |
| Perfect Parry (14f + 6f Late Deflect) / Reflect | **`RMB`** (Right Click) | `K` | LB / RB |
| Phase-Dash (i-frames through Crimson!) | `L-Shift` | `L` | B / RT |
| Arcane Arts (25 Mana: Wave / `W+Art` Blink / `S+Art` Ward) | `E` | `I` | Y / Triangle |
| Astral Judgement Ultimate (75 Mana) | `Q` | `U` | LT |
| Pause / Dojo Drills / Keybinds / Settings | `ESC` | `Tab` (Move List) | — |
| Quick Toggles | `R` Retry · `H` Hitboxes · `T` Slow-Mo 50% · `M` Mute | — | — |

Presets included in the in-game Controls menu: **Mouse + WASD**, **Keyboard (WASD + JKL)**, and **Keyboard (Arrows + ZXC)** — plus click-to-rebind for any keyboard key or mouse button (`LMB`, `RMB`, `MMB`, `MB4`, `MB5`) persisted to `localStorage`.

## Building from Source

```sh
blood test && blood test --seeds 50 && blood check && blood lint
blood build --target wasm32-unknown-unknown --emit cdylib -o dist/ashward.raw.wasm
wasm-opt --all-features -Oz dist/ashward.raw.wasm -o dist/ashward.wasm
rm -f dist/ashward.raw.wasm
node scripts/build-web.mjs
```
