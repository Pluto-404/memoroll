import { detectSlots } from "./frames.js";
export const filters = {
  Original: "none",
  "Pendar Lembut": "none",
  Dispo: "none",
  Lily: "none",
  "Soft Film": "none",
  "Flash Pop": "none",
  "Warm Flash": "none",
  "Dreamy Lavender": "none",
  "VHS Purple": "none",
  Vintage: "sepia(.32) saturate(.76) contrast(.94)",
  Grayscale: "grayscale(1)",
  Warm: "sepia(.23) saturate(1.25)",
  Cool: "hue-rotate(12deg) saturate(.8)",
  Sepia: "sepia(.9)",
};
export const defaultEdit = () => ({
  zoom: 1,
  x: 0,
  y: 0,
  rotation: 0,
  brightness: 0,
  contrast: 0,
  filter: "Original",
});
export async function loadImage(file) {
  if (!file || !file.type.startsWith("image/"))
    throw new Error("Choose a supported image file.");
  const u = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = u;
    await img.decode();
    const c = document.createElement("canvas"),
      s = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.max(1, Math.round(img.naturalWidth * s));
    c.height = Math.max(1, Math.round(img.naturalHeight * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(u);
  }
}
const assets = new Map();
export async function getFrame(frame) {
  if (frame.noFrame) {
    frame.width = 1200;
    frame.height = 1500;
    frame.slots = [{ x: 0, y: 0, w: 1200, h: 1500 }];
    frame.footer = null;
    return null;
  }
  const key = frame.path;
  if (!assets.has(key)) {
    const pending = (async () => {
      const img = new Image();
      img.src = frame.path;
      await img.decode();
      return { img, geometry: detectSlots(img) };
    })();
    assets.set(key, pending);
    pending.catch(() => {
      if (assets.get(key) === pending) assets.delete(key);
    });
  }
  const { img, geometry } = await assets.get(key);
  Object.assign(frame, geometry);
  return img;
}
// Advanced presets run on the cropped photo only, before the PNG frame is drawn.
// Shared by preview, print and export; no external processing or image uploads.
function advancedFilter(ctx, r, scale, name) {
  if (
    [
      "Lily",
      "Soft Film",
      "Flash Pop",
      "Warm Flash",
      "Dreamy Lavender",
      "VHS Purple",
    ].includes(name)
  ) {
    filmFilter(ctx, r, scale, name);
    return;
  }
  if (name !== "Pendar Lembut" && name !== "Dispo") return;
  const x = Math.round(r.x * scale),
    y = Math.round(r.y * scale),
    w = Math.round(r.w * scale),
    h = Math.round(r.h * scale);
  const pixels = ctx.getImageData(x, y, w, h),
    d = pixels.data;
  const soft = name === "Pendar Lembut";
  let glow = null;
  if (soft) {
    // Extract bright areas and diffuse them, retaining the original sharp image.
    const source = document.createElement("canvas");
    source.width = w;
    source.height = h;
    const sc = source.getContext("2d"),
      bright = sc.createImageData(w, h);
    for (let k = 0; k < d.length; k += 4) {
      const l = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2],
        a = Math.max(0, Math.min(1, (l - 115) / 140));
      bright.data[k] = d[k] * a;
      bright.data[k + 1] = d[k + 1] * a;
      bright.data[k + 2] = d[k + 2] * a;
      bright.data[k + 3] = 255;
    }
    sc.putImageData(bright, 0, 0);
    const small = document.createElement("canvas");
    small.width = Math.max(2, Math.round(w / Math.max(8, 24 * scale)));
    small.height = Math.max(2, Math.round(h / Math.max(8, 24 * scale)));
    const sm = small.getContext("2d");
    sm.imageSmoothingQuality = "high";
    sm.drawImage(source, 0, 0, small.width, small.height);
    sc.clearRect(0, 0, w, h);
    sc.imageSmoothingEnabled = true;
    sc.imageSmoothingQuality = "high";
    sc.drawImage(small, 0, 0, w, h);
    glow = sc.getImageData(0, 0, w, h).data;
    source.width = source.height = small.width = small.height = 1;
  }
  let seed = 24681357;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4,
        R = d[k],
        G = d[k + 1],
        B = d[k + 2],
        l = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      const edge = Math.min(1, ((i / w - 0.5) ** 2 + (j / h - 0.5) ** 2) * 2),
        shadow = 1 - l / 255;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 4294967296 - 0.5) * (soft ? 3 : 19);
      if (soft) {
        const base = (v) =>
          ((v * 0.9 + l * 0.1) * 0.91 + 13) * (1 - 0.085 * edge);
        const bloom = (v, g, a) => v + (255 - v) * (g / 255) * a;
        d[k] = bloom(base(R) + 8, glow[k], 0.42) + noise;
        d[k + 1] = bloom(base(G) + 3, glow[k + 1], 0.37) + noise;
        d[k + 2] = bloom(base(B) - 5, glow[k + 2], 0.28) + noise;
      } else {
        const tone = (v) => {
          const t = (v * 0.86 + l * 0.14) / 255;
          return 9 + 239 * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
        };
        const falloff = 1 - 0.2 * edge;
        d[k] = (tone(R) + 4 - 7 * shadow) * falloff + noise;
        d[k + 1] = (tone(G) + 6 + 5 * shadow) * falloff + noise;
        d[k + 2] = (tone(B) - 8 + 2 * shadow) * falloff + noise;
      }
    }
  ctx.putImageData(pixels, x, y);
}
// Original film-inspired color grades. All effects are local and shared by export.
function filmFilter(ctx, r, scale, name) {
  const x = Math.round(r.x * scale),
    y = Math.round(r.y * scale),
    w = Math.round(r.w * scale),
    h = Math.round(r.h * scale);
  if (w < 1 || h < 1) return;
  const img = ctx.getImageData(x, y, w, h),
    d = img.data,
    src = new Uint8ClampedArray(d);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const smooth = (a, b, t) => {
    t = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const configs = {
    Lily: {
      sat: 1.08,
      contrast: 1.12,
      black: 3,
      white: 249,
      shadow: [-9, 5, 3],
      light: [5, 5, -6],
      grain: 17,
      vignette: 0.13,
      soft: 0.24,
      bloom: 0.1,
    },
    "Soft Film": {
      sat: 0.88,
      contrast: 1.13,
      black: 5,
      white: 250,
      shadow: [-3, 1, 6],
      light: [2, 1, -3],
      grain: 7,
      vignette: 0.035,
      soft: 0.03,
      bloom: 0.035,
    },
    "Flash Pop": {
      sat: 0.98,
      contrast: 1.24,
      black: 7,
      white: 255,
      shadow: [-10, 7, 8],
      light: [16, 12, 5],
      grain: 22,
      vignette: 0.24,
      soft: 0.02,
      bloom: 0.1,
    },
    "Warm Flash": {
      sat: 1.08,
      contrast: 1.08,
      black: 5,
      white: 255,
      shadow: [3, 1, -2],
      light: [13, 8, 2],
      grain: 4,
      vignette: 0.055,
      soft: 0.025,
      bloom: 0.075,
    },
    "Dreamy Lavender": {
      sat: 0.8,
      contrast: 0.88,
      black: 12,
      white: 251,
      shadow: [8, -4, 15],
      light: [8, 1, 10],
      grain: 5,
      vignette: 0.045,
      soft: 0.15,
      bloom: 0.22,
    },
    "VHS Purple": {
      sat: 0.8,
      contrast: 0.98,
      black: 13,
      white: 239,
      shadow: [14, -9, 18],
      light: [8, -2, 13],
      grain: 20,
      vignette: 0.13,
      soft: 0.24,
      bloom: 0.05,
    },
  };
  const p = configs[name],
    vhs = name === "VHS Purple",
    flash = name === "Flash Pop",
    warmFlash = name === "Warm Flash";
  // Low-frequency light diffusion, separate from fine detail.
  let glow = null;
  if (p.bloom) {
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(w / Math.max(3, 18 * scale)));
    c.height = Math.max(2, Math.round(h / Math.max(3, 18 * scale)));
    const full = document.createElement("canvas");
    full.width = w;
    full.height = h;
    const fc = full.getContext("2d");
    fc.putImageData(img, 0, 0);
    const cc = c.getContext("2d");
    cc.imageSmoothingQuality = "high";
    cc.drawImage(full, 0, 0, c.width, c.height);
    fc.clearRect(0, 0, w, h);
    fc.imageSmoothingQuality = "high";
    fc.drawImage(c, 0, 0, w, h);
    glow = fc.getImageData(0, 0, w, h).data;
    c.width = c.height = full.width = full.height = 1;
  }
  const shift = Math.max(1, Math.round(4 * scale)),
    step = Math.max(1, Math.round(2 * scale));
  let seed = 192837;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4;
      const at = (xx, yy) =>
        4 *
        (Math.max(0, Math.min(h - 1, yy)) * w +
          Math.max(0, Math.min(w - 1, xx)));
      const a = at(i, j),
        left = at(i - step, j),
        right = at(i + step, j);
      const chromaJitter = vhs
        ? (Math.floor(j / Math.max(2, 7 * scale)) % 2 === 0 ? 1 : -1) *
          Math.max(0, Math.round(scale))
        : 0;
      let R = src[vhs ? at(i + shift + chromaJitter, j) : a],
        G = src[a + 1],
        B = src[(vhs ? at(i - shift - chromaJitter, j) : a) + 2];
      R = R * (1 - p.soft) + (src[left] + src[right]) * 0.5 * p.soft;
      G = G * (1 - p.soft) + (src[left + 1] + src[right + 1]) * 0.5 * p.soft;
      B = B * (1 - p.soft) + (src[left + 2] + src[right + 2]) * 0.5 * p.soft;
      const l = 0.2126 * R + 0.7152 * G + 0.0722 * B,
        sh = 1 - smooth(15, 170, l),
        hi = smooth(85, 245, l);
      const edge = Math.min(1, ((i / w - 0.5) ** 2 + (j / h - 0.5) ** 2) * 2);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 4294967296 - 0.5) * p.grain;
      const scan = vhs
        ? Math.sin(((j / Math.max(0.5, scale)) * Math.PI) / 2) * 0.045 + 0.965
        : 1;
      const dropout =
        vhs && Math.floor(j / Math.max(1, scale)) % 137 < 2 ? 7 : 0;
      for (let ch = 0; ch < 3; ch++) {
        const v = [R, G, B][ch];
        let t = clamp((v - l) * p.sat + l);
        t = clamp((t - 128) * p.contrast + 128);
        t =
          p.black +
          (t * (p.white - p.black)) / 255 +
          p.shadow[ch] * sh +
          p.light[ch] * hi;
        if (flash) {
          // Disposable-camera style direct flash: bright center, darker edges,
          // slightly lifted mids, but protects already-white highlights.
          const dx = i / w - 0.5;
          const dy = j / h - 0.44;
          const radial = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 0.78);
          const midMask = 1 - 0.72 * smooth(205, 255, l);
          const subjectFlash = 38 * (0.28 + 0.72 * radial) * midMask;
          const edgeFalloff = 10 * edge;
          const shadowLift = 5 * sh * radial;
          t += subjectFlash + shadowLift - edgeFalloff;
          // Slight cool/green disposable cast in darker areas while keeping skin/highlights warm.
          if (ch === 0) t += 2 * hi - 3 * sh;
          if (ch === 1) t += 4 * sh + 1 * hi;
          if (ch === 2) t += 3 * sh - 1 * hi;
        }
        if (warmFlash) {
          // Natural warm direct flash: brighter center, gentle falloff, warm skin/highlights.
          const dx = i / w - 0.5;
          const dy = j / h - 0.45;
          const radial = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 0.9);
          const protectWhite = 1 - 0.82 * smooth(215, 255, l);
          const direct = 30 * (0.38 + 0.62 * radial) * protectWhite;
          t += direct + 4 * sh * radial - 2.5 * edge;
          if (ch === 0) t += 7 * hi + 4 * radial;
          if (ch === 1) t += 3 * hi + 1.5 * radial;
          if (ch === 2) t -= 3 * hi + 2 * radial;
        }
        if (glow) {
          const g = glow[k + ch] / 255;
          t += (255 - t) * g * smooth(0.42, 0.95, g) * p.bloom;
        }
        d[k + ch] = clamp(
          (t * (1 - p.vignette * edge) + noise + dropout) * scan,
        );
      }
    }
  ctx.putImageData(img, x, y);
}
export function render(canvas, state, frameImage, scale = 1) {
  const { width: WIDTH, height: HEIGHT, footer } = state.frame;
  canvas.width = Math.round(WIDTH * scale);
  canvas.height = Math.round(HEIGHT * scale);
  const c = canvas.getContext("2d");
  c.scale(scale, scale);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, WIDTH, HEIGHT);
  state.frame.slots.forEach((slot, i) => {
    const x = Math.round(slot.x * scale),
      y = Math.round(slot.y * scale);
    const r = {
      x: x / scale,
      y: y / scale,
      w: (Math.round((slot.x + slot.w) * scale) - x) / scale,
      h: (Math.round((slot.y + slot.h) * scale) - y) / scale,
    };
    if (r.w <= 0 || r.h <= 0) return;
    const photo = state.photos[i],
      e = state.edits[i] || defaultEdit();
    c.save();
    c.beginPath();
    c.rect(r.x, r.y, r.w, r.h);
    c.clip();
    c.fillStyle = "#dce4f0";
    c.fillRect(r.x, r.y, r.w, r.h);
    if (photo) {
      const a = (e.rotation * Math.PI) / 180;
      const needW = Math.abs(Math.cos(a)) * r.w + Math.abs(Math.sin(a)) * r.h,
        needH = Math.abs(Math.sin(a)) * r.w + Math.abs(Math.cos(a)) * r.h;
      const s = Math.max(needW / photo.width, needH / photo.height) * e.zoom;
      const w = photo.width * s,
        h = photo.height * s;
      c.translate(r.x + r.w / 2, r.y + r.h / 2);
      c.rotate(a);
      const dx = (Math.max(0, (w - needW) / 2) * e.x) / 100,
        dy = (Math.max(0, (h - needH) / 2) * e.y) / 100;
      const presetFilter = filters[e.filter] || "none";
      const brightness = Math.max(0.1, 1 + (Number(e.brightness) || 0) / 100);
      const contrast = Math.max(0.1, 1 + (Number(e.contrast) || 0) / 100);
      c.filter = [
        presetFilter !== "none" ? presetFilter : "",
        `brightness(${brightness})`,
        `contrast(${contrast})`,
      ]
        .filter(Boolean)
        .join(" ");
      c.drawImage(photo, -w / 2 + dx, -h / 2 + dy, w, h);
      c.filter = "none";
    }
    c.restore();
    if (photo) advancedFilter(c, r, scale, e.filter);
  });
  if (frameImage) c.drawImage(frameImage, 0, 0, WIDTH, HEIGHT);
  // Preserve the existing strip typography and fit other layout footers.
  if (!footer) return;
  c.fillStyle = state.frame.ink;
  c.textAlign = "center";
  const classic = WIDTH === 1200 && HEIGHT === 3600 && footer.top <= 3125;
  const unit = Math.min(WIDTH, HEIGHT);
  const base = classic ? 43 : Math.min(unit * 0.036, footer.height * 0.15);
  c.font = `bold ${base}px Georgia`;
  if (state.caption)
    c.fillText(
      state.caption.slice(0, 42),
      WIDTH / 2,
      classic ? 3310 : footer.top + footer.height * 0.56,
      WIDTH * 0.83,
    );
  if (state.date) {
    c.font = `${base * 0.7}px Arial`;
    c.fillText(
      state.dateText,
      WIDTH / 2,
      classic ? 3370 : footer.top + footer.height * 0.74,
      WIDTH * 0.83,
    );
  }
  if (state.sticker) {
    c.font = `${base * 1.55}px Georgia`;
    c.fillText(
      state.sticker,
      WIDTH / 2,
      classic ? 3215 : footer.top + footer.height * 0.34,
    );
  }
}
