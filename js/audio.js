let ctx;
let enabled = true;
let musicEnabled = false;
let primed = false;

const files = {
  click: new Audio("assets/sounds/button-click.mp3"),
  beep: new Audio("assets/sounds/countdown-beep.mp3"),
  shutter: new Audio("assets/sounds/camera-shutter.mp3"),
  printing: new Audio("assets/sounds/printing.mp3"),
  music: new Audio("assets/sounds/background-music.mp3"),
};

files.click.preload = "auto";
files.beep.preload = "auto";
files.shutter.preload = "auto";
files.printing.preload = "auto";
files.music.preload = "metadata";
files.music.loop = true;
files.music.volume = 0.16;
files.click.volume = 0.35;
files.beep.volume = 0.55;
files.shutter.volume = 0.75;
files.printing.volume = 0.55;

function restart(audio) {
  if (!enabled) return;
  audio.pause();
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

export function unlock() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    // Prime local media once during a real user gesture so later countdown,
    // shutter and print playback is allowed on mobile browsers.
    if (!primed) {
      primed = true;
      for (const audio of [
        files.click,
        files.beep,
        files.shutter,
        files.printing,
      ]) {
        const volume = audio.volume;
        audio.volume = 0;
        audio
          .play()
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.volume = volume;
          })
          .catch(() => {
            audio.volume = volume;
          });
      }
    }
  } catch {}
}

export function setSound(value) {
  enabled = value;
  if (!enabled) {
    for (const key of ["click", "beep", "shutter", "printing"]) {
      files[key].pause();
      files[key].currentTime = 0;
    }
  }
}

export function setMusic(value) {
  musicEnabled = value;
  if (musicEnabled) {
    unlock();
    files.music.play().catch(() => {});
  } else {
    files.music.pause();
  }
}

export function beep() {
  restart(files.beep);
}

export function click() {
  restart(files.click);
}

export function shutter() {
  restart(files.shutter);
}

export function printSound() {
  restart(files.printing);
}

export function chime() {
  if (!ctx || !enabled || ctx.state !== "running") return;
  [392, 523.25, 659.25].forEach((frequency, index) => {
    const start = ctx.currentTime + index * 0.12;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.05, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.28);
  });
}
