#!/usr/bin/env python3
"""Render six original provisional game loops. Python stdlib + FFmpeg, no downloads.

The note patterns and additive instruments below are authored for this project.
Nothing is sampled from the older piano/orchestral recordings or their sources.
Reverb and note releases wrap around an exact 16-bar period before MP3 encoding.
"""
from array import array
from functools import lru_cache
from pathlib import Path
import argparse
import hashlib
import json
import math
import random
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'sources/music/original-loops'
PUBLIC = ROOT / 'public/assets/music'
SR = 22050
TAU = math.tau

SCORES = [
 dict(id='cave', file='cave-driplight', title='Driplight', bpm=82, key='D minor', lead='bell', atmosphere='hollow bells, soft bowed harmonics, sparse low pulse',
      chords=[[50,53,57,64],[46,50,53,57],[43,46,50,57],[45,50,52,55]],
      melody=[[74,69,72],[65,69],[67,70,74],[69,64],[77,74,69],[72,65],[70,67,65],[64,69]], rhythm=[0,1.75,3]),
 dict(id='cave-boss', file='cave-understone', title='Understone', bpm=116, key='D minor', lead='glass', atmosphere='low toms, pulsing bass, answering glass motif',
      chords=[[50,53,57,60],[48,52,55,58],[46,50,53,57],[45,49,52,55]],
      melody=[[74,77,76,69],[72,67,70],[74,70,65,69],[73,69,64],[77,81,77,74],[79,76,72],[77,74,70],[73,76,69]], rhythm=[.5,1.25,2.5,3.25]),
 dict(id='desert', file='desert-dry-footsteps', title='Dry Footsteps', bpm=94, key='E phrygian', lead='wood', atmosphere='dry plucked wood, hand percussion, short bass notes',
      chords=[[52,55,59,62],[48,52,55,59],[50,53,57,60],[53,57,60,64]],
      melody=[[76,77,71],[79,76,72],[74,69,72,77],[76,71],[83,79,77],[76,72,71],[74,77,81],[77,76]], rhythm=[.25,1.5,2.75,3.5]),
 dict(id='desert-boss', file='desert-sun-chase', title='Sun Chase', bpm=122, key='A harmonic minor', lead='pluck', atmosphere='syncopated plucks, low drum answers, driving sand shuffle',
      chords=[[45,48,52,59],[41,45,48,52],[43,47,50,53],[40,44,47,50]],
      melody=[[81,76,80,81],[77,72,76],[79,74,71,74],[80,76,71],[84,81,80,76],[81,77,76],[83,79,74,71],[80,83,81]], rhythm=[0,.75,2,3.25]),
 dict(id='tucson', file='tucson-porchlight', title='Porchlight Neon', bpm=98, key='F major', lead='keys', atmosphere='warm electric keys, rounded bass, brushed neon rhythm',
      chords=[[53,57,60,64],[57,60,64,67],[50,53,57,60],[46,50,53,60]],
      melody=[[69,72,76],[76,72],[74,69,65],[67,70,72],[77,76,72],[79,76,72],[74,77,69],[70,67,65]], rhythm=[.5,1.75,3]),
 dict(id='tucson-boss', file='tucson-last-crossing', title='Last Crossing', bpm=126, key='D dorian', lead='neon', atmosphere='clipped synth chords, bright bass syncopation, steady drums',
      chords=[[50,53,57,64],[43,47,50,52],[53,57,60,64],[48,52,55,62]],
      melody=[[74,81,77,76],[79,74,71,76],[77,81,84],[79,76,74,72],[81,77,76,74],[83,79,76],[84,81,77,76],[79,76,72,74]], rhythm=[.25,1,2.25,3.5]),
]


@lru_cache(maxsize=2048)
def sound(kind, pitch, frames):
    """Cache original mono notes; event gain and panning are applied separately."""
    f = 440 * 2 ** ((pitch - 69) / 12)
    seconds = frames / SR
    out = array('f')
    rng = random.Random(round(pitch * 137) + frames + sum(map(ord, kind)))
    noise = previous = 0.0
    for i in range(frames):
        t = i / SR
        end = min(1.0, (seconds - t) / .07)
        phase = TAU * f * t
        if kind == 'pad':
            env = min(1, t / .32) * min(1, (seconds - t) / .6) * .48
            value = (math.sin(phase) + .18*math.sin(phase*2) + .07*math.sin(phase*3)) * env
        elif kind in ('bell', 'glass'):
            env = min(1, t/.007) * math.exp(-t/(.75 if kind == 'bell' else .34)) * end
            value = (math.sin(phase) + .28*math.sin(phase*2.004)*math.exp(-t*4) + .09*math.sin(phase*3.01)*math.exp(-t*7)) * env
        elif kind in ('wood', 'pluck'):
            env = min(1, t/.004) * math.exp(-t/(.23 if kind == 'wood' else .30)) * end
            value = (math.sin(phase) + .35*math.sin(phase*2)*math.exp(-t*6) + .16*math.sin(phase*3)*math.exp(-t*11)) * env
        elif kind in ('keys', 'neon'):
            env = min(1,t/.009) * math.exp(-t/(.54 if kind == 'keys' else .32)) * end
            value = (math.sin(phase + .7*math.sin(phase*2)*math.exp(-t*8)) + .14*math.sin(phase*3)) * env
        elif kind == 'bass':
            env = min(1,t/.014) * min(1,(seconds-t)/.13) * math.exp(-t*.9)
            value = (math.sin(phase) + .24*math.sin(phase*2)) * env
        elif kind in ('kick','tom'):
            decay = .045 if kind == 'kick' else .065
            base = 43 if kind == 'kick' else f
            phase = TAU*(base*t + base*1.35*decay*(1-math.exp(-t/decay)))
            value = math.sin(phase) * math.exp(-t/(.11 if kind == 'kick' else .15)) * min(1,t/.003) * end
        else:
            current = rng.uniform(-1,1)
            noise = noise*.72 + current*.28
            bright = current - previous
            previous = current
            env = math.exp(-t/(.035 if kind == 'hat' else .065))*min(1,t/.003)*end
            value = ((bright*.24 if kind == 'hat' else noise*.7) + .08*math.sin(phase))*env
        out.append(value)
    return out


def score_events(score):
    events=[]
    boss=score['id'].endswith('boss')
    world=score['id'].split('-')[0]
    def note(beat,kind,pitch,duration,gain,pan=0):
        events.append(dict(beat=beat,kind=kind,pitch=pitch,duration=duration,gain=gain,pan=pan))
    for bar in range(16):
        beat=bar*4
        chord=score['chords'][(bar//2)%4]
        if world=='cave' and not boss:
            for i,pitch in enumerate(chord):note(beat,'pad',pitch,4.6,.052,(i-1.5)*.28)
            note(beat,'bass',chord[0]-12,2.2,.13)
            if bar%2==0:note(beat+2.5,'tom',38,.45,.06,-.16)
        else:
            # Broken voicings leave space for shots and avoid a constant dense pad.
            chord_kind='wood' if world=='desert' else 'keys'
            for accent in ([0,2.5] if not boss else [0,1.5,3]):
                for i,pitch in enumerate(chord[1:]):note(beat+accent+i*.025,chord_kind,pitch+12,.85,.036 if not boss else .030,(i-1)*.25)
            bass_pattern=[(0,0),(2.5,7)] if not boss else [(0,0),(1.5,0),(2.5,7),(3.5,12)]
            for offset,interval in bass_pattern:note(beat+offset,'bass',chord[0]-12+interval,.62 if not boss else .38,.12)
        melody=score['melody'][bar%8]
        for j,pitch in enumerate(melody):
            # Second phrase answers the first with a changed final note/dynamic.
            if bar>=8 and j==len(melody)-1 and bar%4==0:pitch+=12
            note(beat+score['rhythm'][j],score['lead'],pitch,1.45 if world=='cave' else .90,.092 if not boss else .077,(-1 if bar%2 else 1)*.13)
        if world=='cave' and not boss:continue
        for offset in ([0,2] if not boss else [0,1.5,2,3.5]):note(beat+offset,'kick',33,.36,.14 if boss else .075)
        for offset in [1,3]:note(beat+offset,'brush' if world=='tucson' else 'tom',48 if offset==1 else 43,.25,.062 if boss else .040,.17)
        for j in range(8 if boss else 4):
            offset=j*(.5 if boss else 1)+(.06 if j%2 and world=='desert' else 0)
            note(beat+offset,'hat',90,.13,.023 if j%2 else .031,-.35 if j%2 else .35)
        if boss and bar%4==3:
            for j in range(3):note(beat+3+j*.25,'tom',48-j*3,.22,.038,(j-1)*.3)
    return events


def render(score):
    seconds=64*60/score['bpm']
    length=round(seconds*SR)
    channels=[array('f',[0])*length,array('f',[0])*length]
    events=score_events(score)
    for event in events:
        offset=round(event['beat']*60/score['bpm']*SR)
        note=sound(event['kind'],event['pitch'],round(event['duration']*SR))
        left=event['gain']*math.sqrt((1-event['pan'])/2)
        right=event['gain']*math.sqrt((1+event['pan'])/2)
        for i,value in enumerate(note):
            position=(offset+i)%length
            channels[0][position]+=value*left
            channels[1][position]+=value*right
    reflections=[(.137,.12),(.233,.07)] if score['id'].startswith('cave') else [(.083,.045)] if score['id'].startswith('desert') else [(.107,.08),(.179,.04)]
    dry=[array('f',channel) for channel in channels]
    for delay,gain in reflections:
        shift=round(delay*SR)
        for channel in range(2):
            for i in range(length):channels[channel][i]+=dry[1-channel][(i-shift)%length]*gain
    peak=max(max(abs(value) for value in channel) for channel in channels)
    rms=math.sqrt(sum(sum(value*value for value in channel) for channel in channels)/(length*2))
    scale=min(.13/rms,.66/peak)
    pcm=array('h')
    for i in range(length):
        for channel in channels:pcm.append(round(channel[i]*scale*32767))
    if sys.byteorder!='little':pcm.byteswap()
    master=SOURCE/(score['file']+'-master.wav')
    with wave.open(str(master),'wb') as out:
        out.setnchannels(2);out.setsampwidth(2);out.setframerate(SR);out.writeframes(pcm.tobytes())
    destination=PUBLIC/(score['file']+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(master),'-codec:a','libmp3lame','-b:a','128k','-metadata','title='+score['title'],'-metadata','artist=The Binding of Otto - original provisional score',str(destination)],check=True)
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(destination),'-f','f32le','-ac','2','-ar',str(SR),'-'])
    decoded=array('f');decoded.frombytes(raw)
    if sys.byteorder!='little':decoded.byteswap()
    if not all(math.isfinite(x) for x in decoded):raise ValueError('Non-finite decoded audio')
    analysis=subprocess.run(['ffmpeg','-hide_banner','-i',str(destination),'-af','loudnorm=I=-19:TP=-2:LRA=7:print_format=json','-f','null','-'],capture_output=True,text=True,check=True).stderr
    loudness=json.loads(analysis[analysis.rfind('{'):analysis.rfind('}')+1])
    # Fixed gain keeps dynamics and exact bar duration; no time-varying limiter.
    target=-19 if score['id'].endswith('boss') else -20
    adjustment=min(target-float(loudness['input_i']),-2-float(loudness['input_tp']))
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(master),'-af',f'volume={adjustment:.4f}dB','-codec:a','libmp3lame','-b:a','128k','-metadata','title='+score['title'],'-metadata','artist=The Binding of Otto - original provisional score',str(destination)],check=True)
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(destination),'-f','f32le','-ac','2','-ar',str(SR),'-'])
    decoded=array('f');decoded.frombytes(raw)
    if sys.byteorder!='little':decoded.byteswap()
    if not all(math.isfinite(x) for x in decoded):raise ValueError('Non-finite final audio')
    analysis=subprocess.run(['ffmpeg','-hide_banner','-i',str(destination),'-af','loudnorm=I=-19:TP=-2:LRA=7:print_format=json','-f','null','-'],capture_output=True,text=True,check=True).stderr
    loudness=json.loads(analysis[analysis.rfind('{'):analysis.rfind('}')+1])
    report=dict(id=score['id'],title=score['title'],key=score['key'],bpm=score['bpm'],bars=16,noteEvents=len(events),durationSeconds=length/SR,sampleRate=SR,channels=2,mp3Bytes=destination.stat().st_size,sha256=hashlib.sha256(destination.read_bytes()).hexdigest(),integratedLUFS=float(loudness['input_i']),truePeakDbTP=float(loudness['input_tp']),clippedSamples=sum(abs(x)>=1 for x in decoded),loopBoundaryDelta=max(abs(decoded[c]-decoded[-2+c]) for c in range(2)))
    (SOURCE/(score['file']+'-score.json')).write_text(json.dumps(dict(**score,events=events),indent=2)+'\n')
    print(json.dumps(report),flush=True)
    return report


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--track',choices=[s['id'] for s in SCORES],help='Rebuild only one loop')
    args=parser.parse_args()
    SOURCE.mkdir(parents=True,exist_ok=True);PUBLIC.mkdir(parents=True,exist_ok=True)
    reports=[render(score) for score in SCORES if not args.track or score['id']==args.track]
    path=SOURCE/'render-report.json'
    if args.track and path.exists():
        previous=json.loads(path.read_text())
        reports=[next((report for report in reports if report['id']==old['id']),old) for old in previous]
    path.write_text(json.dumps(reports,indent=2)+'\n')


if __name__=='__main__':main()
