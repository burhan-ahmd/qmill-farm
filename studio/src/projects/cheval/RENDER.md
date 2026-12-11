# Cheval — push + 20-machine render
Composition `Cheval`, 1784 frames @ 30 fps (59.5 s), 1080x1920.
Soundtrack 59.455 s (Kokoro bm_george + music + SFX, -16 LUFS).
Push exactly: studio/src/Root.tsx, studio/src/projects/cheval/ (all files),
studio/public/cheval/soundtrack.mp3.b64 (+ a dispatch workflow like
backwards-dispatch.yml adapted to cheval, or dispatch manually):
gh workflow run coldframe.yml --repo burhan-ahmd/qmill-farm --ref main -f composition=Cheval -f chunks=20 -f min-frames-per-chunk=20 -f output-name=cheval.mp4
After render: download MP4, QA ffprobe frames=1784, then wipe per privacy rule.
