# ASHWARD

A 2D hi-bit pixel-art boss-rush game featuring a parry-based magic swordsman.  
The entire 60 Hz deterministic combat simulation is written in **[Blood](https://github.com/anomalyco/blood)** (`src/*.blood`) and compiled to standalone **WebAssembly** (`dist/ashward.wasm`, ~73 KB, zero imports). The browser frontend (`dist/`) handles 640×360 hi-bit pixel rendering, punchy WebAudio SFX + procedural adaptive music, and keyboard/gamepad input.

## Deploy on Cloudflare Pages (Zero Build Step)

1. Open the [Cloudflare Pages Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select **`sulthankris/ashward`**.
3. Set:
   - **Production branch:** `main`
   - **Build command:** *(leave empty)*
   - **Build output directory:** `dist`
4. Click **Save and Deploy**. Every future push to `main` automatically deploys live!

## Controls

| Action | Keyboard (Primary / Alt) | Gamepad |
|---|---|---|
| Move | `A` / `D` or `←` / `→` | Left Stick / D-Pad |
| Jump | `W` / `Space` / `↑` | A / Cross |
| 4-Hit Slash Combo | Tap `J` / `Z` | X / Square |
| Charged Rune Cleave | **Hold** `J` / `Z` (0.3s) & release | Hold X / Square |
| Sky Cleave (Up-Slash) | `W` + `J` | Up + X |
| Down-Thrust Pogo | Air `S` + `J` | Air Down + X |
| Perfect Parry (14f + 6f Late Deflect) | `K` / `X` (tap `J` right after for **Flash Counter**) | LB / RB |
| Phase-Dash (i-frames through Crimson!) | `L` / `C` / `Shift` (tap `J` mid-dash for **Dash-Slash**) | B / RT |
| Arcane Arts (25 Mana) | `I` / `V` (Crescent), `W+I` (Blink Strike), `S+I` (Aegis Ward) | Y / Triangle |
| Astral Judgement Ultimate (75 Mana) | `U` / `Q` / `F` (or `K+I`) | LT |
| Runic Riposte (+1 HP) | `I` or `J` next to Staggered boss | Y or X |
| Move List / Hitboxes / Slow-Mo / Mute / Retry | `Tab` / `H` / `T` / `M` / `R` | — |

## The Four Escalating Challengers + Sanctuary Dojo

- **Sanctuary Dojo** — 7 interactive guided lessons + custom dummy behaviors, live frame timing feedback (`PERFECT`, `LATE +Nf`, `EARLY -Nf`), Hitbox overlay (`H`), and 50% Slow-Motion (`T`).
- **I. Veyr, the Cinder Warden** — Master rhythm parrying + Flash Counter, Phase-Dash through Crimson Charges, and Jump / Down-Thrust Pogo over magma floor shockwaves.
- **II. Seraphina, the Astral Weaver** — Master multi-orb Spell Reflection, reading violet Blink Runes, vertical Up-Slash / Air Pogo, and Blink Strike (`W+I`) gap-closing.
- **III. Kaldor, the Iron Juggernaut** — Master shattering Runic Armor with Charged Cleaves / Arcane Arts / Flash Counters, bouncing over seismic waves, and punishing his stuck Meteor Hammer.
- **IV. Malakor, the Eclipse Sovereign** — The final synthesis combining rhythmic 4-hit chain-parries, Spell Reflection, Dash + Pogo, and Phase II Eclipse Aegis breaking.

## Building from Source

Requires [Blood](https://github.com/anomalyco/blood) (`v0.0.26+`), `wasm-opt` (Binaryen), and Node.js:

```sh
blood test
blood test --seeds 50
blood check && blood lint
blood build --target wasm32-unknown-unknown --emit cdylib -o dist/ashward.raw.wasm
wasm-opt --all-features -Oz dist/ashward.raw.wasm -o dist/ashward.wasm
rm -f dist/ashward.raw.wasm
node scripts/build-web.mjs
```
