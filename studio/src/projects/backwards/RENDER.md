# Backwards — push + 20-machine render

Composition `Backwards`, 1738 frames @ 30 fps (57.9 s), 1080×1920.
Soundtrack 57.408 s (Kokoro bm_george voice + music + SFX, −16 LUFS).

## Push (16 files, 1.33 MB text — soundtrack travels as base64)
From the qmill-farm clone root, commit exactly:
- `.github/workflows/backwards-dispatch.yml`
- `studio/src/Root.tsx` (Test10 registration replaced by Backwards)
- `studio/src/projects/backwards/` (all files)
- `studio/src/videos/fredlorz/` (caption canon sync)
- `studio/public/backwards/soundtrack.mp3.b64`
- `studio/scripts/stills-swangle.mjs`

```bash
git add .github/workflows/backwards-dispatch.yml studio/src/Root.tsx \
  studio/src/projects/backwards studio/src/videos/fredlorz \
  studio/public/backwards/soundtrack.mp3.b64 studio/scripts/stills-swangle.mjs
git commit -m "backwards: Plennie Wingo film + 20-machine dispatch launcher"
git push origin main
```

Pushing `soundtrack.mp3.b64` auto-triggers `backwards-dispatch.yml`, which decodes
`soundtrack.mp3`, commits it, and dispatches the cloud render itself. Nothing else to do.

## Manual dispatch (if ever needed)
```bash
gh workflow run coldframe.yml --repo burhan-ahmd/qmill-farm --ref main \
  -f composition=Backwards -f chunks=20 -f min-frames-per-chunk=20 \
  -f output-name=backwards.mp4
gh run watch --repo burhan-ahmd/qmill-farm
# MP4: https://github.com/burhan-ahmd/qmill-farm/releases/tag/render-<runid>
```

## After render (privacy rule)
Download MP4, QA (ffprobe frames = 1738, contact sheets, chunk boundaries),
then wipe the project from the public farm per quiet-mill wipe_render.ps1.
