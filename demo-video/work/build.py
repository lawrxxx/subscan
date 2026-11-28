#!/usr/bin/env python3
"""Edit the subscan demo: zoomed real-footage segments, crossfades, captions from the
voiceover's own pauses, ducked music bed, loudness-normalised master."""
import json, os, re, subprocess
W = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(W, "..")
os.makedirs(f"{W}/seg", exist_ok=True)
FPS, XF = 30, 0.6
run = lambda *a: subprocess.run(a, check=True, capture_output=True, text=True)
def dur(f): return float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f).stdout)
marks = json.load(open(f"{W}/marks.json"))

# ---------- voiceover timing ----------
VO = {i: f"{W}/vo/s{i}.mp3" for i in range(1, 7)}
def speech_segments(f, d):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-af", "silencedetect=noise=-38dB:d=0.3", "-f", "null", "-"], capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    segs, cur = [], 0.0
    for s, e in zip(st, en + [d] * (len(st) - len(en))):
        if s - cur > 0.15: segs.append((cur, s))
        cur = e
    if d - cur > 0.15: segs.append((cur, d))
    return segs
LINES = {
    1: [("Managing digital money can get a little complicated.", 1), ("Especially when you're moving between different wallets, tokens and people.", 1), ("subscan is a quieter way to keep track of it all.", 1)],
    2: [("Home shows your payment wallet at a glance.", 1), ("Your US dollars and your naira, side by side.", 1), ("Below that, the transfers you've planned, the rules you've set…", 1), ("…and anything that needs your attention.", 1)],
    3: [("To move between dollars and naira, subscan uses Textile.", 1), ("You choose the direction, enter an amount, and see today's indicative rate.", 1), ("Before anything moves, Textile gives you a firm quote to review.", 1), ("And every conversion that goes through gets a receipt, checked on Celo.", 2)],
    4: [("Sending money starts with the people you trust.", 1), ("Choose where they receive it: Quidax, MiniPay, or any Celo wallet.", 1), ("subscan shows you where to find the address, and asks you to check it before it's saved.", 1), ("Then you decide how much, and when.", 1)],
    5: [("Behind the scenes, three parts work together.", 1), ("subscan keeps your plans and your rules.", 1), ("Textile handles the conversions.", 1), ("And Altana gives your wallet clear limits, so nothing moves beyond what you've allowed.", 1)],
    6: [("Less time figuring out how to move your money.", 1), ("More clarity over where it goes.", 1)],
}
vod = {i: dur(VO[i]) for i in VO}
segs = {i: speech_segments(VO[i], vod[i]) for i in VO}
for i in VO:
    need = sum(n for _, n in LINES[i])
    if len(segs[i]) != need:
        raise SystemExit(f"scene {i}: {len(segs[i])} speech segments, expected {need}: {segs[i]}")

# ---------- picture timeline ----------
# Each entry: (name, source, in-point, duration, zoom(start,end), centre css (x,y) start, centre css end)
S = marks["send"]
timeline = [
    ("title", "gfx/title.png", 0, 3.0, None),
    ("home", "clips/home.mp4", 0.0, 25.6, ((1.0, 1.05), (768, 432), (768, 432))),
    ("convert", "clips/convert.mp4", 3.5, 15.6, ((1.12, 1.30), (760, 520), (760, 520))),
    ("receipt", "clips/receipt.mp4", 3.0, 7.8, ((1.25, 1.34), (680, 420), (680, 430))),
    ("send_a", "clips/send.mp4", 0.6, S["instructions"] + 2.0 - 0.6, ((1.18, 1.20), (650, 420), (650, 420))),
    ("send_b", "clips/send.mp4", S["address"] + 1.6, (S["confirm"] + 3.0) - (S["address"] + 1.6), ((1.20, 1.20), (650, 420), (650, 420))),
    ("send_c", "clips/send.mp4", S["when"] - 0.6, (S["summary"] + 2.9) - (S["when"] - 0.6), ((1.20, 1.20), (650, 420), (650, 504))),
    ("diagram", None, 0, 17.0, None),
    ("home_end", "clips/home.mp4", 1.0, 5.2, ((1.05, 1.0), (768, 432), (768, 432))),
    ("end", "gfx/end.png", 0, 5.6, None),
]

def zoom_filter(z0, z1, c0, c1, n, pan_from=None):
    # source is 3072×1728 (css × 2). zoompan zoom is relative to the input frame.
    zx = f"({z0}+({z1}-{z0})*on/{n})"
    if pan_from is None:
        cx = f"({c0[0]*2}+({c1[0]*2}-{c0[0]*2})*on/{n})"; cy = f"({c0[1]*2}+({c1[1]*2}-{c0[1]*2})*on/{n})"
    else:
        f0, f1 = pan_from
        k = f"clip((on-{f0})/({f1}-{f0}),0,1)"
        k = f"({k}*{k}*(3-2*{k}))"
        cx = f"{c0[0]*2}"; cy = f"({c0[1]*2}+({c1[1]*2}-{c0[1]*2})*{k})"
    x = f"clip({cx}-iw/zoom/2,0,iw-iw/zoom)"; y = f"clip({cy}-ih/zoom/2,0,ih-ih/zoom)"
    return f"zoompan=z='{zx}':x='{x}':y='{y}':d=1:s=1920x1080:fps={FPS}"

SKIP = os.environ.get("AUDIO_ONLY") == "1"
for name, src, t0, d, z in timeline:
    out = f"{W}/seg/{name}.mp4"
    if SKIP: continue
    n = int(round(d * FPS))
    if name == "diagram":
        # Build-up: empty → subscan → Textile → Altana → wallet, synced to scene 5's lines (VO starts 0.6 s in).
        s5 = segs[5]; times = [0, 0.6 + s5[1][0] - 0.2, 0.6 + s5[2][0] - 0.2, 0.6 + s5[3][0] - 0.2, 0.6 + s5[3][1] - 2.4]
        inputs = []; fc = []
        for k in range(5): inputs += ["-loop", "1", "-t", f"{d}", "-i", f"{W}/gfx/diagram{k}.png"]
        prev = "[0:v]"
        for k in range(1, 5):
            fc.append(f"[{k}:v]format=rgba,fade=t=in:st={times[k]:.2f}:d=0.7:alpha=1[l{k}];{prev}[l{k}]overlay[o{k}]"); prev = f"[o{k}]"
        fc.append(f"{prev}format=yuv420p,fps={FPS}[v]")
        run("ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(fc), "-map", "[v]", "-t", f"{d}", "-c:v", "libx264", "-crf", "14", "-preset", "medium", out)
    elif src.endswith(".png"):
        run("ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", f"{d}", "-i", f"{W}/{src}", "-vf", f"fps={FPS},format=yuv420p", "-c:v", "libx264", "-crf", "14", "-preset", "medium", out)
    else:
        (z0, z1), c0, c1 = z
        pan = None
        if name == "send_c":
            f0 = (S["summary"] + 0.5 - t0) * FPS; pan = (f0, f0 + 60)
        avail = dur(f"{W}/{src}") - t0
        pad = max(0.0, d - avail + 0.1)
        vf = f"tpad=stop_mode=clone:stop_duration={pad:.2f},{zoom_filter(z0, z1, c0, c1, n, pan)},format=yuv420p"
        run("ffmpeg", "-y", "-v", "error", "-ss", f"{t0}", "-i", f"{W}/{src}", "-t", f"{d}", "-vf", vf, "-r", f"{FPS}", "-c:v", "libx264", "-crf", "14", "-preset", "medium", out)
    print(f"segment {name}: {dur(out):.2f}s")

# xfade chain
seg_d = [dur(f"{W}/seg/{n}.mp4") for n, *_ in timeline]
starts = [0.0]
for d in seg_d[:-1]: starts.append(starts[-1] + d - XF)
total = starts[-1] + seg_d[-1]
start = {n: s for (n, *_), s in zip(timeline, starts)}

# ---------- audio placement (absolute seconds) ----------
vo_at = {
    1: 0.8,
    2: start["home"] + 11.6,
    3: start["convert"] + 0.6,
    4: start["send_a"] + 0.6,
    5: start["diagram"] + 0.6,
    6: start["home_end"] + 0.5,
}
for i in range(1, 6):
    gap = vo_at[i + 1] - (vo_at[i] + vod[i])
    print(f"VO{i}: {vo_at[i]:.2f}–{vo_at[i]+vod[i]:.2f}  gap to next {gap:.2f}s")
    if gap < 0.5: raise SystemExit(f"VO{i} overlaps VO{i+1}")
print(f"VO6: {vo_at[6]:.2f}–{vo_at[6]+vod[6]:.2f}; total {total:.2f}s")

# ---------- captions (ASS) ----------
def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"
ass = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
       "[V4+ Styles]", "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       "Style: Cap,Inter,40,&H00F6F2E9,&H00F6F2E9,&H33292D29,&H33292D29,0,0,0,0,100,100,0,0,3,14,0,2,140,140,38,1", "",
       "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
srt = []
k = 1
def srt_ts(t):
    ms = int(round(t * 1000)); return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
def halves(text):
    if len(text) <= 66: return [text]
    mid = len(text) / 2
    commas = [m.end() for m in re.finditer(r"[,:] ", text) if abs(m.end() - mid) <= 14]
    cuts = commas or [m.end() for m in re.finditer(r" ", text)]
    c = min(cuts, key=lambda x: abs(x - mid))
    return [text[:c].strip(), text[c:].strip()]
for i in range(1, 7):
    j = 0
    for text, n in LINES[i]:
        a = vo_at[i] + segs[i][j][0] - 0.05; b = vo_at[i] + segs[i][j + n - 1][1] + 0.35; j += n
        parts = halves(text)
        span = b - a; total_chars = sum(len(p) for p in parts); t = a
        for pi, part in enumerate(parts):
            e = b if pi == len(parts) - 1 else t + span * len(part) / total_chars
            ass.append(f"Dialogue: 0,{ts(t)},{ts(e)},Cap,,0,0,0,,{part}")
            srt.append(f"{k}\n{srt_ts(t)} --> {srt_ts(e)}\n{part}\n"); k += 1
            t = e
open(f"{W}/captions.ass", "w").write("\n".join(ass) + "\n")
open(f"{OUT}/subscan-demo.srt", "w").write("\n".join(srt))

# ---------- picture + captions ----------
inputs, fc = [], []
for n, *_ in timeline: inputs += ["-i", f"{W}/seg/{n}.mp4"]
prev = "[0:v]"
for idx in range(1, len(timeline)):
    off = starts[idx]
    fc.append(f"{prev}[{idx}:v]xfade=transition=fade:duration={XF}:offset={off:.3f}[x{idx}]"); prev = f"[x{idx}]"
fc.append(f"{prev}subtitles={W}/captions.ass,format=yuv420p[v]")
if not SKIP: run("ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(fc), "-map", "[v]", "-c:v", "libx264", "-crf", "16", "-preset", "slow", "-r", f"{FPS}", f"{W}/picture.mp4")

# ---------- audio mix ----------
ain = []; afc = []
for i in range(1, 7):
    ain += ["-i", VO[i]]
    ms = int(vo_at[i] * 1000)
    afc.append(f"[{i-1}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,acompressor=threshold=-22dB:ratio=2:attack=15:release=250,adelay={ms}|{ms}[v{i}]")
afc.append("".join(f"[v{i}]" for i in range(1, 7)) + f"amix=inputs=6:normalize=0,apad=whole_dur={total:.2f}[vo]")
afc.append("[vo]asplit=2[vo1][vokey]")
ain += ["-i", f"{W}/music/music.mp3"]
afc.append(f"[6:a]aresample=48000,volume=-17.5dB,afade=t=in:st=0:d=1.5,afade=t=out:st={total-3.5:.2f}:d=3.5,atrim=0:{total:.2f}[mus]")
afc.append("[mus][vokey]sidechaincompress=threshold=0.03:ratio=5:attack=60:release=700:makeup=1[duck]")
afc.append("[duck]asplit=2[duck1][duckstem]")
afc.append("[vo1][duck1]amix=inputs=2:normalize=0[mix]")
run("ffmpeg", "-y", "-v", "error", *ain, "-filter_complex", ";".join(afc), "-map", "[mix]", "-t", f"{total:.2f}", "-c:a", "pcm_s16le", f"{W}/mix.wav", "-map", "[duckstem]", "-t", f"{total:.2f}", "-c:a", "pcm_s16le", f"{W}/music-stem.wav")
# two-pass loudness normalisation to −16 LUFS / −1.5 dBTP
m = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{W}/mix.wav", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex("{"):m.rindex("}") + 1])
ln = f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
run("ffmpeg", "-y", "-v", "error", "-i", f"{W}/mix.wav", "-af", ln + ",aresample=48000", "-c:a", "pcm_s16le", f"{W}/master.wav")
run("ffmpeg", "-y", "-v", "error", "-i", f"{W}/picture.mp4", "-i", f"{W}/master.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", f"{OUT}/subscan-demo.mp4")
json.dump({"segments": {n: {"start": round(s, 2), "duration": round(d, 2)} for (n, *_), s, d in zip(timeline, starts, seg_d)}, "voiceover": {f"s{i}": {"at": round(vo_at[i], 2), "duration": round(vod[i], 2)} for i in vo_at}, "total": round(total, 2)}, open(f"{W}/timeline.json", "w"), indent=2)
print("done", round(total, 2))
