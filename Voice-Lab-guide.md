# Voice Lab / Wave DNA

Voice Lab turns a short English phrase into editable speech sounds. It uses Studio's local synthetic vocal engine, or the recorded pieces in your voice kit. It works offline and renders audio that you can keep in your song or download as a WAV.

## Make a phrase

1. Open **Sound → Voice Lab / Wave DNA**.
2. Type a phrase and choose **Build speech**. Spell numbers out. For an unfamiliar word, use pronunciation codes in brackets, such as `[HH EH L OW]`.
3. Choose a voice, speaking pitch, speed, voice color and breath. **Hear phrase** plays the actual rendered audio once. The main transport can loop it when Loop is enabled.
4. Select a sound under the waveform. Change its pronunciation, duration, pitch offset, level or color. Move it, duplicate it, delete it, or add a pause.

The waveform shows the rendered result. Changes to the sound pieces change the audio. The phrase text is the starting script; **Build speech** rebuilds pronunciation and timing from that script. Manually edited sound pieces remain authoritative until you rebuild them.

The editor supports up to 480 characters, 192 sound pieces and 30 seconds of rendered speech. Speed changes the sound timing without transposing the selected speaking pitch. Per-sound pitch and voice color apply on top of the phrase settings. Color saturates at the engine's supported ±12-semitone range.

## Keep speech editable in a song

**Add to song** places the rendered audio at the song cursor and keeps an independent Wave DNA recipe with that clip. In Arrange, select it and choose **Edit in Voice Lab**. Make changes, then **Update clip** to replace that copy's sound. Its position, level, balance, pitch, fades and mute setting stay in place.

Other placements keep their own recipes and audio. **Duplicate after** makes another independent copy. Undo restores both the sound and its recipe. Save a Studio project to preserve the draft, song placements, voice kit and all edits.

Placed audio stays as it sounded when you added or updated the clip. If you later change your recorded voice kit, only an explicit clip update regenerates that speech using the current kit.

## Wave DNA and WAV files

- **Save Wave DNA** exports the editable text, resolved speech sounds, order, timing and voice settings. A recorded-voice recipe also includes the recorded pieces it needs.
- **Open Wave DNA** restores a recipe. Existing recorded sounds are kept; a file containing conflicting recordings is rejected before changing your kit.
- **Save WAV** exports the same rendered speech shown in the waveform. It is a playable audio file, with no editable pronunciation data.
- **Save project** preserves the entire session, including all independently editable speech clips.

The sample [Wave DNA — Hello](examples/Wave-DNA-Hello.studio.json) contains two independent speech placements. Open it, select a speech clip in Arrange, then edit it in Voice Lab.

## Make a wave from a voice

**Vowel → wave A** and **Vowel → wave B** hold the selected vowel briefly, analyze it for a steady repeating cycle, and send its outline to the existing 32-dot Wave Shaper. You can reshape that outline and keep a patch tone for melodies. A clear held vowel works best; if no steady cycle is found, the editor leaves the current patch in place and tells you why.

This handoff creates a repeating instrument outline. The complete phrase remains in Voice Lab with its original speech recipe. Shape its sound pieces there when you want to change the spoken phrase itself.

## Voice character

The three built-in voices have a synthetic character. **Your voice kit** plays your kept vowel and consonant samples, using synthetic sounds for missing pieces. It is a phoneme sampler, not a trained voice model. Large pitch changes affect recorded pieces differently from synthesized voices.

Classic's browser speech still uses the device's separate text-to-speech path. Voice Lab uses Studio's own renderable audio engine. Classic project export cannot preserve Wave DNA; use a Studio project for continued editing or WAV for the sound.

The Gallery's existing rules for recordings also apply to speech clips: rendered previews can be shared, while editable song shares containing audio clips remain unavailable. Unrelated Voice Lab drafts are excluded from scoped editable music shares.
