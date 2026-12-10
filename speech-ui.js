(function (root) {
  'use strict';

  root.SpeechPanel = function (api) {
    const { C, audio, ui } = api;
    const $ = id => document.getElementById(id);
    const esc = api.esc || (value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const project = () => api.getProject();
    const recipe = () => project().voiceLab;
    const state = { selected: null, clipId: null, notice: 'Write a short phrase, then build its editable speech sounds.', busy: false, textDirty: false };
    let visualTicket = 0, actionTicket = 0, pendingKey = '', renderedKey = '', rendered = null;
    let textSeen = null, draftText = '', textGroup = null;

    function key(p = project()) {
      const { name, text, segments, ...voice } = p.voiceLab;
      const sounds = segments.map(({ id, word, ...sound }) => sound);
      return JSON.stringify([voice, sounds, p.voiceLab.voice === 'vocal-recorded' ? p.voiceBank : null]);
    }

    function selected() {
      const list = recipe().segments;
      return list.find(s => s.id === state.selected) || list[0] || null;
    }

    function message(text) {
      state.notice = text;
      if ($('speech-status')) $('speech-status').textContent = text;
    }

    function cancel() {
      visualTicket++;
      actionTicket++;
      pendingKey = '';
      state.busy = false;
      textGroup = null;
    }

    function firstSound() {
      state.selected = recipe().segments.find(s => C.Voice.phones.find(p => p.id === s.phone)?.vowel)?.id || recipe().segments[0]?.id || null;
    }

    function mutate(change, notice, paint = true) {
      const next = structuredClone(recipe());
      change(next);
      const checked = C.Speech.validate(next);
      if (JSON.stringify(checked) === JSON.stringify(recipe())) return true;
      cancel();
      return api.commit(() => { project().voiceLab = checked; }, notice, paint);
    }

    function editSound(change, notice) {
      const id = selected()?.id;
      C.assert(id, 'Build speech and choose a sound first.');
      return mutate(next => {
        const index = next.segments.findIndex(s => s.id === id);
        C.assert(index >= 0, 'Choose a current speech sound.');
        change(next, index);
      }, notice);
    }

    function keepText(el) {
      const current = recipe();
      if (current.text === el.value) return;
      const checked = C.Speech.validate({ ...current, text: el.value });
      const grouped = textGroup === current;
      const notice = 'Text draft kept. Build speech to apply these words to the sound sequence.';
      if (grouped && typeof api.changed === 'function') {
        project().voiceLab = checked;
        api.changed(notice, false);
      } else if (!api.commit(() => { project().voiceLab = checked; }, notice, false)) return;
      textGroup = checked;
      textSeen = checked.text;
      draftText = checked.text;
      state.textDirty = true;
    }

    function build() {
      const text = $('speech-text')?.value ?? draftText ?? recipe().text;
      const next = C.Speech.fromText(text, recipe());
      cancel();
      if (api.commit(() => { project().voiceLab = next; }, 'Speech built. Choose a sound below to change its pronunciation, timing, pitch, or level.')) {
        textSeen = next.text;
        draftText = next.text;
        state.textDirty = false;
        firstSound();
        message('Your words are now an editable sound sequence. Sound edits stay with the Wave DNA.');
        api.render();
      }
    }

    function loadClip(id) {
      cancel();
      state.clipId = id;
      state.textDirty = false;
      textSeen = recipe().text;
      draftText = recipe().text;
      firstSound();
      message(id ? 'Editing this clip’s Wave DNA. Update clip when you want to replace its audio.' : 'Your Wave DNA is ready to edit, hear, or add to the song.');
    }

    function accept(data) {
      const accepted = api.openSpeech(data);
      if (!accepted) return false;
      cancel();
      state.clipId = null;
      state.textDirty = false;
      textSeen = recipe().text;
      draftText = recipe().text;
      firstSound();
      message('Wave DNA opened. The sounds and their edits are ready.');
      api.render();
      return true;
    }

    const options = (items, value) => items.map(([id, label]) => `<option value="${esc(id)}" ${String(id) === String(value) ? 'selected' : ''}>${esc(label)}</option>`).join('');
    const numberField = (field, label, value, min, max, step, segment = false) => `<label class="speech-field">${label}<input type="number" data-speech-${segment ? 'segment' : 'field'}="${field}" value="${value}" min="${min}" max="${max}" step="${step}" aria-label="${segment ? 'Sound ' : 'Speech '}${label.toLowerCase()}"></label>`;
    const slider = (field, label, value, min, max, suffix) => `<label class="speech-field speech-slider"><span>${label}<output>${value}${suffix}</output></span><input type="range" data-speech-field="${field}" data-speech-suffix="${suffix}" value="${value}" min="${min}" max="${max}" step="1" aria-label="Speech ${label.toLowerCase()}"></label>`;

    function view() {
      const r = recipe();
      if (textSeen !== r.text) { textSeen = r.text; draftText = r.text; state.textDirty = false; }
      if (state.clipId && !project().song.audio.some(c => c.id === state.clipId && c.speech)) state.clipId = null;
      const sound = selected();
      state.selected = sound?.id || null;
      const timing = C.Speech.timeline(r), span = timing.at(-1)?.end || 0;
      const duration = timing.length ? renderedKey === key() && rendered ? rendered.duration : span + .10 : 0;
      const soundIndex = sound ? r.segments.findIndex(s => s.id === sound.id) : -1;
      const phone = C.Voice.phones.find(p => p.id === sound?.phone);
      const canCycle = !!phone?.vowel;
      const hasSounds = r.segments.length > 0;
      const disabled = state.busy ? 'disabled' : '';
      const soundOptions = [['SIL', 'Pause'], ...C.Voice.phones.map(p => [p.id, `${p.id} · ${p.ipa} · ${p.word}`])];
      return `<section class="panel speech-room">
        <div class="panel-head"><h2>VOICE LAB</h2><span class="chip speech-dna-chip">WAVE DNA</span></div>
        <div class="speech-writing">
          <div class="speech-composer">
            <label class="speech-field">Phrase name<input data-speech-field="name" maxlength="48" value="${esc(r.name)}" aria-label="Speech phrase name"></label>
            <label class="speech-field" for="speech-text">Words to start from<textarea id="speech-text" maxlength="480" rows="3" spellcheck="true" placeholder="Hello, tiny universe." aria-describedby="speech-text-help">${esc(draftText)}</textarea></label>
            <div class="speech-build-row"><button class="primary" data-speech-action="build" ${disabled}>${hasSounds ? 'Rebuild speech' : 'Build speech'} <span aria-hidden="true">→</span></button><span id="speech-text-state">${state.textDirty ? 'Build to apply the changed words.' : hasSounds ? 'Rebuild replaces sound edits. Undo brings them back.' : 'Short phrases · up to 30 seconds'}</span></div>
            <p class="speech-help" id="speech-text-help">English words become separate speech sounds. For an unusual word, enter codes such as <b>[M UW N]</b>. Edit the sounds below after building.</p>
          </div>
          <div class="speech-voice-settings">
            <label class="speech-field">Voice<select data-speech-field="voice" aria-label="Speech voice">${options(C.Vocal.catalog().map(v => [v.id, v.name]), r.voice)}</select></label>
            <div class="speech-pair">${numberField('pitch', 'Base pitch (MIDI)', r.pitch, 36, 84, 1)}${numberField('speed', 'Speed (×)', r.speed, .5, 2, .05)}</div>
            <div class="speech-pitch-caption">${C.Song.noteName(r.pitch)} · ${Math.round(440 * 2 ** ((r.pitch - 69) / 12))} Hz</div>
            ${slider('color', 'Voice color', r.color, -12, 12, ' st')}${slider('breath', 'Breath', Math.round(r.breath * 100), 0, 100, '%')}
            <p class="speech-source-note">${r.voice === 'vocal-recorded' ? 'Your recorded kit, with synthetic sounds filling its gaps. Breath and color shape the synthetic sounds.' : 'Synthetic speech · works offline. The waveform below is the sound that plays and exports.'}</p>
          </div>
        </div>
        <div class="speech-wave-section">
          <div class="speech-section-heading"><div><span class="caption">SHAPE THE PHRASE</span><h3>${hasSounds ? 'Every sound is yours to edit.' : 'A little text becomes a wave.'}</h3></div><span id="speech-duration" class="speech-time">${duration.toFixed(2)} s · ${r.segments.length} sounds</span></div>
          <div class="speech-wave-wrap ${hasSounds ? '' : 'empty'}"><canvas id="speech-wave" tabindex="${hasSounds ? '0' : '-1'}" role="img" aria-label="Rendered speech waveform. Click to select a sound, or use the left and right arrow keys." aria-describedby="speech-wave-help"></canvas><span id="speech-render-state">${hasSounds ? 'Preparing waveform…' : 'Build speech to see and shape its waveform.'}</span></div>
          <div class="speech-time-ruler" aria-hidden="true"><span>0 s</span><span>${(duration / 2).toFixed(2)} s</span><span>${duration.toFixed(2)} s</span></div>
          <p class="speech-help" id="speech-wave-help">Click the wave or choose a sound tile. Length, pitch, level, and voice color change the rendered sound.</p>
          <div class="speech-sounds" role="group" aria-label="Editable speech sounds">${timing.map((s, i) => `<button data-speech-action="select" data-speech-id="${esc(s.id)}" class="speech-sound ${s.phone === 'SIL' ? 'pause' : ''} ${state.selected === s.id ? 'selected' : ''}" aria-pressed="${state.selected === s.id}" aria-label="Sound ${i + 1}, ${esc(s.phone === 'SIL' ? 'pause' : s.phone)}, ${esc(s.word || 'gap')}, ${s.duration.toFixed(3)} seconds"><strong>${s.phone === 'SIL' ? '·' : esc(s.phone)}</strong><small>${esc(s.phone === 'SIL' ? 'pause' : s.word)}</small></button>`).join('')}</div>
          ${sound ? `<div class="speech-sound-editor">
            <div class="speech-sound-title"><span class="speech-phone">${esc(phone?.ipa || '·')}</span><div><b>${sound.phone === 'SIL' ? 'Pause' : esc(sound.phone)} <span>· ${soundIndex + 1} / ${r.segments.length}</span></b><p>${sound.phone === 'SIL' ? 'Give the phrase a little breathing room.' : `From “${esc(sound.word || sound.phone)}” · as in ${esc(phone?.word || sound.phone)}`}</p></div></div>
            <div class="speech-segment-fields"><label class="speech-field">Speech sound<select data-speech-segment="phone" aria-label="Selected speech sound">${options(soundOptions, sound.phone)}</select></label>${numberField('duration', 'Length (s)', sound.duration, .025, 2, .005, true)}${numberField('pitch', 'Pitch (st)', sound.pitch, -24, 24, 1, true)}${numberField('level', 'Level (%)', Math.round(sound.level * 100), 0, 100, 1, true)}${numberField('color', 'Color (st)', sound.color, -12, 12, 1, true)}</div>
            <div class="speech-edit-actions"><button data-speech-action="move" data-speech-delta="-1" aria-label="Move selected sound earlier" ${soundIndex > 0 ? '' : 'disabled'}>← Earlier</button><button data-speech-action="move" data-speech-delta="1" aria-label="Move selected sound later" ${soundIndex < r.segments.length - 1 ? '' : 'disabled'}>Later →</button><button data-speech-action="duplicate">Duplicate sound</button><button data-speech-action="pause">＋ Pause</button><button class="quiet" data-speech-action="delete">Remove sound</button></div>
          </div>` : ''}
          <div class="speech-listen-row"><button class="primary" data-speech-action="hear" ${!hasSounds || state.busy ? 'disabled' : ''}>▶ Hear phrase</button><button data-speech-action="stop" aria-label="Stop speech playback">■ Stop</button><span class="speech-listen-divider"></span><button class="secondary" data-speech-action="add" ${!hasSounds || state.busy ? 'disabled' : ''}>Add to song →</button>${state.clipId ? `<button data-speech-action="update" ${!hasSounds || state.busy ? 'disabled' : ''}>Update clip</button>` : ''}</div>
          ${state.clipId ? '<p class="speech-help speech-clip-note">This draft came from a song clip. Update clip changes that placement; Add to song makes a separate copy.</p>' : ''}
          <p id="speech-status" class="speech-status" role="status" aria-live="polite">${esc(state.notice)}</p>
        </div>
        <div class="speech-keep-row">
          <div><h3>Keep its Wave DNA.</h3><p>Save the words, sound order, timing, and voice controls for another edit. A WAV keeps the rendered audio.</p><div class="speech-file-actions"><button data-speech-action="dna" ${disabled}>Save Wave DNA ↗</button><button data-speech-action="open" ${disabled}>Open Wave DNA</button><button data-speech-action="wav" ${!hasSounds || state.busy ? 'disabled' : ''}>Save speech WAV ↗</button></div>${r.voice === 'vocal-recorded' ? '<p class="speech-help">The Wave DNA download includes the recorded sounds used by this phrase.</p>' : ''}</div>
          <div class="speech-cycle"><span class="caption">FROM VOICE TO INSTRUMENT</span><h3>Find a wave inside a vowel.</h3><p>Choose a vowel sound, then send its repeating shape to the 32-dot editor. Your full phrase stays in Voice Lab.</p><div class="speech-file-actions"><button data-speech-action="cycle" data-speech-side="a" ${!canCycle || state.busy ? 'disabled' : ''}>Vowel → wave A</button><button data-speech-action="cycle" data-speech-side="b" ${!canCycle || state.busy ? 'disabled' : ''}>Vowel → wave B</button></div></div>
        </div>
      </section>`;
    }

    function draw(samples, sampleRate) {
      const canvas = $('speech-wave');
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect(), ratio = Math.min(root.devicePixelRatio || 1, 2);
      const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const ctx = canvas.getContext('2d');
      ctx.scale(ratio, ratio);
      ctx.clearRect(0, 0, width, height);
      const timing = C.Speech.timeline(recipe()), duration = samples?.length / sampleRate || (timing.at(-1)?.end || 0) + .10;
      const current = timing.find(s => s.id === state.selected);
      if (current) {
        ctx.fillStyle = '#b8f58b15';
        ctx.fillRect(current.start / duration * width, 0, (current.end - current.start) / duration * width, height);
      }
      ctx.strokeStyle = '#34443e';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, height / 2); ctx.lineTo(width, height / 2); ctx.stroke();
      ctx.setLineDash([2, 5]);
      for (const s of timing) {
        ctx.strokeStyle = s.id === state.selected ? '#b8f58b90' : '#394b4b66';
        const x = s.start / duration * width;
        ctx.beginPath(); ctx.moveTo(x, 5); ctx.lineTo(x, height - 5); ctx.stroke();
      }
      ctx.setLineDash([]);
      if (!samples?.length) return;
      ctx.strokeStyle = '#b8f58b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < Math.ceil(width); x++) {
        const from = Math.floor(x * samples.length / width), to = Math.min(samples.length, Math.max(from + 1, Math.floor((x + 1) * samples.length / width)));
        let low = 0, high = 0;
        for (let i = from; i < to; i++) { low = Math.min(low, samples[i]); high = Math.max(high, samples[i]); }
        ctx.moveTo(x + .5, height / 2 - high * height * .46);
        ctx.lineTo(x + .5, height / 2 - low * height * .46);
      }
      ctx.stroke();
      if (current) {
        ctx.strokeStyle = '#d6f7b6';
        ctx.lineWidth = 2;
        ctx.strokeRect(current.start / duration * width + 1, 1, Math.max(1, (current.end - current.start) / duration * width - 2), height - 2);
      }
    }

    function paint() {
      if (!$('speech-wave')) return;
      if (!recipe().segments.length) { draw(null, 22050); return; }
      const currentKey = key();
      if (renderedKey === currentKey && rendered) {
        draw(rendered.samples || rendered.left, rendered.rate);
        if ($('speech-render-state')) $('speech-render-state').textContent = '';
        return;
      }
      draw(null, 22050);
      if (pendingKey === currentKey) return;
      const own = ++visualTicket, snapshot = structuredClone(project());
      pendingKey = currentKey;
      if ($('speech-render-state')) $('speech-render-state').textContent = 'Rendering waveform…';
      audio.render(snapshot, 'speech', { rate: 22050 }).then(result => {
        if (own !== visualTicket || key() !== currentKey) return;
        pendingKey = '';
        renderedKey = currentKey;
        rendered = result;
        draw(result.samples || result.left, result.rate);
        if ($('speech-render-state')) $('speech-render-state').textContent = '';
      }).catch(error => {
        if (own !== visualTicket || key() !== currentKey) return;
        pendingKey = '';
        if ($('speech-render-state')) $('speech-render-state').textContent = 'Waveform could not render.';
        message(error.message);
      });
    }

    async function renderedAction(notice, task) {
      const own = ++actionTicket, snapshot = structuredClone(project()), currentKey = key(snapshot);
      state.busy = true;
      message(notice);
      api.render();
      const current = () => own === actionTicket && currentKey === key();
      try { await task(snapshot, current); }
      catch (error) { if (current()) { message(error.message); api.notify(error.message, true); } }
      finally { if (own === actionTicket) { state.busy = false; api.render(); } }
    }

    function filename(name) {
      return (String(name || 'Voice-Lab').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'Voice-Lab');
    }

    const actions = {
      build,
      select(button) { state.selected = button.dataset.speechId; api.render(); },
      move(button) {
        const delta = Number(button.dataset.speechDelta);
        editSound((next, index) => {
          C.assert(index + delta >= 0 && index + delta < next.segments.length, 'This sound is already at that end of the phrase.');
          const [sound] = next.segments.splice(index, 1);
          next.segments.splice(index + delta, 0, sound);
        }, 'Sound moved. Its pitch and expression moved with it.');
      },
      duplicate() {
        let inserted;
        if (editSound((next, index) => {
          inserted = { ...next.segments[index], id: C.id('speech') };
          next.segments.splice(index + 1, 0, inserted);
        }, 'Sound duplicated. Each copy can be edited independently.')) { state.selected = inserted.id; api.render(); }
      },
      pause() {
        let inserted;
        if (editSound((next, index) => {
          inserted = { id: C.id('speech'), word: '', phone: 'SIL', duration: .12, pitch: 0, level: 0, color: 0 };
          next.segments.splice(index + 1, 0, inserted);
        }, 'A pause is ready to lengthen or shorten.')) { state.selected = inserted.id; api.render(); }
      },
      delete() {
        editSound((next, index) => { next.segments.splice(index, 1); state.selected = next.segments[Math.min(index, next.segments.length - 1)]?.id || null; }, 'Sound removed. Undo restores it.');
      },
      async hear() {
        api.prepare();
        audio.setLoop(false);
        api.render();
        await audio.play(project(), 'speech');
      },
      stop() { cancel(); audio.stop(); message('Speech stopped. Your editable phrase is here.'); api.render(); },
      async add() { await api.addSpeech(); },
      async update() { C.assert(state.clipId, 'Open a speech clip from Arrange first.'); await api.updateSpeech(state.clipId); },
      dna() { api.download(JSON.stringify(C.Speech.pack(recipe(), project().voiceBank), null, 2), 'application/json', filename(recipe().name) + '.wave-dna.json'); },
      open() { api.chooseFile('wave-dna'); },
      wav() {
        return renderedAction('Rendering the speech WAV…', async (snapshot, current) => {
          const result = await audio.render(snapshot, 'speech', { rate: 44100 });
          if (!current()) return;
          api.download(C.IO.encodeWav(result.samples || result.left, result.rate), 'audio/wav', filename(snapshot.voiceLab.name) + '.wav');
          message('Speech WAV ready. Save Wave DNA or your project to keep editing its sounds.');
        });
      },
      cycle(button) {
        const sound = selected(), side = button.dataset.speechSide;
        C.assert(C.Voice.phones.find(p => p.id === sound?.phone)?.vowel, 'Choose a vowel sound first.');
        return renderedAction('Finding this vowel’s repeating shape…', async (snapshot, current) => {
          // Hold the chosen vowel long enough for Capture’s pitch analyser.
          // Its pitch, voice and expression remain the same as in the phrase.
          snapshot.voiceLab.segments = [{ ...sound, duration: Math.min(2, Math.max(sound.duration, .4 * snapshot.voiceLab.speed)) }];
          const result = await audio.render(snapshot, 'speech', { rate: 22050 });
          if (!current()) return;
          const analysis = await audio.analyseTake(result.samples || result.left, result.rate);
          if (!current()) return;
          C.assert(analysis.cycle, 'No steady repeating shape was found. Try another vowel or bring its pitch closer to C3.');
          const patch = C.Capture.patch(C, project().patch, analysis, side);
          if (api.commit(() => { project().patch = patch; }, 'Vowel shape added to wave ' + side.toUpperCase() + '. Your editable speech is still in Voice Lab.')) {
            ui.soundMode = 'wave';
            ui.shaper.side = side;
            cancel();
            api.render();
          }
        });
      }
    };

    document.addEventListener('click', event => {
      const button = event.target.closest?.('[data-speech-action]');
      if (button && !button.disabled) {
        Promise.resolve().then(() => actions[button.dataset.speechAction]?.(button)).catch(error => api.notify(error.message, true));
        return;
      }
      if (event.target.id !== 'speech-wave') return;
      const timing = C.Speech.timeline(recipe());
      if (!timing.length) return;
      const rect = event.target.getBoundingClientRect();
      const duration = renderedKey === key() && rendered ? rendered.duration : timing.at(-1).end + .10;
      const time = C.clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1) * duration;
      state.selected = (timing.find(s => time >= s.start && time < s.end) || timing.at(-1)).id;
      api.render();
      $('speech-wave')?.focus({ preventScroll: true });
    });

    document.addEventListener('keydown', event => {
      if (event.target.id !== 'speech-wave' || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const list = recipe().segments;
      if (!list.length) return;
      event.preventDefault();
      const index = Math.max(0, list.findIndex(s => s.id === state.selected));
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : C.clamp(index + (event.key === 'ArrowRight' ? 1 : -1), 0, list.length - 1);
      state.selected = list[next].id;
      api.render();
      $('speech-wave')?.focus({ preventScroll: true });
    });

    document.addEventListener('input', event => {
      const el = event.target;
      if (el.id === 'speech-text') {
        draftText = el.value;
        state.textDirty = true;
        if ($('speech-text-state')) $('speech-text-state').textContent = 'Build to apply the changed words.';
        try { keepText(el); } catch (error) { api.notify(error.message, true); }
      }
      if (el.dataset?.speechSuffix !== undefined) {
        const output = el.closest('label')?.querySelector('output');
        if (output) output.textContent = el.value + el.dataset.speechSuffix;
      }
    });

    document.addEventListener('change', event => {
      const el = event.target, field = el.dataset?.speechField, segmentField = el.dataset?.speechSegment;
      if (!field && !segmentField && el.id !== 'speech-text') return;
      try {
        if (el.id === 'speech-text') {
          keepText(el);
          textGroup = null;
          return;
        }
        if (field) {
          const value = ['name', 'voice'].includes(field) ? el.value : Number(el.value);
          C.assert(String(el.value).trim(), 'Enter a value for this voice setting.');
          mutate(next => { next[field] = field === 'breath' ? value / 100 : value; }, 'Voice controls updated. The waveform uses the same edits as playback.');
        } else {
          const value = segmentField === 'phone' ? el.value : Number(el.value);
          C.assert(String(el.value).trim(), 'Enter a value for this speech sound.');
          editSound((next, index) => { next.segments[index][segmentField] = segmentField === 'level' ? value / 100 : value; }, 'Speech sound updated. The rest of the phrase keeps its own settings.');
        }
      } catch (error) { api.render(); api.notify(error.message, true); }
    });

    document.addEventListener('focusout', event => {
      if (event.target.id === 'speech-text') textGroup = null;
    });

    root.addEventListener('pagehide', cancel);
    return { state, view, paint, accept, loadClip, cancel };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
