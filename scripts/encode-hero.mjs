// Re-encodes the hero film from the untouched source in media-originals/hero/source.mp4
// (kept outside public/ so it is never served, and git-ignored).
//   hero.mp4        H.264, full 1920px, no audio, faststart (plays everywhere)
//   hero-portrait.mp4 H.264, the middle 720x1080 at full source sharpness, for phones held upright
//   hero-mobile.mp4 H.264, 1280px, for phones on their side
//   hero-poster.jpg the real first frame (1920px), so the still and the film match
// Usage: node scripts/encode-hero.mjs   (needs the ffmpeg-static dev dependency, takes a minute or two)
//
// Two repairs happen on the way:
//   1. Judder. The source was shot at 30 fps and converted to 25 by dropping every sixth frame, so the camera
//      turn lurched five times a second. The kept frames go back to their true 30 fps times and only the
//      dropped ones are rebuilt, from their two neighbours.
//   2. The loop. The camera turns about 60 degrees, so a plain loop snapped back. The last second now
//      dissolves into the first.
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";

const out = join(import.meta.dirname, "..", "public", "media", "hero");
const src = join(import.meta.dirname, "..", "media-originals", "hero", "source.mp4");
const tmp = mkdtempSync(join(tmpdir(), "hero-"));
const flags = ["-y", "-hide_banner", "-loglevel", "error"];
const run = (args) => execFileSync(ffmpeg, [...flags, ...args], { stdio: "inherit" });
const kb = (name) => console.log(name, Math.round(statSync(join(out, name)).size / 1024) + " KB");

// Source frames that directly follow a dropped frame. Measured from the camera turn, which is exactly double there.
// Specific to this source file: measure again if the film is replaced.
const AFTER_DROP = [6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 56, 61, 66, 71, 76, 81, 86, 91, 96, 101, 106, 111, 116, 121, 126, 131, 136, 141, 146, 151, 156, 161, 166, 172, 177, 182, 187, 192, 197, 202, 207, 212, 217, 222];
const FRAMES = 223; // in the source
const FPS = 30;
const TOTAL = FRAMES + AFTER_DROP.length; // frames once the dropped ones are back
const FADE = 1; // seconds of dissolve at the loop point
const PARTS = 6; // rebuilding frames is single-threaded, so split the film and run the parts side by side

try {
  const drops = AFTER_DROP.map((n) => `gte(N,${n})`).join("+");
  const retime = `settb=1/${FPS},setpts='N+${drops}'`;
  const cut = (i) => Math.round((i * TOTAL) / PARTS);
  const parts = Array.from({ length: PARTS }, (_, i) => ({ from: cut(i), to: cut(i + 1), file: join(tmp, `${i}.mkv`) }));
  await Promise.all(parts.map(({ from, to, file }) =>
    promisify(execFile)(ffmpeg, [...flags, "-i", src, "-an", "-vf",
      // A few spare frames on each side give every part real neighbours to work from.
      [retime, `trim=start_pts=${Math.max(0, from - 6)}:end_pts=${to + 6}`,
        `minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none`,
        `trim=start=${(from - 0.5) / FPS}:end=${(to - 0.5) / FPS}`, "setpts=PTS-STARTPTS", "format=yuv420p"].join(","),
      "-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", file])));
  const list = join(tmp, "list.txt");
  writeFileSync(list, parts.map((p) => `file '${p.file.replaceAll("\\", "/")}'`).join("\n"));
  const smooth = join(tmp, "smooth.mkv");
  run(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", smooth]);

  const seconds = TOTAL / FPS;
  const master = join(tmp, "master.mkv");
  run(["-i", smooth, "-filter_complex",
    `[0:v]fps=${FPS},split[a][b];` +
    `[a]trim=start=${FADE},setpts=PTS-STARTPTS[rest];[b]trim=end=${FADE},setpts=PTS-STARTPTS[first];` +
    `[rest][first]xfade=transition=fade:duration=${FADE}:offset=${(seconds - 2 * FADE - 1 / FPS).toFixed(4)},format=yuv420p`,
    "-c:v", "libx264", "-preset", "ultrafast", "-qp", "0", master]);

  const h264 = (vf, crf, rate, name) => promisify(execFile)(ffmpeg, [...flags, "-i", master, "-an", "-vf", vf,
    "-c:v", "libx264", "-preset", "slow", "-crf", crf, "-maxrate", `${rate}k`, "-bufsize", `${rate * 2}k`,
    "-movflags", "+faststart", join(out, name)]);
  await Promise.all([
    h264("format=yuv420p", "23", 6000, "hero.mp4"),
    // Phones: HeroVideo.tsx picks one of these under 768px wide.
    h264("crop=720:1080,format=yuv420p", "25", 2600, "hero-portrait.mp4"),
    h264("scale=1280:-2:flags=lanczos,format=yuv420p", "26", 2400, "hero-mobile.mp4"),
  ]);
  run(["-i", master, "-frames:v", "1", "-q:v", "2", join(out, "hero-poster.jpg")]);
  ["hero.mp4", "hero-portrait.mp4", "hero-mobile.mp4", "hero-poster.jpg"].forEach(kb);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
