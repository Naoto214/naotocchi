# Inland forest submissions seen from the playable coast

The earlier renderer chose near/far foliage per 600-unit stand and submitted every tree in a stand touching the camera frustum. On the quay that meant 86 draws for the three forest species, even with the player far from the forest. The trial preserves each stand’s near/far decision and the opaque tree geometry. It tests a conservative sphere for each tree against the camera frustum, then uploads visible matrices into one draw per species and level. Stationary views reuse their last matrix upload.

## Image and submission checks

The capture renders two variants in the same animation frame with the same scene, character, camera, materials, terrain, sky, animation phase and renderer. The original forest uses `art/coast/hinterland.mjs` from `f8548ce1ad77bd6e1944e2402337b854467e4a9c`. The rest of the game is shared between both renders. Each capture reads the actual color buffer and counts submitted faces per drawn mesh including instance count. Tests use Chromium on Linux with ANGLE SwiftShader at iPhone 13 viewport dimensions, DPR 1. The game surface tracks the available UI space. Its exact buffer dimensions are recorded per view. These are draw-submission and image measurements. An iPhone GPU frame time or frame rate needs separate measurement.

In the first capture, both bearings at each of five places matched in every RGB channel. A separate browser session repeated those ten comparisons. Nine matched exactly. In the grove a single pixel out of 113,906 differed, by up to 4/255 on one channel. The strict pixel-identity test reported that discrepancy. Quay forest submissions fell from 86 draws to 3 (47,377 to 45,116 triangles). Looking inland at the market took 3 forest draws instead of 83. Looking across the near grove took 6 instead of 35 and removed 28,803 submitted faces. The opposite grove view saved 28,972 faces. Three bearings already had no forest draws. [Per-run capture measurements](canopy-submission.csv)

An additional capture allowed 24 completed game renders per location after setting the test start position. This lets the ordinary terrain-follow camera settle across the large elevation difference. The lake, glacial moraine and high snow overlook matched exactly. The settled summit view looking down toward the lake needed 4 forest draws instead of 79. The compressed reference sheet shows six gameplay views. The pixel measurements use the original PNGs. [Gameplay views](canopy-views.jpg)

A separately tested third version of each species reduced distant crown polygons. Three simplified lobes at the old offsets still changed the rendered silhouette and color. At the quay 0.389% of pixels changed by more than 8 levels on at least one RGB channel (maximum 89/255), at the lake 0.254% (maximum 130/255). It also needed between two and three additional draws at the measurement bearings. Only the matching near/far version is used in the trial.

## Ferry resource lifecycle

The forest probe moved to a view where near and far variants of all three species were drawn before every departure. Each mainland visit uploaded six distinct matrix buffers totalling 43,264 bytes. On each of two outward voyages the island renderer had deleted all six previous mainland buffers. Returning to the forest uploaded six fresh IDs of the same lengths on both trips. Chromium 156.0.8078.79 reported no page exceptions during the two round trips. The probe associates input arrays and GL buffers through weak references and retains only numeric IDs in its report. [Buffer IDs and lengths](canopy-retirement.json)

## Reproduce from a local seeded walk

Serve this working tree with the existing seeded walk server. The tests need Python Playwright, Chromium, Pillow and the repository's Git history. The submission script reads the original forest module from Git and the candidate from the working tree. It writes the paired PNGs and JSON to the output directory. The default comparison exits with an error on any RGB difference. For a repeat intended to measure small variations while still saving their precise values, pass `--characterize`. The snapshot pairs freeze the frame within each pose. Weather or changes to unrelated passes can vary frame totals across runs.

```sh
python tools/meguru-3d-qa/expedition/canopy_submission.py --port 3271 --settle-frames 0 --poses quay quay-reverse market market-inland grove grove-reverse lake lake-east summit summit-north --out /tmp/meguru-forest
python tools/meguru-3d-qa/expedition/canopy_submission.py --port 3271 --settle-frames 24 --poses snow-overlook moraine lake --out /tmp/meguru-forest-mountain
python tools/meguru-3d-qa/expedition/canopy_retirement.py --port 3271 --trips 2 --out /tmp/meguru-forest-lifecycle.json
```

The experimental far-LOD patch applies to the accepted module, Git blob `ab94e45bad178b385e67722dd910ef544b874f41`. To inspect this rejected variant without modifying the game, apply the patch into a temporary module and point the image test at it.

```sh
git cat-file blob ab94e45bad178b385e67722dd910ef544b874f41 > /tmp/meguru-forest-full.mjs
patch -o /tmp/meguru-forest-lod.mjs /tmp/meguru-forest-full.mjs < tools/meguru-3d-qa/expedition/canopy-distant-lod.patch
python tools/meguru-3d-qa/expedition/canopy_submission.py --port 3271 --candidate /tmp/meguru-forest-lod.mjs --settle-frames 0 --characterize --poses quay market-inland grove lake summit --out /tmp/meguru-forest-reduced
```
