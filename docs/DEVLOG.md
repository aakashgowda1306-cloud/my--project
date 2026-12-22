# AFTERLIGHT — Development Log

Newest entries first. Each entry: what was done, how it was verified, what's next.

---

## 2026-12-22 — Phase 2: First drivable vehicle (milestone M2)

**Starting point.** You confirmed M1 runs on your PC with Godot 4.7.2.

**Built**
- **Interaction system.** `Interactable` (an Area3D on physics layer 5 with a
  prompt text and an `interacted` signal) and `PlayerInteractor` (a 1.4 m
  sphere on the player that picks the closest, most-in-front target). The HUD
  shows `[E]  <prompt>`. Doors, shops and NPCs can reuse it.
- **Aster Civic Line** by *Aster Motors*, an original compact FWD sedan.
  Greybox body, `VehicleBody3D` + 4 `VehicleWheel3D`. Every tuning number is in
  `data/vehicles/aster_civic_line.tres` (`VehicleData` resource).
- **Driving model:**
  - engine force that fades out toward top speed;
  - automatic Drive/Reverse (hold S when stopped to reverse);
  - brakes, brake overrides throttle, coast braking, and a handbrake that also cuts rear grip;
  - speed-sensitive steering (33° at low speed, 8° at 120 km/h);
  - anti-roll, explicit air drag and downforce;
  - a 5-gear display;
  - brake lights.
- **Enter/exit.** E to get in. E to get out below 15 km/h, on the driver side,
  then the passenger side if that's blocked, then the roof. R flips the car
  upright when it's nearly stopped.
- **Vehicle camera.** Chase camera:
  - follows the car smoothly;
  - mouse orbit that recentres after 1.5 s;
  - C to look behind; wheel zoom 4–10 m;
  - wall collision; a small FOV boost at speed.
  V blends to a bonnet camera.
- **Vehicle HUD.** Speed (km/h), gear, car name, driving controls, and a
  "Slow down to get out" hint. The F3 debug panel shows car data while driving.
- **Tests.** `tests/vehicle_tests.gd` adds 56 checks, for **107 in total**.
  Passing checks now print their measured value too.
- Version bumped to `0.2.0-phase2`.

**Measured (Godot 4.7.2, 60 Hz physics, on a long flat test track the tests build)**
| What | Result |
|---|---|
| 0–60 km/h / 0–100 km/h | 5.1 s / 8.9 s |
| Speed after 30 s (top speed) | 164 km/h (≈166 after 45 s), gear D5 |
| Braking 100 → 0 | 38.6 m, no swerve |
| Brake while still holding W (80 km/h) | down to 9 km/h after 2 s |
| Full-lock turn at 100 km/h | no roll (up.y 1.00), about 5° slip |
| Handbrake turn at 60 km/h | rear slides out 52°, car stays upright |
| Reverse | limited to 31 km/h |
| 15° ramp | drives up onto the 2.6 m platform |
| 30° ramp at 37 km/h | rides 1.7 m up, then stops (bumper hits the slope); does not flip (lowest up.y 0.86) |
| Chase camera under the 2.4 m overhang | stays at y 2.14 (no clipping) |

**Physics engine decision: stay on Godot Physics.** The same car ran the same
scripted drives on Godot Physics and on Jolt. Speeds, braking distances and
steering matched, and neither was unstable. In this one-car test Jolt took
longer (about 321 ms vs 180 ms of wall time for the same run). For one car,
Jolt gives us nothing extra. **Re-measure in Phase 3** when traffic puts dozens
of bodies in the scene; that is where Jolt usually wins.

**Bugs found and fixed while building**
1. *Car accelerated slowly and topped out far too early.* Godot gives every rigid body a
   default `linear_damp` of 0.1/s. On a 1,250 kg car at 130 km/h that's a
   hidden ~4,600 N brake. Vehicles now replace it with 0 and use an explicit
   drag formula instead.
2. *Car rolled over at 100 km/h.* Grip was too high (≈3 g of cornering).
   Grip was lowered to 1.25 / 1.2 and the centre of mass to 0.3 m.
3. *Body sat on the road.* Wheel mounts were moved (raising the body) and the
   suspension stiffened.
4. *Getting out launched the parked car at about 120 km/h.* The player is a
   kinematic body. When it is teleported with collision on, the physics engine
   *sweeps* it from the seat to the exit point and shoves anything in the way.
   This happened even when the exit point was 13 m away. Fix: the player's
   collision turns off as soon as you get in, and comes back only 2 physics
   steps after the exit teleport.
5. *On Godot 4.3, R didn't flip the car.* The transform set from input code was
   overwritten by the physics server. Fix: the reset is now applied inside
   `_integrate_forces` (the correct place to move a rigid body).
6. *Two test bugs.* The braking test still held W; the flip test flipped the car
   inside the road. Both are fixed. The controller also gained "brake overrides
   throttle", with its own test.

**Verified (actually executed, Linux build of the same Godot versions)**
- Test suite on Godot 4.7.2: **107 passed, 0 failed**.
- Test suite on Godot 4.3: **107 passed, 0 failed** (plus the usual 4.3
  shutdown noise, KNOWN_BUGS #2).
- 300-frame headless run of the main scene and a headless editor load: 0 errors.
- Screenshots (OpenGL/Compatibility, virtual display) of:
  - the "[E] Enter Aster Civic Line" prompt;
  - the chase camera at 40 km/h with the speedometer;
  - the bonnet camera;
  - the driving debug panel.

**Not verified here (needs your PC)**
- How it *feels*: steering response, weight, handbrake fun, camera motion with a
  real mouse.
- Frame rate on your GPU with Forward+.

**Next:** see the M2 report. Suggested next milestone: M3 "vehicle polish"
(engine sound, Blender model of the Civic Line, garage) or straight into Phase 3
(roads + traffic).

---

## 2026-11-28 — Phase 1: Foundation (milestone M1)

**Starting state.** The repository contained a single empty `test.txt` on both
`main` and the working branch. No "Prototype 01" ZIP was provided, so there
was no existing player prototype to repair. Phase 1 was built from scratch.
`test.txt` was left untouched (safe to delete whenever you like).

**Built**
- Godot project (`project.godot`), targeting Godot **4.7.2** (current stable).
  Forward+ renderer, physics interpolation on, 60 Hz physics.
- Full input map (WASD, Shift, Ctrl, Space, V, E, wheel, F3, Esc) using
  physical key codes.
- The folder structure from the master plan, with empty folders kept via `.gitkeep`.
- Player: `CharacterBody3D` with walk (2.0 m/s) / jog (4.5) / sprint (7.5),
  jump (≈1.28 m) with coyote time + jump buffer, heavier fall gravity, stamina
  with exhaustion lockout, body turns toward travel direction, respawn when
  falling out of the world, placeholder walking bob.
- Camera: third-person over-the-shoulder with SpringArm3D wall collision,
  mouse-wheel zoom, first-person mode, smooth 0.35 s blend between them (V),
  body hidden in first person, mouse capture/release.
- Nova City "Founders Cross" greybox: crossroads with lane markings and
  sidewalks, Downtown towers, mid-rise block, residential block with a park,
  and a Test Yard (jump boxes 0.5–2 m, 15°/30° ramps, 55° unclimbable slope,
  stairs, overhang, pillars, wall). Generated by a `@tool` script with a
  world-space grid shader.
- HUD: stamina bar, crosshair (first person), F3 debug panel, controls help,
  "click to capture mouse" hint.
- Automated test suite `tests/test_runner.gd` (51 checks).
- Docs: setup guide, architecture, this log, known bugs, feature tracker,
  Phase 2 plan.

**Verified (actually executed, Linux build of the same Godot versions)**
- `--import` and a 300-frame headless run of the main scene: 0 errors, 0 warnings.
- Opening `main.tscn` in the headless editor: 0 errors.
- Test suite on Godot 4.7.2: **51 passed, 0 failed** (exit code 0).
- Test suite on Godot 4.3: **51 passed, 0 failed** (see KNOWN_BUGS #2 for 4.3 shutdown noise).
- Test suite on a fresh clone (no `.godot` cache) after `--import`: 51/51.
- Mutation check: disabling the camera SpringArm collision makes the
  "camera stays below the overhang roof" test FAIL (camera y=4.36), confirming
  the tests detect real breakage.
- Rendered screenshots (OpenGL/Compatibility under a virtual display) of
  spawn, Test Yard, skyline, first person, ramps. Found and fixed heavy
  over-exposure (sun 1.25→1.0, ambient 0.9→0.5, darker palette) and an
  unreadable stamina label (added text outline).

**Not verified here (needs your PC)**
- Real mouse feel and sensitivity, real keyboard input, on-screen frame rate on
  your GPU, the Forward+ (Vulkan) renderer, and the Windows build itself.
  The container has no GPU and no Windows, so those must be checked by you
  using the checklist in the milestone report.

**Decisions**
- Target Godot 4.7.2 (what a beginner downloads today), but keep files 4.3-compatible.
- Stay on Godot Physics for now; evaluate Jolt in Phase 2 with vehicle measurements.
- No autoload singletons yet. Nothing needs global state so far.

**Next:** Phase 2 / M2: first drivable vehicle (see `docs/milestones/M2_FIRST_VEHICLE.md`).
