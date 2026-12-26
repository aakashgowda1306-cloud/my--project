# Neon Syndicate (browser prototype v3)

An original open-world neon city action game. Vantage City is run by three gangs; take their turf.

## How to play
1. Download `index.html` (or the whole repo) to your laptop.
2. Double-click `index.html` to open it in Chrome or Edge (internet needed the first time: it loads the 3D library).
3. Click to play with keyboard and mouse, or tap to play on a phone or tablet (see below).

### On a phone or tablet
Open the game's link in Chrome (Android) or Safari (iPhone), turn the phone sideways and tap to play.
Touch controls appear automatically:

| Control | Action |
|---|---|
| Left thumb (anywhere on the left side) | Move / drive. Push all the way to sprint |
| Right thumb (drag on the right side) | Look around and aim |
| FIRE | Shoot. Slide your thumb on it to aim while shooting |
| CAR / EXIT | Steal a car / get out (glows yellow when you can) |
| JUMP / BRAKE | Jump on foot, handbrake in a car |
| RELOAD | Reload |
| Gun button | Switch weapon (also shows your ammo) |
| BUY GUN / ARMOR | Appear when you stand in the gun shop |
| II | Pause, change graphics, sound on/off |


| Key | Action |
|---|---|
| W A S D | Move / drive |
| Mouse | Look and aim |
| Left click | Shoot (works from cars too: drive-by) |
| 1 2 3 / mouse wheel | Switch weapon |
| R | Reload |
| Shift | Sprint |
| Space | Jump / handbrake |
| F | Steal / exit car |
| E | Buy the next gun at the gun shop |
| Q | Buy armor at the gun shop |
| M | Sound on / off |
| G | Graphics quality (High / Medium / Low) |
| Esc | Pause |

## Goal
Wipe out all three gangs (Pink Vipers, Green Jackals, Orange Wraiths) to take over Vantage City.
Each turf you clear pays $1,000; gang members drop cash.

## New in v3
- **Phone and tablet controls**: an on-screen stick, buttons and drag-to-look. Opens fullscreen in landscape.
- **Graphics setting** (High / Medium / Low): pick Low if the game is choppy on your phone or laptop. Your choice is remembered.
- Phones start on Medium graphics with fewer people on the streets, so the game runs faster.
- The game pauses when you switch to another app.

## New in v2
- **Story missions** from **Vex** (yellow beam near the start):
  1. *Wheels*: steal a purple sports car and deliver it to the garage without wrecking it ($800).
  2. *Debt Collector*: take out Rico and his bodyguards, then lose the cops ($1,200).
  3. *Neon Rush*: hit 7 checkpoints in 80 seconds ($1,500).
- **Weapons**: pistol (free), SMG ($400), shotgun ($900). Buy them at the **gun shop** (cyan beam). Armor ($250) absorbs most damage.
- **Police cars**: at 2+ stars cruisers chase you along the streets, ram your car, shoot from the window, and drop officers when you're on foot. You can steal a stopped cruiser (that earns another star).
- **Car damage**: cars break from crashes and bullets, catch fire below 25%, then explode. Get out before it blows!
- **Sound**: gunshots, engines, sirens, explosions, rain and a synthwave beat, all generated in the browser (no audio files).

## Rules of the street
- Gunfire outside gang turf, or killing civilians or police, earns wanted stars (up to 5).
- More stars means more police. Break line of sight long enough and you lose them.
- Police don't patrol gang turf. You must lose the cops before Vex gives you a job.
- Health slowly comes back when you avoid damage; green crosses heal you.
- If you die you respawn at the hospital, pay 10% of your cash, and fail any active mission.

## Next versions (ideas)
- A save game, an in-game phone menu
- More missions and a battle-royale mode
- Then the full rebuild in Unreal Engine 5
