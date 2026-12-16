let stream = null,
  generation = 0;
export function stopCamera() {
  generation++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
export async function startCamera(video, facing) {
  stopCamera();
  const id = generation;
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error(
      "Camera requires HTTPS or localhost and a supported browser.",
    );
  const next = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: facing },
      width: { ideal: 1600 },
      height: { ideal: 1200 },
    },
    audio: false,
  });
  if (id !== generation) {
    next.getTracks().forEach((t) => t.stop());
    throw new Error("Camera request cancelled.");
  }
  stream = next;
  video.srcObject = stream;
  try {
    await video.play();
  } catch (e) {
    stopCamera();
    throw e;
  }
  return stream;
}
export function capture(video, mirror) {
  if (!video.videoWidth || !video.videoHeight)
    throw new Error("Camera is not ready.");
  const c = document.createElement("canvas");
  const scale = Math.min(
    1,
    1600 / Math.max(video.videoWidth, video.videoHeight),
  );
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  const x = c.getContext("2d");
  if (mirror) {
    x.translate(c.width, 0);
    x.scale(-1, 1);
  }
  x.drawImage(video, 0, 0, c.width, c.height);
  return c;
}
