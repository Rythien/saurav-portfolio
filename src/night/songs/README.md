# Songs

One JSON file per song. Every `*.json` in this folder is picked up automatically (no code to edit).

## Swapping the placeholder for a real recording

Saurav's riffs only ever come from Saurav. Never add a commercial song or anything he didn't play.

1. Export the riff twice, as `riff-1.ogg` and `riff-1.m4a` (45–75 s), and put both in `public/audio/`.
   The game plays the `.ogg` where the browser supports it, and the `.m4a` everywhere else (Safari).
2. Copy `placeholder-pattern.json` to `riff-1.json`, then:
   - set `"id"`, `"title"` and `"artist"`
   - set `"bpm"` to the riff's tempo, and `"offset"` to the time (in seconds) of the first downbeat in the file
   - set `"length"` to the file's length in seconds
   - replace `"audio": null` with `"audio": { "ogg": "/audio/riff-1.ogg", "m4a": "/audio/riff-1.m4a" }`
   - delete the `"placeholder"` block
   - re-time `"charts"` against the recording
3. Delete `placeholder-pattern.json` once the real songs are in.

The engine never changes for any of this. It only ever receives a decoded `AudioBuffer`.

## Chart notes

```json
{ "time": 4.786, "lane": 2, "type": "tap" }
{ "time": 9.000, "lane": 0, "type": "hold", "duration": 0.5 }
```

- `time` is seconds from the start of the audio file.
- `lane` is 0–4, left to right. Default keys are D F Space J K; the alternative is A S Space D F.
- `type` is `"tap"` or `"hold"`. Holds need a `duration`. B1 plays taps; holds and two-note chords come with the rest of Part B.

The chart is validated on load, and a malformed note fails with a message naming the song and the note.

`scripts/make-placeholder-chart.mjs` regenerates the placeholder. A script that proposes a chart from a recording's onsets comes with the rest of Part B.
