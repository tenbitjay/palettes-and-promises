"""Cut the portrait phone versions of the web clips from the client's 4K showreel, each shot framed on its subject.
Run from anywhere (paths are absolute); pass clip names to cut only those, e.g. `python scripts/cut-phone-clips.py reel`.

Each shot is framed one of three ways (x and y are fractions of the shot, after the letterbox bars are cropped off):
  ("full", cx)                 the full height of the shot, a phone-width slice centred on the subject at cx
  ("box", x0, x1, y0, y1)      exactly this box, enlarged to fill the phone screen (a sliver trimmed if not phone-shaped)
  ("band", x0, x1, y0, y1)     this box as a sharp band across the screen, the shot's own colours blurred around it
The segments and speeds match scripts/cut-clips.py, so phone and desktop clips run in step.
"""
import os
import subprocess
import sys

FF = r"C:\Users\sanja\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"
SRC = r"D:\Project04\wedding_makers\ref\Palettes & Promises_Weddings Showreel_For Ficq Stall.mp4"
OUT = r"D:\Project04\wedding_makers\public\film\phone"
os.makedirs(OUT, exist_ok=True)

PW, PH = 720, 1560  # portrait, a modern phone's shape (about 9 : 19.5)
SW, SH = 3840, 1728  # the 4K shot without its letterbox bars

# name: (speed, [(start, end, framing[, speed]), ...]) — a shot's own speed, if given, wins over the clip's
CLIPS = {
    "morning": (0.75, [(0.05, 3.35, ("full", 0.50))]),
    "promise": (0.6, [(20.75, 22.30, ("full", 0.38)), (8.55, 10.10, ("full", 0.55))]),
    "rituals": (0.6, [(12.00, 12.85, ("full", 0.76)), (19.80, 20.65, ("full", 0.52)),
                      (6.75, 8.45, ("band", 0.338, 0.644, 0.02, 0.94))]),
    "vows": (0.6, [(27.40, 28.55, ("full", 0.41)), (36.15, 38.05, ("full", 0.48))]),
    "together": (0.6, [(10.20, 11.90, ("box", 0.480, 0.654, 0.04, 0.96)), (38.15, 39.60, ("full", 0.42))]),
    "celebration": (0.75, [(39.65, 40.55, ("full", 0.50)), (40.60, 41.70, ("box", 0.418, 0.573, 0.31, 1.00)),
                           (33.05, 34.35, ("full", 0.55))]),
    "forever": (0.6, [(41.75, 43.65, ("full", 0.61)), (43.75, 45.60, ("full", 0.71))]),
}


# the full-screen reel the opening zooms into: the story itself, shot by shot in order and framed the same, each at
# its own chapter's speed — without the dancer, and starting just after the morning's fade from black
STORY = ["morning", "promise", "rituals", "vows", "together", "celebration", "forever"]
REEL_LEAVE_OUT = {(33.05, 34.35)}  # the dancer at the celebration
REEL_FIRST_START = 0.9  # the window shot, once the curtains have begun to open
CLIPS["reel"] = (1.0, [
    ((REEL_FIRST_START if (name, k) == ("morning", 0) else a), b, f, CLIPS[name][0])
    for name in STORY
    for k, (a, b, f) in enumerate(CLIPS[name][1])
    if (a, b) not in REEL_LEAVE_OUT
])


def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode:
        sys.stderr.write(r.stderr[-2000:])
        raise SystemExit(r.returncode)


def even(v):
    return int(round(v / 2) * 2)


def frame_chain(i, framing):
    """the filter for one shot, from the 4K input i to a PW x PH portrait clip labelled [v{i}]"""
    kind = framing[0]
    pre = f"[{i}:v]setpts=(PTS-STARTPTS)/{{speed}},fps=30,crop=iw:ih*0.8:0:ih*0.1"
    if kind == "full":
        cw = even(SH * PW / PH)
        x = min(max(even(framing[1] * SW - cw / 2), 0), SW - cw)
        return f"{pre},crop={cw}:{SH}:{x}:0,scale={PW}:{PH}:flags=lanczos,setsar=1[v{i}]"
    x0, x1, y0, y1 = framing[1:]
    cx, cy = even(x0 * SW), even(y0 * SH)
    cw, ch = even((x1 - x0) * SW), even((y1 - y0) * SH)
    if kind == "box":
        # enlarge to cover the screen, trimming whatever sticks out
        sw = even(max(PW, PH * cw / ch))
        sh = even(max(PH, PW * ch / cw))
        return f"{pre},crop={cw}:{ch}:{cx}:{cy},scale={sw}:{sh}:flags=lanczos,crop={PW}:{PH},setsar=1[v{i}]"
    # band: the box as a sharp band, the same shot blurred behind it, edges melting into the blur
    bh = even(PW * ch / cw)
    by = even(PH * 0.42 - bh / 2)
    bgw = even(SH * PW / PH)
    bgx = min(max(even((x0 + x1) / 2 * SW - bgw / 2), 0), SW - bgw)
    fade = 48
    return (
        f"{pre},split[a{i}][b{i}];"
        f"[a{i}]crop={bgw}:{SH}:{bgx}:0,scale={PW // 4}:{PH // 4},gblur=sigma=9,scale={PW}:{PH}:flags=bicubic,"
        f"eq=brightness=-0.05:saturation=1.2[bg{i}];"
        f"[b{i}]crop={cw}:{ch}:{cx}:{cy},scale={PW}:{bh}:flags=lanczos,format=yuva420p,"
        f"geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*min(1,min(Y/{fade},(H-1-Y)/{fade}))'[fg{i}];"
        f"[bg{i}][fg{i}]overlay=0:{by}:format=auto,setsar=1[v{i}]"
    )


ONLY = set(sys.argv[1:])
for name, (speed, shots) in CLIPS.items():
    if ONLY and name not in ONLY:
        continue
    args = [FF, "-v", "error", "-y"]
    for a, b, *_ in shots:
        args += ["-ss", f"{a}", "-t", f"{b - a:.3f}", "-i", SRC]
    chains = [frame_chain(i, shot[2]).replace("{speed}", str(shot[3] if len(shot) > 3 else speed)) for i, shot in enumerate(shots)]
    joined = "".join(f"[v{i}]" for i in range(len(shots)))
    fc = ";".join(chains) + f";{joined}concat=n={len(shots)}:v=1:a=0,format=yuv420p[out]"
    mp4 = os.path.join(OUT, f"{name}.mp4")
    run(args + ["-filter_complex", fc, "-map", "[out]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "27",
                "-profile:v", "high", "-movflags", "+faststart", mp4])
    # the poster, from the same moment as the desktop poster's share of the clip
    run([FF, "-v", "error", "-y", "-ss", "0.4", "-i", mp4, "-frames:v", "1", "-q:v", "4", os.path.join(OUT, f"{name}.jpg")])
    print(name, os.path.getsize(mp4) // 1024, "KB")
