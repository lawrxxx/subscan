# subscan demo video

| File | What |
|---|---|
| `subscan-demo.mp4` | Final video, 1920×1080, 30 fps, 98 s, H.264 + AAC, captions burned in |
| `subscan-demo.srt` | Captions as a separate file (for YouTube or players that support it) |
| `subscan-thumbnail.png` / `subscan-thumbnail-1920.png` | Thumbnail, 1280×720 and 1920×1080 |
| `script.md` | Complete voiceover script and accuracy notes |
| `storyboard.md` | Scene-by-scene storyboard with final timings |
| `voice-and-audio.md` | Voice selection, generation settings, music and mix |
| `work/record.cjs` | Records the live app (Playwright + Chrome's frame stream, drawn cursor, demo state) |
| `work/build.py` | Edits the video (ffmpeg): framing, crossfades, captions, ducked music, loudness |

## What's real in the video
- The app is the live site. Balances are the demo wallet's real on-chain balances (small).
- The conversion receipt (1.007711 USD₮ → 1,450 cNGN) and the 0.10 USD₮ transfer to "Ada" are real Celo mainnet transactions by the demo wallet. The app re-checks both on Celo before the recording starts, and the recorder refuses to run if they aren't verified.
- The balance alert fired from the wallet's real balance.
- Recipients, schedules, rules and the template are demo settings; the Quidax and Mum addresses are throwaway addresses that belong to no one.
- Not shown: a firm Textile quote preview. The demo wallet holds less than Textile's ~1 USD₮ minimum, so no genuine quote exists. The video shows the indicative rate (labelled "not a quote") and the "Get a quote" step, and the narration describes the review step without showing a fabricated quote.

## Re-recording
To show a genuine quote preview, fund the demo wallet `0xCf1242929b1ABFC9264c7B6f7Ff87a8403C2B187` with ≥1.5 USD₮, add a quote step to `record.cjs`, then:
```
cd demo-video/work && NODE_USE_ENV_PROXY=1 node record.cjs && python3 build.py
```

## X (Twitter) cut

`subscan-x-demo.mp4` is a re-edit of the same footage, voiceover and music for X: 1920×1080, H.264/AAC, 30 fps, 94.7 s.
It has a consistent framed layout, a caption band and blurred wallet addresses.
See `x-edit-report.md` for what changed and `x-script.md` for the final script.
Thumbnails: `subscan-x-thumbnail.png` and `subscan-x-thumbnail-1920.png`. Build: `work/x/build_x.py`.
