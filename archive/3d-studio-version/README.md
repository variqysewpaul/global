# Global Security Solutions — site

Vite + vanilla JS. **GSAP** (ScrollTrigger) for the scroll choreography, **Lenis** for smooth scrolling, **Motion** (motion.dev) for springs and staggered entrances, **three.js** for the hero scene (no React: the scene is plain three.js, so R3F and Drei would add a framework and weight for no gain). Fonts: Montserrat (headlines and numerals), Inter (text), Geist Mono (small technical labels), Michroma (logo wordmark).

```bash
npm install
npm run dev      # http://localhost:5173   (the 3D scene on its own: http://localhost:5173/dev3d.html)
npm run build    # static site in dist/
```

Build size: the page's own JavaScript is about 157 KB (58 KB gzipped). Motion is its own 26 KB (gzipped) chunk, fetched once the page has loaded and the browser is idle. The 3D scene (three.js,
the studio code and the finishing pass) is a separate chunk of about 577 KB (150 KB gzipped) that is fetched after the page's copy, and only on devices that will draw it on a real graphics chip.
The hero needs no video or models: the scene is generated in code (the two posters are 78 KB and 62 KB). The lower sections carry two short videos (`public/video`, 2.1 MB and 3.7 MB; about 1–1.2 MB each on phones and ordinary laptop screens) that are only fetched when they come on screen.

## Design intent

- **A product studio at the top.** The hero is a real-time 3D scene lit like a product photograph: a dark studio, large softboxes, polished
  black floor, soft shadows, filmic tone mapping. Scrolling moves the camera from product to product (a CCTV camera, a gate motor, beam
  sensors, the control-room monitors). Because the camera is real, the movement is continuous: there are no frames to jump between. The
  lighting follows the approach of the Ekhaya site's water scene, so the sites share one look.
- **Below the hero, a film.** The same dark studio, the brand pink, and a scroll that works as a camera: a focus pull on a statement, cards stacking in depth, a
  camera tracking along six service cards, a window that opens onto the footage and dollies back, a radar, a curved panel that rises.
  Studied on Awwwards winners (a defence-tech site, a luxury atelier): a grotesque with tight tracking for headlines, small tracked mono labels with "01 / 06" counters,
  text that decodes as it appears, hairline rules, restraint. The 3D scene's products (camera, gate motor, beam posts, monitors) appear only in the hero.

## What's on the page

1. **Hero** (`src/hero3d.js`, `src/scene/`). One pinned stage (about 8.4 screens of scroll; 6.8 on phones). The camera starts on the opening shot
   with the headline, then glides to each station and rests there while its copy is read: **CCTV** (a bullet camera on a plaster wall),
   **Gates** (a gate motor, with the rack and pinion that drives the gate), **Sensors & beams** (a pair of posts with violet beams between
   them), **Control room & armed response** (a wall of monitors, held to the end of the hero). A stepper on the right (pills at the top on
   phones) jumps between stations; each chapter's button puts that subject on the email links in the Contact section.
2. **01 Statement** (`#intro`). Pinned for about two screens: the opening statement's words come into focus one after another (opacity and a blur that sharpens) while
   the block drifts forward; 
3. **02 Our approach** (`#philosophy`). The title and paragraph stay put while three cards (always on, always on the way, done properly) stack up in depth: each card the next
   one covers steps back, shrinks and dims, and its title stays visible like a tab. The middle card carries the first half of the armed response footage.
4. **03 Our services** (`#services`). Pinned: a camera tracks along six cards (alarms, gates, CCTV, hardware, control room, armed response). Each card turns to face you as it passes the
   middle (3D tilt, depth and fade, computed from its distance to the centre), the middle one lights up and its small line drawing runs, and a counter and a progress line follow along.
   Each card has an email link with the subject filled in. On phones the cards simply stack.
5. **04 Armed response** (`#response`). Pinned: a rounded window in the dark opens to fill the screen, the footage inside it dollies back as it does, then a slow push-in
   while the headline rises word by word. A viewfinder overlay (corner brackets, a recording dot, a timecode that follows the video) decodes on. The footage leans against the pointer.
6. **05 Who we work for** (`#groups`). Three big rows (homes and families, businesses, complexes and commercial sites); the others dim when you hover one, and a picture of the vehicle,
   tinted pink, follows the pointer and leans into its motion (a "View" label on the cursor ring).
7. **06 About us** (`#about`). The company text beside a radar (Newcastle Central at the centre, the Amajuba District and KwaZulu-Natal as rings; a stylised graphic, not a map).
8. **07 Contact** (the footer). A pink panel whose top edge is a curve that flattens as it rises; the phone number as a huge headline that rolls in digit by digit; phone, email, address and fax.
   There is no form: the email and phone links are the enquiry route.

The **menu** (the button at the top right, on every screen size) opens a full-screen list of the sections. On wide screens, **ticks** at the
right edge show where you are (they appear after the hero); hovering them reveals the section names.

### Loading curtain and entrance (`src/curtain.js`, `src/sections.css`)

After armadillo-gs.com, whose loader fills a logo silhouette and then lifts. Ours covers the page with near-black and the logo mark (the globe and figure) in the
middle. The mark is uncovered from the top down as the page really loads (fonts, the hero's opening picture, and the 3D scene where it is built up front), then it
rises and fades (1 s), the curtain fades (0.45 s) and `is-loaded` goes on `<html>`. The scroll is locked behind it.

- **Timing:** at least 1.7 s on a first visit (so the fill can be seen), 0.9 s on repeat visits in the same session (`sessionStorage` key `gss-seen`) and 0.4 s with
  reduced motion. Loading is waited for up to 3.2 s, after which the opening picture (the same frame as the 3D scene's first) stands in and the scene fades in over it;
  nothing holds the curtain longer than 5 s. A small inline script in `index.html` is a last failsafe at 12 s, and the page's catch handler lifts it too. Without
  JavaScript there is no curtain. `performance.getEntriesByName('curtain-lifted')` gives the time it lifted.
- **Entrance** (all waits for `is-loaded`, `cubic-bezier(.33, 1, .68, 1)`, the example's easing): the header's logo, then its menu button, drop in one after
  another (0.45 s each); the hero headline's words rise a long way while skewing flat (1.6 s, a line at a time); then the eyebrow, buttons, stepper and scroll cue fade up.
- **Header:** once the page is scrolled, the full wordmark fades down and only the small mark stays (as the example swaps its logo); it returns at the top.
- **Pointer ring:** over the hero it says "Scroll" until you have scrolled.
- **The ticks** slide in from the right.

### How the lower page moves (`src/page.js`, `src/page.css`, `src/motion.js`, `src/video.js`)

GSAP + ScrollTrigger do the scroll-linked work (pins, scrubs), Lenis supplies the smooth scroll and its velocity, Motion (lazy) does the springs.

- **Pins first.** The three pinned sections are created before anything else (every trigger made after a pin measures its position with the pin's spacing in it), then the rest in page order.
- **Headlines** rise word by word out of masks as they arrive; **kickers and labels decode** (their letters start as noise and settle left to right); paragraphs and lists fade up.
- **The air:** three soft lights drift behind the page at different speeds and lean away from the pointer; a grain tile; a progress line at the top.
- **Camera feel:** headlines skew a little with the scroll speed (from Lenis's velocity).
- **Cards' little drawings** (SVG with CSS animation, one accent of pink) run only while their card is the active one.
- **Reduced motion:** nothing in `page.js` runs; the page is laid out as a plain vertical stack (the services in two columns), with the drawings still.
- **Phones and tablets (under 901 px):** no horizontal pin; the service cards stack and come up out of the dark; the footage window opens in a portrait frame and uses the tall file.
- Development: `?y=7000` jumps to that scroll position once the page is up (dev server only); `window.__gss` exposes Lenis, GSAP and ScrollTrigger.

## The hero scene

| File | What it does |
|---|---|
| `src/hero3d.js` | The page side. Decides 3D or still, maps scroll to the scene's time (`STOPS`), fades each chapter's copy in and out, runs the stepper, pauses drawing when the hero is off screen, handles a lost graphics context. |
| `src/scene/context.js` | Asks for a WebGL2 context and refuses software rendering. No three.js in it, so the page can ask before downloading the 3D code. |
| `src/scene/kit.js` | The studio kit: the lit environment, textures generated in code, the polished floor, floor decals, the renderer. |
| `src/scene/models.js`, `models2.js` | The products (camera, gate motor, beam posts, monitors) and their materials. |
| `src/scene/SecurityScene.js` | Builds the scene a piece at a time, owns the shots, the camera rig, the per-chapter grade (`MOODS`), the frame loop, adaptive resolution and the snapshot helper. |
| `src/scene/post.js` | The finishing pass: HDR render target, bloom, depth of field, motion blur, grade, vignette, grain, dither. |
| `src/scene/atmosphere.js` | Dust drifting in the key lights and the faint haze of each beam. |
| `src/spring.js`, `src/motion-lib.js` | Loads Motion lazily (only `animate` and `stagger`), after the page. |

**Why it looks real.** Most of it is lighting, not geometry (the same recipe as the Ekhaya site):

- The studio is a dark room with large emissive softboxes (a big overhead panel, tall side strips, front fill cards, a violet back wall),
  baked once into an environment map (`PMREMGenerator`). Metal and glass have something to reflect, and that is most of what reads as real.
  A warm spot per station, aimed at the product, and a faint pink rim from behind add to it.
- Materials are physically based: brushed and satin metals with procedural roughness maps, clear-coated paint, glass with a dark
  interior, an iridescent lens coating, plaster with a generated relief. Edges are really rounded (`RoundedBoxGeometry`), because a
  rounded edge catching a softbox is what makes a part look machined.
- Soft shadows (VSM) are drawn once, because nothing that casts a shadow moves. ACES filmic tone mapping rolls highlights off like a camera.
- The floor is polished stone: a blurred mirror that strengthens at grazing angles (Fresnel), faint mineral grain, and an edge that
  dissolves into the dark. Contact shadows and light pools are decals kept out of the mirror.
- Beams are a crisp additive core plus soft gradient ribbons (no hard-edged tubes); LEDs are emissive HDR (brighter than white), so they bloom.
- **Air:** a faint additive cone of haze in each key light (visible only while the camera is at that station) and dust drifting through the
  lights, a few specks large and soft, out of focus, close to the lens: that is what gives a camera move its sense of depth (`atmosphere.js`).

**The finishing pass** (`src/scene/post.js`; big screens only, `?nopost` switches it off). The scene is drawn into a half-float (HDR) target with 2x
multisampling, so highlights keep their energy, then, in linear light:

1. **Bloom** from a chain of five blurred copies (the dual-filter method): only what is brighter than 1.8 spills (LEDs, beams, chrome), with a soft knee.
2. **Depth of field**: a golden-angle gather whose radius follows each pixel's distance from the focus plane, weighted so the product stays sharp and the wall behind
   it softens. The empty background counts as in focus, so beams and glows over it stay crisp. Focus follows what the camera looks at, a little late (a rack focus), and each
   chapter has its own aperture (shallowest on the CCTV macro).
3. **Motion blur** along the camera's movement (a 1/48 s shutter), so a move between stations has the smear of a real whip, and none while the camera rests.
4. A hair of **chromatic aberration** toward the edges, then the **grade**: exposure, contrast around mid-grey, a split-tone (a violet tint in the darks, a warm or cool
   cast in the lights, set per chapter in `MOODS`), saturation, a lens **vignette**, then three's own ACES tone mapping and sRGB, then **film grain** and a triangular
   **dither** (dark gradients band badly in 8 bits).

If the frame rate stays under 45 fps at the lowest resolution, twice running, the floor's mirror is redrawn every other frame first, then the multisampling is dropped, then the depth of field, then the bloom. Phones, and devices without float
render targets, draw straight to the screen as before (they keep the camera work, the haze and the dust). Measured here on an Intel Iris Xe at 1440 x 900, pixel ratio 1: about 70 fps
with the whole pass on.

**How it stays smooth.**

- **The camera** (`placeCamera`, `render` in `SecurityScene.js`) follows the scroll on a spring (natural frequency 4.8, damping 0.86), on top of Lenis, so it eases away, glides and
  settles with the faintest overshoot, however the scroll arrives. It dwells at each station and, between stations, moves like a camera on a short boom: the body eases harder than the
  scroll, the eye leads the head (the look target arrives a beat early), the camera cranes up half a unit, pulls back and widens 3.5 degrees mid-move, banks about 1.7 degrees into the
  turn, then pushes in as it lands. On top: two unrelated waves per axis of hand-held drift, and the pointer swings the camera a few degrees round the subject (real parallax).
- **The copy is cued by the camera, not scrubbed by the scroll** (`hero3d.js`): when the camera arrives at a station (after a beat, so scrolling quickly through does not flash it)
  each word of the title rises out of its own mask in a stagger, the paragraph and the list follow, and the buttons spring in (Motion); when it leaves, the chapter fades quickly.
  Hero buttons lean toward the pointer and press in on springs (`initMagnetic` in `motion.js`).
- Resolution adapts: if frames average slower than 45 fps the pixel ratio steps down (never below 1); with headroom it steps back up.
  Measured here on an Intel Iris Xe: 1920 × 1080 at pixel ratio 1 about 110 fps, at 1.5 about 58 fps.
- The canvas follows its own box (a `ResizeObserver`), not the window, so a phone's address bar sliding away does not re-allocate it.
- The scene is built a step at a time, handing the main thread back in between (shaders compile with `compileAsync`), so the page stays
  scrollable while it loads. The poster is on screen meanwhile; the live scene fades in over it.
- Nothing is drawn while the hero is off screen or the tab is hidden. On phones the mirror redraws every other frame.

**Fallbacks.** The still poster (and no 3D download) is used on: reduced motion, Save-Data or a 2G connection, a device whose browser would draw
WebGL in software (SwiftShader, llvmpipe and friends, detected up front), a failed scene build, or `/?still`. In still mode the hero is
one screen with the intro copy; the Services cards below carry the rest of the information. If the graphics driver drops the context
mid-visit the poster comes back until it recovers.

### Changing the scene

- **Shots:** `buildShots()` in `SecurityScene.js`. Each shot is `[position, look-at, field of view, subjectX]`, relative to its station. On
  wide screens each shot looks to the left of the product so it sits right of centre and the copy owns the left; `subjectX` is where the
  product really is, so on phones the camera slides across to centre it.
- **Pacing:** `STOPS` in `src/hero3d.js` is the scroll progress (0–1 across the hero) at which the camera reaches the opening shot and each
  station; the last is held to the end. The hero's scroll length is `.hero { height }` in `src/style.css`. Keep the chapters in the same
  order as the stations: the `article.chapter` elements and stepper buttons in `index.html` are CCTV, Gates, Sensors & beams, Control room.
- **A new station:** write a `buildX(materials)` function that returns a group (see `models2.js`), place it with `place(group, i)` in
  `build()`, give it a `stationLight`, add a shot, add a chapter and a `STOPS` entry. Stations are 16 units apart (`STATION_GAP`).
- **Looking at it without a screen:** `/dev3d.html` runs the scene on its own. In the console (or a script), `__scene.snap('s2.jpg', 2, 1280, 720)`
  draws chapter time 2 at that size and writes `.snaps/s2.jpg` (the dev server accepts it; `.snaps/` is ignored by Git). A `.png` name saves a PNG.
  `?software` lets it draw even where the browser would use software rendering (slow, for checking pictures only).
- **Posters:** snap the opening shot as a PNG at 1600 × 900 and 900 × 1600, then
  `ffmpeg -y -i .snaps/poster-land.png -c:v libwebp -quality 86 -compression_level 6 public/poster.webp` (and the same for `poster-tall.webp`).
  Needs ffmpeg (winget package `Gyan.FFmpeg`). The posters are drawn by the scene itself, so the live scene fades in over an identical frame.
- **Videos for the lower sections** (`public/video`, played by `src/video.js`) come from a supplied clip of the armed response vehicle (1280 × 720, 24 fps, 10 s, with sound; the sound is dropped).
  `bash tools/encode-videos.sh "path/to/clip.mp4"` (needs ffmpeg; use Git Bash on Windows) makes all eight files: `vehicle-1` (the first 5 s, on the middle "Our approach" card, cropped tall) and
  `vehicle-2` (the last 5 s, full screen in "Armed response": the whole frame, and a tall crop for phones), each with a lighter `-sm` file and a `.webp` poster (its first frame). Each half plays forwards then backwards, so the loop has no cut.
  - **Why they are sharp.** The page shows the clip on a card and full screen, so a browser has to crop the 16:9 frame to that shape and then enlarge it (1.1× to 1.4× on a normal
    screen, more on a high-density one) with a soft bilinear filter. That, plus compressing to a quarter of the original bitrate and enlarging a 640 px phone version about three times,
    is what made the first version look blurry. The script instead crops to the shape the picture is shown in, lightly removes the generated footage's shimmer (`hqdn3d`), enlarges with Lanczos
    and a little contrast-adaptive sharpening (`cas`), and encodes at CRF 22 (24 for the lighter files). The source's colour tags are kept, so the colours match the original.
  - **Sizes:** `vehicle-1` 960 × 1104 (2.1 MB), `vehicle-1-sm` 720 × 828 (1.0 MB), `vehicle-2` 1600 × 900 (3.7 MB), `vehicle-2-sm` 720 × 1200, a tall crop (1.2 MB).
    `video.js` picks the file by how many real pixels the picture needs (its width on the page × the screen's pixel density, up to 2): over 800 it takes the full file, otherwise the lighter one.
  - **Limits:** the real detail cannot exceed the 1280 × 720 source. For a truly crisp result export the clip from the generator at 1080p or 4K and run the script again (it adapts to the source size).
    The framing and quality knobs (`PHIL_X`, `PHONE_X`, `CAS`, `DENOISE`, `CRF`, `CRF_SM`) are listed at the top of the script.
  - The pictures that follow the pointer in "Who we work for" (`public/img/armed-*.webp`) are 720 × 720 stills of the vehicle clip.
  - To add a video, put `<video muted loop playsinline preload="none" data-poster="…" data-poster-sm="…" data-src="…" data-src-sm="…">` in a section; `video.js` does the rest.
- Pictures from the 3D scene from a camera of your own: `__scene.snapCam('name.png', { pos: [x, y, z], look: [x, y, z], fov }, width, height)` (station *i* is at x = *i* × 16: camera 0, gate motor 16, beam posts 32, monitors 48), writing to `.snaps/`.
- Handy in the browser console: `__gss.hero.scene` (the scene), `__gss.lenis.stop()` before testing so a stray wheel event does not move the page.

## Phones

- **Menu:** the same full-screen menu as on wide screens; the page behind it is `inert`, Escape closes it, and choosing a link closes it and scrolls. Below 560 px the header's phone number is hidden (it is in the hero, the menu and the Contact section).
- **Sections:** under 1000 px wide everything stacks in one column and sizes switch from `vw` to rem and viewport-width values; the ticks are hidden.
- **Hero:** the four stations sit on one row of pills (the active one filled). On short phones (under 760 px high) the intro paragraph is dropped so the product stays visible; under 600 px the chapter paragraphs go too. Landscape phones (under 520 px high) get a compact layout. Safe-area insets are respected.
- **3D on phones** (a coarse pointer, a narrow screen or 4 cores or fewer): pixel ratio capped at 1.25 and allowed to fall to 0.75 if frames run long; the mirror is smaller and redraws every other frame; the scene is only fetched once the page has loaded and the browser is idle, so the poster, copy and first scroll are never competing with it. Devices with 2 cores or 2 GB of memory or less get the poster instead.
- The videos use the lighter files (about 0.9–1 MB each) wherever the picture needs fewer than about 800 real pixels, which covers phones and ordinary laptop screens.
- Touch targets are at least 44 px; the canvas follows its own box, so the address bar sliding away does not resize it.

## Search, geo and the service and area pages

The site is 12 pages: the home page, a services hub and six service pages (`/services/alarm-systems/`, `gate-automation`, `cctv`, `security-hardware`, `control-room`, `armed-response`), and an areas hub and three area pages (`/areas/newcastle/`, `amajuba-district`, `kwazulu-natal`).

- **One source for the words and facts:** `content/site.mjs` (services, areas, contact details, coordinates, the call to action). Everything in it comes from what the client supplied. **No prices anywhere** (the owner's instruction): the call to action is **Request an onsite quote** (a `mailto:` with the service in the subject) next to the phone number.
- **The pages are generated:** `npm run pages` runs `scripts/build-pages.mjs`, which writes `services/**/index.html` and `areas/**/index.html` from that file (`npm run build` runs it first, and the output is committed so `npm run dev` serves it). Edit `content/site.mjs`, not the generated files. The inner pages share `src/inner.css` and `src/inner.js` and load no animation code.
- **Metadata is built at build time** by `vite-plugins/seo.mjs` wherever a page has `<!--seo-->`: robots, canonical and `hreflang="en-za"`, geo tags (`geo.region` ZA-KZN, `geo.placename`, `geo.position`, `ICBM`), Open Graph and Twitter cards, and JSON-LD: `LocalBusiness` + `ProfessionalService` (address, coordinates, `areaServed`, `knowsAbout`, contact point, an `OfferCatalog` of the six services with **no prices**), `WebSite`, `WebPage`, `BreadcrumbList` and `Service` on each service page. It also writes `sitemap.xml` and `robots.txt`.
- **Absolute URLs need the domain:** build with `SITE_URL=https://the-real-domain npm run build`. Without it the build warns and leaves out canonical links, the social image, the sitemap and the absolute URLs in the structured data. `public/og.jpg` (1200 × 630) is cut from the hero poster.
- The home page links to every service page (a **Details** link on each card) and every area page (About, and the footer), and the inner pages link to each other and back, so every page is reachable in clicks and from the sitemap.
- To add a service or an area, add it to `content/site.mjs` and run `npm run build`: the page, its links, its schema and its sitemap entry follow.

## Accessibility

- Reduced motion, Save-Data, a 2G connection, no usable graphics chip or a failed build (force with `/?still`): the hero is the still poster with the same headline and calls to action. No 3D code is downloaded.
- Skip link jumps past the hero and moves keyboard focus to the next section; in-page links move focus to their target.
- **Legibility:** small text is at least 14 px and body text at least 16 px (they scale up with the screen); an automated check of every text element below the hero
  against WCAG AA passes (white on the pink is 4.75:1, the large "Contact" title is 4.25:1 against 3:1 needed). Over the busy monitor wall the hero adds a darker shade
  behind the copy and the stepper, and all hero text has a soft shadow.
- **The hero copy is big on purpose**, as the centre of attention: on a 1440 × 900 screen a chapter's title is 60 px, its paragraph 21 px, the list 19 px and the eyebrow 15 px (69, 22, 20 and 16 px at 1920 × 1080;
  about 37 px and 17 px on a phone). Sizes follow both the width and the height of the window (`min()` of the two in `src/style.css`), the column is held to the left 40% so it never runs into the product,
  and a short laptop window (under 700 px high) drops the list rather than let the copy reach the header.
- One `h1`, logical headings, labelled regions and form fields, visible focus rings, `lang="en-ZA"`. The canvas is `aria-hidden` with a text description. The stepper is real buttons with `aria-current`. Hidden chapters are not focusable.
- Contrast: an automated pass over every text element below the hero found no failures against WCAG AA (run on an earlier version). The hero copy sits over the scene with a light shade behind it and should be re-checked.
- The videos are decoration: muted, no controls, hidden from screen readers. They are only fetched when near the screen and play only while on screen and the tab is visible; with reduced motion, Save-Data or a 2G connection only the still poster is shown.
- No third-party content is loaded: the address links to Google Maps in a new tab rather than embedding it.

## Things to confirm with the client

- **The products in the scene** are generic, drawn in code (a bullet camera, a gate motor, beam posts, monitors); they are not the client's own equipment, and
  the beams are shown as glowing violet lines (real beams are invisible infrared), so the glow is a visual device. Real photography or footage of their installations would lift the page further.
- **The footage** (the vehicle clip) is AI-generated, so check it for details that do not match the real thing, such as the vehicle's livery and number plate.
- Copy is built only from the information supplied (services, areas, 24/7 control room and armed response). The intro, approach, "who we work for", "about" and contact wording should be approved. No claims such as years in business, response times, accreditations or pricing are made.
- **Logo:** redrawn as vector from the vinyl on the vehicle (`node scripts/build-logo.mjs` regenerates `public/logo.svg`, `logo-reverse.svg`, `logo-mark.svg`, the favicon and the symbols in `index.html`). The lettering uses Michroma as a stand-in and the figure is hand-drawn, so swap in the client's real vector logo when available.
- **The domain and the exact location:** `SITE_URL` for the build, and the coordinates of 89 Scott Street (`site.geo` in `content/site.mjs` is the Newcastle city centre, as a placeholder). Claiming a Google Business Profile for the same name, address and phone number is the biggest local-search step and is the client's to do.
- **The service and area pages' wording** (`content/site.mjs`) should be approved by the client like the rest of the copy; it only restates what they supplied.
- Enquiries go by `mailto:` and phone only (the page has no form); connect a form service or backend if the client wants one.

## Folders

`content/` the words and facts of every page (`site.mjs`) · `vite-plugins/` the SEO plugin · `services/` and `areas/` the generated inner pages (from `scripts/build-pages.mjs`) ·
`src/` page code (`scene/` is the 3D hero; `inner.js` and `inner.css` are the inner pages; `page.css`, `page.js`, `sections.css` (header, menu, ticks, curtain), `motion.js` and `video.js` are the lower page) · `public/` logo, favicon, posters, `video/` (the lower-section videos and their posters) and `img/` (stills of the vehicle clip) · `scripts/` logo generator (and the frame generator for the archived clip hero) · `tools/` `encode-videos.sh`, which makes the page's videos and posters from the source clip ·
`dev3d.html` the scene on its own, for development (not in the build) ·
`ai-brief/` the prompts and the clip an earlier version was built from ·
`archive/` earlier versions, none in the build: `clip-scrub-hero/` (the footage hero scrubbed by scroll: its `film.js` and `sequence.js`, and the frames),
`drawn-version/` (the illustrated, no-video hero), `video-version/`, `old-house/`, `clip-tour/`, `beam-macro-clip/`, `van-hero/`, `webgl-experiment/`, `stylised-sections/`.

**What is in the Git repository:** the code, the posters, the briefs and the source clip `ai-brief/source/walkthrough-v2.mp4`, and the code of every archived version.
Large working material is kept locally and is not in the repository: the other source clips, the guide stills and reference photos in `ai-brief/`, the
frame sets and images of the archived versions (the last published frames of the clip hero are in the Git history), and the development snapshots in `.snaps/`. See `.gitignore`.
