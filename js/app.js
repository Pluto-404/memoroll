import { frames } from "./frames.js";
import { startCamera, stopCamera, capture } from "./camera.js";
import { defaultEdit, loadImage, getFrame, render, filters } from "./editor.js";
import { download, makeBlob } from "./export.js";
import * as audio from "./audio.js";
const $ = (s, r = document) => r.querySelector(s),
  stage = $("#stage");
let step = 0,
  token = 0,
  selected = 0,
  retake = -1,
  ready = false,
  busy = false,
  mode = "gallery",
  toastTimer,
  printTimer,
  deferredHomePrompt = null;
const pref = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem("memoroll-" + k)) ?? d;
    } catch {
      return d;
    }
  },
  save = (k, v) => {
    try {
      localStorage.setItem("memoroll-" + k, JSON.stringify(v));
    } catch {}
  };
let sound = pref("sound", true),
  music = false,
  seconds = Number(pref("seconds", 5));
if (![3, 5, 10].includes(seconds)) seconds = 5;
let facing = "user",
  mirror = true;
const fresh = () => ({
  frame: frames.find((f) => f.id === pref("frame", "retro-blue")) || frames[0],
  photos: [],
  edits: [],
  caption: "",
  date: false,
  dateText: new Date().toLocaleDateString(),
  sticker: "",
  session: Math.random().toString(36).slice(2, 8).toUpperCase(),
});
let state = fresh();
function applyFrame(frame) {
  const count = frame.slots.length;
  state.photos = Array.from(
    { length: count },
    (_, i) => state.photos[i] || null,
  );
  state.edits = Array.from(
    { length: count },
    (_, i) => state.edits[i] || defaultEdit(),
  );
  state.frame = frame;
  selected = Math.min(selected, count - 1);
  retake = -1;
  save("frame", frame.id);
}
function hasPhotos() {
  return (
    state.photos.length === state.frame.slots?.length &&
    state.photos.every(Boolean)
  );
}

const names = [
  "Welcome",
  "Frame",
  "Enter",
  "Capture",
  "Customize",
  "Print",
  "Collect",
];
const button = (id, text, cls = "") =>
  `<button id="${id}" class="${cls}">${text}</button>`;
const frameSrc = (frame) => frame.preview || frame.path || "";
const machine = (content = "", open = false) =>
  `<div class="machine"><div class="marquee">✦ PHOTO CLUB ✦</div><div class="window ${open ? "open" : ""}">${content}<div class="curtain left"></div><div class="curtain right"></div></div><div class="slot"></div><div class="machine-bottom"><span><i class="lamp"></i> READY</span><span>MEMOROLL / 01</span></div></div>`;
const bind = (id, fn) => {
  const el = $("#" + id);
  if (el) el.onclick = fn;
};
const toast = (t) => {
  $("#toast").textContent = t;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3500);
};
const err = (t) => {
  const e = $("#error");
  if (e) e.textContent = t;
  else toast(t);
};
const modal = (html) => {
  $("#modalContent").innerHTML = html;
  $("#modal").showModal();
};
const askConfirm = (title, message, confirmText = "Continue") =>
  new Promise((resolve) => {
    const dialog = $("#confirmModal");
    $("#confirmTitle").textContent = title;
    $("#confirmMessage").textContent = message;
    $("#confirmYes").textContent = confirmText;
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      dialog.close();
      resolve(value);
    };
    $("#confirmYes").onclick = () => finish(true);
    $("#confirmNo").onclick = () => finish(false);
    dialog.oncancel = (event) => {
      event.preventDefault();
      finish(false);
    };
    dialog.showModal();
  });
const openFilterSheet = (current, onPick) => {
  const dialog = $("#filterSheet");
  const list = $("#filterOptions");
  list.innerHTML = Object.keys(filters)
    .map(
      (name) =>
        `<button type="button" class="filter-option ${name === current ? "selected" : ""}" data-filter-option="${name}"><span>${name}</span>${name === current ? "<b>✓</b>" : ""}</button>`,
    )
    .join("");
  list.querySelectorAll("[data-filter-option]").forEach((button) => {
    button.onclick = () => {
      onPick(button.dataset.filterOption);
      dialog.close();
    };
  });
  dialog.showModal();
};
const openFrameSheet = (current, onPick) => {
  const dialog = $("#frameSheet");
  const list = $("#frameOptions");
  list.innerHTML = frames
    .map(
      (frame, index) =>
        `<button type="button" class="frame-option ${frame === current ? "selected" : ""}" data-frame-option="${index}"><img src="${frameSrc(frame)}" alt=""><span>${frame.name}</span>${frame === current ? "<b>✓</b>" : ""}</button>`,
    )
    .join("");
  list.querySelectorAll("[data-frame-option]").forEach((button) => {
    button.onclick = () => {
      onPick(frames[+button.dataset.frameOption]);
      dialog.close();
    };
  });
  dialog.showModal();
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function go(n) {
  token++;
  clearTimeout(printTimer);
  stopCamera();
  ready = false;
  busy = false;
  step = n;
  $("#steps").innerHTML = names
    .map(
      (name, i) =>
        `<div class="step ${i === n ? "active" : i < n ? "done" : ""}" ${i === n ? 'aria-current="step"' : ""}><i>${i < n ? "✓" : i + 1}</i><span>${name}</span></div>`,
    )
    .join("");
  stage.innerHTML = "";
  switch (n) {
    case 0:
      welcome();
      break;
    case 1:
      choose();
      break;
    case 2:
      enter();
      break;
    case 3:
      mode === "camera" ? cameraView() : gallery();
      break;
    case 4:
      edit();
      break;
    case 5:
      printing();
      break;
    case 6:
      collect();
      break;
  }
  window.scrollTo({ top: 0, behavior: "instant" });
}
function welcome() {
  stage.innerHTML = `<div class="split">${machine('<div class="seal">EST. 2026<br>✦<br>PHOTO CLUB</div>')}<div class="copy"><p class="eyebrow">THE LITTLE BOOTH WITH BIG MEMORIES</p><h1>Life looks better<br>on a photo strip.</h1><p>Step inside our little retro photo club. Choose a lovely frame, strike a pose, and make a memory that is entirely yours.</p><div class="actions">${button("start", "Start your session →", "primary")}</div><div class="tag">✦ FREE TO USE</div><div class="tag">NO ACCOUNT</div><div class="tag">100% LOCAL PHOTO PROCESSING</div></div></div>`;
  bind("start", () => {
    audio.unlock();
    go(1);
  });
}
function frameCategory(frame) {
  const id = (frame.id || "").toLowerCase(),
    name = (frame.name || "").toLowerCase();
  if (id === "no-frame" || name.includes("no frame")) return "No Frame";
  if (id.includes("duo") || name.includes("duo")) return "Duo";
  if (id.includes("single") || name.includes("single")) return "Single";
  if (id.includes("grid") || name.includes("grid")) return "Grid";
  if (id.includes("y2k") || name.includes("y2k")) return "Y2K";
  return "Classic";
}
function choose() {
  const categories = [
    "All",
    "Classic",
    "Y2K",
    "Grid",
    "Single",
    "Duo",
    "No Frame",
  ];
  stage.innerHTML = `<div class="split frame-stage">${machine(`<img class="frame-preview" src="${frameSrc(state.frame)}" alt="${state.frame.name} preview">`, true)}<div class="copy frame-copy"><p class="eyebrow">01 / PICK YOUR MOOD</p><h2>Choose your frame.</h2><p>${state.frame.description}</p><div class="frame-categories" aria-label="Frame categories">${categories.map((c, i) => `<button class="frame-cat ${i === 0 ? "active" : ""}" data-cat="${c}">${c}</button>`).join("")}</div><div class="frame-picker">${frames.map((f, i) => `<button class="frame-choice ${state.frame === f ? "selected" : ""}" data-frame="${i}" data-category="${frameCategory(f)}" aria-pressed="${state.frame === f}"><span class="frame-check">✓</span><img src="${frameSrc(f)}" alt=""><span>${f.name}</span></button>`).join("")}</div><div class="inline">${button("prev", "← Previous")}${button("next", "Next →")}${button("preview", "⛶ Preview")}</div><div class="actions">${button("back", "Back")}${button("use", "Use this frame →", "primary")}</div></div></div>`;
  stage.querySelectorAll("[data-cat]").forEach(
    (cat) =>
      (cat.onclick = () => {
        stage
          .querySelectorAll("[data-cat]")
          .forEach((b) => b.classList.toggle("active", b === cat));
        const value = cat.dataset.cat;
        stage.querySelectorAll(".frame-choice").forEach((card) => {
          card.hidden = value !== "All" && card.dataset.category !== value;
        });
      }),
  );
  function pick(i) {
    state.frame = frames[(i + frames.length) % frames.length];
    choose();
  }
  stage
    .querySelectorAll("[data-frame]")
    .forEach((b) => (b.onclick = () => pick(+b.dataset.frame)));
  bind("prev", () => pick(frames.indexOf(state.frame) - 1));
  bind("next", () => pick(frames.indexOf(state.frame) + 1));
  bind("preview", () =>
    modal(
      `<h2>${state.frame.name}</h2><div class="center"><img class="result-img" src="${frameSrc(state.frame)}" alt="Frame preview"></div>`,
    ),
  );
  bind("back", () => go(0));
  bind("use", async () => {
    const t = token,
      target = state.frame,
      control = $("#use");
    control.disabled = true;
    try {
      await getFrame(target);
      if (t !== token || target !== state.frame || control !== $("#use"))
        return;
      if (
        state.photos.slice(target.slots.length).some(Boolean) &&
        !(await askConfirm(
          "Change frame?",
          "This frame has fewer slots. Extra photos will be removed.",
          "Change frame",
        ))
      )
        return;
      applyFrame(target);
      go(2);
    } catch (e) {
      if (t === token && control === $("#use")) toast(e.message);
    } finally {
      if (control === $("#use")) control.disabled = false;
    }
  });
}
function enter() {
  stage.innerHTML = `<div class="split">${machine('<div class="seal">LET’S<br>POSE!<br>✦</div>')}<div class="copy"><p class="eyebrow">02 / STEP INSIDE</p><h2>The booth is yours.</h2><p>Pick how you want to make your memories.</p><button class="mode" id="live"><span class="mode-icon">◎</span><span><b>Live Booth</b><small>Use your camera. ${state.photos.length} automatic shot(s), just like a real booth.</small></span></button><button class="mode" id="gallery"><span class="mode-icon">▧</span><span><b>Gallery Booth</b><small>Choose ${state.photos.length} photo(s) from your device.</small></span></button><p class="hint">Camera access is only requested when you choose Live Booth.</p>${button("back", "← Change frame")}</div></div>`;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => $(".window", stage)?.classList.add("open")),
  );
  bind("live", () => {
    mode = "camera";
    retake = -1;
    go(3);
  });
  bind("gallery", () => {
    mode = "gallery";
    go(3);
  });
  bind("back", () => go(1));
}
function thumbs() {
  return state.photos
    .map(
      (p, i) =>
        `<div class="thumb" data-thumb="${i}">${p ? '<img alt="Photo ' + (i + 1) + '">' : i + 1}</div>`,
    )
    .join("");
}
function fillThumbs() {
  stage.querySelectorAll("[data-thumb]").forEach((el) => {
    let p = state.photos[+el.dataset.thumb];
    if (p) {
      const img = document.createElement("img");
      img.alt = "Captured photo " + (+el.dataset.thumb + 1);
      img.src = p.toDataURL("image/jpeg", 0.68);
      el.replaceChildren(img);
    }
  });
}
function cameraView() {
  stage.innerHTML = `<div class="capture-layout"><div class="machine camera-machine"><div class="marquee">✦ READY, SET, POSE! ✦</div><div class="camera-screen"><video id="video" autoplay muted playsinline></video><div class="live">● LIVE BOOTH</div><div class="screen-message" id="screenMsg">Allow camera access to enter the booth.</div><div class="count" id="count"></div><div class="flash" id="flash"></div></div><div class="thumbs">${thumbs()}</div><div class="machine-bottom"><span>SESSION ${state.session}</span><span id="progress">${retake >= 0 ? "RETAKE " + (retake + 1) : state.photos.length + " SHOTS"}</span></div></div><div class="panel"><p class="eyebrow">03 / LIVE BOOTH</p><h2>${retake >= 0 ? "One more pose." : "Ready to pose?"}</h2><p>Look at the camera, relax your shoulders, and change your pose between shots.</p><label class="field">Countdown<select id="seconds">${[3, 5, 10].map((s) => `<option value="${s}" ${s === seconds ? "selected" : ""}>${s} seconds</option>`).join("")}</select></label><label class="field">Camera<select id="facing"><option value="user" ${facing === "user" ? "selected" : ""}>Front camera</option><option value="environment" ${facing === "environment" ? "selected" : ""}>Back camera</option></select></label><div class="inline"><label><input type="checkbox" id="mirror" ${mirror ? "checked" : ""}> Mirror photo</label></div><p class="hint">Pose ideas: smile · peace sign · look away · silly face.</p><div id="error" class="error" role="alert"></div><div class="actions">${button("enable", "Enable camera")}${button("shoot", "Start capture", "primary")}${button("back", "Back")}</div><button class="link" id="switch">Use gallery instead</button></div></div>`;
  fillThumbs();
  $("#shoot").disabled = true;
  const video = $("#video");
  video.classList.toggle("mirror", mirror);
  $("#seconds").onchange = (e) => {
    seconds = +e.target.value;
    save("seconds", seconds);
  };
  $("#mirror").onchange = (e) => {
    mirror = e.target.checked;
    video.classList.toggle("mirror", mirror);
  };
  $("#facing").onchange = (e) => {
    facing = e.target.value;
    mirror = facing === "user";
    $("#mirror").checked = mirror;
    video.classList.toggle("mirror", mirror);
    enable();
  };
  bind("enable", enable);
  bind("shoot", shoot);
  bind("back", () => {
    if (retake >= 0) {
      retake = -1;
      go(4);
    } else go(2);
  });
  bind("switch", () => {
    mode = "gallery";
    retake = -1;
    go(3);
  });
  async function enable() {
    const t = token;
    ready = false;
    $("#shoot").disabled = true;
    $("#enable").disabled = true;
    $("#screenMsg").hidden = false;
    $("#screenMsg").textContent = "Connecting camera…";
    err("");
    try {
      await startCamera(video, facing);
      if (t !== token) return;
      ready = true;
      $("#screenMsg").hidden = true;
      $("#shoot").disabled = false;
    } catch (e) {
      if (t !== token) return;
      err(e.message);
      $("#screenMsg").textContent =
        "Camera unavailable. Try again or use gallery.";
    } finally {
      if (t === token) $("#enable").disabled = false;
    }
  }
  async function shoot() {
    if (!ready || busy) return;
    audio.unlock();
    busy = true;
    const t = token;
    ["shoot", "enable", "seconds", "facing", "mirror"].forEach(
      (id) => ($("#" + id).disabled = true),
    );
    const indices = retake >= 0 ? [retake] : state.photos.map((_, i) => i);
    try {
      for (const i of indices) {
        if (t !== token) return;
        $("#progress").textContent = `PHOTO ${i + 1} / ${state.photos.length}`;
        for (let j = seconds; j > 0; j--) {
          if (t !== token) return;
          $("#count").textContent = j;
          audio.beep();
          await wait(1000);
        }
        if (t !== token) return;
        $("#count").textContent = "";
        state.photos[i] = capture(video, mirror);
        state.edits[i] = defaultEdit();
        audio.shutter();
        $("#flash").classList.remove("fire");
        void $("#flash").offsetWidth;
        $("#flash").classList.add("fire");
        fillThumbs();
        await wait(350);
      }
      if (t !== token) return;
      audio.chime();
      retake = -1;
      go(4);
    } catch (e) {
      if (t !== token) return;
      err(e.message);
      busy = false;
      ["shoot", "enable", "seconds", "facing", "mirror"].forEach(
        (id) => ($("#" + id).disabled = false),
      );
      $("#count").textContent = "";
    }
  }
}
function gallery() {
  stage.innerHTML = `<div class="split"><div class="panel"><div class="upload-grid">${state.photos.map((p, i) => `<label class="upload-tile" data-tile="${i}">${p ? '<img alt="Photo ' + (i + 1) + '">' : ""}<span>+ Photo ${i + 1}</span><input type="file" accept="image/*" multiple aria-label="Upload one or more photos starting at slot ${i + 1}" data-upload="${i}"></label>`).join("")}</div><label class="field">Or select up to ${state.photos.length} photos at once<input type="file" accept="image/*" multiple="multiple" id="multi" aria-label="Select multiple photos"></label></div><div class="copy"><p class="eyebrow">03 / GALLERY BOOTH</p><h2>Bring your favorite moments.</h2><p>Fill all ${state.photos.length} slots with your own photos. You can replace any photo before continuing.</p><div id="error" class="error" role="alert"></div><div class="actions">${button("back", "Back")}${button("continue", "Customize →", "primary")}</div></div></div>`;
  function refresh() {
    stage.querySelectorAll("[data-tile]").forEach((el) => {
      const p = state.photos[+el.dataset.tile];
      let img = el.querySelector("img");
      if (p) {
        if (!img) {
          img = document.createElement("img");
          img.alt = "Selected photo";
          el.prepend(img);
        }
        img.src = p.toDataURL("image/jpeg", 0.65);
      }
    });
    $("#continue").disabled = busy || !hasPhotos();
  }
  refresh();
  async function upload(files, start = null) {
    if (busy || !files?.length) return;
    busy = true;
    refresh();
    const t = token;
    try {
      const targets =
        start === null
          ? state.photos.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0)
          : Array.from(
              { length: state.photos.length - start },
              (_, i) => start + i,
            );
      const count = Math.min(files.length, targets.length);
      for (let j = 0; j < count; j++) {
        const photo = await loadImage(files[j]);
        if (t !== token) return;
        const target = targets[j];
        state.photos[target] = photo;
        state.edits[target] = defaultEdit();
      }
      if (files.length > targets.length) {
        toast(
          `Only ${targets.length} empty slot${targets.length === 1 ? "" : "s"} available.`,
        );
      }
      err("");
    } catch (e) {
      if (t === token) err("Cannot open this image. Try JPG, PNG or WebP.");
    } finally {
      if (t === token) {
        busy = false;
        refresh();
      }
    }
  }
  stage
    .querySelectorAll("[data-upload]")
    .forEach(
      (el) => (el.onchange = () => upload(el.files, +el.dataset.upload)),
    );
  $("#multi").onchange = (e) => upload(e.target.files);
  bind("back", () => go(2));
  bind("continue", () => go(4));
}
function edit() {
  if (!hasPhotos()) {
    mode = "gallery";
    go(3);
    return;
  }
  const e = state.edits[selected];
  stage.innerHTML = `<div class="editor"><div class="preview-side"><p class="eyebrow">YOUR PHOTO STRIP</p><div class="mobile-active-preview"><div class="active-preview-wrap"><canvas id="activePreviewCanvas" aria-label="Selected photo preview"></canvas></div><button type="button" class="link full-strip-toggle" id="fullStripToggle">View Full Strip</button></div><div class="canvas-wrap full-strip-wrap"><canvas id="previewCanvas" aria-label="Photo strip preview"></canvas></div><p class="hint">Drag a selected photo in the preview or use position sliders.</p></div><div class="panel editor-panel"><p class="eyebrow">04 / MAKE IT YOURS</p><h2>Little finishing touches.</h2><div class="thumbs reorder-thumbs">${state.photos.map((_, i) => `<button class="thumb ${i === selected ? "selected" : ""}" draggable="true" data-thumb="${i}" aria-label="Edit photo ${i + 1}; drag to reorder"></button>`).join("")}</div>${state.photos.length > 1 ? `<p class="hint reorder-hint">Drag photos to change their order.</p>` : ""}<div class="editor-tabs" role="tablist"><button type="button" class="editor-tab active" data-editor-tab="adjust">Adjust</button><button type="button" class="editor-tab" data-editor-tab="style">Style</button><button type="button" class="editor-tab" data-editor-tab="text">Text</button></div><div class="edit-grid"><div class="edit-group active" data-edit-group="adjust"><label class="field">Zoom<input id="zoom" type="range" min="1" max="3" step=".05" value="${e.zoom}"></label><label class="field">Rotate<input id="rotation" type="range" min="-180" max="180" step="1" value="${e.rotation}"></label><label class="field">Horizontal position<input id="x" type="range" min="-100" max="100" value="${e.x}"></label><label class="field">Vertical position<input id="y" type="range" min="-100" max="100" value="${e.y}"></label><label class="field"><span class="field-row"><span>Brightness</span><output id="brightnessValue">${e.brightness ?? 0}</output></span><input id="brightness" type="range" min="-40" max="40" step="1" value="${e.brightness ?? 0}"></label><label class="field"><span class="field-row"><span>Contrast</span><output id="contrastValue">${e.contrast ?? 0}</output></span><input id="contrast" type="range" min="-40" max="40" step="1" value="${e.contrast ?? 0}"></label></div><div class="edit-group" data-edit-group="style"><div class="field filter-field"><span>Filter</span><select id="filter">${Object.keys(
    filters,
  )
    .map((f) => `<option ${f === e.filter ? "selected" : ""}>${f}</option>`)
    .join(
      "",
    )}</select><button type="button" id="filterPicker" class="select-replacement" aria-haspopup="dialog">${e.filter}<span>⌄</span></button></div><div class="field frame-field"><span>Frame</span><select id="frame">${frames.map((f, i) => `<option value="${i}" ${f === state.frame ? "selected" : ""}>${f.name}</option>`).join("")}</select><button type="button" id="framePickerMobile" class="select-replacement" aria-haspopup="dialog">${state.frame.name}<span>⌄</span></button></div></div><div class="edit-group" data-edit-group="text"><label class="field">Caption<input type="text" id="caption" maxlength="42" placeholder="A little memory…"></label><label class="field">Sticker<select id="sticker">${["", "✦", "♡", "☾", "★", "✿", "☺"].map((s) => `<option value="${s}" ${s === state.sticker ? "selected" : ""}>${s || "None"}</option>`).join("")}</select></label><div class="inline text-tools"><label><input type="checkbox" id="date" ${state.date ? "checked" : ""}> Add date</label></div></div></div><div class="inline editor-utilities"><button class="link" id="reset">Reset photo</button><button class="link" id="retake">Retake</button><label class="link" style="cursor:pointer">Replace photo<input id="replace" type="file" accept="image/*" hidden></label></div><div id="error" class="error" role="alert"></div><div class="actions">${button("back", "Back")}${button("print", "Print my memories →", "primary")}</div></div></div>`;
  $("#caption").value = state.caption;
  if (!state.frame.footer) {
    for (const id of ["caption", "date", "sticker"])
      $("#" + id).disabled = true;
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent =
      "This frame has no footer space for a caption, date or sticker.";
    $("#error").before(hint);
  }
  fillThumbs();
  const t = token,
    canvas = $("#previewCanvas"),
    activeCanvas = $("#activePreviewCanvas");
  let renderID = 0,
    changingFrame = false;
  function drawActivePreview() {
    if (!activeCanvas || !canvas.width || !state.frame.slots[selected]) return;
    const slot = state.frame.slots[selected],
      sx = canvas.width / state.frame.width,
      sy = canvas.height / state.frame.height;
    const x = Math.max(0, Math.round(slot.x * sx)),
      y = Math.max(0, Math.round(slot.y * sy));
    const w = Math.max(1, Math.min(canvas.width - x, Math.round(slot.w * sx))),
      h = Math.max(1, Math.min(canvas.height - y, Math.round(slot.h * sy)));
    const maxW = 760,
      scale = Math.min(1, maxW / w);
    activeCanvas.width = Math.max(1, Math.round(w * scale));
    activeCanvas.height = Math.max(1, Math.round(h * scale));
    const ac = activeCanvas.getContext("2d");
    ac.clearRect(0, 0, activeCanvas.width, activeCanvas.height);
    ac.imageSmoothingEnabled = true;
    ac.imageSmoothingQuality = "high";
    ac.drawImage(
      canvas,
      x,
      y,
      w,
      h,
      0,
      0,
      activeCanvas.width,
      activeCanvas.height,
    );
  }
  async function draw() {
    const id = ++renderID;
    try {
      const f = await getFrame(state.frame);
      if (t === token && id === renderID && canvas.isConnected) {
        render(canvas, state, f, 0.35);
        drawActivePreview();
        err("");
      }
    } catch (e) {
      if (t === token && canvas.isConnected) err(e.message);
    }
  }
  draw();
  let reorderSource = -1,
    reorderMoved = false;
  const thumbButtons = [
    ...stage.querySelectorAll(".reorder-thumbs [data-thumb]"),
  ];
  const swapPhotos = (from, to) => {
    if (from < 0 || to < 0 || from === to) return;
    [state.photos[from], state.photos[to]] = [
      state.photos[to],
      state.photos[from],
    ];
    [state.edits[from], state.edits[to]] = [state.edits[to], state.edits[from]];
    selected = to;
    edit();
  };
  thumbButtons.forEach((b) => {
    b.onclick = () => {
      if (reorderMoved) {
        reorderMoved = false;
        return;
      }
      selected = +b.dataset.thumb;
      edit();
    };
    b.ondragstart = (event) => {
      reorderSource = +b.dataset.thumb;
      b.classList.add("dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", String(reorderSource));
    };
    b.ondragend = () => {
      b.classList.remove("dragging");
      thumbButtons.forEach((x) => x.classList.remove("drag-over"));
      reorderSource = -1;
    };
    b.ondragover = (event) => {
      event.preventDefault();
      b.classList.add("drag-over");
      event.dataTransfer.dropEffect = "move";
    };
    b.ondragleave = () => b.classList.remove("drag-over");
    b.ondrop = (event) => {
      event.preventDefault();
      b.classList.remove("drag-over");
      const from =
        reorderSource >= 0
          ? reorderSource
          : Number(event.dataTransfer.getData("text/plain"));
      swapPhotos(from, +b.dataset.thumb);
    };
    let touchStart = -1;
    b.onpointerdown = (event) => {
      if (event.pointerType === "mouse") return;
      touchStart = +b.dataset.thumb;
      reorderSource = touchStart;
      reorderMoved = false;
      b.classList.add("dragging");
      try {
        b.setPointerCapture(event.pointerId);
      } catch {}
    };
    b.onpointermove = (event) => {
      if (event.pointerType === "mouse" || touchStart < 0) return;
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest(".reorder-thumbs [data-thumb]");
      thumbButtons.forEach((x) =>
        x.classList.toggle("drag-over", x === target && x !== b),
      );
      if (target && target !== b) reorderMoved = true;
    };
    const finishTouchReorder = (event) => {
      if (event.pointerType === "mouse" || touchStart < 0) return;
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest(".reorder-thumbs [data-thumb]");
      b.classList.remove("dragging");
      thumbButtons.forEach((x) => x.classList.remove("drag-over"));
      const from = touchStart;
      touchStart = -1;
      reorderSource = -1;
      if (target && +target.dataset.thumb !== from) {
        reorderMoved = true;
        swapPhotos(from, +target.dataset.thumb);
      }
    };
    b.onpointerup = finishTouchReorder;
    b.onpointercancel = finishTouchReorder;
  });
  stage.querySelectorAll("[data-editor-tab]").forEach(
    (tab) =>
      (tab.onclick = () => {
        const name = tab.dataset.editorTab;
        stage
          .querySelectorAll("[data-editor-tab]")
          .forEach((x) => x.classList.toggle("active", x === tab));
        stage
          .querySelectorAll("[data-edit-group]")
          .forEach((x) =>
            x.classList.toggle("active", x.dataset.editGroup === name),
          );
      }),
  );
  bind("fullStripToggle", () => {
    const side = stage.querySelector(".preview-side"),
      showing = side.classList.toggle("show-full-strip");
    $("#fullStripToggle").textContent = showing
      ? "Focus Selected Photo"
      : "View Full Strip";
  });
  ["zoom", "rotation", "x", "y", "brightness", "contrast"].forEach(
    (k) =>
      ($("#" + k).oninput = (v) => {
        e[k] = +v.target.value;
        if (k === "brightness") $("#brightnessValue").value = e[k];
        if (k === "contrast") $("#contrastValue").value = e[k];
        draw();
      }),
  );
  $("#filter").onchange = (v) => {
    e.filter = v.target.value;
    $("#filterPicker").childNodes[0].nodeValue = e.filter;
    draw();
  };
  bind("filterPicker", () =>
    openFilterSheet(e.filter, (name) => {
      e.filter = name;
      $("#filter").value = name;
      $("#filterPicker").childNodes[0].nodeValue = name;
      draw();
    }),
  );
  async function changeFrame(target, control = $("#frame")) {
    if (changingFrame || !target || target === state.frame) return;
    changingFrame = true;
    if (control) control.disabled = true;
    $("#print").disabled = true;
    try {
      await getFrame(target);
      if (t !== token || !canvas.isConnected) return;
      if (
        state.photos.slice(target.slots.length).some(Boolean) &&
        !(await askConfirm(
          "Change frame?",
          "This frame has fewer slots. Extra photos will be removed.",
          "Change frame",
        ))
      )
        return;
      applyFrame(target);
      if (!hasPhotos()) {
        mode = "gallery";
        go(3);
      } else edit();
    } catch (e) {
      if (t === token && canvas.isConnected) err(e.message);
    } finally {
      if (canvas.isConnected) {
        if (control) {
          control.disabled = false;
          control.value = frames.indexOf(state.frame);
        }
        $("#print").disabled = false;
        changingFrame = false;
      }
    }
  }
  $("#frame").onchange = (v) => changeFrame(frames[+v.target.value], v.target);
  bind("framePickerMobile", () =>
    openFrameSheet(state.frame, (target) => changeFrame(target)),
  );
  $("#caption").oninput = (v) => {
    state.caption = v.target.value;
    draw();
  };
  $("#sticker").onchange = (v) => {
    state.sticker = v.target.value;
    draw();
  };
  $("#date").onchange = (v) => {
    state.date = v.target.checked;
    draw();
  };
  bind("reset", () => {
    state.edits[selected] = defaultEdit();
    edit();
  });
  bind("retake", () => {
    retake = selected;
    mode = "camera";
    go(3);
  });
  $("#replace").onchange = async (v) => {
    if (!v.target.files[0]) return;
    try {
      state.photos[selected] = await loadImage(v.target.files[0]);
      state.edits[selected] = defaultEdit();
      edit();
    } catch (e) {
      err(e.message);
    }
  };
  bind("back", () => go(3));
  bind("print", () => go(5));
  let dragging = false,
    lastX = 0,
    lastY = 0;
  canvas.onpointerdown = (v) => {
    const r = canvas.getBoundingClientRect(),
      x = ((v.clientX - r.left) / r.width) * state.frame.width,
      y = ((v.clientY - r.top) / r.height) * state.frame.height,
      i = state.frame.slots.findIndex(
        (s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h,
      );
    if (i >= 0) {
      selected = i;
      lastX = v.clientX;
      lastY = v.clientY;
      dragging = true;
      canvas.setPointerCapture(v.pointerId);
    }
  };
  canvas.onpointermove = (v) => {
    if (!dragging) return;
    const r = canvas.getBoundingClientRect(),
      slot = state.frame.slots[selected],
      edit = state.edits[selected],
      dx = ((v.clientX - lastX) / r.width) * state.frame.width,
      dy = ((v.clientY - lastY) / r.height) * state.frame.height;
    edit.x = Math.max(-100, Math.min(100, edit.x + (dx / slot.w) * 100));
    edit.y = Math.max(-100, Math.min(100, edit.y + (dy / slot.h) * 100));
    lastX = v.clientX;
    lastY = v.clientY;
    draw();
  };
  canvas.onpointerup = canvas.onpointercancel = () => (dragging = false);
}
function printing() {
  stage.innerHTML = `<div class="split"><div class="machine printer"><div class="marquee">✦ PRINTING ✦</div><div class="paper-exit"><canvas id="paper"></canvas></div><div class="machine-bottom"><span><i class="lamp"></i> PRINT IN PROGRESS</span><span>${state.session}</span></div></div><div class="copy"><p class="eyebrow">05 / THE GOOD PART</p><h2>Printing your memories…</h2><p>Your little strip is coming out of the machine. No ink, no waiting in line, just good memories.</p>${button("skip", "Skip animation →")}</div></div>`;
  const t = token;
  bind("skip", () => go(6));
  getFrame(state.frame)
    .then((f) => {
      if (t !== token) return;
      render($("#paper"), state, f, 0.4);
      audio.printSound();
      printTimer = setTimeout(() => {
        if (t === token) {
          audio.chime();
          go(6);
        }
      }, 3400);
    })
    .catch(() => {
      if (t === token) {
        toast("Frame could not load");
        go(4);
      }
    });
}
function collect() {
  stage.innerHTML = `<div class="split"><div class="preview-side"><div class="canvas-wrap"><canvas id="result"></canvas></div></div><div class="copy"><p class="eyebrow">06 / ALL YOURS</p><h2>Take your memories home.</h2><p>Your photo strip is ready. Save it to your device, share it with a friend, or make another memory.</p><div class="actions">${button("png", "Download PNG", "primary")}${button("jpg", "Download JPG")}${button("share", "Share")}</div><div class="actions">${button("edit", "← Edit")}${button("restart", "New session", "gold")}</div><p class="hint">Your photos are not sent to our server. Save your strip before starting another session.</p></div></div>`;
  const t = token;
  getFrame(state.frame)
    .then((f) => {
      if (t === token) render($("#result"), state, f, 0.4);
    })
    .catch(() => err("Frame failed to load"));
  for (const [id, type] of [
    ["png", "image/png"],
    ["jpg", "image/jpeg"],
  ])
    bind(id, async () => {
      try {
        await download(state, type);
        toast("Download started.");
      } catch (e) {
        toast(e.message);
      }
    });
  bind("share", async () => {
    try {
      const b = await makeBlob(state),
        file = new File([b], "memoroll.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Memoroll" });
      } else
        toast(
          "Sharing is unavailable here. Download the photo and share it manually.",
        );
    } catch (e) {
      if (e.name !== "AbortError")
        toast("Share unavailable. Download instead.");
    }
  });
  bind("edit", () => go(4));
  bind("restart", async () => {
    if (
      await askConfirm(
        "Start a new session?",
        "Unsaved photos from this session will be cleared.",
        "Start new session",
      )
    ) {
      state = fresh();
      selected = 0;
      retake = -1;
      go(0);
    }
  });
}
const standaloneMode = () =>
  window.matchMedia?.("(display-mode: standalone)")?.matches ||
  window.navigator.standalone === true;
function homeButtonUI() {
  const b = $("#addHome");
  if (!b) return;
  if (standaloneMode()) {
    b.hidden = true;
    return;
  }
  b.hidden = false;
  b.textContent = "Add to Home Screen";
}
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredHomePrompt = event;
  homeButtonUI();
});
window.addEventListener("appinstalled", () => {
  deferredHomePrompt = null;
  homeButtonUI();
  toast("Memoroll was added to your Home Screen.");
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("./service-worker.js").catch(() => {}),
  );
}
homeButtonUI();
bind("addHome", async () => {
  audio.unlock();
  if (standaloneMode()) {
    toast("Memoroll is already on your Home Screen.");
    return;
  }
  if (deferredHomePrompt) {
    deferredHomePrompt.prompt();
    try {
      await deferredHomePrompt.userChoice;
    } catch {}
    deferredHomePrompt = null;
    homeButtonUI();
    return;
  }
  const isiPhone = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isiPhone) {
    modal(
      "<h2>Add to Home Screen</h2><p>In Safari, tap the <b>Share</b> button, then choose <b>Add to Home Screen</b>.</p>",
    );
  } else {
    modal(
      "<h2>Add to Home Screen</h2><p>Open your browser menu and choose <b>Add to Home Screen</b>. If the option is not shown yet, refresh this page once.</p>",
    );
  }
});
function soundUI() {
  $("#sound").textContent = sound ? "♫ Sound on" : "♫ Sound off";
  $("#sound").setAttribute("aria-pressed", sound);
  audio.setSound(sound);
}
soundUI();
bind("sound", () => {
  audio.unlock();
  sound = !sound;
  save("sound", sound);
  soundUI();
});
bind("music", () => {
  audio.unlock();
  music = !music;
  audio.setMusic(music);
  $("#music").textContent = music ? "Music on" : "Music off";
  $("#music").setAttribute("aria-pressed", music);
});
bind("full", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen)
      await document.documentElement.requestFullscreen();
    else toast("Fullscreen is not supported on this browser.");
  } catch {
    toast("Fullscreen unavailable.");
  }
});
bind("help", () =>
  modal(
    "<h2>How to use</h2><p>Choose a frame, enter Live Booth or Gallery Booth, capture or upload the number of photos required by your frame, customize your strip, print and download. In Live Booth, press Enable camera and allow access before starting. Use HTTPS or localhost.</p><p>Use the sound and music controls anytime. To replace a photo, open the editor and select its thumbnail.</p>",
  ),
);
bind("privacy", () =>
  modal(
    "<h2>Your moments, your privacy.</h2><p>Photo processing happens in this browser. Memoroll does not upload images or use analytics, accounts or a photo database. Only preferences are saved in localStorage. Downloaded or explicitly shared photos leave the session at your request.</p><p>Starting a new session or reloading clears the app’s photo references. Browser and device behavior is outside our control. GitHub Pages may log normal connection metadata. Camera access ends when you leave the capture stage.</p>",
  ),
);
bind("close", () => $("#modal").close());
bind("filterSheetClose", () => $("#filterSheet").close());
bind("frameSheetClose", () => $("#frameSheet").close());
const mobileMenuToggle = $("#mobileMenuToggle"),
  headerMenu = $("#headerMenu");
const closeMobileMenu = () => {
  if (!mobileMenuToggle || !headerMenu) return;
  headerMenu.classList.remove("open");
  mobileMenuToggle.setAttribute("aria-expanded", "false");
};
if (mobileMenuToggle && headerMenu) {
  mobileMenuToggle.onclick = (event) => {
    event.stopPropagation();
    const open = headerMenu.classList.toggle("open");
    mobileMenuToggle.setAttribute("aria-expanded", String(open));
  };
  headerMenu.addEventListener("click", (event) => {
    if (event.target.closest("button")) closeMobileMenu();
  });
  document.addEventListener("click", (event) => {
    if (!headerMenu.contains(event.target) && event.target !== mobileMenuToggle)
      closeMobileMenu();
  });
}
document.addEventListener(
  "click",
  (event) => {
    const button = event.target.closest("button");
    if (button && !button.disabled) audio.click();
  },
  true,
);
window.addEventListener("pagehide", () => {
  token++;
  stopCamera();
  audio.setMusic(false);
});
go(0);
