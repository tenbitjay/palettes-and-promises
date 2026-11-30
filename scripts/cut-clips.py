"""Cut the web clips for the site from the client's showreel (run from anywhere; paths are absolute).
Pass clip names to cut only those, e.g. `python scripts/cut-clips.py reel`."""
import os
import subprocess
import sys

FF = r"C:\Users\sanja\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"
SRC = r"D:\Project04\wedding_makers\ref\Palettes & Promises_Weddings Showreel_For Ficq Stall.mp4"
OUT = r"D:\Project04\wedding_makers\public\film"
os.makedirs(OUT, exist_ok=True)

# name: (list of (start, end[, speed]) in the showreel, playback speed, width) — a part's own speed wins
CLIPS = {
    "rings":       ([(3.42, 5.15)], 0.5, 1600),
    "morning":     ([(0.05, 3.35)], 0.75, 1280),
    "promise":     ([(20.75, 22.30), (8.55, 10.10)], 0.6, 1280),
    "rituals":     ([(12.00, 12.85), (19.80, 20.65), (6.75, 8.45)], 0.6, 1280),
    "vows":        ([(27.40, 28.55), (36.15, 38.05)], 0.6, 1280),
    "together":    ([(10.20, 11.90), (38.15, 39.60)], 0.6, 1280),
    "celebration": ([(39.65, 40.55), (40.60, 41.70), (33.05, 34.35)], 0.75, 1280),
    "forever":     ([(41.75, 43.65), (43.75, 45.60)], 0.6, 1280),
}


# the full-screen reel the opening zooms into: the story itself, shot by shot in order, each at its own chapter's
# speed — without the dancer, and starting just after the morning's fade from black (as in cut-phone-clips.py)
STORY = ["morning", "promise", "rituals", "vows", "together", "celebration", "forever"]
REEL_LEAVE_OUT = {(33.05, 34.35)}
REEL_FIRST_START = 0.9
CLIPS["reel"] = ([
    ((REEL_FIRST_START if (name, k) == ("morning", 0) else a), b, CLIPS[name][1])
    for name in STORY
    for k, (a, b) in enumerate(CLIPS[name][0])
    if (a, b) not in REEL_LEAVE_OUT
], 1.0, 1440)


def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stderr[-2000:])
        raise SystemExit(r.returncode)


ONLY = set(sys.argv[1:])
for name, (parts, speed, width) in CLIPS.items():
    if ONLY and name not in ONLY:
        continue
    args = [FF, "-v", "error", "-y"]
    for a, b, *_ in parts:
        args += ["-ss", f"{a}", "-t", f"{b - a:.3f}", "-i", SRC]
    chains = []
    for i, part in enumerate(parts):
        sp = part[2] if len(part) > 2 else speed
        chains.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{sp},fps=30,crop=iw:ih*0.8:0:ih*0.1,scale={width}:-2:flags=lanczos,setsar=1[v{i}]")
    joined = "".join(f"[v{i}]" for i in range(len(parts)))
    fc = ";".join(chains) + f";{joined}concat=n={len(parts)}:v=1:a=0,format=yuv420p[out]"
    mp4 = os.path.join(OUT, f"{name}.mp4")
    run(args + ["-filter_complex", fc, "-map", "[out]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "26",
                "-profile:v", "high", "-movflags", "+faststart", mp4])
    # a poster: the first frame (shown before the clip plays, and when motion is reduced)
    run([FF, "-v", "error", "-y", "-ss", "0.4", "-i", mp4, "-frames:v", "1", "-q:v", "4", os.path.join(OUT, f"{name}.jpg")])
    print(name, os.path.getsize(mp4) // 1024, "KB")
