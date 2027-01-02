# Zhang Haozhe · Mechanical design portfolio

[View the portfolio](https://josezhz.github.io/mechanical-design-portfolio/) · [Browse projects](https://josezhz.github.io/mechanical-design-portfolio/#work) · [Watch the aircraft studies](https://josezhz.github.io/mechanical-design-portfolio/#aircraft-controls)

The site is plain HTML, CSS and JavaScript. Each study has a permanent link. All imagery, fonts, video and the report are stored locally so the site also works offline.

## Projects

| Study | What to look for |
| --- | --- |
| [AgriFly](https://josezhz.github.io/mechanical-design-portfolio/#eic-detail) | Drone-based solution for vertical farm monitoring with a forward-facing camera and curved propeller guards. |
| [X-525 aircraft](https://josezhz.github.io/mechanical-design-portfolio/#aircraft-detail) | Aircraft turntable, control surface animations, dimensioned drawing, [structural analysis report](assets/aircraft-design-report.pdf) and [Fluent airflow study](https://josezhz.github.io/mechanical-design-portfolio/#x525-cfd). |
| [KEVIN 3.3.0 AUV](https://josezhz.github.io/mechanical-design-portfolio/#underwater-detail) | Zhang Haozhe designed the soft gripper and hydrophone unit. [Explore the 24-part hydrophone case](https://josezhz.github.io/mechanical-design-portfolio/#hydrophone-case). The team vehicle and external frame provide context for both subsystems. |
| [DIY 3D printer enclosure](https://josezhz.github.io/mechanical-design-portfolio/#mk4s-detail) | Side-by-side CAD and workshop views of the Prusa MK4S enclosure with corner, hinge and extrusion details. |
| [Gravity roller conveyor](https://josezhz.github.io/mechanical-design-portfolio/#n2-detail) | Ten rollers on a one-metre support frame, a roller and shaft detail, and a separate controller study. |
| [MoCap drone control](https://josezhz.github.io/mechanical-design-portfolio/#micro-drone-detail) | Rotate the [brushed V1](https://josezhz.github.io/mechanical-design-portfolio/#mocap-assembled) and [brushless V2](https://josezhz.github.io/mechanical-design-portfolio/#mocap-v2), separate their frame components, inspect the infrared camera conversion and [watch the flight tests](https://josezhz.github.io/mechanical-design-portfolio/#mocap-flight). |
| [SolarFly v2](https://josezhz.github.io/mechanical-design-portfolio/#solar-detail) | [Watch the complete quadrotor](https://josezhz.github.io/mechanical-design-portfolio/#solar-motion) as its 30 panels unfold and fold. Inspect the folded and deployed configurations, [auxetic linkage](https://josezhz.github.io/mechanical-design-portfolio/#solar-linkage), airframe and avionics. |

Each study opens on an interactive 3D model. Drag to rotate, pinch to zoom or use the controls to reset and expand the view. Shift-drag pans the model. With a model focused, the arrow keys rotate it, + and − zoom, Home resets the view and Enter toggles the expanded view. Tap a smaller component to inspect it at full size. Select **Render** to open the original still.

The X-525 CAD viewer uses the original MA4701 Fusion assembly, including its linked wings and engines, control surfaces and extended landing gear. The display mesh comes from a STEP AP242 export. The tail graphic comes from the original fuselage design. The Fluent viewer uses the separate gear-up reconstruction from the aircraft drawings.

KEVIN’s vehicle and underside views share a display mesh with all 144 bodies. In the [hydrophone case](https://josezhz.github.io/mechanical-design-portfolio/#hydrophone-case) and team frame views, select **Assembled** or **Exploded** to move the parts while keeping the viewing angle. Both controls also work in the expanded view. Select **Labelled view** to inspect the case callouts.

AgriFly, the MK4S enclosure and the conveyor have 11 studio renders at 2520 × 1680. The [before-and-after comparisons](Comparisons/) pair each new render with its previous view. Some camera angles differ.

The Blender models for these three studies use Fusion geometry, component dimensions and photographs. Reconstructed details include small fittings, propeller surfaces, enclosure hardware and controller markings.

The X-525 airflow study compares [unpowered](assets/x525-speed-off.webp) and [powered](assets/x525-speed-on.webp) nacelles on the same 553,721-cell half model. At 60 m/s and zero angle of attack, a uniform 3.0 kPa pressure rise across each actuator disk raised mean axial speed at the disk from 45.2 to 80.2 m/s. The two engines share the same setting by symmetry. The assumed pressure rise illustrates the effect of a fan. The steady, inviscid model omits blade rotation, combustion and skin friction and cannot establish engine performance or total drag.

In the [interactive airflow viewer](https://josezhz.github.io/mechanical-design-portfolio/#x525-cfd), drag to rotate the X-525, pinch to zoom or use the controls to expand the view. With the canvas focused, use the arrow keys to rotate, + and − to zoom, Space to pause and Home to reset the view. Switching the disks on or off changes the streamlines and the speed section together while preserving the camera angle.

The 3D viewer animates markers at one eighth of the travel speed exported from the two steady Fluent solutions. Colour indicates local speed on a 45–95 m/s scale, with end colours for values outside this range. ANSYS Fluent 2026 R1 Student rendered the original [powered streamlines](assets/x525-streamlines.webp), [surface pressure](assets/x525-pressure.webp), [nacelle pressure section](assets/x525-nacelle.webp), speed comparisons and [camera sweep](assets/x525-streamlines.mp4). Those files remain available without WebGL. The geometry is a separate reconstruction from the aircraft drawings.

The [SolarFly video](assets/solar-panel-unit.mp4) and [looping GIF](assets/solar-unfold-fold.gif) show the same 2.83-second cycle from a fixed camera. The 1080p video runs at 24 fps. Select half speed or pause and use the slider’s arrow keys to step through individual frames.

The [MoCap comparison](assets/mocap-cad-pair.webp) shows the two drones at the same scale. Adjacent motors are 84 mm apart on V1 and 44 mm apart on V2. Both designs keep the side markers 100 mm apart. Select **V1 frame** or **V2 frame**, then **Exploded** or **Assembled** to see how the printed parts fit. Blue highlights the [V1 battery and LED carrier](https://josezhz.github.io/mechanical-design-portfolio/#mocap-exploded) and the [V2 battery holder with integrated landing legs](https://josezhz.github.io/mechanical-design-portfolio/#mocap-v2-structure).

The V1 frame, carrier and cell use the original SOLIDWORKS geometry. V2 uses the [frame, battery holder and ESP holder](https://github.com/josezhz/mocap-drone-control/tree/d99c4fb3f69249001461539b57787682f199aba2/3dp-parts/drone) from the Betaflight branch. The display models simplify motor and propeller details, electronic packages and fasteners. The photographs show the wiring, tape and elastic bands omitted from the CAD views. The project code covers the [brushed ESP-Drone](https://github.com/josezhz/mocap-drone-control) and the [brushless Betaflight version](https://github.com/josezhz/mocap-drone-control/tree/feature/betaflight-fc). The silent test videos show take-off and landing in sequence, plus a separate horizontal position-hold test.

Thumbnail logos identify the CAD software used for the models. KEVIN, SolarFly and both MoCap assemblies use SOLIDWORKS. AgriFly, the X-525 and its control surfaces, the printer enclosure and the conveyor use Autodesk Fusion. The application icons belong to Dassault Systèmes and Autodesk respectively.

The cover starts with the landing gear extended and alternates with the in-flight view every five seconds. Visitors can pause the slideshow or choose either view. These two original renders come from the opening and closing slides of *X-525 Bridging the Gap*. Select the aircraft to open the full study. The KEVIN gallery opens with a three-quarter render of the team vehicle. It also includes the underside, close-ups of the soft gripper, hydrophone unit and arm linkage, original SOLIDWORKS views and a separate team frame reference with assembled and exploded views. The labelled exploded view of the hydrophone case uses the original SOLIDWORKS geometry, with illustrative spacing and finishes. It switches to a vertical layout on phones. The repository contains presentation media only, with no editable CAD assemblies.

## Preview and maintain

For a local preview of the repository, run `python -m http.server 8000 --bind 127.0.0.1` in this folder and visit [localhost](http://127.0.0.1:8000/).

- Edit the project index and corresponding study together in `index.html`. Keep them in the same order and preserve the existing fragment IDs for shared links.
- `styles.css` contains the responsive layout, aircraft views and frame positions. The five frame images share a single orthographic camera.
- `script.js` manages the aircraft view selector, frame, filters, media playback and project reader. Visitors can close the reader with Escape and move between projects with the left and right arrow keys. When a media choice has focus, the arrow keys change that selection instead.
- `cad.js` loads a compressed display mesh from `assets/cad/` when a `data-cad` element enters view. One WebGL 2 renderer draws the assemblies and parts on demand. Each moving assembly has a single mesh and a translation for each part. Reduced motion switches directly between the two poses. The original stills and their links work independently of the viewer.
- `airflow.js` renders the X-525 in WebGL 2. When the viewer enters the viewport, it loads `assets/x525-tracks.js` with a reduced display surface and the two sets of sampled paths, speeds and travel times. The native plot remains visible when 3D rendering is unavailable.
- The index pauses off-screen motion and respects reduced-motion preferences. The project text and media also remain accessible without JavaScript.
- GitHub Pages publishes the root of `main`. No package installation or build is required.

The local Inter, Inter Tight and IBM Plex Mono fonts include their Open Font License texts in [assets/fonts](assets/fonts/).
