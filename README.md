# Dot Wave Studio 2

A small, playful music studio: **Capture → Patch → Beat → Melody / Vocals → Arrange → Export**.

## Run it

**[Open Dot Wave Studio 2 online](https://moswald14.github.io/dot-wave-studio/)** — the complete studio on GitHub Pages. Projects and voice takes stay in your browser or downloaded project files. Use **Open** to bring a saved project from the local edition; browser drafts are separate for each website.

Download [Dot Wave Studio 2.13.0](releases/Dot-Wave-Studio-2.13.0.html), then open that HTML file in a browser. The guided studio, recorded instrument bank and built-in singing voices work offline.

For development, install Node.js 24 or newer. No dependency installation is needed:

```sh
npm test
node build.cjs
node serve.cjs
```

Open the local URL printed by the server. The build writes self-contained HTML files to `dist/`. `npm test`, `npm run build` and `npm start` are equivalent shortcuts.

## Voice Lab / Wave DNA

**Sound → Voice Lab / Wave DNA** turns a short phrase into editable speech. Type words or explicit pronunciation codes, then adjust individual sound lengths, pitch, level and voice color while inspecting the real waveform. Listen to the full phrase, export its WAV, or save its portable Wave DNA recipe.

Speech placed in Arrange retains its recipe. Choose **Edit in Voice Lab**, make changes, then **Update clip** to regenerate only that placement. Project files and Undo preserve both the rendered audio and editable source. **Vowel → wave A/B** connects a steady voice cycle to the existing waveform shaper. See the [Voice Lab guide](Voice-Lab-guide.md) and [editable example](examples/Wave-DNA-Hello.studio.json).

## Timed lyrics and longer recordings

Use **Export → Timed lyrics** to download SRT captions from sung notes in the song or Melody. Choose a vocal track when more than one has lyrics. A project can hold up to eight minutes of recorded or imported audio across eight clips (32 million total channel samples), with up to eight minutes for each imported clip at 32 kHz stereo. Stereo WAV files stay stereo; higher sample rates can reach the sample budget sooner.

## Share creations

In **Export → Share a creation**, choose a song, melody, beat, or patch tone and make a share file. The file includes a playable preview of up to 12 seconds, with an editable copy if you select it. Studio includes only the chosen music and its sounds in the editable copy. For a song that uses personal recordings, the rendered preview is available for sharing.

Choose the file in the [Dot Studio Gallery](https://dot-studio-gallery.hatchable.site/) to review it before publishing. Anyone can listen once it’s public. Sign in with an email code to post or give a creation one like. The ten most-liked posts lead the board, and Latest shows the most recent creations. Copy any post’s link or download its editable project when offered. You can unpublish your own posts from the gallery.

## Capture and hum

Record or open a WAV, review its pitch and wave, then choose editable melody notes, an outline for wave A/B, or the original performance as an audio clip. Tuning, timing and insertion controls keep each handoff deliberate. The making path follows the music actually in your session. See the [capture guide](Capture-guide.md).

## Generate a starting point

**Melody → Doodle Jazz** runs the original Doodle Jazz composer in Studio. Choose a style and phrase length, then add the lead or the four-part band. The result is editable lead, chord, bass and rhythm notes. Use the usual tools to keep patterns and put them in Arrange. **Random melody** creates a short idea in the current key and grid. **Beat → Random beat** fills the active measure of the drum kit. Both work offline and support Undo.

**Sound → Coin wave** turns the last 24 hours of prices into a loop you can edit. Load BTC-USD or another Coinbase pair, search by coin name or ticker on CoinGecko, or import a timestamp-and-price CSV. Compare the price trace with the looping outline, listen for three seconds, then put the outline on Wave A or B. The price sources are [Coinbase Exchange](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles) and [CoinGecko](https://docs.coingecko.com/reference/coins-id-market-chart).

**Melody → AI sketch** prepares a prompt you can paste into ChatGPT. Review its JSON reply in Studio, then add it as editable notes. You choose what to copy and what to add.

## WOOFpad and patch tones

WOOFpad is back directly in **Sound**. Wander through two-wave collisions, catch a tone, seed one from the phone keypad, like/recall discoveries and play the full patch on a one-to-three-octave keyboard. Kept patch tones retain their editable recipes and transpose both voices together in melodies and arrangements. Capture a keyboard patch while continuing to explore. Original WOOF switchboards and Classic patch files open here. See the [WOOFpad guide](WOOFpad-guide.md).

## Singing vocals

Choose **Sound → Vocals** for Soft singer, Clear singer, Dream choir or your recorded voice kit. Put words on melody notes, carry a vowel with `_`, edit pronunciation and shape vibrato, breath and voice color. Lyrics stay with notes, reusable patterns and independent song placements. Built-in singing has a synthetic character; no account or external service is needed. See the [vocals guide](Vocals-guide.md) and the editable [Singing Drift example](examples/Singing-Drift.studio.json).

## Codex skill

The reusable [Dot Wave Studio skill](skills/dot-wave-studio/SKILL.md) covers session recovery, WOOFpad patches, singing, composing, editable project files, rendering and requested development. Its helpers create repeatable Doodle Jazz projects and use the actual Studio engine to inspect, validate or render music locally. Copy the `skills/dot-wave-studio` folder into your Codex skills directory to make `$dot-wave-studio` available in a new chat.

## Wave Shaper

One editing graph, Wave A/B tabs, and focused **Point**, **Arc**, and **Wave** controls. Set exact heights, pin anchors, draw with adjustable strength and snapping, zoom into a cycle, bend selected arcs, and compare the two outlines. Both displayed ends share a single point. Each source and every saved sound has a three-second preview.

Version 2.5.1 groups a held arrow-key nudge into one Undo edit, restores graph focus after Undo/Redo, prevents an empty selection from targeting the entire wave, ignores unchanged height entries, and keeps save feedback in the status bar.

![Studio 2.5.1](docs/studio-2.5.1.jpg)

See [Wave Shaper controls](Wave-Shaper-guide.md) and the [studio guide](START-HERE.md).

## Music tools

- Draw and sculpt cyclic waveforms, blend or collide A/B, and keep reusable sounds.
- Use ten recorded instruments, with 39 included pitch anchors.
- Capture and review 15 vowel and 24 consonant samples locally; microphone permission is requested only when recording.
- Sing words on editable notes, with three synthetic vocal characters and a recorded-voice kit.
- Paint editable melodies, keep reusable patterns, and arrange independent clip placements.
- Fit the whole song, name sections, audition or loop a section, and mix level, balance and room ambience.
- Export WAV, MIDI, project files, stems and music handoff ZIPs.

## Verification and source

The [2.11 verification report](reports/verification-2.11.0.json) covers audio/file formats, existing-project migration, microphone and analysis lifecycle, waveform editing, live playback, independent singing and speech clips, timed lyrics, Wave DNA import/export, speech parameter limits, and scoped sharing. The [complete-app workflow checks](reports/dom-2.11.0.json) exercise the shipped HTML and audio worker through editing, downloads, Undo/Redo, project replacement and reopening clips. Canvas layout and audio-device nodes are simulated in those checks; they do not verify physical microphone, speaker or touch-device quality.

[Studio checks](https://github.com/moswald14/dot-wave-studio/actions/workflows/studio-checks.yml) runs the suite on each push to `main` and pull request. It also rebuilds the downloadable HTML in a temporary folder and checks that it matches the file in `releases/` byte for byte, with Classic and sample credits preserved. Run `node check-release.cjs` locally for the same build check. Three Pages package checks verify the online entry, its credits and the publication file list. Tests have read-only repository access. Successful pushes to `main` deploy the checked website through a separate job with Pages-only publishing permissions.

The source is modular JavaScript/CSS. Audio, UI and validation share the same core models; the browser audio worker uses the same renderer as the tests. See [development notes](DEVELOPMENT.md).

Recorded instrument samples are credited under CC BY 3.0 in [sample credits](sample-credits/README.txt). Original source provenance and license text are included. Other third-party notices are in [Third-party-notices.txt](Third-party-notices.txt).

## Project storage

This public repository contains the program, build tools, migration/test fixtures and example music. Live browser drafts, personal voice banks and working-session exports are kept outside version control. Keep a downloaded Studio project or voice-bank file as a backup of your own work.

This repository is the development home for the downloadable edition. The existing itch.io page and its browser/demo release are managed separately.
