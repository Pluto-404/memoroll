# Memoroll — Retro Photo Club
Static HTML/CSS/JS photobooth. No backend, photo database, analytics, external dependencies or photo uploads to servers. Photos are held in browser memory; preferences only use localStorage. Explicit native sharing sends the chosen result to the destination selected by the user.

## Run locally
Extract ZIP contents directly into your project directory (no wrapper). Run `python -m http.server 8000` in that directory, then open `http://localhost:8000`. Or use VS Code Live Server. Do not double-click index.html: ES modules and camera need a proper origin.

## GitHub Pages
Create repository `memoroll`, push the files to main, choose Settings > Pages > Deploy from a branch > main / (root). Open the HTTPS URL GitHub displays. All paths are relative. Grant camera permission when prompted.

## Universal frame layouts
Replace a registered PNG in assets/frames or add a PNG and register its id, name, description, path and ink in js/frames.js. No manual slot coordinates needed. Use 1–12 large, fully enclosed transparent windows (each at least 1.2% of the PNG area), with opaque separators and non-overlapping bounding boxes. Supports vertical/horizontal strips, grids and mixed-size rows. Order is top-to-bottom rows, left-to-right inside each row. Small decorative holes and exterior transparency are ignored. The app detects the photo count before capture, preserves the original aspect ratio, and chooses an export resolution with short edge at least 1200px where possible (max edge 4096px, max 8MP). Old 1:3 assets export at 1200×3600. Keep a bottom footer area for optional caption/date/sticker; if none exists those controls are disabled. Classic Grid is included as an example 2×2 PNG.
When changing layouts in the editor, extra photos require confirmation before removal; larger layouts return to Gallery to fill missing slots.
 
## Privacy and testing
CSP blocks script connections and third-party assets; all images are local or in-memory. No persistence of photo data by the app. Downloaded files, explicit sharing, browser extensions and browser/OS internals are outside its control. Hosting can log connection metadata. Test camera permissions, four captures, retake, upload, PNG/JPG export, mobile layout and storage/network panel before sharing. Some browsers may not support native share, fullscreen, canvas filters or certain photo formats (e.g. HEIC); use JPG/PNG and manual sharing when needed. Audio is synthesized locally; music is optional.

## Updates
Extract future ZIPs directly over this root; preserve directory paths. Back up your custom frames before overwriting.
