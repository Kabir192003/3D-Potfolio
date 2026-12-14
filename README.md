# Coastal Drive · Copper Ridge 4×4

[Drive the island](https://kabir192003.github.io/3D-Potfolio/) · [Start Copper Ridge](https://kabir192003.github.io/3D-Potfolio/?trail=run) · [Explore without a timer](https://kabir192003.github.io/3D-Potfolio/?trail=explore)

Kabir Sharma’s interactive portfolio. Drive a lifted 4×4 between 20 stops on a coastal island, visit Settld, StyleBook AI and WorkHive, or run the eight gates at West Head Circuit. The music is optional.

## Copper Ridge

Drive south through the middle arch at Copper Strand, or open the map and choose Copper Ridge. Run all 803 metres through 17 sectors, follow the flags in order and watch the local map for the next turn. Recovering returns you to the last gate with a five-second penalty. The fastest finish is stored in this browser.

The map also offers untimed practice. Try a slow approach to the [rock steps](https://kabir192003.github.io/3D-Potfolio/?trail=red-cut), stay out of the softest parts of the [peat bog](https://kabir192003.github.io/3D-Potfolio/?trail=peat-bog), then cross the [fallen timber](https://kabir192003.github.io/3D-Potfolio/?trail=sawpit) and wash off the mud at [Otter Ford](https://kabir192003.github.io/3D-Potfolio/?trail=otter-ford).

## Get started

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm test
npm run build
```

Open `dist/index.html` in a browser. This file bundles the game, physics, fonts and music code, so it works offline. Portfolio links require internet access. An offline copy always shows the edition you downloaded. Use the live link above for updates.

## Controls

Open **Controls and settings** for the driving guide. To use an Xbox or PlayStation controller, focus the game and press a button. The browser must support the standard Gamepad API mapping. Vibration is optional and depends on the device and browser.

| Action | Keyboard or mouse | Xbox / PlayStation |
| --- | --- | --- |
| Steer | Left and right or A and D | Left stick |
| Accelerate | Up or W | RT / R2 |
| Brake, then reverse | Down or S | LT / L2 |
| Handbrake | B | B / Circle |
| Boost | Shift | RB / R1 |
| Jump | Space | X / Square |
| Select or visit | Enter | A / Cross |
| Reset or recover | R | Y / Triangle |
| Open map | M | View / Share |
| Open menu | Esc | Menu / Options |
| Toggle music | L | Press left stick |
| Horn | H | LB / L1 |
| Camera | Drag, scroll or pinch | Right stick, press to centre |

On a phone, hold it in landscape and tilt it like a steering wheel. Use the right pedal to accelerate (press higher for more throttle) and the left pedal to brake, then reverse. The Tilt button switches the gyroscope off and brings back an on-screen stick. iPhones ask for motion permission the first time you press a pedal.

Beyond the island, causeways lead to three more regions: the Dune Sea (west), Frostpeak (east) and the Ashlands (south). Each has its own tyre grip, dust and body tint. Add `?at=x,z` to the address to start at a world position.

Use the D-pad to move through menus and B or Circle to go back. Press P on a keyboard to save a photo. Touch controls remain available on small screens.

## Editing the game

The simulation uses a fixed 90 Hz time step, a Rapier rigid body, four independent wheel rays and a triangle mesh shared with the terrain renderer. Three.js renders the scene on WebGL 2. A lower frame rate CPU path supports browsers without WebGL. The time trial saves the best time in browser storage.

- Edit `src/content.js` for the portfolio copy, `src/land.js` for terrain and stops, `src/world.js` and `src/exhibits.js` for landmarks, and `src/motor.js` for handling.
- Run `node sim.js` to test suspension, steering, coasting, parking positions and grass recovery.
- Run `node water-test.js` to cross three bridges in both directions and traverse the lagoon with and without boost.
- Run `node laptest.js` for a complete computer-controlled lap. Use `node check.js` for extra driving diagnostics.
- Edit `src/trail.js` for the shared trail profile, gates and timing, `src/ridge.js` for course scenery and `src/pad.js` for controller inputs.
- Run `node trailtest.js` to drive all 17 sectors, check the approach from Copper Strand, test recovery and verify practice spawns.
- Run `node padtest.js` to check simulated Xbox and PlayStation inputs, including disconnects.

## Publishing

Push to `main` to run the tests and rebuild the live site through GitHub Actions. Only the contents of `dist` are published. To run on another static host, set the build command to `npm run build` and the output directory to `dist`. The HTML under `src` is a template and needs the build step.

Third-party notices are in `licenses` and embedded in the offline HTML.
