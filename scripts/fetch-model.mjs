// Download the MediaPipe Face Landmarker model into public/models.
const url = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';
const dest = new URL('../public/models/face_landmarker.task', import.meta.url).pathname;
const res = await fetch(url);
if (!res.ok) throw new Error(`Failed to download model: ${res.status}`);
const buf = new Uint8Array(await res.arrayBuffer());
await (await import('node:fs/promises')).writeFile(dest, Buffer.from(buf));
console.log('Model downloaded to public/models/face_landmarker.task');
