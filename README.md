# Emberpath

An action-timing fantasy RPG inspired by **South Park: The Stick of Truth** timed strikes & parries, **AdventureQuest Worlds** elemental skills & reactions, **Slay the Spire** branching spire paths, and randomized weapon & armor loot.

## Features
- **Stick of Truth Timing Combat**: Every skill uses an interactive timing command (`flash`, `double_flash`, `sweet_bar`, `mash`) plus active **Block / Parry** on enemy gold glints (`SPACE` / `B` / `Shift`) to cut damage by 75%, restore mana, and counterattack.
- **Elemental Reactions**: Match rotating enemy weaknesses and combine auras for **MELT**, **SHATTER**, **OVERLOAD**, **CRYSTALIZE**, and **AETHER ECHO**.
- **Branching Spire Map**: 8-floor DAG across 3 biomes (*Ashwood Ruins*, *Frost Sanctum*, *Spire Throne*) with Monster, Elite, Camp & Forge, Treasure, Event, and Boss nodes.
- **Randomized Loot & Gear Vault**: 5 rarities (`Common` → `Mythic`), 7 weapon styles, 6 armor styles, affixes like `+ms Timing Window`, `Break Bonus %`, `Elemental Dmg %`, `Cooldown Haste`, and `Lifesteal`. Equip, salvage, temper, and reforge anytime.
- **Installable PWA (Offline Ready)**: Works directly on GitHub Pages with a zero-dependency client-side engine (`public/engine.js`), Web App Manifest, custom icons, and Service Worker caching.
- **Optional Live 4-Player Co-op Server**: Run locally with Node.js for real-time shared rooms with room codes.

## Run Locally (Multiplayer Co-op Server)
```bash
npm install
npm start
```
Then open `http://localhost:3000`.

## Rebuild Client Engine (after editing `src/*.js`)
```bash
node build-client.js
```

## Play as a PWA on GitHub Pages
Open the deployed GitHub Pages URL on Chrome, Safari, Edge, or mobile, then click **Install App** (or **Add to Home Screen** on iOS Safari) to run it fullscreen and offline!
