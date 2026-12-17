// Register PNG designs here. Photo geometry is detected automatically.
export const WIDTH = 1200,
  HEIGHT = 3600;

export const frames = [
  {
    id: "retro-blue",
    name: "Retro Blue",
    description: "Classic film club · stars and analog details",
    path: "assets/frames/retro-blue.png",
    ink: "#243b64",
  },
  {
    id: "strawberry-milk",
    name: "Strawberry Milk",
    description: "Sweet moments · hearts and berries",
    path: "assets/frames/strawberry-milk.png",
    ink: "#9b3d59",
  },
  {
    id: "lavender-dream",
    name: "Lavender Dream",
    description: "Soft daydreams · moons and sparkles",
    path: "assets/frames/lavender-dream.png",
    ink: "#65518e",
  },
  {
    id: "retro-blue-y2k",
    name: "Retro Blue Y2K",
    description: "Classic film club · stars and analog details",
    path: "assets/frames/rby2k.png",
    ink: "#243b64",
  },
  {
    id: "strawberry-milk-y2k",
    name: "Strawberry Milk Y2K",
    description: "Sweet moments · hearts and berries",
    path: "assets/frames/swy2k.png",
    ink: "#9b3d59",
  },
  {
    id: "lavender-dream-y2k",
    name: "Lavender Dream Y2K",
    description: "Soft daydreams · moons and sparkles",
    path: "assets/frames/lvy2k.png",
    ink: "#65518e",
  },
  {
    id: "classic-grid",
    name: "Classic Grid",
    description: "Four memories · a classic two-by-two print",
    path: "assets/frames/classic-grid.png",
    ink: "#243b64",
  },
  {
    id: "strawberry-grid",
    name: "Strawberry Milk Grid",
    description: "Four sweet moments · a strawberry two-by-two print",
    path: "assets/frames/strawberry-grid.png",
    ink: "#9b3d59",
  },
  {
    id: "lavender-grid",
    name: "Lavender Dream Grid",
    description: "Four dreamy moments · a lavender two-by-two print",
    path: "assets/frames/lavender-grid.png",
    ink: "#65518e",
  },
  {
    id: "single-retro-blue",
    name: "Single Retro Blue",
    description: "One photo · classic Retro Blue portrait frame",
    path: "assets/frames/single-retro-blue.png",
    ink: "#243b64",
  },
  {
    id: "single-strawberry-milk",
    name: "Single Strawberry Milk",
    description: "One photo · sweet Strawberry Milk portrait frame",
    path: "assets/frames/single-strawberry-milk.png",
    ink: "#9b3d59",
  },
  {
    id: "single-lavender-dream",
    name: "Single Lavender Dream",
    description: "One photo · soft Lavender Dream portrait frame",
    path: "assets/frames/single-lavender-dream.png",
    ink: "#65518e",
  },
  {
    id: "classic-duo-horizontal",
    name: "Classic Duo Horizontal",
    description: "Two memories · a classic side-by-side print",
    path: "assets/frames/classic-duo-horizontal.png",
    ink: "#243b64",
  },
  {
    id: "classic-duo-vertical",
    name: "Classic Duo Vertical",
    description: "Two memories · a classic stacked print",
    path: "assets/frames/classic-duo-vertical.png",
    ink: "#243b64",
  },
  {
    id: "no-frame",
    name: "No Frame",
    description:
      "One clean 4:5 photo · full editing without a decorative frame",
    path: null,
    preview: "assets/frames/no-frame-preview.png",
    ink: "#243b64",
    noFrame: true,
  },
];

// Detect enclosed transparent openings with 4-neighbour flood fill. Decorative
// pinholes and exterior transparency are ignored. Max 12 photos per session.
export function detectSlots(image) {
  const nativeW = image.naturalWidth,
    nativeH = image.naturalHeight;
  if (!nativeW || !nativeH) throw new Error("Invalid PNG.");
  const factor = Math.min(
    1,
    3600 / Math.max(nativeW, nativeH),
    Math.sqrt(5000000 / (nativeW * nativeH)),
  );
  const w = Math.max(1, Math.round(nativeW * factor)),
    h = Math.max(1, Math.round(nativeH * factor));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  c.width = c.height = 1;
  const seen = new Uint8Array(w * h),
    queue = new Int32Array(w * h),
    regions = [];
  const minArea = w * h * 0.012;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || rgba[start * 4 + 3] >= 250) continue;
    let head = 0,
      tail = 1,
      minX = w,
      minY = h,
      maxX = 0,
      maxY = 0;
    queue[0] = start;
    seen[start] = 1;
    const push = (n) => {
      if (!seen[n] && rgba[n * 4 + 3] < 250) {
        seen[n] = 1;
        queue[tail++] = n;
      }
    };
    while (head < tail) {
      const n = queue[head++],
        x = n % w,
        y = Math.floor(n / w);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      if (x > 0) push(n - 1);
      if (x < w - 1) push(n + 1);
      if (y > 0) push(n - w);
      if (y < h - 1) push(n + w);
    }
    if (tail >= minArea && minX > 0 && minY > 0 && maxX < w - 1 && maxY < h - 1)
      regions.push({
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
      });
  }
  if (!regions.length || regions.length > 12)
    throw new Error("Use a PNG with 1–12 separate transparent photo openings.");
  // Keep a sharp export without forcing a strip ratio. Preserve old 1200x3600 output.
  const upscale = Math.max(1, 1200 / Math.min(nativeW, nativeH));
  const outScale = Math.min(
    upscale,
    4096 / Math.max(nativeW, nativeH),
    Math.sqrt(8000000 / (nativeW * nativeH)),
  );
  const width = Math.max(1, Math.round(nativeW * outScale)),
    height = Math.max(1, Math.round(nativeH * outScale));
  const raw = regions.map((r) => {
    const x = Math.floor((r.x * width) / w),
      y = Math.floor((r.y * height) / h);
    return {
      x,
      y,
      w: Math.ceil(((r.x + r.w) * width) / w) - x,
      h: Math.ceil(((r.y + r.h) * height) / h) - y,
    };
  });
  const overlaps = (a, b) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  if (raw.some((r, i) => raw.some((q, j) => i !== j && overlaps(r, q))))
    throw new Error(
      "Photo openings need separate non-overlapping bounding boxes.",
    );
  // Bleed up to 3px under each border, never across another opening.
  const expand = (r, p) => {
    const x = Math.max(0, r.x - p),
      y = Math.max(0, r.y - p);
    return {
      x,
      y,
      w: Math.min(width, r.x + r.w + p) - x,
      h: Math.min(height, r.y + r.h + p) - y,
    };
  };
  let result = raw.map((r) => expand(r, 3));
  if (result.some((r, i) => result.some((q, j) => i !== j && overlaps(r, q))))
    result = raw;
  // Group by overlapping vertical centres, then read left to right within rows.
  const remaining = result.sort((a, b) => a.y - b.y || a.x - b.x),
    ordered = [];
  while (remaining.length) {
    const first = remaining.shift(),
      row = [first];
    for (let i = remaining.length - 1; i >= 0; i--) {
      const r = remaining[i],
        overlap =
          Math.min(first.y + first.h, r.y + r.h) - Math.max(first.y, r.y);
      if (overlap >= 0.5 * Math.min(first.h, r.h)) {
        row.push(r);
        remaining.splice(i, 1);
      }
    }
    ordered.push(...row.sort((a, b) => a.x - b.x));
  }
  const bottom = Math.max(...ordered.map((r) => r.y + r.h));
  return {
    width,
    height,
    slots: ordered,
    footer:
      height - bottom >= 0.09 * Math.min(width, height)
        ? { top: bottom, height: height - bottom }
        : null,
  };
}
