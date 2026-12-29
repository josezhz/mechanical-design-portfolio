# Zhang Haozhe · Mechanical design portfolio

[View the portfolio](https://josezhz.github.io/mechanical-design-portfolio/) · [Browse projects](https://josezhz.github.io/mechanical-design-portfolio/#work) · [Watch the aircraft studies](https://josezhz.github.io/mechanical-design-portfolio/#aircraft-controls)

The site is plain HTML, CSS and JavaScript. Each study has a permanent link. All imagery, fonts, video and the report are stored locally so the site also works offline.

## Projects

| Study | What to look for |
| --- | --- |
| [EIC drone assembly](https://josezhz.github.io/mechanical-design-portfolio/#eic-detail) | Four curved propeller guards and an ESP32-S3-EYE camera case on a quadrotor. |
| [X-525 aircraft](https://josezhz.github.io/mechanical-design-portfolio/#aircraft-detail) | Aircraft turntable, control surface animations, dimensioned drawing and [structural analysis report](assets/aircraft-design-report.pdf). |
| [KEVIN 3.3.0 AUV](https://josezhz.github.io/mechanical-design-portfolio/#underwater-detail) | Zhang Haozhe designed the soft gripper and hydrophone unit. The team vehicle and external frame provide context for both subsystems. |
| [MK4S enclosure](https://josezhz.github.io/mechanical-design-portfolio/#mk4s-detail) | Workshop photograph, CAD assembly, corner, hinge and extrusion details. |
| [N2 roller conveyor](https://josezhz.github.io/mechanical-design-portfolio/#n2-detail) | One-metre conveyor, support frame and drive components. |
| [Micro-drone prototypes](https://josezhz.github.io/mechanical-design-portfolio/#micro-drone-detail) | Annotated V1 and V2 hardware comparison. |
| [Deployable solar array](https://josezhz.github.io/mechanical-design-portfolio/#solar-detail) | Repeating 1.5× unfold–fold GIF, drone integration, folded and deployed configurations and a video with playback controls. |

The cover features the X-525 in flight and with its landing gear extended. These two original renders come from the closing and opening slides of *X-525 Bridging the Gap*. Select the aircraft to open the full study. The KEVIN gallery includes a separate team frame reference with assembled and exploded views. The repository contains presentation media only, with no editable CAD assemblies.

## Preview and maintain

Open `index.html` after extracting the ZIP. For a local web preview, run `python -m http.server 8000 --bind 127.0.0.1` in this folder and visit [localhost](http://127.0.0.1:8000/).

- Edit the project index and corresponding study together in `index.html`. Keep them in the same order and preserve the existing fragment IDs for shared links.
- `styles.css` contains the responsive layout, aircraft views and frame positions. The five frame images share a single orthographic camera.
- `script.js` manages the aircraft view selector, frame, filters, media playback and project reader. Visitors can close the reader with Escape and move between projects with the left and right arrow keys. When a media choice has focus, the arrow keys change that selection instead.
- The index pauses off-screen motion and respects reduced-motion preferences. The project text and media also remain accessible without JavaScript.
- GitHub Pages publishes the root of `main`. No package installation or build is required.

The local Inter, Inter Tight and IBM Plex Mono fonts include their Open Font License texts in [assets/fonts](assets/fonts/).
