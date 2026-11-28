# subscan X cut: corrections report

**Source:** `subscan-demo.mp4`, left unchanged.
**Output:** `subscan-x-demo.mp4`.

The X cut was re-edited from the same footage, voiceover, music and edit scripts as the original. No re-recording, no new voice and no new music. The build script is `work/x/build_x.py`; the original `work/build.py` is untouched.

## Export

| | |
|---|---|
| Container | MP4, fast-start (plays before it fully downloads) |
| Video | H.264 High@4.1, 1920×1080, 16:9, 30 fps, yuv420p |
| Audio | AAC-LC 192 kb/s, 48 kHz, stereo |
| Loudness | −16 LUFS integrated, −1.3 dBFS peak |
| Length | 94.7 s (original 98.3 s) |
| Size | 17.9 MB (X allows up to 512 MB) |

No black bars, no borders, landscape only.

## Problems found and what was done

### Every app scene

- **Problem:** footage was zoomed differently in each scene, sidebar slivers ("e", "ey", "fers") showed at the left edge, and captions sat on top of the interface.
  - **Fix:** all app footage now sits in one rounded frame with fixed margins: 72 px at the sides and 44 px at the top.
  - Each scene is cropped to its content column, so the main content is centred and larger.
  - Captions moved to their own band under the frame, so they never cover the app.
- **Problem:** the original showed the full desktop page at about 1.25× and relied on zooms.
  - **Fix:** text now displays at 1.6× (home, convert) to 2.1–2.2× (receipt, transfer flow) of its on-screen size.
  - Screen recordings keep their aspect ratio; nothing is stretched.

### Introduction

- **Problem:** the logo sat at the frame centre, and the caption band had no reserved space.
  - **Fix:** the title is re-laid out on the same grid, centred in the area above the caption band, slightly larger.

### Home

- **Problem:** small full-page view, with captions over the activity list.
  - **Fix:** framed on the content.
  - Opens on the balance card, upcoming transfers and alerts.
  - On "Below that…" it eases down to the rules and recent activity, timed to the line.

### Textile conversion

- **Problem:** the green "money" pill was cut at the left edge, the alerts column was cut at the right, the conversion history was cut at the bottom, and the caption covered it.
  - **Fix:** framed on both columns.
  - Opens on the balances and the form.
  - On "You choose the direction…" it moves to the full form: direction, amount, indicative rate and the "Get a quote" button, all fully visible.

### Receipt

- **Problem:** the receipt sat off to the left with empty space on the right, and the title was clipped.
  - **Fix:** framed on the receipt card alone, from the title to the "Completed, checked on Celo" status.
- **Problem:** the scene started on the activity list for half a second.
  - **Fix:** it now starts on the receipt.
- **Problem:** the page jumps 82 px in the recording near the end.
  - **Fix:** the crop follows that jump frame by frame, so the view holds still.

### Recipients and transfers

- **Problem:** a narrow form in a wide frame, with a sidebar sliver.
  - **Fix:** framed on the form column, centred.
  - The view moves only to keep the step being described in view: destination choice, address instructions and field, the check-details page, schedule, summary.
- **Problem:** a crossfade double-exposed the same form at two scroll positions.
  - **Fix:** both sides of the cut now line up.
- **Problem:** the "when" step opened on the previous step and flipped.
  - **Fix:** it now starts on the right step.
- **Dead time:** the wait before "Review" is cut (1.8 s).

### Technology explanation

- **Problem:** cards were small and crammed into the top of the frame, with half the frame empty.
  - **Fix:** rebuilt on the same grid.
  - Three equal cards, each about 523 × 400 px with 44 px gaps.
  - Larger type, a clear heading, and connector lines from each card to "your wallet on Celo".
  - Cards still appear one by one as the narration names them.

### Closing

- **Problem:** small end card.
  - **Fix:** the logo and closing line are centred and larger.
  - The website is in a pill so it reads clearly.
  - The end card is on screen for 5.4 s, about 3.7 s of it after the last word.

### Captions

- **Fix:** one style throughout:
  - Inter Medium, 42 px, dark ink on the page background
  - single line, centred, always in the same position
  - at least 160 px from each side
- **Problem:** two cues overlapped by 0.05 s.
  - **Fix:** cues now never overlap.
- Timing still comes from the voiceover's own pauses.
- The wording matches the narration exactly.

### Privacy

- **Fix:** the payment wallet address is blurred on the receipt.
- **Fix:** the shortened MetaMask address is blurred in the convert form.
- **Fix:** the thumbnail's receipt address is blurred too.
- **Note:** the transaction hash is never in frame.
- **Note:** the transfer flow's recipient address is a demo address that belongs to no one, so it is left as is.

### Audio

- **Kept:** the voiceover, music, ducking and loudness target are as before.
- The narration is never sped up.
- Most gaps between scenes are kept as they were. The two longest were shortened by trimming footage, not voice:
  - before the diagram: 5.2 s down to 2.8 s
  - between the receipt and the transfer flow: 2.0 s down to 1.0 s

## Not changed, on purpose

- **Length:** 94.7 s, not 90.
  - The narration alone runs 84.2 s, and the remaining gaps are short.
  - Reaching 90 would mean speeding up the voice or cutting lines, which the brief rules out.
- **Product story and claims:** unchanged.
  - No firm Textile quote is shown, because the demo wallet holds less than Textile's minimum.

## Deliverables

- `subscan-x-demo.mp4`: the X cut
- `subscan-x-demo.srt`: captions as a separate file
- `subscan-x-thumbnail.png` (1280×720) and `subscan-x-thumbnail-1920.png` (1920×1080)
- `x-script.md`: final voiceover script with timings
- `x-edit-report.md`: this report

To rebuild:

```bash
cd demo-video/work/x && python3 build_x.py
```
