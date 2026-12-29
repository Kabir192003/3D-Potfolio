# Downtown Drive

[Drive the highlands](https://kabir192003.github.io/3D-Potfolio/) · [Start Copper Ridge](https://kabir192003.github.io/3D-Potfolio/?trail=run) · [Explore without a timer](https://kabir192003.github.io/3D-Potfolio/?trail=explore)

An open-world driving game for laptops and desktops: a highland valley, eight country districts and Hoshimi City. Race seven rivals, hit speed traps, link drifts and near misses into skill chains, and spend the credits on your cars. Everything runs in the browser from one file.

The **home screen** leads to the festival (races and stunts), the garage, the world map, your driver profile and the settings.

Choose a car in the **Garage** (G). Each has its own engine, gearbox, weight, suspension and tyres:

| Car | 0–100 km/h | Top speed | Drive |
| --- | --- | --- | --- |
| Valdner Bastion | 4.2 s | 220 km/h | All wheels |
| Takumo Ridgeway | 9.8 s | 180 km/h | All wheels |
| Granton Summit | 9.8 s | 180 km/h | All wheels |
| Granton Stockman | 9.7 s | 180 km/h | All wheels |
| Takumo Drover | 10.2 s | 195 km/h | Rear |
| Hoshimi Pip | 8.3 s | 145 km/h | Rear, electric |
| Halden Merlin | 2.9 s | 330 km/h | Rear |
| Valdner Regent | 4.8 s | 250 km/h | All wheels |
| Valdner Monarch | 3.9 s | 300 km/h | Rear |
| Fellside Warden | 5.7 s | 191 km/h | All wheels |
| Ironwood Drifter | 7.5 s | 177 km/h | All wheels |
| Reinholt Tessera | 3.7 s | 290 km/h | Rear |
| Reinholt Tessera Club | 3.7 s | 307 km/h | Rear |
| Orvane Nocturne | 3.4 s | 305 km/h | All wheels |
| Stahlberg Apex | 2.9 s | 296 km/h | Rear |
| Vescari Solenne | 2.7 s | 340 km/h | Rear |

The times are measured in the game. The garage has twelve kinds of upgrade, nineteen tuning sliders, and paint, finish, wheel and window colours. Parts and sliders change the figures the physics runs on, so a change in the garage is a change on the road.

Each body comes in two versions: the full model for the car you drive (`models/`) and a light copy for rivals, shadows and low graphics settings (`models/lite/`).

Every car also has its own engine sound. `src/engine.js` builds it from the layout of the real engine: number of cylinders, firing order, exhaust, turbo or supercharger, and gearbox. The sounds are generated, not recorded. Press **Rev the engine** in the garage to hear one. Bodies are made from openly licensed models with `tools/cars/convert.py` (Blender) and credited in the garage and in `licenses/cars.txt`. The makes and names of the cars are made up, and the bodies carry no badges; the short ids in the code (`g63`, `m4`) only keep saved progress working.

Try the practice yard to knock over cones, split crates and scatter tyre stacks. Hard impacts also break the timber rails and striped markers beside country roads. Use **Esc → Restore world** to put them back.

**Chase** is the default view. It pulls back under power, dives under braking and widens with speed. Drag to rotate and use the wheel to zoom. Press **C** or the right stick to centre it. The settings offer Orbit and Overview, graphics quality, motion blur, time of day, the driving line, rival skill and sound levels. Press **F** to see the frame rate and **P** to save a photo.

## Events

- **Races.** Sixteen events: road, dirt, street and drag races, and a tour of the whole map. Drive into a ring of light and press **Enter**, or start from the festival screen. Seven rivals drive cars matched to yours on the same physics figures. Four skill levels change the pay.
- **Speed traps, speed zones and drift zones** give up to three stars each.
- **Skill chains.** Drifts, near misses, jumps and speed add up while you keep going. A crash loses the chain.
- **Time trials.** Country rallies, a hill climb and the Copper Ridge trail, against the clock.

Races and stunts pay credits and XP. Levels pay credits and unlock paint. Progress is saved in this browser.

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

Open `dist/index.html` in a browser. This file bundles the game, physics, fonts and music code, so it works offline. Car bodies are separate files in `dist/cars`, which a browser only loads from a web server; without one, every car wears the Highland’s body. An offline copy always shows the edition you downloaded. Use the live link above for updates.

## Controls

To use an Xbox or PlayStation controller, focus the game and press a button. The browser must support the standard Gamepad API mapping.

| Action | Keyboard or mouse | Xbox / PlayStation |
| --- | --- | --- |
| Steer | Left and right or A and D | Left stick |
| Accelerate | Up or W | RT / R2 |
| Brake, then reverse | Down or S | LT / L2 |
| Handbrake | Space or B | RB / R1 |
| Manual or automatic gearbox | Q | Y / Triangle |
| Shift up, shift down (manual) | E, X or full stop, comma | A, X / Cross, Square |
| Sport mode and launch control | Shift | LB / L1 |
| Select, start a race | Enter | A / Cross |
| Back to the road or the last gate | R | Hold D-pad left |
| Back, close a panel | Esc | B / Circle |
| Menu | Esc | Menu / Options |
| Map | M | View / Share |
| Garage | G | |
| Lighting (DRLs only, normal beam, high beam) | L | D-pad up |
| Left, right blinker | [ and ] | D-pad left, right |
| Hazard lights | J | Hold D-pad right |
| Settings | T | |
| Quick controls | O | Hold D-pad up |
| Minimise the map and speedometer | U | |
| Horn | H | D-pad down |
| Music | N | Press left stick |
| Look around | Drag, scroll | Right stick |
| Centre the camera | C | Press right stick |
| Frame rate, photo | F, P | |

In menus, move with the arrow keys or the D-pad and change tabs with Q and E or the shoulder buttons.

Add `?at=x,z` to the address to start at a world position.

## Editing the game

The simulation uses a fixed 90 Hz time step, a Rapier rigid body, four independent wheel rays and a triangle mesh shared with the terrain renderer. Three.js renders the scene on WebGL 2. A lower frame rate CPU path supports browsers without WebGL. The time trial saves the best time in browser storage.

- Edit `src/mainland.js` for highland roads, `src/backcountry.js` for scenery, `src/content.js` for the driving guide, `src/land.js` for terrain and stops, `src/world.js` and `src/exhibits.js` for landmarks, `src/cars.js` and `src/roster.js` for the data of each car, `src/drivetrain.js` for engine, gearbox, brakes and tyres, and `src/motor.js` for suspension and body.
- Run `node drive-test.js` to check camera persistence, driver rewards, collision streaming, acceleration, brake response and breakable props.
- Run `node performance-test.js` to measure 0–60 mph, the quarter mile, top speed, stopping distance and skidpad grip of every car against published road tests. They are met on a test pad; the roads of the game have more grip.
- Run `node engine-test.js` to render every engine without a browser and check its firing note, volume and gearshifts. Edit `src/engine.js` to change how a car sounds.
- Run `node race-test.js` to drive whole races against rivals, compare a stock and an upgraded car, and check stunts, skill chains and the shop.
- Edit `src/series.js` for races, `src/stunts.js` for traps and zones, `src/tuning.js` for upgrades and sliders, `src/race.js` for rivals, `src/play.js` for the rules that tie them together, and `src/menu.js`, `src/hud.js` and `src/showroom.js` for the screens and the garage.
- Run `node opentest.js` to check road access, tyre surfaces and computer-driven passes through all five country sprints.
- Run `node sim.js` to test suspension, steering, coasting, parking positions and grass recovery.
- Run `node water-test.js` to cross three bridges in both directions and traverse the lagoon in normal and sport mode.
- Run `node laptest.js` for a complete computer-controlled lap. Use `node check.js` for extra driving diagnostics.
- Edit `src/trail.js` for the shared trail profile, gates and timing, `src/ridge.js` for course scenery and `src/pad.js` for controller inputs.
- Run `node trailtest.js` to drive all 17 sectors, check the approach from Copper Strand, test recovery and verify practice spawns.
- Run `node padtest.js` to check simulated Xbox and PlayStation inputs, including disconnects.

## Publishing

Push to `main` to run the tests and rebuild the live site through GitHub Actions. Only the contents of `dist` are published. To run on another static host, set the build command to `npm run build` and the output directory to `dist`. The HTML under `src` is a template and needs the build step.

Third-party notices are in `licenses` and embedded in the offline HTML.
