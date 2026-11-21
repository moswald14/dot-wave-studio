(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const rate = 16000;
  const seconds = 12;
  const projectLimit = 480000;
  const scopes = Object.freeze({ song: 'Whole song', melody: 'Melody', beat: 'Beat', sound: 'Patch tone' });

  function scopedCopy(C, project, scope, title) {
    const copy = C.blank();
    if (scope === 'song') {
      if (project.song.audio.length) throw Error('This song uses recorded audio. Share its rendered preview.');
      copy.song = structuredClone(project.song);
      copy.sections = structuredClone(project.sections);
      const placedBeats = new Set(copy.song.clips.map(clip => clip.beatId));
      copy.song.beats = copy.song.beats.filter(beat => placedBeats.has(beat.id));
    }
    if (scope === 'melody') copy.melody = structuredClone(project.melody);
    if (scope === 'beat') copy.beat = structuredClone(project.beat);
    if (scope === 'sound') copy.patch = structuredClone(project.patch);
    C.syncTempo(copy, project.song.bpm);
    copy.song.name = title;

    const tracks = [...copy.melody.tracks, ...copy.song.tracks];
    const drums = [copy.beat, ...copy.song.beats].flatMap(beat => C.D.allTracks(beat.pattern));
    const sounds = new Set([...tracks.map(track => track.instrument), ...drums.map(track => track.waveId)]);
    const recorded = [...sounds].some(id => id.startsWith('voice-')) ||
      (sounds.has('vocal-recorded') && Object.keys(project.voiceBank.takes).length > 0);
    if (recorded) throw Error('This composition uses your voice kit. Share its rendered preview.');

    const included = project.library.filter(wave => sounds.has(wave.id));
    const includedIds = new Set(included.map(wave => wave.id));
    copy.library = [...copy.library.filter(wave => sounds.has(wave.id) && !includedIds.has(wave.id)), ...included];
    const checked = C.open(JSON.parse(C.serialize(copy)));
    if (new TextEncoder().encode(JSON.stringify(checked)).length > projectLimit) {
      throw Error('This editable copy exceeds 480 KB. Share its rendered preview.');
    }
    return checked;
  }

  function toBase64(buffer) {
    if (node) return Buffer.from(buffer).toString('base64');
    const bytes = new Uint8Array(buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 16384) {
      text += String.fromCharCode(...bytes.subarray(i, i + 16384));
    }
    return btoa(text);
  }

  function wavePreview(C, audio) {
    if (audio.rate !== rate || audio.left.length !== audio.right.length || !audio.left.length) {
      throw Error('The creation could not render at the preview sample rate.');
    }
    const frames = audio.left.length;
    const sample = i => (audio.left[i] + audio.right[i]) * .5;
    let peak = 0;
    for (let i = 0; i < frames; i++) peak = Math.max(peak, Math.abs(sample(i)));
    if (!Number.isFinite(peak) || peak < 1 / 32767) throw Error('There is no audible music in this selection.');
    const threshold = Math.max(1 / 32767, peak * .025);
    let first = 0;
    while (Math.abs(sample(first)) < threshold) first++;
    const start = Math.max(0, first - Math.round(rate * .05));
    const length = Math.min(rate * seconds, frames - start);
    const mono = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const gain = Math.min(1, i / (rate * .008), (length - 1 - i) / (rate * .035));
      mono[i] = sample(start + i) * gain;
    }
    return C.IO.encodeWav(mono, rate);
  }

  async function make(C, project, { scope, title, includeProject }, render) {
    if (!Object.hasOwn(scopes, scope)) throw Error('Choose what to share.');
    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    if (!cleanTitle || cleanTitle.length > 64 || /[\u0000-\u001f\u007f]/.test(cleanTitle)) {
      throw Error('Give the creation a title of 1–64 characters.');
    }
    const editable = includeProject ? scopedCopy(C, project, scope, cleanTitle) : null;
    const audio = await render(project, scope, { rate, loopTails: false });
    return {
      kind: 'dot-studio-creation', version: 1, title: cleanTitle, scope,
      preview: toBase64(wavePreview(C, audio)),
      ...(editable ? { project: editable } : {})
    };
  }

  const api = { make, scopedCopy, scopes, rate, seconds, projectLimit };
  if (node) module.exports = api;
  else root.StudioShare = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
