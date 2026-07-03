# Audio/LISTENING_WORKSHEET.md — Human-fillable Mood Audit (v2)

> Companion to `Audio/INDEX.md`. Index columns "Mood" / "Recommendation" are inferred from
> filename keywords + ID3 tags. This worksheet captures the **subjective** dimensions that only
> a human listener can assign after a focused listening pass.
> After fill-in: `python scripts/.merge-listening.py` (TBD) reconciles against INDEX.md.

## How to use

1. Play each track from `/Audio/` in the table order.
2. While listening, fill the right-hand subjective columns. Use the cluster benchmarks below as anchors.
3. After all 21 are filled, run the cluster Q-A gate (required): for each track, mark `Y/N` per
   candidate cluster. Only the **Strongest Fit** cluster may carry this track.
4. Submit. Reconciled INDEX.md becomes auditable SSOT.

## Cluster benchmarks (reference anchors)

When in doubt, compare against these anchors before placing additional tracks:

- **IDLE** — `Zwischen_Null_und_Eins` (ambient reflective). LOW energy.
- **TRANSLATE** — `Turbine_Overdrive` (epic boss). HIGH energy, fast tempo.
- **QA** — `Schrei_nach_reiner_Kraft (1)` (anguish, mid-pressure). MID energy, mid tempo.
- **SAVE** — `Quest_Complete` (triumph). MID energy, uplifting arc.
- **MiniGame-Event** — `One_Coin_Left` / `Broken_Minute` (one-shot, not BGM).

### Multi-cluster tracks (rule + outlier)

Some tracks fit more than one cluster context. Use this rule:

- `One_Coin_Left` / `Quest_Complete` / `High_Score_Secured` legitimately dual-fit **MiniGame-Event** AND **SAVE**.
  Place them in **MiniGame** for the BGM-slot purpose (since `audio-engine.js` keeps one-shots on the masterGain), but the SAVE-side dual membership is implicit for run-end jingles.
- Track #15 (`Speck_in_der_Hosn.mp3`) has no heuristic mood (returned `?` in `Audio/INDEX.md`).
  **Your placement sets the SSOT.** The strongest fit you select then becomes the input for a future `inventory-audio.js` heuristic regex update.

## Subjective columns (per track)

| Field | Type | Definition |
|-------|------|------------|
| Genre (human) | text | Real-world genre (“Trailer”, “Darkwave”, “Cinematic”, “Industrial” …). |
| Sub-Mood | text | One or two emotion tags (“melancholic”, “triumphant”, “tense” …). |
| Energy Tier | LOW\|MID\|HIGH | LOW = ambient pads / drone, MID = driving beat, HIGH = drum+bass / full climax. |
| Tempo Bucket | slow<70\|mid 70-110\|fast 110-140\|hectic>140 | BPM-derived quick-classify. |
| Vocal / Instr (%) | 0–100 | Share of vocal leads vs. instrumental. |
| Has Buildup | Y\|N | Whether the track has a clear climactic build (useful for jingle-tier events). |
| Notes | text | Free text: key tonality, build quality, fit remarks. |

## Per-track subjective audit (21 rows)

| # | File | Duration (s) | Bitrate (kbps) | Genre (human) | Sub-Mood | Energy Tier | Tempo Bucket | Vocal/Instr (%) | Has Buildup | Notes |
|---|------|--------------|---------------:|---------------|----------|-------------|--------------|----------------:|------------|-------|
| 1 | `Beneath_the_Iron_Crown.mp3` | 181.4 | 192 |  |  |  |  |  |  |  |
| 2 | `Broken_Minute.mp3` | 162.4 | 192 |  |  |  |  |  |  |  |
| 3 | `Dawn_of_the_First_Gate.mp3` | 52.7 | 192 |  |  |  |  |  |  |  |
| 4 | `Der_Gipfel_ruft.mp3` | 177.9 | 192 |  |  |  |  |  |  |  |
| 5 | `Ewigkeit_brennt.mp3` | 139.0 | 192 |  |  |  |  |  |  |  |
| 6 | `Gewitter_und_Stahl.mp3` | 140.7 | 192 |  |  |  |  |  |  |  |
| 7 | `Gloria_Victoria.mp3` | 172.3 | 192 |  |  |  |  |  |  |  |
| 8 | `High_Score_Secured.mp3` | 52.5 | 192 |  |  |  |  |  |  |  |
| 9 | `Im_Takt_der_Turbine.mp3` | 137.7 | 192 |  |  |  |  |  |  |  |
| 10 | `Iron_Pulse_Requiem.mp3` | 152.3 | 192 |  |  |  |  |  |  |  |
| 11 | `Last_Gate_Opened.mp3` | 143.5 | 192 |  |  |  |  |  |  |  |
| 12 | `One_Coin_Left.mp3` | 153.8 | 192 |  |  |  |  |  |  |  |
| 13 | `Quest_Complete.mp3` | 15.6 | 192 |  |  |  |  |  |  |  |
| 14 | `Schrei_nach_reiner_Kraft (1).mp3` | 143.0 | 192 |  |  |  |  |  |  |  |
| 15 | `Speck_in_der_Hosn.mp3` | 156.9 | 192 |  |  |  |  |  |  |  |
| 16 | `Sturm_über_der_Arkade.mp3` | 179.9 | 192 |  |  |  |  |  |  |  |
| 17 | `The_Final_Boss_Sprint.mp3` | 121.4 | 192 |  |  |  |  |  |  |  |
| 18 | `Turbine_Overdrive.mp3` | 156.1 | 192 |  |  |  |  |  |  |  |
| 19 | `Veni_Sanctus_Machina.mp3` | 179.3 | 192 |  |  |  |  |  |  |  |
| 20 | `When_the_Logic_Ends.mp3` | 114.7 | 192 |  |  |  |  |  |  |  |
| 21 | `Zwischen_Null_und_Eins.mp3` | 181.8 | 192 |  |  |  |  |  |  |  |

## Cluster Q-A gate (MANDATORY: cannot be skipped)

For each track, mark **Y/N** per candidate cluster. Only one cluster may have a **Y**.
If multiple clusters feel right, that is a signal: cluster taxonomy is too coarse — flag the row.

| # | File | IDLE | TRANSLATE | QA | SAVE | MiniGame | Strongest Fit | Reasoning |
|---|------|:---:|:---------:|:--:|:----:|:--------:|----------------|-----------|
| 1 | `Beneath_the_Iron_Crown.mp3` |  |  |  |  |  |  |  |
| 2 | `Broken_Minute.mp3` |  |  |  |  |  |  |  |
| 3 | `Dawn_of_the_First_Gate.mp3` |  |  |  |  |  |  |  |
| 4 | `Der_Gipfel_ruft.mp3` |  |  |  |  |  |  |  |
| 5 | `Ewigkeit_brennt.mp3` |  |  |  |  |  |  |  |
| 6 | `Gewitter_und_Stahl.mp3` |  |  |  |  |  |  |  |
| 7 | `Gloria_Victoria.mp3` |  |  |  |  |  |  |  |
| 8 | `High_Score_Secured.mp3` |  |  |  |  |  |  |  |
| 9 | `Im_Takt_der_Turbine.mp3` |  |  |  |  |  |  |  |
| 10 | `Iron_Pulse_Requiem.mp3` |  |  |  |  |  |  |  |
| 11 | `Last_Gate_Opened.mp3` |  |  |  |  |  |  |  |
| 12 | `One_Coin_Left.mp3` |  |  |  |  |  |  |  |
| 13 | `Quest_Complete.mp3` |  |  |  |  |  |  |  |
| 14 | `Schrei_nach_reiner_Kraft (1).mp3` |  |  |  |  |  |  |  |
| 15 | `Speck_in_der_Hosn.mp3` |  |  |  |  |  |  |  |
| 16 | `Sturm_über_der_Arkade.mp3` |  |  |  |  |  |  |  |
| 17 | `The_Final_Boss_Sprint.mp3` |  |  |  |  |  |  |  |
| 18 | `Turbine_Overdrive.mp3` |  |  |  |  |  |  |  |
| 19 | `Veni_Sanctus_Machina.mp3` |  |  |  |  |  |  |  |
| 20 | `When_the_Logic_Ends.mp3` |  |  |  |  |  |  |  |
| 21 | `Zwischen_Null_und_Eins.mp3` |  |  |  |  |  |  |  |

## Cross-reference: filename-inferred vs human-assigned

> **Tautology notice:** Until columns *Human Strongest Fit / Agree? / Adjustment* are filled, this section compares `INDEX.md ↔ INDEX.md` — a no-op self-comparison. The worksheet is the **only** auditable output until the listening pass is done.

After completing the Q-A gate, populate this comparison. Disagreements anchor the audit —
either the heuristic was wrong, or the user placed the track in a new cluster we should formalise.

| # | File | INDEX.md Mood | INDEX.md Rec | Human Strongest Fit | Agree? | Adjustment |
|---|------|---------------|--------------|--------------------|:------:|------------|
| 1 | `Beneath_the_Iron_Crown.mp3` |  |  |  |  |  |
| 2 | `Broken_Minute.mp3` |  |  |  |  |  |
| 3 | `Dawn_of_the_First_Gate.mp3` |  |  |  |  |  |
| 4 | `Der_Gipfel_ruft.mp3` |  |  |  |  |  |
| 5 | `Ewigkeit_brennt.mp3` |  |  |  |  |  |
| 6 | `Gewitter_und_Stahl.mp3` |  |  |  |  |  |
| 7 | `Gloria_Victoria.mp3` |  |  |  |  |  |
| 8 | `High_Score_Secured.mp3` |  |  |  |  |  |
| 9 | `Im_Takt_der_Turbine.mp3` |  |  |  |  |  |
| 10 | `Iron_Pulse_Requiem.mp3` |  |  |  |  |  |
| 11 | `Last_Gate_Opened.mp3` |  |  |  |  |  |
| 12 | `One_Coin_Left.mp3` |  |  |  |  |  |
| 13 | `Quest_Complete.mp3` |  |  |  |  |  |
| 14 | `Schrei_nach_reiner_Kraft (1).mp3` |  |  |  |  |  |
| 15 | `Speck_in_der_Hosn.mp3` |  |  |  |  |  |
| 16 | `Sturm_über_der_Arkade.mp3` |  |  |  |  |  |
| 17 | `The_Final_Boss_Sprint.mp3` |  |  |  |  |  |
| 18 | `Turbine_Overdrive.mp3` |  |  |  |  |  |
| 19 | `Veni_Sanctus_Machina.mp3` |  |  |  |  |  |
| 20 | `When_the_Logic_Ends.mp3` |  |  |  |  |  |
| 21 | `Zwischen_Null_und_Eins.mp3` |  |  |  |  |  |

## Action items (after the listening pass)

[P0] Reconcile Manual-Recommendations against `core/GUI/public/modules/audio-engine.js` `MODE_PLAYLISTS` — cluster taxonomy must match. Disagreement rows from the cross-reference table trigger either (a) heuristic fix in `inventory-audio.js` or (b) new cluster creation.
[P1] Backfill ID3 `TIT2` / `TALB` / `TCON` / `TBPM` tags so the auto-extracted columns stop showing `—`.
[P1] Re-run `node scripts/inventory-audio.js` to refresh `Audio/INDEX.md` from the updated tags.
[P2] Extend `inventory-audio.js` with `aubio` or `music-metadata` for waveform-based tempo — currently only ID3 TBPM is read.
[P2] Add a 2-pixel scoreboard (per-track agreement-rate) and commit it to the repo as health-metric.

## Submission

Once the two tables above are filled and the [P0] items addressed:
1. Hand the filled worksheet back to the assistant.
2. The assistant will regenerate `Audio/INDEX.md` from `inventory-audio.js` with manual overrides
   baked in, then propose commits to `core/GUI/public/modules/audio-engine.js` `MODE_PLAYLISTS`.
