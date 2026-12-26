#!/usr/bin/env python3
"""Reproducible portable HTML release; embeds the shipped, original assets.
Usage: python3 tools/build_offline.py --esbuild /path/to/esbuild --output release/index.html
Requires only Python and trusted esbuild at build time (not at play time)."""
import argparse, base64, json, mimetypes, pathlib, re, shutil, subprocess, tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--esbuild',required=True,type=pathlib.Path)
parser.add_argument('--output',required=True,type=pathlib.Path)
args=parser.parse_args()
src=ROOT/'public'
images=sorted((src/'assets').rglob('*.png'))
audio=sorted((src/'assets/music').glob('*.mp3'))
assert len(images)==13, 'expected reviewed art set'
assert len(audio)==6 and not {'mars.mp3','passacaglia.mp3'} & {p.name for p in audio}, 'only currently selected original music'
files=images+audio+[src/'hot-tips.txt']
assets={p.relative_to(src).as_posix():{'mime':mimetypes.guess_type(p.name)[0] or 'application/octet-stream','data':base64.b64encode(p.read_bytes()).decode('ascii')} for p in files}
prelude="""
(()=>{'use strict';
const assets=ASSET_PAYLOAD;
const objectUrls=new Map();
const bytes=(key)=>{const a=assets[key];if(!a)throw new Error('Missing packaged asset: '+key);return Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));};
globalThis.__BINDING_OFFLINE=Object.freeze({url(key){if(!objectUrls.has(key))objectUrls.set(key,URL.createObjectURL(new Blob([bytes(key)],{type:assets[key].mime})));return objectUrls.get(key);}});
globalThis.fetch=async function(input,options={}) {
 const key=(typeof input==='string'?input:input instanceof URL?input.pathname.split('/').pop():input?.url)||'';
 if(options.signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(!Object.hasOwn(assets,key))return new Response('Packaged resource not found',{status:404});
 const b=bytes(key);return new Response(b,{status:200,headers:{'Content-Type':assets[key].mime,'Content-Length':String(b.byteLength)}});
};
})();
""".replace('ASSET_PAYLOAD',json.dumps(assets,separators=(',',':')))
with tempfile.TemporaryDirectory(prefix='binding-offline-') as d:
 temp=pathlib.Path(d);work=temp/'public'
 shutil.copytree(src,work,ignore=shutil.ignore_patterns('assets'))
 p=work/'portrait-assets.js';s=p.read_text()
 s=re.sub(r"'(assets/(?:portraits/)?[^']+\.png)'",lambda m:'globalThis.__BINDING_OFFLINE.url('+json.dumps(m.group(1))+')',s);p.write_text(s)
 p=work/'story.js';s=p.read_text();assert 'src:`assets/story/${id}.png`' in s
 p.write_text(s.replace('src:`assets/story/${id}.png`','src:globalThis.__BINDING_OFFLINE.url(`assets/story/${id}.png`)'))
 p=work/'hot-tips.js';s=p.read_text();assert "new URL('./hot-tips.txt',import.meta.url)" in s
 p.write_text(s.replace("new URL('./hot-tips.txt',import.meta.url)","'hot-tips.txt'"))
 # Opt-in review fixtures remain in source only, not the consumer artifact.
 p=work/'game.js';s=p.read_text();start=s.index("if(new URLSearchParams(location.search).has('verify'))")
 assert s[start:].strip().endswith('));')
 p.write_text(s[:start])
 out=temp/'game.bundle.js'
 subprocess.run([str(args.esbuild.resolve()),str(work/'game.js'),'--bundle','--format=iife','--platform=browser','--target=chrome100,edge100,firefox100','--minify','--legal-comments=inline',f'--outfile={out}'],check=True)
 html=(src/'index.html').read_text()
 for css in ('style.css','story.css'):
  html=html.replace(f'<link rel="stylesheet" href="{css}">',f'<style>\n{(src/css).read_text()}\n</style>')
 html=html.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'; media-src data: blob:; font-src data:">')
 html=html.replace('GATE FIVE · LOCAL PLAYTEST','OFFLINE RELEASE · 0.5.0')
 # Inlined JS must not accidentally close its script element.
 js=prelude+'\n'+out.read_text()
 js=re.sub(r'</script',r'<\\/script',js,flags=re.I)
 html=html.replace('<script type="module" src="game.js"></script>', '<script>\n'+js+'\n</script>')
 assert '<script type="module"' not in html and 'src="game.js"' not in html
 args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(html)
 print(f'{args.output.name}: {args.output.stat().st_size} bytes; {len(images)} images and {len(audio)} current original music files embedded; no network assets.')
