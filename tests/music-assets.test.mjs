import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {MUSIC_TRACKS} from '../public/soundtrack.js';

const reports=JSON.parse(readFileSync(new URL('../sources/music/original-loops/render-report.json',import.meta.url),'utf8'));

test('six shipped original loops match their measured delivery hashes and retain restrained, unclipped signals',()=>{
 assert.equal(reports.length,6);assert.equal(new Set(reports.map(report=>report.sha256)).size,6);let bytes=0;
 for(const [id,track] of Object.entries(MUSIC_TRACKS)){
  const report=reports.find(r=>r.id===id);assert.ok(report,id);const data=readFileSync(new URL('../public/'+track.url,import.meta.url));
  assert.equal(createHash('sha256').update(data).digest('hex'),report.sha256,id+' measured file');assert.equal(data.byteLength,report.mp3Bytes);bytes+=data.byteLength;
  assert.ok(report.durationSeconds>=30&&report.durationSeconds<=48);assert.equal(report.channels,2);assert.equal(report.sampleRate,22050);assert.equal(report.clippedSamples,0);assert.ok(report.truePeakDbTP<-2);assert.ok(report.loopBoundaryDelta<.02);
  const target=id.endsWith('boss')?-19:-20;assert.ok(Math.abs(report.integratedLUFS-target)<.2,id+' loudness');assert.equal(track.loopFade,0,'exact musical period is preserved');
 }
 assert.ok(bytes<4*1024*1024,'six short loops remain a bounded local download');
});

test('the six inspectable arrangements contain distinct melodies, rhythms and instrument choices over sixteen bars',()=>{
 const arrangements=[];
 for(const [id,track] of Object.entries(MUSIC_TRACKS)){
  const stem=track.url.split('/').at(-1).replace(/\.mp3$/,'');
  const score=JSON.parse(readFileSync(new URL('../sources/music/original-loops/'+stem+'-score.json',import.meta.url),'utf8'));
  const report=reports.find(r=>r.id===id);assert.equal(score.id,id);assert.equal(score.events.length,report.noteEvents);assert.equal(score.bpm,report.bpm);assert.equal(report.bars,16);assert.ok(Math.abs(report.durationSeconds-64*60/score.bpm)<1/score.bpm);
  assert.ok(score.events.every(event=>event.beat>=0&&event.beat<64&&event.duration>0&&event.duration<6&&event.gain>0&&event.gain<.2&&Math.abs(event.pan)<=1));
  assert.ok(score.events.some(event=>event.kind===score.lead));assert.ok(score.events.some(event=>event.kind==='bass'));
  arrangements.push(JSON.stringify([score.melody,score.rhythm,score.chords,score.lead]));
 }
 assert.equal(new Set(arrangements).size,6,'slots are distinct arrangements, not copies of the same loop');
});
