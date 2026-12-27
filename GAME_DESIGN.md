# Emberpath — Current Game Logic, Skills, Characters & Probabilities

> **Version:** `emberpath-pwa-v18` (commit `fa85513`)  
> **Genre:** Turn-based action-timing RPG (inspired by *South Park: The Stick of Truth* timing commands, *AdventureQuest Worlds* elemental combos, and *Slay the Spire* branching maps)  
> **Party Cap:** Max **3 players** (1–3 humans or 1 leader + up to 2 AI companions)

---

## 1. Character & Progression System (No Classes)

Every player starts as a unified **Adventurer** (`adventurer`). There are no locked classes — players define their build using randomized **Weapons/Armor**, **Level-Up Draft Choices**, and the **5-Element Skill Tree**.

### Base Stats (Level 1)
| Stat | Base Value | Per Level Gain | Gear / Trait Scaling |
|---|---:|---:|---|
| **Max HP** | `275` | `+25` | `+armor.hp + hpBonus affix + bonusMaxHp + 45 (Iron Resolve)` |
| **ATK** | `28` | `+4` | `× (1 + (bonusAtkPct + 16 [Bloodforged Edge]) / 100)` after adding `weapon.atk + atkBonus` |
| **DEF** | `15` | `+2` | `+armor.def + defBonus affix` |
| **Crit %** | `14%` | `0` | Clamped `5%–80%`, `+weapon.crit + crit affix + bonusCrit` |
| **Timing Window** | `0ms` | `0` | `+timingMs affix + bonusTimingMs + 50ms (Quick Reflexes)` |
| **Action Points (AP)** | `0 / 5` | — | Resets to **`0`** at the start of every battle |
| **Skill Points (SP)** | `1` (human) | `+1 SP / level` | Spent in the **5-Element Skill Tree** (`✦ Tree`) |
| **Ember Shards** | `35` | Loot rewards | Used to Temper (`28`), Reforge (`22`), or Events |

### XP Curve & Rewards
- **XP to Next Level:** `100 + (level - 1) × 55`
  - Lv 1→2: `100 XP` · Lv 2→3: `155 XP` · Lv 3→4: `210 XP` · Lv 4→5: `265 XP`
- **Battle XP:**
  - Normal: `65 + tier × 20` (`tier = floorRow + 1`)
  - Elite: `115 + tier × 30`
  - Multi-enemy bonus: **`×1.35` (+35% XP)**
- **Shards:**
  - Normal: `18 + tier × 4` (+10 if multi-enemy)
  - Elite: `34 + tier × 5` (+10 if multi-enemy)
- **Post-Battle Breather:** Surviving allies heal **+14% Max HP**; fallen allies revive at **35% Max HP**.
- **On Level-Up:** `+25 HP` immediate heal, `+1 Skill Point`, and **3 drafted choices** (guaranteed mix of Passive Traits & Skills from `LEVEL_UP_POOL`).

### AI Companions (Max 3 Total Party)
- **Ser Kael** (`ironwarden` starter kit/appearance)
- **Lyra** (`stormweaver` starter kit/appearance)
- **Vex** (`bladecaster` starter kit/appearance)
- Lobby stepper allows **`Solo` (1)**, **`+1` (2)**, or **`+2` (3)**.

---

## 2. Combat Loop & Action Points (AP)

### Strict Turn Order
1. **Humans act first** (in join order)
2. **AI companions act sequentially** (520ms beat each)
3. **Living enemies act sequentially**
4. **Pause beat (650ms)** → next round begins
5. **Victory / Defeat delay:** **`950ms`** (`pendingTransition`) so final attack, hurt flash, particles, and callouts finish before opening the next screen.

### Action Points (AP) — Max `5`
- Starts at **`0 / 5 AP`** every combat encounter.
- **Gain `+1 AP`:** Base `Strike` (first hit), `Guard` (own turn), All-Perfect `Counter`, `Aether Echo` reaction, `Staff` Perfect hit, and `Momentum Flow` trait (40% proc on Perfect).
- **No offensive skill grants AP** — only `Strike` and `Guard` are reliable AP builders.

### Weaknesses & Round Rotation
- Each enemy displays its current **Elemental Weakness** badge on its **left side** (`+38%` damage when matched).
- Weaknesses rotate through each enemy's `weakCycle` every **2 rounds** (on odd rounds `>= 3`).

---

## 3. Timing Mechanics

Both **Attack** and **Defense** share the exact same unified `#timing-widget` bar inside a fixed-height bottom dock (preventing canvas shifts).

### Attack Timing (`STOP!`)
- **Single Block (`single`):** One sweeping needle across a Gold zone (`good`) with a narrow bright white/gold **Perfect Sliver** (`perfect`).
  - `perfect`: **`1.48× + weapon.perfectBonus`** (× chain bonus)
  - `good`: **`1.18×`** (× chain bonus)
  - `miss`: **`0.60×`** (× chain bonus)
- **Double Consecutive Block (`double_block`):** Two separated gold blocks + two slivers on ONE sweep (used by `2▮` skills and `Twinblades` basic attacks).
  - **Both `perfect`:** **`1.72× + weapon.perfectBonus`**
  - **Both hit (`good`/`perfect`):** **`1.30×`** (or `1.44×` if one is `perfect`)
  - **Missed either block:** **`0.35×`** (glancing hit!)
  - Passing an unresolved block by `goodEnd + 0.08` automatically marks it `miss`.
- **Chaining:** Only skills/weapons with `maxChains > 1` (or `Twinblades` `+1 Chain`) chain after a `good`/`perfect` hit.
  - Chain step bonus: **`+14%` per step** (`1 + (chainStep - 1) × 0.14`)
  - Follow-up hit scaling: **`0.52×`** of base hit.
- **Moving Center (`shiftAmp`):** Smooth deterministic sine oscillation shared identically by server and client:
  `offset = sin(progress × 2π × shiftFreq + shiftPhase) × shiftAmp`
  Enabled on `movingCenter` skills, chained follow-ups, and **25%** of non-basic skills.

### Defense Timing (`BLOCK!`)
- Single button with **3 nested outcomes**:
  - **Outer (`50% Block`):** `50%` damage reduction.
  - **Middle (`Full Block`, gold):** **`0` damage taken**.
  - **Inner (`Perfect / Counter`, white sliver):** **`0` damage taken** + increments Perfect counter.
- **All-Perfect Counter:** Landing `PERFECT` on every hit of an enemy's combo launches an automatic **Counter Attack** for `ATK × (0.85 + (totalHits - 1) × 0.35) × (1 + parryBonus%)` and grants **`+1 AP`**.
- **Instant Advance:** Once targeted humans press `BLOCK!`, combat immediately advances to the next hit/round.
- **Normal & Elite Enemies:** Stationary block bar (`shiftAmp = 0`). The `Full Block` zone sits at a **randomized position inside the `50%` range**, and the `Counter` sliver sits at a **randomized position inside the `Full Block` range**.
- **Boss Enemies (Unfrozen):** Live **moving/sliding block bar** (`shiftAmp = 0.12`, `shiftFreq = 1.05` normal / `1.35` heavy).
- **Unfrozen vs. Frozen Block Windows:**

| State | Base Sweep (ms) | Half Spread (±) | Full Spread (±) | Counter Sliver (±) |
|---|---:|---:|---:|---:|
| **Unfrozen (Normal)** | `1260` (+140 hit 1) | `0.145` | `0.062` | `0.021` |
| **Unfrozen (Heavy)** | `1160` (+140 hit 1) | `0.145` | `0.062` | `0.021` |
| **Frozen** | **`1820`** (+140 hit 1) | **`0.250`** | **`0.125`** | **`0.044`** |

---

## 4. Weapon Profiles (`WEAPON_PROFILES`)

| Weapon | Sweep (ms) | Center | Good Half (±) | Sliver Half (±) | Extra Chains | Perfect Bonus | Extra |
|---|---:|---:|---:|---:|---:|---:|---|
| **Runeblade** | `1320` | `0.62` | `0.140` | `0.032` | `0` | `+0%` | Balanced |
| **Greatsword** | `1580` | `0.76` | `0.115` | `0.030` | `0` | `+18%` | Heavy late zone |
| **Twinblades** | `1100` | `0.58` | `0.140` | `0.028` | **`+1`** | `+0%` | **2-block** basic strikes |
| **Staff** | `1360` | `0.50` | `0.145` | `0.042` | `0` | `+6%` | Wide sliver · **`+1 AP`** on Perfect |
| **Warhammer** | `1540` | `0.80` | `0.110` | `0.030` | `0` | `+22%` | Far-end slam |
| **Halberd** | `1260` | `0.70` | `0.130` | `0.032` | `0` | `+10%` | Right-reach zone |
| **Scythe** | `1120` | `0.64` | `0.105` | `0.022` | `0` | **`+32%`** | Razor sliver |

*Speed scaling:* `floorSpeed = 1 - min(0.16, row × 0.022)` · `chainSpeed = 1 - (chainStep - 1) × 0.12` (min `760ms` single / `1180ms` double).

---

## 5. Skills, Buffs, Heals & 5-Element Skill Tree

Players always have **5 combat buttons:** `Strike` (base, +1 AP), **3 active skill slots**, and `Guard` (+Shield, +1 AP).

### Starter Adventurer Skills
| Slot | Skill | Element | AP | CD | Timing | Mult / Effect |
|---:|---|---|---:|---:|---|---|
| **1** | **Ember Brand** | Pyro | `1` | `2T` | `single` | `1.55×` · Inflicts **Burn** (3–4 turns) |
| **2** | **Frost Snare** | Cryo | `2` | `2T` | `double_block` | `1.65×` · Inflicts **Freeze** (easier to block, 2–3T) |
| **3** | **Mend Pulse** | Terra | `1` | `2T` | `single` | **Targeted Ally Heal:** `(ATK × 3.1 + 32) × timingMult` |

### 5-Element Skill Tree (`SKILL_TREE`, 1 SP per Node)

| Element | Tier 1 (Passive Trait) | Tier 2 (Active Skill) | Tier 3 (Capstone Skill) |
|---|---|---|---|
| **🔥 Pyro** | **Smoldering Oil** — Burn stacks up to **5×** (+1 stack on Pyro hits) | **Firestorm** (`2 AP`, 2T, **AoE ALL foes**) — `1.35×` + **Burn** | **Cinder Rupture** (`2 AP`, 2T) — `1.50×`, **`+55%` dmg per Burn stack** |
| **❄ Cryo** | **Glacial Precision** — Frozen foes take **`+25%` dmg** & give `+35ms` timing | **Glacial Wave** (`2 AP`, 2T, **AoE ALL foes**, `double_block`) — `1.25×` + **Freeze** | **Cryo Shatter** (`2 AP`, 2T, `double_block`) — `1.95×`, **`×1.60` vs Frozen** + Armor Break |
| **⚡ Volt** | **Static Overload** — Paralyzed foes take **`+35%` dmg** | **Storm Arc** (`2 AP`, 3T, **AoE ALL foes**, `double_block`) — `1.30×` + **Paralyze** | **Tempest Fury** (`3 AP`, 3T, **AoE ALL foes**, **moving** `double_block`) — `2.00×` + **Paralyze** |
| **◆ Terra** | **Iron Resolve** — **`+45` Max HP** & Guard gives **`+30%` Shield** | **Mending Dew** (`1 AP`, 2T) — **Targeted Ally Heal:** `(ATK × 4.1 + 32) × timingMult` | **Aegis Sanctuary** (`2 AP`, 3T, `double_block`) — **Party Shield** `(ATK × 2.8 + DEF × 1.8) × timingMult` + **`-25%` dmg taken (2T)** |
| **✦ Astral** | **Momentum Flow** — Perfect strikes have **40% chance** to refund **`+1 AP`** | **War Hymn** (`1 AP`, 3T) — **Party Buff:** **`+30%` ATK** (3T) | **All-In Overdrive** (**`ALL AP`**, 3T, **moving** `double_block`) — **`1.0 + 0.65 × apSpent`** |

### Additional Level-Up Draft Pool (`LEVEL_UP_POOL`)
On every level-up, players also pick **1 of 3** options (traits or skills):
- **Traits:** `Pyre Detonation` (`+18%` dmg per Burn stack), `Quick Reflexes` (`+50ms` timing & `+15%` Counter), `Bloodforged Edge` (`+16%` ATK & `+6%` Lifesteal), plus the 5 tree traits.
- **Skills:** `Inferno Lash` (`1 AP`, `double_block`, applies **2 Burn stacks**), `Volt Arc` (`2 AP`, ×2 chain, **Paralyzes**), `War Cry` (`1 AP`, party `+30% ATK` 3T), `Ember Mend` (`2 AP`, `double_block`, **party heal** `ATK × 2.8 + 28`), `Aegis Hymn` (`2 AP`, `double_block`, **party Shield + `-25%` dmg** 2T), plus `Cinder Rupture`, `Cryo Shatter`, `All-In Overdrive`.

---

## 6. Status Effects & Elemental Reactions

### Status Effects on Enemies
- **Burn (`burnStacks`, `burnTurns`):** Max **`3`** stacks (**`5`** with `Smoldering Oil`). Ticks at the start of the enemy's turn for `burnDmg × burnStacks` (`burnDmg = max(12, ATK × 0.28)` normal / `0.38` Perfect). Lasts `3T` (`4T` Perfect).
- **Freeze (`freezeTurns`):** Enemy attacks are **~44% slower** (`1820ms` base) and block zones are **~2× wider** (`fullSpread: 0.125` vs `0.062`). Lasts `2T` (`3T` Perfect).
- **Paralyze (`paralyzeTurns`):** **`65%` chance** to skip the enemy's turn each round (`PARALYZED!`). Landing a `Perfect` hit guarantees the next turn is skipped. Lasts `2T` (`3T` Perfect).
- **Armor Break (`vuln`):** `+30%` incoming damage.
- **Stagger:** `+45%` incoming damage.
- **Elemental Aura:** Lasts `8.5s`; triggers a reaction when hit by a different element.

### Elemental Reactions (`REACTIONS`)
| Combo | Reaction | Effect |
|---|---|---|
| Pyro + Cryo | **MELT** | `1.9×` damage |
| Cryo + Volt | **SHATTER** | `1.35×` damage + Armor Break (`+30%` vuln 6s) |
| Pyro + Volt | **OVERLOAD** | `1.55×` damage + Stun / skip next turn |
| Terra + Any | **CRYSTALIZE** | Party Shield equal to `22%` Max HP |
| Astral + Any | **AETHER ECHO** | `1.45×` damage + **`+1 AP`** |

---

## 7. Damage & Mitigation Formulas

### Player Attack Damage
1. `base = player.stats.atk × mult × (1 + elemPct / 100)`
2. Multipliers:
   - `ATK Buff`: `×1.30`
   - `Weakness`: `×1.38`
   - `Vuln / Armor Break`: `×1.30`
   - `Stagger`: `×1.45`
   - `Pyre Detonation`: `×(1 + 0.18 × burnStacks)`
   - `Glacial Precision`: `×1.25` vs Frozen
   - `Static Overload`: `×1.35` vs Paralyzed
   - `Elemental Reaction`: `rx.dmgMult` (`1.35–1.90`)
   - `Cast Break`: `×1.35 × (1 + parryBonus / 100)`
   - `Crit`: `×1.55` (chance = `stats.crit + (18 if perfect)`)
3. Enemy DEF mitigation: `100 / (100 + enemy.def × 2.2)` (minimum `5` damage).

### Enemy Attack Damage
1. `raw = enemy.atk × hitMult × (0.72 if AoE else 1.0)`
   - `hitMult = attackMult / max(1, totalHits × 0.76)`
2. `50% Block`: `raw × 0.50` · `Full Block / Counter`: **`0`**
3. `DEF Buff` (`Aegis`): `raw × 0.75`
4. Player DEF mitigation: `100 / (100 + player.stats.def × 2.4)` (minimum `1` damage before Shield absorption).

---

## 8. Enemies, Multi-Hit & Scaling

### Enemy Scaling Formulas
- `sizeScale = 1 + (partySize - 1) × 0.58`
- **HP:** `template.baseHp × sizeScale × (1.0 if boss else (0.95 + row × 0.10)) × (0.62 if multi-enemy else 1.0)`
- **ATK:** `template.atk × (0.98 + row × 0.08) × enemyAtkMult`
- **Multi-Enemy Spawn:** Guaranteed **2 enemies** on Floor 2 (`row === 1`); **`50%` chance** on normal fights for `row >= 2`.
- **Enemy Hits Per Turn:**
  - **Normal:** `3` hits (every 3rd turn), `2` hits (even turns), `1` hit (otherwise)
  - **Elite:** `3` hits (even turns), `2` hits (odd turns)
  - **Boss:** Always **`3` hits**
- **AoE Chance:** Heavy attacks (even `attackCount`) are AoE **100%** for Boss/Elite, **`60%`** for Normal.

### Roster (`MONSTERS`)
| Tier | Name | Biome | Base HP | Base ATK | DEF | Weak Cycle | Special (`castMult`) |
|---|---|---|---:|---:|---:|---|---|
| Normal | Mossbound Sentinel | Ashwood | `460` | `42` | `12` | Pyro, Volt, Terra | Quake Fist (`1.85×`) |
| Normal | Cinderfang Alpha | Ashwood | `390` | `46` | `8` | Cryo, Terra, Volt | Blazing Lunge (`2.00×`) |
| Normal | Hollow Stalker | Ashwood | `425` | `44` | `11` | Pyro, Astral, Cryo | Reaping Arc (`1.95×`) |
| Normal | Rimeguard Templar | Frost Sanctum | `690` | `58` | `16` | Pyro, Volt, Astral | Glacial Cleave (`2.05×`) |
| Normal | Cryo Revenant | Frost Sanctum | `610` | `62` | `11` | Volt, Pyro, Astral | Shivering Volley (`2.10×`) |
| Normal | Galebound Drake | Frost Sanctum | `750` | `60` | `14` | Terra, Cryo, Pyro | Tempest Breath (`2.10×`) |
| Normal | Basalt Executioner | Spire Throne | `960` | `74` | `20` | Cryo, Volt, Astral | Molten Slam (`2.20×`) |
| Normal | Ashen Harbinger | Spire Throne | `850` | `78` | `14` | Cryo, Terra, Volt | Solar Condemnation (`2.30×`) |
| Elite | Ancient Ironbark | Ashwood | `920` | `60` | `19` | Pyro, Astral, Volt, Cryo | Root Cataclysm (`2.30×`) |
| Elite | Valyra, Storm Herald | Frost Sanctum | `1220` | `74` | `21` | Terra, Cryo, Pyro, Astral | Judgment Bolt (`2.40×`) |
| Elite | Brimstone Sovereign | Spire Throne | `1550` | `84` | `24` | Cryo, Volt, Terra, Astral | Hellfire Nova (`2.45×`) |
| Boss | Ignis, the Spire Wyrm | Spire Throne | `2450` | `86` | `24` | Cryo, Volt, Terra, Astral, Pyro | Cinderfall Apocalypse (`2.60×`) |
| Boss | Aetherius, Hollow Crown | Spire Throne | `2700` | `92` | `26` | Pyro, Cryo, Volt, Terra, Astral | Shatter the Firmament (`2.70×`) |

---

## 9. Probabilities Summary

### Loot Rarity Weights & Luck Formula
| Rarity | Base Weight | Stat Mult | Affixes | Salvage | Luck Added (`effLuck = bonusLuck + tier × 1.0`) |
|---|---:|---:|---:|---:|---|
| **Common** | `62.0` | `1.00×` | `1` | `8` | `+0` |
| **Uncommon** | `25.0` | `1.24×` | `2` | `18` | `+0` |
| **Rare** | `10.0` | `1.52×` | `3` | `36` | `+effLuck × 0.22` |
| **Epic** | `2.5` | `1.88×` | `4` | `65` | `+effLuck × 0.11` |
| **Mythic** | **`0.5`** | `2.35×` | `5` | `120` | `+effLuck × 0.03` |

*Empirical distribution (2,000 Floor 2 rolls, `bonusLuck = 2`):* Common **62.8%**, Uncommon **22.9%**, Rare **10.5%**, Epic **2.9%**, **Mythic 0.95%**.

### Drop Chances
- **Normal Fight:** **`85%`** chance for 1 item (`15%` XP + Shards only); `bonusLuck = 2`, `minRarity = common`.
- **Elite Fight:** **`100%`** chance for 1 item (`minRarity = uncommon`, `bonusLuck = 14`) + **`25%`** chance for a 2nd opposite-slot item (`minRarity = common`, `bonusLuck = 8`).
- **Boss Fight:** **`100%`** guaranteed drop (`minRarity = rare`, `bonusLuck = 28`).
- **Slot Split:** `52%` Weapon / `48%` Armor.

### Map Node Generation (8 Rows, No Campfires)
- **Row 0:** Always `Monster` (3 choices)
- **Row 3:** Guaranteed mix of `Treasure`, `Elite`, `Event`, `Monster`
- **Row 6 (Pre-Boss):** `Elite`, `Treasure`, `Event` (**no Campfire nodes**)
- **Row 7:** `Boss`
- **Other Rows:** `Monster` **50%** · `Event` **22%** · `Elite` **15%** · `Treasure` **13%**
- **Branching edge chance:** `72%` chance to connect to a second adjacent node.

### Combat RNG Summary
- **Multi-enemy spawn (row ≥ 2):** `50%` (row 1 is `100%`)
- **Paralyze turn skip:** `65%` (guaranteed on Perfect infliction)
- **Momentum Flow AP refund (on Perfect):** `40%`
- **Non-basic skill moving center:** `25%` (always on `movingCenter` skills & chains)
- **Heavy enemy AoE (Normal):** `60%` (`100%` Elite/Boss)
- **Crit bonus on Perfect strike:** `+18%` flat crit chance
- **Event "Sealed Crate" jackpot:** `52%` Epic/Mythic loot · `48%` trap (`-18%` Max HP)
