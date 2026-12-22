# CRASH RATED — Night of the Dreadlight

A top-down arcade driving game that runs in the browser (skunkworks codename *RelianceDreadlight*).

The Dreadlight Syndicate is ram-raiding the city. You drive the interceptor. Every bollard on the road is
either an obstacle or a weapon: decorative posts you can smash through, and crash-rated posts that stop
anything — including you. Lure raiders into crash-rated bollards, fire Drop-Posts behind you, and bait the
armored Dreadnought into a charge it can't survive.

## Run it

It's plain ES modules with zero dependencies and no build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000      # or: npx serve .
```

Then open http://localhost:8000. You can't open `index.html` straight from disk, because browsers block ES
modules over `file://`. Any static host (GitHub Pages, S3, Netlify) works as-is.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Steer / gas / brake | Arrows or WASD | Left stick / D-pad, RT / LT |
| Nitro boost | Space | A |
| Drop-Post (fires a crash-rated post behind you) | X or Z | B / X / bumpers |
| Start | Enter | Start |
| Insert coin | C | Select |
| Pause | P or Esc | |
| Mute / CRT filter / Fullscreen | M / V / F | |

### Phones and tablets

Touch-first devices get on-screen controls automatically: slide the left thumb to steer, with NITRO, DROP and
BRAKE under the right thumb. Gas is automatic. Landscape shows the full cabinet; portrait zooms in on the road.
All of it lives in `src/ui/touch.js`, which desktops never load.

## How it plays

- **Goal:** reach each world's **Danger Zone** before the clock runs out. Checkpoints add time. Then beat the **Dreadnought**.
- **Armor** works as health. At 0% the car is wrecked and you lose a life. 3 lives, extra cars at 30k and every 75k after, plus arcade-style continues.
- **Bollards:**
  - **Decorative:** smash through. −5% armor, +50 points.
  - **Removable:** knocks flat. −12% armor, heavy slowdown.
  - **Lighted:** lights the road at night. −8% armor, −100 points.
  - **Automatic:** rises and falls on a cycle. The amber ring warns you it's coming up. Solid when raised.
  - **Crash-rated:** a dead stop. Up to −44% armor.
- **Raiders** (Rammer, Tailgater, Dropper, Blocker) are stopped cold by crash-rated bollards. 1000 points × chain multiplier.
- **The Dreadnought** steers around posts. It's only vulnerable while charging, when it flashes red and locks its lane, or when it hits a Drop-Post.
- From **World 4** the Dreadnought can follow one charge straight away with a second, faster one. From **World 5** raider escorts ride in with it.
- **Five worlds:** Downtown Dusk → Harbor Night → Stadium Gameday → Capitol Quarter → Neon Expressway. After that, Lap 2 loops back faster, with more crash-rated posts and smarter raiders.

## Tech notes

- **Everything is generated in code.** There are no image or audio files. Sprites are pixel maps, the font is a hand-built 5×7 bitmap, and the music comes from a Web Audio subtractive synth and drum machine with a step sequencer. There are seven original tracks with adaptive layers (arpeggio intensity tracks speed, the bass grits up at low armor, and audio muffles on pause).
- The game renders internally at 768×432 with a fixed 60 Hz simulation, so it plays the same on 60 Hz and 144 Hz monitors. A WebGL CRT shader handles presentation (curvature, scanlines, bloom, chromatic aberration, aperture mask). The `V` key turns it off.
- High scores and settings are saved in `localStorage`.

```
src/
  main.js            boot, attract cycle, play loop, high-score flow
  core/              util, input, bitmap font, sprites, CRT presenter
  audio/             synth engine, songs, sequencer, sound effects
  game/              worlds/bollard data, level + pattern generator, enemies, AI, game rules, renderer
  ui/                side-panel HUD, full-screen arcade pages
```

### Dev flags

- `?world=3` starts on a given world.
- `?autopilot` lets the attract-mode AI drive a real game.
- `?touch` forces the touch controls on, `?touch=0` forces them off.
- `?turbo` lets slow or headless browsers catch up in real time.
- `window.CR` exposes the current state for debugging.

### Branding

The Reliance Foundry logo and icon in `assets/brand/` are the official vector masters from the
RelianceFoundryReimagined repo (`src/assets/img/`). They're only ever scaled uniformly, never recoloured
or redrawn. The reversed icon is the primary icon with Cast Iron swapped to white, which is the guide's own
reversed variant. The brand appears on a "presents" splash page (after boot and in the attract loop), on the
title screen, in the side panel and as the favicon. Bollards use the brand palette: crash-rated in Vermilion,
decorative in Cast Iron with Mustard trim, and removable in Mustard. Brand colours live in `src/core/brand.js`.
