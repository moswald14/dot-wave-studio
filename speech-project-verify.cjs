'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./core.js');
const Share = require('./studio-share.js');

function phrase(text = 'Hello moon') {
  const project = C.blank();
  project.voiceLab = C.Speech.fromText(text, {name: 'Moon message'});
  return project;
}

test('older Studio projects default to an empty Voice Lab without changing their music', () => {
  const project = C.blank();
  delete project.voiceLab;
  const opened = C.open(JSON.parse(C.serialize(project)));
  assert.deepEqual(opened.voiceLab, C.Speech.blank());
  assert.equal(opened.song.audio.length, 0);
  assert.equal(C.legacy(opened).version, 1);
});

test('speech edits and placed Wave DNA survive full project save/open', () => {
  const project = phrase();
  project.voiceLab.segments[1].duration = .3;
  project.voiceLab.segments[1].pitch = 5;
  project.voiceLab.segments[1].level = .4;
  project.voiceLab.segments[1].color = -2;
  const audio = C.render(project, 'speech', 8000);
  C.placeSpeech(project, project.voiceLab, audio, 3);
  const opened = C.open(JSON.parse(C.serialize(project)));
  assert.deepEqual(opened.voiceLab, project.voiceLab);
  assert.deepEqual(opened.song.audio[0].speech, project.voiceLab);
  assert.equal(opened.song.audio[0].start, 3);
  assert.deepEqual(C.render(opened, 'speech', 8000).samples, audio.samples);
  assert.equal(opened.song.audio[0].samples.length, audio.samples.length);
  assert.ok(C.S.peakOf(C.render(opened, 'song', 8000).left) > .001);
});

test('worker-style stereo payloads place the rendered left channel without a samples alias', () => {
  const project = phrase();
  const audio = C.render(project, 'speech', 8000);
  const workerResult = {left: audio.left, right: audio.right, rate: audio.rate, duration: audio.duration};
  C.placeSpeech(project, project.voiceLab, workerResult, 2);
  assert.deepEqual(project.song.audio[0].samples, audio.left);
  assert.notStrictEqual(project.song.audio[0].samples, audio.left);
  assert.equal(project.song.audio[0].start, 2);
});

test('placed speech copies keep independent recipes and audio', () => {
  const project = phrase();
  const audio = C.render(project, 'speech', 8000);
  const first = C.placeSpeech(project, project.voiceLab, audio, 0);
  const second = C.placeSpeech(project, project.voiceLab, audio, 4);
  project.voiceLab.segments[0].pitch = 12;
  const oldSecond = structuredClone(project.song.audio[1]);
  C.placeSpeech(project, project.voiceLab, C.render(project, 'speech', 8000), 0, first.id);
  assert.equal(project.song.audio[0].speech.segments[0].pitch, 12);
  assert.deepEqual(project.song.audio[1], oldSecond);
  assert.equal(project.song.audio[1].id, second.id);
  assert.notStrictEqual(project.song.audio[0].speech, project.voiceLab);
  assert.notStrictEqual(project.song.audio[0].samples, audio.samples);
});

test('replacing the eighth speech clip preserves its placement and mix', () => {
  const project = phrase('[AA]');
  const audio = C.render(project, 'speech', 8000);
  for (let i = 0; i < 8; i++) C.placeSpeech(project, project.voiceLab, audio, i);
  const original = project.song.audio[7];
  Object.assign(original, {pan: -.4, volume: .25, pitch: -5, fadeIn: .1, fadeOut: .2, mute: true});
  project.voiceLab.segments[0].duration = .8;
  C.placeSpeech(project, project.voiceLab, C.render(project, 'speech', 8000), 0, original.id);
  const updated = project.song.audio[7];
  assert.equal(project.song.audio.length, 8);
  for (const key of ['id', 'start', 'pan', 'volume', 'pitch', 'fadeIn', 'fadeOut', 'mute']) {
    assert.equal(updated[key], original[key], key);
  }
  assert.ok(updated.samples.length > original.samples.length);
});

test('over-budget speech placement leaves song, duration and loop untouched', () => {
  const project = phrase('[AA]');
  const audio = C.render(project, 'speech', 8000);
  for (let i = 0; i < 8; i++) C.placeSpeech(project, project.voiceLab, audio, 0);
  const song = project.song;
  const loop = {...song.loop};
  const bars = song.bars;
  assert.throws(() => C.placeSpeech(project, project.voiceLab, audio, 30), /audio clips/);
  assert.strictEqual(project.song, song);
  assert.equal(song.bars, bars);
  assert.deepEqual(song.loop, loop);
  project.song.audio = project.song.audio.slice(0, 2).map((clip,index) => ({...clip, samples: new Float32Array((index?120:360) * 8000)}));
  const full = project.song;
  assert.throws(() => C.placeSpeech(project, project.voiceLab, audio, 0), /480 seconds/);
  assert.strictEqual(project.song, full);
});

test('corrupt saved recipes fail project validation and Classic cannot silently discard edits', () => {
  const project = phrase();
  C.placeSpeech(project, project.voiceLab, C.render(project, 'speech', 8000), 0);
  const invalid = structuredClone(project);
  invalid.song.audio[0].speech.segments[0].phone = 'NOT_A_PHONE';
  assert.throws(() => C.validate(invalid));
  assert.throws(() => C.legacy(project), /Wave DNA/);
  const draft = C.blank();
  draft.voiceLab.text = 'An unsynthesized private thought';
  assert.throws(() => C.legacy(draft), /Wave DNA/);
});

test('public scoped editable copies exclude an unrelated private speech draft', () => {
  const project = phrase();
  project.voiceLab.text = 'PRIVATE_SPEECH_SENTINEL';
  for (const scope of ['song', 'melody', 'beat', 'sound']) {
    const shared = Share.scopedCopy(C, project, scope, 'Shared music');
    assert.ok(!C.serialize(shared).includes('PRIVATE_SPEECH_SENTINEL'));
    assert.deepEqual(shared.voiceLab, C.Speech.blank());
  }
  C.placeSpeech(project, project.voiceLab, C.render(project, 'speech', 8000), 0);
  assert.throws(() => Share.scopedCopy(C, project, 'song', 'Shared speech'), /rendered preview/);
});
