'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Speech = require('./dsp/speech-dsp.js');
const Voice = require('./dsp/voice-dsp.js');
const Vocal = require('./dsp/vocal-dsp.js');
const Sample = require('./dsp/sampler-dsp.js');

function vowel(options = {}) {
  return Speech.validate({
    ...Speech.blank(), text: '[AA]', pitch: 57, breath: 0,
    segments: [{id: 'a', word: 'ah', phone: 'AA', duration: .6, pitch: 0, level: .8, color: 0}],
    ...options
  });
}

function amplitude(samples, frequency, rate, from = .06, to = .24) {
  let real = 0, imaginary = 0;
  for (let i = Math.round(from * rate); i < Math.round(to * rate); i++) {
    real += samples[i] * Math.cos(2 * Math.PI * frequency * i / rate);
    imaginary += samples[i] * Math.sin(2 * Math.PI * frequency * i / rate);
  }
  return Math.hypot(real, imaginary);
}

test('Text becomes deterministic editable phone segments without modifying options', () => {
  const text = '  Hello,\ntiny universe!  ';
  const options = {name: 'Little universe', pitch: 60, color: 2, breath: .2};
  const before = structuredClone(options);
  const recipe = Speech.fromText(text, options);
  assert.deepEqual(options, before);
  assert.equal(recipe.text, text);
  assert.equal(recipe.name, options.name);
  assert.equal(recipe.pitch, 60);
  assert.deepEqual(recipe.segments.filter(segment => segment.word === 'Hello').map(segment => segment.phone), ['HH', 'AH', 'L', 'OW']);
  assert.equal(recipe.segments.filter(segment => segment.phone === 'SIL').length, 2);
  assert.equal(new Set(recipe.segments.map(segment => segment.id)).size, recipe.segments.length);
  assert.deepEqual(Speech.fromText(text, options), recipe);
  assert.deepEqual(Speech.fromText('[M UW N]').segments.map(segment => segment.phone), ['M', 'UW', 'N']);
  assert.throws(() => Speech.fromText('hello zzqxxzzqxxzz'), /pronunciation/);
  assert.throws(() => Speech.fromText('hello 123'), /Spell numbers out/);
  assert.throws(() => Speech.fromText('hello [NOPE]'), /speech-sound codes/);
  assert.deepEqual(options, before);
});

test('Recipes keep exact editable values through independent JSON copies and portable files', () => {
  const recipe = Speech.fromText('dream blue');
  recipe.segments[1].duration = .31;
  recipe.segments[1].pitch = 4;
  recipe.segments[1].color = -3;
  const reopened = Speech.unpack(JSON.parse(JSON.stringify(Speech.pack(recipe))));
  assert.deepEqual(reopened.recipe, recipe);
  assert.deepEqual(Speech.unpack(recipe), {recipe});
  reopened.recipe.segments[1].pitch = -4;
  assert.equal(recipe.segments[1].pitch, 4);
  assert.deepEqual(Speech.validate(Speech.blank()), Speech.blank());
  assert.deepEqual(Speech.timeline(Speech.blank()), []);
  assert.throws(() => Speech.render(Speech.blank()), /Build a phrase/);
});

test('Timeline and rendered duration follow edits and speed without resampling pitch', () => {
  const recipe = vowel();
  assert.deepEqual(Speech.timeline(recipe).map(({start, end, index}) => ({start, end, index})), [{start: 0, end: .6, index: 0}]);
  const normal = Speech.render(recipe, {rate: 16000});
  const fast = Speech.render({...recipe, speed: 2}, {rate: 16000});
  assert.equal(normal.samples.length, 11200);
  assert.equal(fast.samples.length, 6400);
  assert.equal(fast.duration, .4);
  assert.ok(amplitude(fast.samples, 220, 16000) > amplitude(fast.samples, 200, 16000) * 8);
  const extended = structuredClone(recipe);
  extended.segments[0].duration = .8;
  assert.equal(Speech.render(extended, {rate: 8000}).samples.length, 7200);
});

test('Global and per-sound pitch, color and level change actual speech audio', () => {
  const recipe = vowel();
  const original = Speech.render(recipe, {rate: 16000});
  const raised = Speech.render({...recipe, pitch: 69}, {rate: 16000});
  assert.ok(amplitude(original.samples, 220, 16000) > amplitude(original.samples, 230, 16000) * 8);
  assert.ok(amplitude(raised.samples, 440, 16000) > amplitude(raised.samples, 220, 16000) * 8);
  const localPitch = structuredClone(recipe);
  localPitch.segments[0].pitch = 12;
  assert.deepEqual(Speech.render(localPitch, {rate: 16000}).samples, raised.samples);
  const colored = Speech.render({...recipe, color: 5}, {rate: 16000});
  assert.equal(colored.samples.length, original.samples.length);
  assert.notDeepEqual(colored.samples, original.samples);
  const localColor = structuredClone(recipe);
  localColor.segments[0].color = 5;
  assert.deepEqual(Speech.render(localColor, {rate: 16000}).samples, colored.samples);
  const quiet = structuredClone(recipe);
  quiet.segments[0].level = .4;
  const quieter = Speech.render(quiet, {rate: 16000});
  for (let i = 0; i < quieter.samples.length; i++) assert.ok(Math.abs(quieter.samples[i] - original.samples[i] * .5) < 1e-7);
  const muted = structuredClone(recipe);
  muted.segments[0].level = 0;
  assert.ok(Speech.render(muted, {rate: 8000}).samples.every(value => value === 0));
});

test('Speech is deterministic, bounded and silent during explicit pauses', () => {
  const recipe = Speech.fromText('[AA] [IY]', {pitch: 57, breath: 0});
  recipe.segments[0].duration = .3;
  recipe.segments[1].duration = .2;
  recipe.segments[2].duration = .3;
  const rendered = Speech.render(recipe, {rate: 8000});
  assert.deepEqual(Speech.render(recipe, {rate: 8000}), rendered);
  assert.ok(rendered.samples.every(Number.isFinite));
  assert.ok(rendered.samples.every(value => Math.abs(value) <= .950001));
  assert.equal(rendered.samples[0], 0);
  assert.equal(rendered.samples.at(-1), 0);
  assert.ok(rendered.samples.subarray(2400, 4000).every(value => value === 0));
  assert.ok(Math.abs(rendered.samples.reduce((sum, value) => sum + value, 0) / rendered.samples.length) < .002);
  assert.deepEqual(rendered.left, rendered.samples);
  assert.deepEqual(rendered.right, rendered.samples);
  assert.notEqual(rendered.left, rendered.samples);
  const silence = {...recipe, segments: [{id: 'pause', word: '', phone: 'SIL', duration: .2}]};
  assert.ok(Speech.render(silence, {rate: 8000}).samples.every(value => value === 0));
});

test('All phone codes render finite output at short lengths and sample-rate edges', () => {
  for (const phone of Voice.phones) {
    const recipe = vowel({segments: [{id: 'phone', word: phone.id, phone: phone.id, duration: .025, pitch: 0, level: .8, color: 0}], speed: 2});
    for (const rate of [8000, 48000]) {
      const audio = Speech.render(recipe, {rate});
      assert.equal(audio.samples.length, Math.round(.1125 * rate));
      assert.ok(audio.samples.every(Number.isFinite));
      assert.equal(audio.samples[0], 0);
      assert.equal(audio.samples.at(-1), 0);
    }
  }
});

test('Malformed recipes and resource limits reject before rendering', () => {
  const recipe = vowel();
  for (const patch of [{pitch: 55.5}, {pitch: 85}, {speed: 0}, {speed: Infinity}, {color: NaN}, {breath: 2}, {voice: 'missing'}, {text: 'a'.repeat(481)}]) {
    assert.throws(() => Speech.validate({...recipe, ...patch}));
  }
  for (const patch of [{phone: 'NOPE'}, {duration: .024}, {duration: 2.01}, {level: -1}, {color: Infinity}, {pitch: .5}, {id: '<script>'}, {word: 'x'.repeat(65)}]) {
    assert.throws(() => Speech.validate({...recipe, segments: [{...recipe.segments[0], ...patch}]}));
  }
  assert.throws(() => Speech.validate({...recipe, segments: [recipe.segments[0], recipe.segments[0]]}), /own valid ID/);
  assert.throws(() => Speech.validate({...recipe, segments: Array.from({length: 193}, (_, i) => ({...recipe.segments[0], id: 's' + i}))}), /192/);
  const long = {...recipe, segments: Array.from({length: 15}, (_, i) => ({...recipe.segments[0], id: 's' + i, duration: 2}))};
  assert.throws(() => Speech.validate(long), /30 seconds/);
  long.segments.forEach(segment => { segment.duration = 1.99; });
  assert.doesNotThrow(() => Speech.validate(long));
  assert.throws(() => Speech.validate({...long, speed: .5}), /30 seconds/);
  for (const rate of [7999, 192001, 44100.5, NaN]) assert.throws(() => Speech.render(recipe, {rate}));
  assert.throws(() => Speech.unpack({kind: 'dot-wave-dna-file', version: 2, recipe}));
});

test('Recorded voice files retain validated takes only when that voice is selected', () => {
  const bank = Voice.blank();
  const rate = 22050;
  const take = Float32Array.from({length: Math.round(rate * .4)}, (_, i) => Math.sin(2 * Math.PI * 220 * i / rate) * .5);
  bank.takes.AA = {root: 57, rate, frames: take.length, pcm: Sample.encode(take), pitchHz: 220};
  bank.takes.SH = {...bank.takes.AA};
  const recipe = vowel({voice: 'vocal-recorded'});
  const recording = Speech.render(recipe, {rate: 8000, bank});
  const fallback = Speech.render(recipe, {rate: 8000});
  assert.notDeepEqual(recording.samples, fallback.samples);
  assert.ok(recording.samples.every(Number.isFinite));
  const file = Speech.pack(recipe, bank);
  const reopened = Speech.unpack(JSON.parse(JSON.stringify(file)));
  assert.deepEqual(Object.keys(reopened.voiceBank.takes), ['AA']);
  assert.deepEqual(reopened.voiceBank.takes.AA, Voice.validate(bank).takes.AA);
  assert.deepEqual(Object.keys(bank.takes), ['AA', 'SH']);
  assert.deepEqual(Speech.render(reopened.recipe, {rate: 8000, bank: reopened.voiceBank}), recording);
  assert.equal(Speech.pack(vowel(), bank).voiceBank, undefined);
  assert.equal(Speech.pack(recipe, Voice.blank()).voiceBank, undefined);
  assert.equal(Speech.pack({...recipe, segments: [{id: 'p', word: 'pause', phone: 'SIL', duration: .1}]}, bank).voiceBank, undefined);
  assert.throws(() => Speech.unpack({...file, recipe: vowel()}), /recorded-voice/);
  assert.throws(() => Speech.pack(recipe, {...bank, language: 'bad'}));
});

test('The browser and worker module render resolved recipes without a dictionary lookup', () => {
  const context = vm.createContext({VoiceDSP: Voice, VocalDSP: {...Vocal, words() { throw Error('No dictionary in worker'); }}});
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'dsp/speech-dsp.js'), 'utf8'), context);
  const recipe = Speech.fromText('hello');
  const worker = context.SpeechDSP.render(recipe, {rate: 8000});
  const native = Speech.render(recipe, {rate: 8000});
  assert.deepEqual(Array.from(worker.samples), Array.from(native.samples));
});
