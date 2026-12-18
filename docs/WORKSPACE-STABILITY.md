# Blocks Orbit performance and stability

18 December 2026 · Windows 10 Pro · 16 GB RAM · 4 logical processors

## Findings

All seven sections completed 30 minutes each on [the live site](https://scratch-topaz-nine.vercel.app/#welcome) in Chrome. The 427 cycles completed without a recorded crash, page error, failed check or non-cancelled network failure. The updated local build completed 136 additional cycles. Both runs used fresh, isolated projects, with one cycle scheduled every 30 seconds. The local run covered 10 minutes per section and eight minutes for 3D/XR and ML after restarting those two tests. The local server served the production launcher and editor bundle alongside the updated workspace files.

| Section | Repeated action | Live cycles / duration | Local cycles / duration | Live JS heap in MiB | Local JS heap in MiB |
| --- | --- | --- | --- | --- | --- |
| Blocks | Move a sprite with the green flag, check its position and stop | 61 / 30.07 min | 21 / 10.02 min | 27.01 → 25.83 | 28.36 → 25.43 |
| Junior Blocks | Start, reset and switch palettes | 61 / 30.38 min | 21 / 10.10 min | 17.48 → 17.15 | 4.56 → 5.16 |
| Python Editor | Print a calculation and check the result | 61 / 30.28 min | 21 / 10.28 min | 24.76 → 23.58 | 5.42 → 6.03 |
| Python Notebook | Execute a code cell and check its output | 61 / 30.31 min | 18 / 10.46 min | 25.28 → 25.14 | 5.93 → 6.04 |
| Paint | Draw and undo a rectangle | 61 / 30.03 min | 21 / 10.08 min | 17.9 → 16.99 | 5.02 → 5.16 |
| 3D/XR Studio | Move a scene object and save | 61 / 30.14 min | 17 / 8.02 min | 20.64 → 23.13 | 7.45 → 9.59 |
| Machine Learning | Classify alternating small and large inputs after demo training | 61 / 30.02 min | 17 / 8.01 min | 19.94 → 20.73 | 7.17 → 7.78 |

The heap samples show the first and last readings after forced garbage collection. They exclude GPU and total process memory. Rendering, browser processes, WebAssembly and disk caches can consume additional memory. These tests cannot rule out slow leaks over a school day. The live 3D scene showed the largest increase in retained JavaScript memory, about 2.5 MiB.

## Performance changes

- The initial gui.js file fell from 14,221,300 to 167,886 bytes before compression. Its gzip size fell from 4,077,519 to 54,458 bytes. Opening Blocks still downloads the editor and its dependencies. Other workspaces skip them until the first visit to Blocks.
- Python Editor and Notebook skip the 4,842,992-byte Plotly library until an interactive chart needs it. Two concurrent plots shared one request. Both the Blocks and chart loaders recovered after an intentionally blocked first download.
- The Python terminal batches scrolling by animation frame. Three bursts of 1,600 messages kept the latest 1,500 messages and scrolled to the correct last line. The event log also has a 1,500-message limit.
- In a six-second idle sample of the default 3D scene, WebGL draw calls fell from 11,808 to zero. Editing the scene changed the canvas and playback resumed rendering. Creative workspace dependencies now download in parallel with script order preserved.

## Compatibility and limits

The live site and updated site each passed 140 layout checks. Chrome 158, Edge 159, Firefox 159 and Playwright WebKit 27.2 each opened seven workspaces at 320×568, 390×844, 844×390, 768×1024 and 1366×768. Checks covered viewport overflow, workspace readiness and Home navigation with touch emulation. Desktop workflows exercised a flag script, Junior movement and reset, Python arithmetic, notebook charts, Paint undo and redo, 3D editing and playback, and training and prediction on the ML numbers demo.

The startup tests also held back Python Editor, Notebook and 3D dependencies. Each workspace waited until its dependencies were ready before revealing the interface.

The Windows machine slowed considerably while running multiple browser suites and a production build. One local Chrome 3D creation check and the initial local 3D and ML setup attempts timed out. They passed on reruns with less contention. Treat these as real limits under load. They are included separately from the completed run counts.

[Playwright WebKit](https://playwright.dev/docs/browsers#webkit) is an engine test. This build lacked Web Audio. Safari on a Mac or iPhone, iPadOS, Android, Linux, low-memory devices and older browsers remain unverified. [WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API) depends on browser and graphics support. [Immersive XR](https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API) has additional compatibility requirements. No boards, headsets, cameras, microphones, private projects or personal ML recordings were used. This run sampled common workflows and did not cover every tool, dataset or extension.

## Repeat the checks

Start the local production build on port 8601. From the project root with Chrome installed, run the following commands separately.

```sh
node scripts/test-workspace-performance.cjs
node scripts/test-workspace-stability.cjs
```

The stability runner defaults to 30 minutes and accepts space-separated section names. Set ORBIT_TEST_MINUTES to change the duration. It writes JSON metrics under .cache/stability.
