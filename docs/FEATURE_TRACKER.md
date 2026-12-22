# AFTERLIGHT — Feature Completion Tracker

✅ done & verified · 🧪 built, awaiting your on-PC verification · 🔨 in progress · ⬜ not started

## Phase 1 — Foundation
| Feature | Status | Verified by |
|---|---|---|
| Project structure, Git config | ✅ | repo layout |
| Input map (KB + mouse) | ✅ | tests: 13 action checks |
| First 3D environment (Founders Cross greybox + Test Yard) | ✅ | tests + screenshots |
| Third-person movement (walk/jog/sprint, camera-relative) | ✅ / 🧪 feel | tests |
| Jumping (coyote time, buffer) | ✅ | tests: height ≈1.28 m, 1 m box yes, 2 m box no |
| Stamina + exhaustion | ✅ | tests |
| Third-person camera + wall collision + zoom | ✅ / 🧪 feel | tests (overhang) + mutation check |
| First-person camera + smooth switching (V) | ✅ / 🧪 feel | tests + screenshot |
| HUD (stamina, crosshair, debug panel) | ✅ | screenshots |
| Respawn on fall | ✅ | tests |
| Automated test suite | ✅ | 51 M1 checks (107 in total with M2) on 4.7.2 and 4.3 |
| Blender configured | 🧪 | instructions in SETUP_GUIDE §7 (not testable here) |

## Phase 2 — Vehicles
| Feature | Status | Verified by |
|---|---|---|
| Interaction system (E to interact, reusable `Interactable`) | ✅ | tests: prompt appears/disappears, E enters |
| First drivable car: Aster Civic Line (VehicleBody3D + VehicleData) | ✅ / 🧪 feel | tests + screenshots |
| Enter / exit vehicle (driver side, passenger side if blocked, speed limit) | ✅ | tests |
| Chase camera (orbit, recentre, look-behind, collision) + bonnet camera (V) | ✅ / 🧪 feel | tests + screenshots |
| Driving physics tuning (accel, brake, steering, suspension, handbrake, reverse) | ✅ / 🧪 feel | tests: 0–100 8.9 s, 100–0 38.6 m, no rollover |
| Speedometer + gear HUD | ✅ | tests + screenshots |
| Flip upright (R) | ✅ | tests |
| Godot Physics vs Jolt measured | ✅ | DEVLOG M2: staying on Godot Physics |
| Garage (store / retrieve) | ⬜ | planned for a later Phase 2 milestone |
| Engine sound | ⬜ | planned |
| More vehicles / damage | ⬜ | later milestones |

## Phase 3–8
| Phase | Status |
|---|---|
| 3 City (roads, traffic, pedestrians, locations) | ⬜ |
| 4 AI (NPC routines, police AI, events) | ⬜ |
| 5 Gameplay (missions, dialogue, economy, inventory, health) | ⬜ |
| 6 City intelligence (consequence engine, memory, persistence) | ⬜ |
| 7 Content (Nova City expansion, regions, campaign, interiors, malls) | ⬜ |
| 8 Release prep (optimisation, settings menu, save/load, Windows export) | ⬜ |
