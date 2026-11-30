"""Cut the web clips for the site from the client's showreel (run from anywhere; paths are absolute).
Pass clip names to cut only those, e.g. `python scripts/cut-clips.py reel`."""
import os
import subprocess
import sys

FF = r"C:\Users\sanja\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"
SRC = r"D:\Project04\wedding_makers\ref\Palettes & Promises_Weddings Showreel_For Ficq Stall.mp4"
OUT = r"D:\Project04\wedding_makers\public\film"
os.makedirs(OUT, exist_ok=True)

# name: (list of (start, end) in the reel, playback speed, width)
CLIPS = {
    "rings":       ([(3.42, 5.15)], 0.5, 1600),
    "morning":     ([(0.05, 3.35)], 0.75, 1280),
    "promise":     ([(20.75, 22.30), (8.55, 10.10)], 0.6, 1280),
    "rituals":     ([(12.00, 12.85), (19.80, 20.65), (6.75, 8.45)], 0.6, 1280),
    "vows":        ([(27.40, 28.55), (36.15, 38.05)], 0.6, 1280),
    "together":    ([(10.20, 11.90), (38.15, 39.60)], 0.6, 1280),
    "celebration": ([(39.65, 40.55), (40.60, 41.70), (33.05, 34.35)], 0.75, 1280),
    "forever":     ([(41.75, 43.65), (43.75, 45.60)], 0.6, 1280),
    # the full-screen reel the opening zooms into
    "reel":        ([(4.30, 5.15), (0.40, 3.30), (10.20, 11.90), (27.40, 28.55), (22.40, 24.00), (38.15, 39.60),
                     (39.65, 40.55), (33.05, 34.35), (41.75, 43.65)], 0.75, 1600),
}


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
    for a, b in parts:
        args += ["-ss", f"{a}", "-t", f"{b - a:.3f}", "-i", SRC]
    chains = []
    for i in range(len(parts)):
        chains.append(f"[{i}:v]setpts=(PTS-STARTPTS)/{speed},fps=30,crop=iw:ih*0.8:0:ih*0.1,scale={width}:-2:flags=lanczos,setsar=1[v{i}]")
    joined = "".join(f"[v{i}]" for i in range(len(parts)))
    fc = ";".join(chains) + f";{joined}concat=n={len(parts)}:v=1:a=0,format=yuv420p[out]"
    mp4 = os.path.join(OUT, f"{name}.mp4")
    run(args + ["-filter_complex", fc, "-map", "[out]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "26",
                "-profile:v", "high", "-movflags", "+faststart", mp4])
    # a poster: the first frame (shown before the clip plays, and when motion is reduced)
    run([FF, "-v", "error", "-y", "-ss", "0.4", "-i", mp4, "-frames:v", "1", "-q:v", "4", os.path.join(OUT, f"{name}.jpg")])
    print(name, os.path.getsize(mp4) // 1024, "KB")
