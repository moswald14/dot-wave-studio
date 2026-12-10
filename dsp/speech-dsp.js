(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Voice = node ? require('./voice-dsp.js') : root.VoiceDSP;
  const Vocal = node ? require('./vocal-dsp.js') : root.VocalDSP;
  const phoneIds = new Set(Voice.phones.map(phone => phone.id));
  const vowels = new Set(Voice.phones.filter(phone => phone.vowel).map(phone => phone.id));
  const voices = new Set(Vocal.catalog().map(voice => voice.id));
  const RELEASE = .10;
  const MAX_SECONDS = 30;
  const MAX_SEGMENTS = 192;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = value => .5 - .5 * Math.cos(Math.PI * clamp(value, 0, 1));

  function number(value, min, max, label, integer = false) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw Error('Choose a valid ' + label + '.');
    }
    return value;
  }

  function label(value, max, description, empty = false) {
    if (typeof value !== 'string' || value.length > max || /[\u0000-\u001f\u007f]/.test(value) || (!empty && !value.trim())) {
      throw Error('Keep ' + description + ' to ' + (empty ? '0' : '1') + '–' + max + ' characters.');
    }
    return value.trim();
  }

  function defaultDuration(phone) {
    if (phone === 'SIL') return .07;
    if (vowels.has(phone)) return .14;
    if (['P', 'B', 'T', 'D', 'K', 'G'].includes(phone)) return .055;
    if (['F', 'S', 'SH', 'TH', 'V', 'Z', 'ZH', 'CH', 'JH'].includes(phone)) return .085;
    if (['M', 'N', 'NG'].includes(phone)) return .075;
    return phone === 'HH' ? .045 : .065;
  }

  function blank() {
    return {
      kind: 'dot-wave-dna', version: 1, name: 'Little spoken idea',
      text: 'Hello, tiny universe.', voice: 'vocal-clear', pitch: 55,
      speed: 1, color: 0, breath: .12, segments: []
    };
  }

  function validate(value) {
    if (!value || value.kind !== 'dot-wave-dna' || value.version !== 1 || !Array.isArray(value.segments) || value.segments.length > MAX_SEGMENTS) {
      throw Error('Choose a Wave DNA recipe with up to 192 speech sounds.');
    }
    if (typeof value.text !== 'string' || value.text.length > 480 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value.text)) {
      throw Error('Keep the phrase text to 480 characters.');
    }
    const voice = value.voice ?? 'vocal-clear';
    if (!voices.has(voice)) throw Error('Choose an available Voice Lab voice.');
    const recipe = {
      kind: 'dot-wave-dna', version: 1, name: label(value.name, 48, 'the phrase name'),
      text: value.text, voice,
      pitch: number(value.pitch ?? 55, 36, 84, 'speaking pitch', true),
      speed: number(value.speed ?? 1, .5, 2, 'speaking speed'),
      color: number(value.color ?? 0, -12, 12, 'voice color'),
      breath: number(value.breath ?? .12, 0, 1, 'breath amount'),
      segments: []
    };
    const ids = new Set();
    let seconds = 0;
    recipe.segments = Array.from(value.segments, segment => {
      if (!segment || typeof segment !== 'object' || Array.isArray(segment) || typeof segment.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(segment.id) || ids.has(segment.id)) {
        throw Error('Each speech sound needs its own valid ID.');
      }
      ids.add(segment.id);
      if (segment.phone !== 'SIL' && !phoneIds.has(segment.phone)) {
        throw Error('Choose a speech-sound code from the voice kit, or SIL for a pause.');
      }
      const duration = number(segment.duration ?? defaultDuration(segment.phone), .025, 2, 'speech-sound duration');
      seconds += duration / recipe.speed;
      return {
        id: segment.id,
        word: label(segment.word ?? (segment.phone === 'SIL' ? 'pause' : segment.phone), 64, 'a sound label', true),
        phone: segment.phone, duration,
        pitch: number(segment.pitch ?? 0, -24, 24, 'sound pitch offset', true),
        level: number(segment.level ?? .8, 0, 1, 'sound level'),
        color: number(segment.color ?? 0, -12, 12, 'sound color')
      };
    });
    if (seconds + RELEASE > MAX_SECONDS + 1e-9) {
      throw Error('Keep the spoken phrase, including its release, within 30 seconds. Shorten sounds or increase speed.');
    }
    return recipe;
  }

  function fromText(text, options = {}) {
    if (typeof text !== 'string' || text.length > 480) throw Error('Keep the phrase text to 480 characters.');
    if (!options || typeof options !== 'object' || Array.isArray(options)) throw Error('Choose valid speech settings.');
    const normalized = text.normalize('NFKC').replace(/[’‘]/g, "'");
    const unsupported = normalized
      .replace(/\[[^\]]+\]|_|[a-zA-Z]+(?:'[a-zA-Z]+)?/g, '')
      .replace(/[\s.,!?;:()"'“”\-–—]/g, '');
    if (unsupported) throw Error('Use English words or speech-sound codes in brackets. Spell numbers out.');
    // Only this conversion step needs the local pronunciation dictionary.
    // Saved recipes and the worker render resolved phone codes directly.
    const words = Vocal.words(text);
    const segments = [];
    function append(word, phone) {
      segments.push({id: 'sound-' + (segments.length + 1), word, phone, duration: defaultDuration(phone), pitch: 0, level: .8, color: 0});
    }
    words.forEach((word, index) => {
      if (index) append('pause', 'SIL');
      for (const phone of word.phones) append(word.lyric.slice(0, 64), phone);
    });
    return validate({...blank(), ...options, kind: 'dot-wave-dna', version: 1, text, segments});
  }

  function timeline(value) {
    const recipe = validate(value);
    let start = 0;
    return recipe.segments.map((segment, index) => {
      const end = start + segment.duration / recipe.speed;
      const item = {...segment, start, end, index};
      start = end;
      return item;
    });
  }

  function render(value, {rate = 44100, bank} = {}) {
    const recipe = validate(value);
    if (!recipe.segments.length) throw Error('Build a phrase or add a speech sound first.');
    number(rate, 8000, 192000, 'speech sample rate', true);
    const voiceBank = recipe.voice === 'vocal-recorded' ? Voice.validate(bank || Voice.blank()) : undefined;
    const events = timeline(recipe);
    const length = Math.max(2, Math.round((events.at(-1).end + RELEASE) * rate));
    const samples = new Float32Array(length);

    events.forEach((event, index) => {
      if (event.phone === 'SIL' || event.level === 0) return;
      const span = event.end - event.start;
      const next = events[index + 1];
      const last = !next;
      const joinsSound = next && next.phone !== 'SIL' && next.level > 0;
      const join = Math.min(.012, span / 4, next ? (next.end - next.start) / 4 : .012);
      const source = Vocal.render(recipe.voice, {
        duration: span, midi: recipe.pitch + event.pitch, velocity: event.level,
        vocal: {
          lyric: event.phone, phones: [event.phone], vibrato: 0,
          breath: recipe.breath,
          // Global and per-sound color sum within the renderer's supported range.
          formant: clamp(recipe.color + event.color, -12, 12)
        }
      }, {rate, bpm: 60, bank: voiceBank});
      const first = Math.round(event.start * rate);
      const end = last ? length : Math.min(length, Math.round((event.end + (joinsSound ? join : 0)) * rate));
      for (let frame = first; frame < end; frame++) {
        const local = (frame - first) / rate;
        // Keep a brief release under the next sound; fade before a true pause.
        // This preserves segment timing and leaves SIL intervals exactly silent.
        const fade = last ? 1 : joinsSound ? ease((span + join - local) / join) : ease((span - local) / join);
        samples[frame] += (source[frame - first] || 0) * fade;
      }
    });

    let peak = 0;
    for (const sample of samples) {
      if (!Number.isFinite(sample)) throw Error('The phrase could not be rendered. Check its speech settings.');
      peak = Math.max(peak, Math.abs(sample));
    }
    const scale = peak > .95 ? .95 / peak : 1;
    if (scale !== 1) for (let i = 0; i < samples.length; i++) samples[i] *= scale;
    samples[0] = 0;
    samples[samples.length - 1] = 0;
    return {samples, left: Float32Array.from(samples), right: Float32Array.from(samples), rate, duration: samples.length / rate, peak, scale};
  }

  function pack(value, bank) {
    const recipe = validate(value);
    const file = {kind: 'dot-wave-dna-file', version: 1, recipe};
    if (recipe.voice === 'vocal-recorded' && bank !== undefined) {
      const voiceBank = Voice.validate(bank);
      const used = new Set(recipe.segments.map(segment => segment.phone));
      voiceBank.takes = Object.fromEntries(Object.entries(voiceBank.takes).filter(([phone]) => used.has(phone)));
      if (Object.keys(voiceBank.takes).length) file.voiceBank = voiceBank;
    }
    return file;
  }

  function unpack(value) {
    if (value?.kind === 'dot-wave-dna') return {recipe: validate(value)};
    if (!value || value.kind !== 'dot-wave-dna-file' || value.version !== 1) throw Error('Choose a Wave DNA recipe file.');
    const result = {recipe: validate(value.recipe)};
    if (value.voiceBank !== undefined) {
      if (result.recipe.voice !== 'vocal-recorded') throw Error('A voice bank belongs to a recorded-voice recipe.');
      result.voiceBank = Voice.validate(value.voiceBank);
    }
    return result;
  }

  const api = {blank, validate, fromText, timeline, render, pack, unpack};
  if (node) module.exports = api;
  else root.SpeechDSP = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
