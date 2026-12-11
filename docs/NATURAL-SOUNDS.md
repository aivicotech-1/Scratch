# Blocks Orbit natural sound library

Updated 11 December 2026.

The shared catalog contains 28 real recordings in six categories: birds, animals, water, weather, ambience and everyday sounds. Examples include forest birdsong, owl hoots, ducks, a barking dog, a cat, farm animals, flowing water, waves, rain, wind, footsteps and a bell.

## Where to find sounds

| Workspace | How to open | Available actions |
| --- | --- | --- |
| Blocks | Sounds tab → Choose a Sound | Preview, add to sprite, play through sound blocks |
| Junior | Sound category → Choose library sound | Preview, choose for the play-sound block, download |
| Python Editor | Sounds in the navbar, or Sounds tab → Choose a Sound | Preview, add, play through `Sprite.playsound()` / `Sprite.playsounduntildone()` |
| Notebook | Sounds in the navbar | Preview, add, play from Python cells |
| 3D/XR | Sounds in the navbar | Preview, download; Add to scene when a project is open and stopped |
| Paint / ML | Sounds in the navbar | Preview and download WAV files |

Paint and ML do not automatically insert sounds into artwork or training datasets. Existing projects and models are not changed by opening the library.

## Sources and processing

All 28 recordings are newly sourced from Joseph SARDIN / BigSoundBank. The publisher identifies them as CC0 / public domain on the individual recording pages and its [license page](https://bigsoundbank.com/licenses.html). Each item has an exact source page, original download URL, original and converted checksums, author, license, and processing record in `web/media-library/natural-sources.json`. Credits are also available at `/credits.html`.

The clips are excerpts of approximately 0.85–15 seconds, converted to mono 16-bit PCM WAV at 44,100 Hz. Gain adjustments and short fades control playback level and clip boundaries. They are recordings, not synthesized substitutes. The collection is approximately 18 MB.

The 357 previously removed audio files and their hashes remain excluded. No user ML recordings, microphone input or camera input were used to create or validate this collection. Existing music/instrument-sample exclusions remain in effect.

## Saving and exporting

Python Editor and Notebook store exact library sounds as compact local references, preventing several selected clips from exhausting browser storage. Edited or uploaded sounds retain their embedded data. JSON and Python SB3 exports embed the audio, so the project includes the actual files; identical active-sprite mirrors are exported only once. Importing an exact approved recording restores its compact reference.

## Validation

Run the local site on port 8601, then:

```text
node scripts/verify-natural-sounds.cjs --dist
node scripts/test-audio-removal.cjs
node --test scripts/test-ml-licenses.cjs
node scripts/test-natural-sounds.cjs
node scripts/test-natural-sounds-blocks-xr.cjs
node scripts/test-natural-sounds-storage.cjs
```

The browser suites use isolated Chrome contexts. They check library names and filters, all 28 previews, playback stop/close behavior, full-clip audio rendering, Junior sequential execution, Blocks execution, Python/Notebook execution, downloads, XR scene playback, save/reopen, JSON/SB3 round trips, delayed cancellation and network-failure recovery. The storage regression includes all 28 clips together. Camera and microphone access are disabled in these tests.

Machine-readable results are in `research/validation/natural-sounds*.json`. These checks verify decoding, non-silent audio, clipping, browser playback and application behavior. They do not certify loudspeaker quality or substitute for subjective listening.
