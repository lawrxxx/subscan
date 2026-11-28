#!/usr/bin/env python3
"""X (Twitter) cut of the subscan demo, re-edited from the original footage, voiceover and music.

Changes from work/build.py (the original cut, left untouched):
- App footage sits in one consistent rounded frame (72 px side margins, 44 px top), cropped
  to the content column so the interface is larger and never shows sidebar slivers.
- Captions live in their own band under the frame, so they never cover the interface.
- Wallet addresses are blurred in the footage.
- Title, diagram and end card re-laid out to the same grid; the end card holds longer.
- Dead time trimmed (the wait before "Review" in the transfer flow, the receipt tail).
The voiceover is placed exactly as recorded: never sped up, pauses intact.
"""
import json, os, re, subprocess
X = os.path.dirname(os.path.abspath(__file__))
W = os.path.dirname(X)            # demo-video/work
OUT = os.path.dirname(W)          # demo-video
os.makedirs(f"{X}/seg", exist_ok=True)
FPS, XF = 30, 0.6
CARD = (72, 44, 1776, 852)        # x, y, w, h of the footage frame
ASPECT = CARD[2] / CARD[3]
run = lambda *a: subprocess.run(a, check=True, capture_output=True, text=True)
def dur(f): return float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f).stdout)
marks = json.load(open(f"{W}/marks.json"))
S = marks["send"]

# ---------- voiceover (unchanged takes) ----------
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
    if len(segs[i]) != need: raise SystemExit(f"scene {i}: {len(segs[i])} speech segments, expected {need}")

# ---------- timeline ----------
# footage: (name, clip, in, duration, crop width css, crop x css, start y css, [(t_from, t_to, y)] in clip time, blur boxes css)
# The receipt page scrolls up 81 css px at clip 9.2–9.6 s: the crop follows it and the blur moves with it.
SCROLL = [(9.385, 9.385, -66), (9.418, 9.418, -78), (9.45, 9.45, -82)]   # measured frame by frame
RECEIPT_WALLET = [(618, 403, 342, 40, [(a, b, 403 + dy) for a, b, dy in SCROLL])]
CONVERT_WALLET = [(456, 410, 92, 25, [])]   # "0xCf12…B187" in the convert form
plan = [
    ["title", "png", "title.png", 3.0],
    ["home", "clip", "home.mp4", 0.0, 25.6, 1104, 332, 16, [], []],
    ["convert", "clip", "convert.mp4", 3.5, 15.6, 1104, 332, 92, [], CONVERT_WALLET],
    ["receipt", "clip", "receipt.mp4", 3.6, 6.8, 860, 234, 78, [(6.3, 8.3, 166)] + [(a, b, 166 + dy) for a, b, dy in SCROLL], RECEIPT_WALLET],
    ["send_a", "clip", "send.mp4", 0.6, S["instructions"] + 2.0 - 0.6, 808, 240, 12, [(7.7, 8.9, 318)], []],
    ["send_b", "clip", "send.mp4", S["address"] + 1.6, (S["confirm"] + 3.0) - (S["address"] + 1.6), 808, 240, 318, [(S["confirm"], S["confirm"] + 0.3, 140), (19.7, 21.0, 252)], []],
    ["send_c1", "clip", "send.mp4", S["when"] + 0.25, 3.6, 808, 240, 95, [], []],
    ["send_c2", "clip", "send.mp4", S["summary"] - 0.7, 3.3, 808, 240, 150, [(S["summary"] + 0.6, S["summary"] + 2.0, 360)], []],
    ["diagram", "diagram", None, 17.0],
    ["home_end", "clip", "home.mp4", 1.0, 5.2, 1104, 332, 16, [], []],
    ["end", "png", "end.png", 5.4],
]
seg_d = [p[4] if p[1] == "clip" else p[3] for p in plan]
starts = [0.0]
for d in seg_d[:-1]: starts.append(starts[-1] + d - XF)
total = starts[-1] + seg_d[-1]
start = {p[0]: s for p, s in zip(plan, starts)}
vo_at = {1: 0.8, 2: start["home"] + 11.6, 3: start["convert"] + 0.6, 4: start["send_a"] + 0.6, 5: start["diagram"] + 0.6, 6: start["home_end"] + 0.5}
for i in range(1, 6):
    gap = vo_at[i + 1] - (vo_at[i] + vod[i])
    print(f"VO{i}: {vo_at[i]:.2f}–{vo_at[i]+vod[i]:.2f}  gap {gap:.2f}s")
    if gap < 0.5: raise SystemExit(f"VO{i} overlaps VO{i+1}")
print(f"VO6: {vo_at[6]:.2f}–{vo_at[6]+vod[6]:.2f}; total {total:.2f}s")

# Pans that follow the narration: home moves down on "Below that…", convert on "You choose the direction…".
def clip_t(name, abs_t):
    p = next(p for p in plan if p[0] == name); return abs_t - start[name] + p[3]
t = clip_t("home", vo_at[2] + segs[2][2][0]) - 0.3
next(p for p in plan if p[0] == "home")[8].append((t, t + 1.8, 334))
t = clip_t("convert", vo_at[3] + segs[3][1][0]) - 0.9
next(p for p in plan if p[0] == "convert")[8].append((t, t + 1.4, 276))

def pan_expr(y0, moves, t0):
    e = f"{y0}"; prev = y0
    for a, b, y in moves:
        a -= t0; b -= t0
        if b - a < 1e-3: e += f"+({y - prev})*gte(t,{a:.3f})"   # instant (follows a page jump)
        else:
            k = f"clip((t-{a:.3f})/{b - a:.3f},0,1)"
            e += f"+({y - prev})*{k}*{k}*(3-2*{k})"
        prev = y
    return e

SKIP = os.environ.get("AUDIO_ONLY") == "1"
enc = ["-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", f"{FPS}"]
for p in plan:
    name, kind = p[0], p[1]; out = f"{X}/seg/{name}.mp4"
    if SKIP: continue
    if kind == "png":
        run("ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", f"{p[3]}", "-i", f"{X}/gfx/{p[2]}", "-vf", f"fps={FPS},format=yuv420p", *enc, out)
    elif kind == "diagram":
        d = p[3]; s5 = segs[5]
        times = [0, 0.6 + s5[1][0] - 0.2, 0.6 + s5[2][0] - 0.2, 0.6 + s5[3][0] - 0.2, 0.6 + s5[3][1] - 2.4]
        inputs, fc, prev = [], [], "[0:v]"
        for k in range(5): inputs += ["-loop", "1", "-t", f"{d}", "-i", f"{X}/gfx/diagram{k}.png"]
        for k in range(1, 5):
            fc.append(f"[{k}:v]format=rgba,fade=t=in:st={times[k]:.2f}:d=0.7:alpha=1[l{k}];{prev}[l{k}]overlay[o{k}]"); prev = f"[o{k}]"
        fc.append(f"{prev}fps={FPS},format=yuv420p[v]")
        run("ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(fc), "-map", "[v]", "-t", f"{d}", *enc, out)
    else:
        _, _, src, t0, d, cw, cx, y0, moves, blurs = p
        ch = cw / ASPECT
        for a, b, y in moves:
            if y < 0 or y + ch > 864.01: raise SystemExit(f"{name}: crop y {y} out of frame")
        if y0 + ch > 864.01 or cx + cw > 1536: raise SystemExit(f"{name}: crop out of frame")
        avail = dur(f"{W}/clips/{src}") - t0
        pad = max(0.0, d - avail + 0.1)
        chain = f"[0:v]tpad=stop_mode=clone:stop_duration={pad:.2f},fps={FPS}"
        fc = []
        for bi, (bx, by, bw, bh, scroll) in enumerate(blurs):
            ye = f"2*({pan_expr(by, scroll, t0)})"   # follows the page when it scrolls
            fc.append(f"{chain}{'' if chain.endswith(']') else ','}split=2[a{bi}][b{bi}];[b{bi}]crop={bw*2}:{bh*2}:{bx*2}:'{ye}',gblur=sigma=14:steps=3[bb{bi}];[a{bi}][bb{bi}]overlay={bx*2}:'{ye}'")
            chain = f"[bo{bi}]"; fc[-1] += chain
        cwp, chp = int(round(cw * 2)), int(round(ch * 2)) // 2 * 2
        fc.append(f"{chain}{'' if chain.endswith(']') else ','}crop={cwp}:{chp}:{cx*2}:'2*({pan_expr(y0, moves, t0)})',scale={CARD[2]}:{CARD[3]}:flags=lanczos,format=rgba[f]")
        fc.append("[2:v]format=gray[m];[f][m]alphamerge[fm]")
        fc.append(f"[1:v][fm]overlay={CARD[0]}:{CARD[1]}:shortest=1[o];[o][3:v]overlay=0:0,format=yuv420p[v]")
        run("ffmpeg", "-y", "-v", "error", "-ss", f"{t0}", "-i", f"{W}/clips/{src}", "-loop", "1", "-i", f"{X}/gfx/stage.png", "-loop", "1", "-i", f"{X}/gfx/mask.png", "-loop", "1", "-i", f"{X}/gfx/ring.png",
            "-filter_complex", ";".join(fc), "-map", "[v]", "-t", f"{d}", *enc, out)
    print(f"segment {name}: {dur(out):.2f}s (planned {seg_d[plan.index(p)]:.2f})")

# ---------- captions: one style, one position, in the band under the frame ----------
def ts(t): return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"
def srt_ts(t):
    ms = int(round(t * 1000)); return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
ass = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 2", "ScaledBorderAndShadow: yes", "",
       "[V4+ Styles]", "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       "Style: Cap,Inter Medium,42,&H00292D29,&H00292D29,&H00DCE7EC,&H00DCE7EC,0,0,0,0,100,100,0,0,1,0,0,2,160,160,66,1", "",
       "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
def halves(text):
    if len(text) <= 64: return [text]
    mid = len(text) / 2
    commas = [m.end() for m in re.finditer(r"[,:] ", text) if abs(m.end() - mid) <= 16]
    cuts = commas or [m.end() for m in re.finditer(r" ", text)]
    c = min(cuts, key=lambda x: abs(x - mid))
    return [text[:c].strip(), text[c:].strip()]
cues = []
for i in range(1, 7):
    j = 0
    for text, n in LINES[i]:
        a = vo_at[i] + segs[i][j][0] - 0.05; b = vo_at[i] + segs[i][j + n - 1][1] + 0.3; j += n
        parts = halves(text); chars = sum(len(x) for x in parts); t0 = a
        for pi, part in enumerate(parts):
            e = b if pi == len(parts) - 1 else t0 + (b - a) * len(part) / chars
            cues.append([t0, e, part]); t0 = e
for k in range(1, len(cues)):                # never overlap
    if cues[k][0] < cues[k - 1][1]: cues[k - 1][1] = cues[k][0]
srt = []
for k, (a, b, text) in enumerate(cues, 1):
    ass.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{text}")
    srt.append(f"{k}\n{srt_ts(a)} --> {srt_ts(b)}\n{text}\n")
open(f"{X}/captions.ass", "w").write("\n".join(ass) + "\n")
open(f"{OUT}/subscan-x-demo.srt", "w").write("\n".join(srt))

# ---------- picture ----------
inputs, fc, prev = [], [], "[0:v]"
for p in plan: inputs += ["-i", f"{X}/seg/{p[0]}.mp4"]
for idx in range(1, len(plan)):
    fc.append(f"{prev}[{idx}:v]xfade=transition=fade:duration={XF}:offset={starts[idx]:.3f}[x{idx}]"); prev = f"[x{idx}]"
fc.append(f"{prev}subtitles={X}/captions.ass,format=yuv420p[v]")
if not SKIP:
    run("ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(fc), "-map", "[v]",
        "-c:v", "libx264", "-profile:v", "high", "-level", "4.1", "-pix_fmt", "yuv420p", "-crf", "14", "-preset", "slow", "-tune", "stillimage",
        "-maxrate", "16M", "-bufsize", "32M", "-g", "60", "-r", f"{FPS}", f"{X}/picture.mp4")

# ---------- audio: same voice, music and mix as the original ----------
ain, afc = [], []
for i in range(1, 7):
    ain += ["-i", VO[i]]; ms = int(vo_at[i] * 1000)
    afc.append(f"[{i-1}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,acompressor=threshold=-22dB:ratio=2:attack=15:release=250,adelay={ms}|{ms}[v{i}]")
afc.append("".join(f"[v{i}]" for i in range(1, 7)) + f"amix=inputs=6:normalize=0,apad=whole_dur={total:.2f}[vo]")
afc.append("[vo]asplit=2[vo1][vokey]")
ain += ["-i", f"{W}/music/music.mp3"]
afc.append(f"[6:a]aresample=48000,volume=-17.5dB,afade=t=in:st=0:d=1.5,afade=t=out:st={total-3.5:.2f}:d=3.5,atrim=0:{total:.2f}[mus]")
afc.append("[mus][vokey]sidechaincompress=threshold=0.03:ratio=5:attack=60:release=700:makeup=1[duck]")
afc.append("[vo1][duck]amix=inputs=2:normalize=0[mix]")
run("ffmpeg", "-y", "-v", "error", *ain, "-filter_complex", ";".join(afc), "-map", "[mix]", "-t", f"{total:.2f}", "-c:a", "pcm_s16le", f"{X}/mix.wav")
m = subprocess.run(["ffmpeg", "-hide_banner", "-i", f"{X}/mix.wav", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex("{"):m.rindex("}") + 1])
ln = f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
run("ffmpeg", "-y", "-v", "error", "-i", f"{X}/mix.wav", "-af", ln + ",aresample=48000", "-c:a", "pcm_s16le", f"{X}/master.wav")
run("ffmpeg", "-y", "-v", "error", "-i", f"{X}/picture.mp4", "-i", f"{X}/master.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "-shortest", f"{OUT}/subscan-x-demo.mp4")
json.dump({"segments": {p[0]: {"start": round(s, 2), "duration": round(d, 2)} for p, s, d in zip(plan, starts, seg_d)},
           "voiceover": {f"s{i}": {"at": round(vo_at[i], 2), "duration": round(vod[i], 2)} for i in vo_at}, "total": round(total, 2)},
          open(f"{X}/timeline.json", "w"), indent=2)
print("done", round(total, 2))
