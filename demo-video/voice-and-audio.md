# Voice and audio details

## Voiceover
- Service: ElevenLabs (already connected to this workspace). No new service or dependency.
- Model: `eleven_v4`, one take per scene, with light delivery tags (`[softly]`, `[warmly]`, `[pause]`); the tags are not spoken.
- Voice: **Lauren A – Calm and Natural** (`xrKqcvKLaQvveV07zBaR`), a calm, grounded, conversational American English female voice.
- Audition: scene 1 was generated with two voices and compared by measurement:

  | Voice | Loudness | Pitch range | Clearly voiced frames | Duration |
  |---|---|---|---|---|
  | Hope – Conversational | −29 LUFS | 19 st | 310 | 11.4 s |
  | Lauren A – Calm and Natural | −21 LUFS | 13.7 st | 549 | 12.4 s |

  Hope came out very quiet and breathy under the soft direction; Lauren read at a normal level with natural pitch movement and a slower pace, so Lauren was used.
- All six clips: 10–16 semitones of pitch movement (monotone, robotic delivery sits under about 5), consistent loudness, pauses exactly at sentence breaks.
- Caveat: I can't listen to audio. Naturalness was judged from these measurements and the voice's description, not by ear. Please listen once; if any line sounds off, it can be regenerated on its own (about 100–300 credits per scene).
- Credits used: about 1,534 for the voice (two auditions plus five scenes) and 900 for the music, roughly 2,450 in total; about 31,000 of 40,000 monthly credits remain.
- ElevenLabs flow (editable): https://elevenlabs.io/app/flows/ZsLNmMYijzox1YypKwye

## Music
- ElevenLabs Music (`eleven_music_v2_5`), 100 s: "soft, understated ambient instrumental: warm felt piano with gentle sustained pads and a faint low string bed, slow tempo around 72 BPM, no drums, no vocals".
- Checked for vocals: only 4–11% of its energy sits in the 1–4 kHz band where singing concentrates (vocals usually push it to 20–40%), so it's instrumental.

## Mix
- Voice: high-pass at 75 Hz, gentle 2:1 compression.
- Music: lowered, faded in over 1.5 s and out over 3.5 s, ducked under the voice with a sidechain compressor.
- Measured in the master: narration around −16 LUFS; music about −31 LUFS under the voice (15 dB below) and about −26 LUFS in pauses.
- Master: two-pass loudness normalisation to −16 LUFS integrated, −1.3 dBFS peak, AAC 256 kbps, 48 kHz stereo.
