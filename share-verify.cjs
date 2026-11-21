'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('./core.js');
const Share = require('./studio-share.js');
const render = (project, scope, options) => C.render(project, scope, options.rate, options);

test('A public song copy retains the mix, score and active patch without carrying the rest of the session', () => {
  const project = C.starter();
  const active = C.savePatchTone(project, 'Kept patch', 'concert');
  const unused = C.savePatchTone(project, 'Unused and private', 'concert');
  project.song.tracks[0].instrument = active.id;
  project.compatibility = { telephone: { sourceText: 'Keep this source text private.' } };
  const before = C.serialize(project);
  const copy = Share.scopedCopy(C, project, 'song', 'For the gallery');
  assert.deepEqual(copy.compatibility, {});
  assert.deepEqual(copy.voiceBank.takes, {});
  assert.equal(copy.patterns.length, 0);
  assert.equal(copy.library.some(wave => wave.id === unused.id), false);
  assert.equal(copy.library.some(wave => wave.id === active.id), true);
  assert.equal(copy.song.name, 'For the gallery');
  const originalAudio = C.render(project, 'song', 8000, { loopTails: false });
  const sharedAudio = C.render(copy, 'song', 8000, { loopTails: false });
  assert.deepEqual(sharedAudio.left, originalAudio.left);
  assert.equal(C.serialize(project), before);
});

test('All four creation types produce a compatible short recording and open as editable scores', async () => {
  for (const scope of Object.keys(Share.scopes)) {
    const project = C.starter();
    const file = await Share.make(C, project, { scope, title: 'My idea', includeProject: true }, render);
    const buffer = Buffer.from(file.preview, 'base64');
    const preview = C.IO.decodeWav(Uint8Array.from(buffer).buffer);
    assert.equal(preview.rate, 16000);
    assert.equal(preview.channels, 1);
    assert.ok(preview.duration > 0 && preview.duration <= 12);
    assert.ok(C.S.peakOf(preview.samples) > .002);
    assert.equal(preview.samples[0], 0);
    assert.equal(preview.samples.at(-1), 0);
    const opened = C.open(JSON.parse(JSON.stringify(file.project)));
    assert.equal(opened.song.name, 'My idea');
    assert.ok(C.S.peakOf(C.render(opened, scope, 8000, { loopTails: false }).left) > .002);
  }
});

test('A recorded song can share a rendered preview while original audio stays in the private project', async () => {
  const project = C.blank();
  const rate = 8000;
  const samples = Float32Array.from({ length: rate }, (_, i) => Math.sin(i * 2 * Math.PI * 220 / rate) * .3);
  project.song.audio.push({ id: 'take', name: 'Private take', start: 5, rate, samples, volume: .8, pan: 0, pitch: 0, mute: false });
  await assert.rejects(Share.make(C, project, { scope: 'song', title: 'Voice edit', includeProject: true }, render), /recorded audio/);
  const file = await Share.make(C, project, { scope: 'song', title: 'Voice edit', includeProject: false }, render);
  assert.equal(Object.hasOwn(file, 'project'), false);
  assert.equal(JSON.stringify(file).includes('Private take'), false);
  const preview = C.IO.decodeWav(Uint8Array.from(Buffer.from(file.preview, 'base64')).buffer);
  assert.ok(C.S.peakOf(preview.samples.subarray(0, 2000)) > .04);
  assert.equal(project.song.audio[0].samples, samples);
  await assert.rejects(Share.make(C, C.blank(), { scope: 'song', title: 'Empty' }, render), /audible music/);
});
