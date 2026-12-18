# Artwork

The [Taldoko mark](../public/images/taldoko.svg) is the same shape as the site icon. The old icon URL also serves this mark so bookmarked links continue to work. The three rings in the opening animation represent a payment list, a proposal and the plane where the two are compared. The illustration never receives reviewer inputs or signals that a transaction is safe.

## Source

[registration.py](../scripts/artwork/registration.py) constructs the geometry, materials, lights, motion and cameras in Blender Cycles. Every surface and engraving is generated locally. The animation lasts 6.5 seconds and omits the duplicate end frame. [encode.mjs](../scripts/artwork/encode.mjs) checks every input frame and fully decodes each output before replacing the file.

Run these commands from the site root after `npm ci`. The render uses Blender’s Python module (`bpy` 5.3.1) and FFmpeg with libx264. Render time varies considerably. Set `FFMPEG` if the executable is outside your path. The optional `--metal` flag selects a supported Apple GPU. The optional `--scene` flag saves an editable Blender file. For interrupted jobs use `--resume` only with the same camera, resolution, frame rate and scene.

```sh
python3 scripts/artwork/registration.py build/still --width 3840 --frames 0 --scene
python3 scripts/artwork/registration.py build/small --width 1408 --fps 24 --frames all
python3 scripts/artwork/registration.py build/large --width 2304 --fps 60 --samples 12 --frames all
node scripts/artwork/encode.mjs posters build/still/dial-000.png
node scripts/artwork/encode.mjs film build/small
node scripts/artwork/encode.mjs hd build/large
```

Different Blender, hardware and encoder versions can produce different pixels. These are rendering instructions, with no reproducible-build claim for artwork.

## Delivery

* Four local WebP stills span 704 to 3840 pixels. A still appears first and stays visible if the video cannot play.
* The site chooses a single muted video for the visible size. High-density phones can use the 1408-pixel version. Only larger panels select the 2304-pixel film. The 3840-pixel still covers high-density desktop layouts.
* The video pauses outside the viewport or on a hidden tab. A manual pause persists while the page is open. Reduced motion and supported data-saver preferences begin with the still. The user can opt in.
* The share card combines the same still, the site mark and Geist text. There are no third-party media requests. The older conceptual `aperture.webp` was generated with OpenAI ImageGen for the previous layout and is unused here.

## Type

The static export includes Geist Sans and Geist Mono. Keep the [font notice](../public/geist-LICENSE.txt) with the fonts when copying the site. The build checks the exported notice against the installed `geist` package.

## Walkthrough

[Would you sign?](../src/app/demo/page.tsx) is a 33.5-second demonstration of the web reviewer. The list came from ENS MetaGov proposal 250. In the test copy, only the first recipient changes and the original hash is omitted. The batch stays on screen long enough to compare both addresses. The match at the end still carries a BLIND warning.

The [landscape](../public/videos/Taldoko-Wide-Captioned.mp4) and [portrait](../public/videos/Taldoko-Phone-Captioned.mp4) exports use the same English narration, generated locally with the Kokoro `af_heart` voice, and an original score. Both have open captions. The page also provides a [caption track](../public/videos/Taldoko.vtt), transcript, download links and an ordinary link to the video when scripting is disabled.

The demo player fetches one cut on request. Resizing during playback keeps that file and the current position. The build checks byte equality with the checked-in media. Browser tests cover keyboard playback, missing media, transcript access and the absence of video requests before playback.
