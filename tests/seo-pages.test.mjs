import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { build, readScaleCatalog, readLessons } from '../scripts/build-seo.mjs';
import math from '../js/scale-math.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'guitar-seo-test-'));
try {
  const read=name=>fs.readFileSync(path.join(root,name),'utf8');
  const scales=readScaleCatalog(read('scales.html'));
  const lessons=readLessons(read('beginner.html'));
  assert.equal(scales.length,23);
  assert.equal(lessons.length,14);
  for(const s of scales){
    const {tonic,semitones}=math.validateScale(s.notes,s.intervals);
    const pattern=math.fretboardPositions(s.notes,s.intervals,0,6);
    assert.ok(pattern.length, s.name+' pattern');
    for(const p of pattern){
      assert.equal((math.OPEN[p.string]+p.fret)%12,math.pitchClass(p.note),s.name+' note position');
      assert.equal((tonic+math.intervalSemitones(p.label))%12,math.pitchClass(p.note),s.name+' degree');
      assert.ok(p.fret>=0&&p.fret<=5);
    }
    const octave=math.octavePath(s.notes,s.intervals);
    assert.equal(octave.length,s.notes.length+1);
    assert.deepEqual(octave.map(p=>p.midi-octave[0].midi),[...semitones,12],s.name+' ascending octave');
    for(const p of octave){
      assert.equal(p.midi,math.OPEN[p.string]+p.fret);
      assert.equal(p.midi%12,math.pitchClass(p.note));
      assert.ok(p.fret>=0&&p.fret<=9);
    }
    assert.deepEqual(math.scaleMidi(s.notes,s.intervals).map((m,_,a)=>m-a[0]),[...semitones,12]);
  }
  const result=build({root,out:path.join(temp,'dist')});
  const dist=result.out;
  assert.equal(result.pages.length,67);
  assert.equal(result.chords,30);
  const sitemap=fs.readFileSync(path.join(dist,'sitemap.xml'),'utf8');
  const sitemapUrls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(sitemapUrls).size,sitemapUrls.length,'unique sitemap URLs');
  const originalUrls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  for(const original of originalUrls)assert.ok(sitemapUrls.includes(original),'base sitemap URL survives build: '+original);
  const titles=new Set(),descriptions=new Set(),canonicals=new Set();
  const outputFile=url=>{
    let pathname=new URL(url,'https://guitar.chord.cafe/').pathname;
    if(pathname==='/')return path.join(dist,'index.html');
    if(pathname.endsWith('/'))return path.join(dist,pathname.slice(1),'index.html');
    const exact=path.join(dist,pathname.slice(1));
    return fs.existsSync(exact)?exact:exact+'.html';
  };
  for(const url of result.pages){
    const file=outputFile(url),html=fs.readFileSync(file,'utf8');
    const title=html.match(/<title>([^<]+)<\/title>/)[1];
    const meta=html.match(/<meta name="description" content="([^"]+)"/)[1];
    const canonical=html.match(/rel="canonical" href="([^"]+)"/)[1];
    assert.ok(!titles.has(title),'unique title '+title);titles.add(title);
    assert.ok(!descriptions.has(meta),'unique description '+meta);descriptions.add(meta);
    assert.ok(!canonicals.has(canonical));canonicals.add(canonical);
    assert.equal(canonical,'https://guitar.chord.cafe'+url);
    assert.ok(sitemapUrls.includes(canonical));
    assert.equal((html.match(/<h1>/g)||[]).length,1,'one visible H1');
    assert.ok(html.includes('BreadcrumbList'));
    assert.ok(html.includes('detail-card'),'substantial static content');
    assert.ok(html.includes('/css/style.css?v=15'));
    assert.ok(html.includes('/js/nav.js?v=11'));
    for(const attr of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)){
      assert.ok(fs.existsSync(outputFile(attr[1])),url+' broken link '+attr[1]);
    }
  }
  // Every deployed page has a visible, crawlable companion footer link.
  const allHtml=[];
  function collect(dir){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const p=path.join(dir,entry.name);
      if(entry.isDirectory())collect(p);
      else if(entry.name.endsWith('.html'))allHtml.push(p);
    }
  }
  collect(dist);
  for(const file of allHtml){
    const html=fs.readFileSync(file,'utf8');
    const footer=html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/i)?.[0];
    assert.ok(footer,file+' footer missing');
    assert.equal((footer.match(/href="https:\/\/chord\.cafe\/"/g)||[]).length,1,file+' unique footer link');
    assert.ok(footer.includes('和弦间 Chord Cafe · 吉他曲谱'));
    assert.ok(html.includes('js/nav.js?v=11'));
  }
  assert.ok(allHtml.length>=75);
  assert.ok(fs.readFileSync(outputFile('/'),'utf8').includes('cafe-resource'));
  assert.ok(fs.readFileSync(outputFile('/songs'),'utf8').includes('去和弦间找谱'));
  const catalog=JSON.parse(read('data/chords.json')).chords;
  const names=new Set(catalog.map(c=>c.name));
  for(const song of JSON.parse(read('data/song-recommendations.json')))for(const name of song.chords){
    assert.ok(names.has(name),'recommendation chord not taught: '+name);
    const slug=name.toLowerCase().replace(/#/g,'-sharp');
    assert.ok(fs.existsSync(outputFile('/chord/'+slug+'/')),'missing detail for '+name);
  }
  for(const slug of ['f-sharp','f-sharpm','bm7','dmaj7','gsus4','c9']){
    const body=fs.readFileSync(outputFile('/chord/'+slug+'/'),'utf8');
    assert.ok(body.includes('data-detail-freqs'),slug+' audition absent');
    assert.ok(sitemapUrls.includes('https://guitar.chord.cafe/chord/'+slug+'/'));
  }
  const sampleChord=fs.readFileSync(outputFile('/chord/f/'),'utf8');
  assert.ok(sampleChord.includes('1 · 3 · 3 · 2 · 1 · 1'),'verified F chord shape');
  assert.ok(sampleChord.includes('<svg class="detail-chord-svg"'));
  const sampleScale=fs.readFileSync(outputFile('/scale/pentatonic-minor/'),'utf8');
  assert.ok(sampleScale.includes('标准调弦 · 0–5 品'));
  assert.ok(sampleScale.includes('一个八度的上行指法'));
  assert.ok(sampleScale.includes('A、C、D、E、G'));
  const day14=fs.readFileSync(outputFile('/lesson/day-14/'),'utf8');
  assert.ok(day14.includes('验收标准'));
  assert.ok(!day14.includes('/lesson/day-15/'));
  assert.ok(fs.existsSync(path.join(dist,'licenses','chord-detective-APACHE-2.0.txt')),'keep public attribution license');
  for(const forbidden of ['.git','scripts','tests','wrangler.jsonc','.env','README.md'])assert.ok(!fs.existsSync(path.join(dist,forbidden)),'deployment must not include '+forbidden);
  // Rebuild is repeatable without duplicate sitemap URLs.
  assert.deepEqual(build({root,out:dist}).pages,result.pages);
  console.log('SEO build: 67 unique, linked static pages; 23 mathematically validated scale diagrams.');
} finally {fs.rmSync(temp,{force:true,recursive:true});}
