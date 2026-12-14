# Coastal Drive · Blossom Edition

[Drive the island](https://kabir192003.github.io/3D-Potfolio/)

Kabir Sharma’s interactive portfolio. Drive a rally car between 19 stops on a coastal island, visit Settld, StyleBook AI and WorkHive, or run the eight gates at West Head Circuit. The music is optional.

## Get started

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm test
npm run build
```

Open `dist/index.html` in a browser. This file bundles the game, physics, fonts and music code, so it works offline. Portfolio links require internet access. An offline copy always shows the edition you downloaded. Use the live link above for updates.

## Controls

| Action | Key or gesture |
| --- | --- |
| Drive | Arrow keys or WASD |
| Boost, jump, brake or slide | Shift, Space, B |
| Visit a nearby stop | Enter |
| Open map · travel to a stop | M · choose Go |
| Reset to last stop | R |
| Toggle music, sound horn, save photo | L, H, P |
| Orbit and zoom | Drag, scroll or pinch |

Touch controls appear on smaller screens. Open the map and visit stops 18 and 19 for the cherry grove and timber bridge.

## Editing the game

The simulation uses a fixed 90 Hz time step, a Rapier rigid body, four independent wheel rays and a triangle mesh shared with the terrain renderer. Three.js renders the scene on WebGL 2. A lower frame rate CPU path supports browsers without WebGL. The time trial saves the best time in browser storage.

- Edit `src/content.js` for the portfolio copy, `src/land.js` for terrain and stops, `src/world.js` and `src/exhibits.js` for landmarks, and `src/motor.js` for handling.
- Run `node sim.js` to test suspension, steering, coasting, 19 parking positions and grass recovery.
- Run `node water-test.js` to cross three bridges in both directions and traverse the lagoon with and without boost.
- Run `node laptest.js` for a complete computer-controlled lap. Use `node check.js` for extra driving diagnostics.

## Publishing

Push to `main` to run the tests and rebuild the live site through GitHub Actions. Only the contents of `dist` are published. To run on another static host, set the build command to `npm run build` and the output directory to `dist`. The HTML under `src` is a template and needs the build step.

Third-party notices are in `licenses` and embedded in the offline HTML.
