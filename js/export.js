import { render, getFrame } from "./editor.js";
export async function makeBlob(state, type = "image/png") {
  const c = document.createElement("canvas");
  const snapshot = {
    ...state,
    photos: [...state.photos],
    edits: state.edits.map((e) => ({ ...e })),
  };
  const frameImage = await getFrame(snapshot.frame);
  render(c, snapshot, frameImage, 1);
  const blob = await new Promise((resolve) => c.toBlob(resolve, type, 0.94));
  c.width = c.height = 1;
  if (!blob) throw new Error("Export failed. Try again.");
  return blob;
}
export async function download(state, type) {
  const blob = await makeBlob(state, type);
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = `memoroll-${state.frame.id}-${state.session}.${type === "image/png" ? "png" : "jpg"}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
