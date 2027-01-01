import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import math from '../js/scale-math.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://guitar.chord.cafe';
const escape = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const strip = text => String(text).replace(/<[^>]+>/g,'').trim().replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&#x27;/g,"'");
const slug = name => name.toLowerCase().replace(/#/g,'-sharp').replace(/[^a-z0-9-]+/g,'-').replace(/^-|-$/g,'');
const chordUrl = name => '/chord/'+slug(name)+'/';
const scaleUrl = id => '/scale/'+id+'/';
const lessonUrl = day => '/lesson/day-'+day+'/';
const chordCategory = {major:['大三和弦','1 · 3 · 5'],minor:['小三和弦','1 · ♭3 · 5'],dom7:['属七和弦','1 · 3 · 5 · ♭7'],maj7:['大七和弦','1 · 3 · 5 · 7'],minor7:['小七和弦','1 · ♭3 · 5 · ♭7'],sus4:['挂四和弦','1 · 4 · 5'],dom9:['属九和弦','1 · 3 · 5 · ♭7 · 9']};
const fingers = ['','食指','中指','无名指','小指'];
const tunings = ['E','A','D','G','B','E'];

function link(url,label,cls='') { return '<a'+(cls?' class="'+cls+'"':'')+' href="'+escape(url)+'">'+escape(label)+'</a>'; }
function button(url,label) { return link(url,label,'detail-btn'); }
function chipList(values) { return '<div class="detail-chips">'+values.map(v=>'<span>'+escape(v)+'</span>').join('')+'</div>'; }
function articleSection(title,inner) { return '<section class="detail-card"><h2>'+escape(title)+'</h2>'+inner+'</section>'; }
function list(values) { return '<ol class="detail-list">'+values.map(v=>'<li>'+escape(v)+'</li>').join('')+'</ol>'; }
function panel(title,text,links=[]) {
  return '<section class="detail-next"><div><h2>'+escape(title)+'</h2><p>'+escape(text)+'</p></div><div class="detail-actions">'+links.map(([url,label])=>button(url,label)).join('')+'</div></section>';
}
function audioButton(freqs, stagger, duration, label) {
  // Inline JSON is only numbers emitted by trusted code; no user input enters it.
  return '<div class="detail-audio"><button type="button" class="detail-btn" data-detail-freqs="'+escape(JSON.stringify(freqs))+'" data-stagger="'+stagger+'" data-duration="'+duration+'">▶ '+escape(label)+'</button><span role="status" aria-live="polite" class="detail-audio-status">试听为合成参考音，不是录制的歌曲。</span></div>';
}

function layout({title,description,url,category,heading,lead,eyebrow,heroBody='',sections,related,hasAudio=false}) {
  const crumbs = [
    {'@type':'ListItem',position:1,name:'拾音吉他课',item:SITE+'/'},
    {'@type':'ListItem',position:2,name:category.label,item:SITE+category.url},
    {'@type':'ListItem',position:3,name:heading,item:SITE+url}
  ];
  const schema = JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:crumbs}).replace(/</g,'\\u003c');
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${escape(title)}｜拾音吉他课</title><meta name="description" content="${escape(description)}">
<link rel="canonical" href="${SITE+url}">
<meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}｜拾音吉他课"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${SITE+url}"><meta property="og:site_name" content="拾音吉他课">
<link rel="stylesheet" href="/css/style.css?v=14"><link rel="stylesheet" href="/css/seo-detail.css?v=1">
<script type="application/ld+json">${schema}</script>
</head><body class="detail-body">
<a class="detail-skip" href="#detail-main">跳至正文</a>
<main class="detail-main" id="detail-main">
<nav class="detail-crumb" aria-label="面包屑">${link('/','首页')}<span aria-hidden="true">/</span>${link(category.url,category.label)}<span aria-hidden="true">/</span><span aria-current="page">${escape(heading)}</span></nav>
<header class="detail-hero"><p class="detail-eyebrow">${escape(eyebrow)}</p><h1>${escape(heading)}</h1><p class="detail-lead">${escape(lead)}</p>${heroBody}</header>
${sections.join('\n')}
<section class="detail-card detail-related"><h2>接着学习</h2><div class="detail-actions">${related.map(([url,label])=>button(url,label)).join('')}</div></section>
</main><footer class="detail-footer"><strong>拾音吉他课</strong><span>一步一步，弹出你的第一首歌。</span>${link('https://chord.cafe','返回和弦间')}</footer>
<script src="/js/nav.js?v=10" defer></script>
${hasAudio?'<script src="/js/guitar-audio.js?v=2" defer></script><script src="/js/seo-detail.js?v=1" defer></script>':''}
</body></html>`;
}

function chordSvg(chord) {
  const x=i=>20+30*i, y=f=>36+(f-1)*28+14;
  const lines=Array.from({length:6},(_,i)=>`<line x1="${x(i)}" x2="${x(i)}" y1="36" y2="176" stroke="#8f8677" stroke-width="1.2"/>`).join('');
  const fretLines=Array.from({length:6},(_,i)=>`<line x1="20" x2="170" y1="${36+i*28}" y2="${36+i*28}" stroke="#81796b" stroke-width="${i===0?4:1.2}"/>`).join('');
  const notes=chord.frets.map((f,i)=>{
    if(f<1)return `<text x="${x(i)}" y="26" text-anchor="middle" fill="#514a40" font-weight="700" font-size="17">${f<0?'×':'○'}</text>`;
    const root=math.pitchClass(chord.notes[0])===((math.OPEN[i]+f)%12);
    return `<circle cx="${x(i)}" cy="${y(f)}" r="11" fill="${root?'#c04e2c':'#304d3d'}"/><text x="${x(i)}" y="${y(f)+4.5}" text-anchor="middle" font-size="12" fill="#fff" font-weight="700">${chord.fingers[i]||''}</text>`;
  }).join('');
  const nums=Array.from({length:5},(_,i)=>`<text x="8" y="${y(i+1)+4}" text-anchor="middle" font-size="11" fill="#776d61">${i+1}</text>`).join('');
  const names=tunings.map((n,i)=>`<text x="${x(i)}" y="197" text-anchor="middle" font-size="10" fill="#685e51">${6-i}弦</text><text x="${x(i)}" y="210" text-anchor="middle" font-size="11" fill="#685e51">${n}</text>`).join('');
  return `<svg class="detail-chord-svg" viewBox="0 0 190 220" role="img" aria-label="${escape(chord.name+' 和弦，6弦至1弦：'+chord.frets.map(f=>f<0?'不弹':f+'品').join('，'))}"><title>${escape(chord.name)} 和弦指法图</title>${lines}${fretLines}${nums}${notes}${names}</svg>`;
}

function chordPage(chord,chords) {
  const [quality,formula]=chordCategory[chord.category]||['和弦',''];
  const positions=chord.frets.map(f=>f<0?'×':f).join(' · ');
  const noteByPc=new Map(chord.notes.map(n=>[math.pitchClass(n),n]));
  const sounding=chord.frets.map((f,i)=>f<0?'—':noteByPc.get((math.OPEN[i]+f)%12));
  if(sounding.some(v=>!v)) throw new Error('Chord voicing contains an unexpected note: '+chord.name);
  const missing=chord.notes.filter(n=>!sounding.includes(n));
  const notesTable='<table class="detail-table"><thead><tr><th scope="col">琴弦</th><th scope="col">品位</th><th scope="col">手指</th><th scope="col">实际音</th></tr></thead><tbody>'+chord.frets.map((f,i)=>`<tr><th scope="row">${6-i}弦 ${tunings[i]}</th><td>${f<0?'不弹':f===0?'空弦':f+'品'}</td><td>${f>0?escape(fingers[chord.fingers[i]]||'按弦'):'—'}</td><td>${escape(sounding[i])}</td></tr>`).join('')+'</tbody></table>';
  const freq=chord.frets.map((f,i)=>f<0?null:440*2**((math.OPEN[i]+f-69)/12)).filter(Boolean);
  const muted=chord.frets.map((f,i)=>f<0?6-i:null).filter(Boolean);
  const fretted=chord.frets.map((f,i)=>f>0?(6-i)+'弦'+f+'品（'+fingers[chord.fingers[i]]+'）':null).filter(Boolean);
  const relatedNames=[...new Set(chord.commonProgressions.flatMap(p=>p.split('-')))].filter(n=>n!==chord.name&&chords.some(c=>c.name===n)).slice(0,4);
  const progressionLinks=chord.commonProgressions.map(p=>'<p class="detail-progression">'+p.split('-').map(n=>chords.some(c=>c.name===n)?link(chordUrl(n),n):'<span>'+escape(n)+'</span>').join('<span aria-hidden="true">→</span>')+'</p>').join('');
  return layout({
    title:chord.name+' 和弦怎么按｜吉他'+quality+'指法、组成音',
    description:chord.name+' 吉他和弦指法（6弦至1弦：'+positions+'），'+quality+'，组成音 '+chord.notes.join('、')+'。附可直接查看的指法图、参考音、逐弦练习与转换建议。',
    url:chordUrl(chord.name),category:{label:'和弦库',url:'/chords'},heading:chord.name+' 吉他和弦',
    eyebrow:quality+' · 难度 '+chord.difficulty+'/5',lead:chord.fullName+' · 组成音 '+chord.notes.join('、'),
    heroBody:`<div class="detail-split"><div class="detail-diagram">${chordSvg(chord)}<p>× = 不弹 · ○ = 空弦 · 橙红色为根音</p></div><div><h2>先摆好手指</h2>${chipList(chord.notes)}<p class="detail-fingering">${escape(positions)}</p><p>6 弦（最粗）→ 1 弦（最细）</p><p>按弦位置：${escape(fretted.join('、'))}。<strong>${muted.length?'请避开 '+muted.join('、')+' 弦。':'六根弦都可以弹。'}</strong></p>${audioButton(freq,.045,1.2,'试听 '+chord.name+' 和弦')}</div></div>`,
    sections:[
      articleSection('按弦位置对照', notesTable+'<p class="detail-note">手指编号：1 食指、2 中指、3 无名指、4 小指。</p>'),
      articleSection('和弦组成与音级','<p><strong>'+escape(quality)+'</strong>：'+escape(formula)+'。理论组成音：'+escape(chord.notes.join('、'))+'。'+(missing.length?' 当前按法省略 '+escape(missing.join('、'))+'，仍可保持核心和弦色彩。':'')+'</p><p>'+escape(chord.tips)+'</p>'),
      articleSection('练习这个和弦',list(['先轻轻放置手指；靠近品丝但不要按在品丝上。不要用蛮力。','从允许弹响的最低音弦开始，逐根拨弦检查清晰度。'+(muted.length?'暂时避开不弹的低音弦。':''),'打开 60 BPM 节拍器，每拍轻扫一次；稳定后尝试每四拍换到另一个和弦。'])+'<div class="detail-actions">'+button('/tuner','先调音')+button('/practice-tools','打开节拍器')+button('/trainer','打开和弦训练')+'</div>'),
      articleSection('常见和弦进行','<p>下列是通用和弦连接练习，不对应某首歌曲。每个和弦弹四拍即可。</p>'+progressionLinks)
    ],
    related:[...relatedNames.map(n=>[chordUrl(n),n+' 和弦']),['/chords','查看全部和弦'],['/beginner','14 天入门课'],['https://chord.cafe/','和弦间 · 查找曲谱 ↗']], hasAudio:true
  });
}

export function readScaleCatalog(html) {
  const body=html.match(/var\s+scalesData\s*=\s*\[([\s\S]*?)\n\s*\];/);
  if(!body) throw new Error('Could not find the scale catalog');
  const field=(obj,key)=>obj.match(new RegExp('(?:^|[\\s,{])'+key+"\\s*:\\s*'([^']+)'"))?.[1];
  const arr=(obj,key)=>{
    const result=obj.match(new RegExp('(?:^|[\\s,{])'+key+'\\s*:\\s*\\[([^\\]]*)\\]'));
    if(!result)throw new Error('Missing scale list: '+key);
    return [...result[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  };
  const catalog=[...body[1].matchAll(/\{([^{}]+)\}/g)].map(m=>{
    const obj=m[1];
    const s={id:field(obj,'id'),name:field(obj,'name'),enName:field(obj,'enName'),type:field(obj,'type'),typeName:field(obj,'typeName'),notes:arr(obj,'notes'),intervals:arr(obj,'intervals')};
    if(!s.id||!s.name||!s.enName||!s.typeName||!/^[a-z0-9-]+$/.test(s.id))throw new Error('Invalid scale entry');
    math.validateScale(s.notes,s.intervals);
    return s;
  });
  if(catalog.length<15||new Set(catalog.map(s=>s.id)).size!==catalog.length)throw new Error('Scale catalog incomplete or duplicate IDs');
  return catalog;
}

function scaleMap(s) {
  const positions=math.fretboardPositions(s.notes,s.intervals,0,6);
  return '<table class="detail-table scale-map"><caption>标准调弦 · 0–5 品（橙红色为根音）</caption><thead><tr><th scope="col">弦</th>'+Array.from({length:6},(_,i)=>`<th scope="col">${i}品</th>`).join('')+'</tr></thead><tbody>'+tunings.map((t,i)=>`<tr><th scope="row">${6-i}弦 ${t}</th>${Array.from({length:6},(_,f)=>{const p=positions.find(p=>p.string===i&&p.fret===f);return p?`<td class="${p.root?'map-root':'map-note'}">${escape(p.note)}<small>${escape(p.label)}</small></td>`:'<td class="map-empty">—</td>';}).join('')}</tr>`).join('')+'</tbody></table>';
}

function scalePage(s,catalog) {
  const {semitones}=math.validateScale(s.notes,s.intervals);
  const steps=[...semitones.slice(1),12].map((v,i)=>v-semitones[i]);
  const octave=math.octavePath(s.notes,s.intervals);
  const characteristic={
    'pentatonic-minor':'小调五声音阶少了自然小调的二级和六级，用五个音形成简洁的旋律素材。',
    'pentatonic-major':'大调五声音阶保留根音、二级、三级、五级和六级，省略四级和七级。',
    'pentatonic-e-minor':'E 小调五声音阶可利用多根空弦，是开放把位即兴练习的好起点。',
    'lydian':'相较于同根大调，升高的四级是最有辨识度的音。',
    'mixolydian':'相较于同根大调，降七级产生不同的调式色彩。',
    'harmonic-minor':'相较于自然小调，升高七级，形成六级到七级之间的增二度。',
    'melodic-minor':'这里采用爵士理论中常见的上行旋律小调音列；古典传统下行时通常回到自然小调。',
    'dorian':'与自然小调相比，升高的六级是 Dorian 调式的重要特点。',
    'blues':'在小调五声音阶基础上增加升四级（也常记为降五级的蓝调音）。',
    'major-blues':'在大调五声音阶中加入降三级，可体会大小三度的色彩差异。',
    'chromatic':'半音阶包含一个八度内的全部十二个音级，每一步是一个半音。',
    'whole-tone':'各相邻音相隔两个半音，共六个不同音级。',
    'diminished':'这里采用从根音开始全音、半音交替的减音阶，共八个音级。'
  }[s.id]||(s.type==='major'?'大调音阶按全、全、半、全、全、全、半的间隔排列。':s.type==='minor'?'自然小调音阶按全、半、全、全、半、全、全的间隔排列。':'五声音阶省略大调的四级和七级，保留五个不同音级。');
  const stepText=steps.map(n=>n===1?'半音':n===2?'全音':n===3?'三个半音':n+'个半音').join(' → ');
  const octaveTable='<table class="detail-table"><thead><tr><th scope="col">音</th><th scope="col">级数</th><th scope="col">琴弦</th><th scope="col">品位</th></tr></thead><tbody>'+octave.map(p=>`<tr><th scope="row">${escape(p.note)}</th><td>${escape(p.interval)}</td><td>${6-p.string}弦</td><td>${p.fret===0?'空弦':p.fret+'品'}</td></tr>`).join('')+'</tbody></table>';
  const related=catalog.filter(x=>x.id!==s.id&&x.type===s.type).slice(0,4).map(x=>[scaleUrl(x.id),x.name]);
  return layout({
    title:s.name+' 吉他指板图｜组成音与八度练习',description:s.name+'（'+s.enName+'）的组成音 '+s.notes.join('、')+'，音级 '+s.intervals.join('、')+'。包含标准调弦 0–5 品音级图、可演奏的一个八度指法与参考音。',url:scaleUrl(s.id),category:{label:'音阶库',url:'/scales'},heading:s.name,eyebrow:s.typeName+' · '+s.notes.length+' 个音级',lead:s.enName+' · '+s.notes.join('、'),
    heroBody:chipList(s.notes.map((note,i)=>note+' ('+s.intervals[i]+')'))+audioButton(octave.map(p=>440*2**((p.midi-69)/12)),.48,.42,'试听一个八度'),
    sections:[
      articleSection('这个音阶的特点','<p>'+escape(characteristic)+'</p><p><strong>相邻音间隔（包含回到八度根音）：</strong>'+escape(stepText)+'</p>'),
      articleSection('吉他指板音级分布','<p>不是固定的一段旋律，而是可以在这些音位上自由选音练习。根音用橙红色标出。</p>'+scaleMap(s)),
      articleSection('一个八度的上行指法','<p>按下表顺序拨弦，从根音弹到下一八度的根音。这是一种可行指法，并非唯一选择。</p>'+octaveTable),
      articleSection('怎样练习',list(['设节拍器为 60 BPM，每拍弹表中的一个音，保持音色稳定。','上行到八度根音，再把同一组音按相反顺序弹回。','在 0–5 品图中找到其他同名音，比较音高；熟悉后再加快节奏。'])+'<div class="detail-actions">'+button('/practice-tools','节拍器与音名游戏')+button('/tuner','吉他调音器')+'</div>')
    ],related:[...related,['/scales','全部音阶'],['/beginner','入门课程']],hasAudio:true
  });
}

const extraLessons = {
  1: ['从最粗的6弦开始，每次只拨响一根弦，再读调音器。','如果调音器在相邻音名之间跳动，先让琴弦静下来，再单独拨弦。','慢慢拧弦钮，避免一次收得太紧；不要为了追求音高用力拧。'],
  2: ['按在靠近琴身一侧的品丝旁，避免直接压在金属品丝上。','如果有杂音，先试着把手指往品丝略微移动，不必额外用力。','保持拇指和手腕放松；一旦疼痛立即休息。'],
  3: ['确认6、3、2、1弦保持空弦。','5弦2品和4弦2品用两个手指分别按住，再逐弦检查。','六根弦都响后，抬手再重新摆好，同样检查三次。'],
  4: ['从5弦空弦开始，避开6弦。','检查2弦1品的食指是否碰到1弦，手指尽量立起。','先只练摆出两个指法，再逐渐加上四拍慢速转换。'],
  5: ['先不开琴声，轻拍大腿跟着 1、2、3、4 数拍。','只拨空弦或已熟悉的 Em，每个节拍一次。','保持音量自然；丢拍就重新跟入，不用追赶上一拍。'],
  6: ['不计时反复摆出 Em 和 Am，观察哪些手指需要移动。','开始每四拍换一次，最后一拍提前想好下一组手指的位置。','用慢速练习换弦的连贯性，不以速度替代清晰度。'],
  7: ['先调音并检查是否出现哑音或杂音。','用手机录自己的短练习，只记录自己的演奏。','回听是否节拍稳定、两种和弦是否清楚，不用急于练更多指法。'],
  8: ['先摆出 Am，再比较 C 的5弦3品位置。','拨5到1弦；检查低音E弦是否被误扫。','抬手后重新摆出 C，逐根检查4弦和2弦。'],
  9: ['先按6弦3品，再按5弦2品与1弦3品。','4、3、2弦保持空弦，逐弦检查有无被其他手指碰到。','用 G 与 Em 每四拍换一次，保持手腕放松。'],
  10: ['把已学的四种和弦作为通用连接练习，不跟任何指定歌曲。','先选两种自己最熟的和弦，每个和弦保持四拍。','记录哪一次换弦最慢，单独练习该组合。'],
  11: ['先用右手轻摆，数 1 和 2 和 3 和 4 和。','每拍的数字对应下扫，两个数字之间的“和”对应上扫准备动作。','遇到空拍时只做手部动作、不触弦，保持摆动频率不变。'],
  12: ['先用一个熟悉的和弦轻扫，保持整段节奏。','尝试切换到另一个已会的和弦，避免在换指时停止右手太久。','录下短练习回听，把不稳定的小节再慢弹一遍。'],
  13: ['从一根空弦出发，向琴身每进一品，音高升一个半音。','先找6弦上的 E、F、F#、G，再换另一根弦。','不要只背名字，尝试在不同琴弦上识别同名音。'],
  14: ['先检查调音、持琴和换弦是否出现明显疼痛或杂音。','选熟悉的通用和弦连接做慢速伴奏，保持拍数。','给自己记下一项下周要巩固的技能，再进入后续学习路线。']
};
const lessonTools={
  1:[['/tuner','调音器'],['/visual-lessons','持琴动画']],
  2:[['/visual-lessons','正确按弦示范'],['/trainer','和弦训练']],
  3:[[chordUrl('Em'),'Em 指法'],['/trainer','练习反馈']],
  4:[[chordUrl('Am'),'Am 指法'],['/trainer','练习转换']],
  5:[['/practice-tools','节拍器'],['/visual-lessons','扫弦示范']],
  6:[['/trainer','和弦转换训练'],['/visual-lessons','指法动画']],
  7:[['/practice-center','练习中心'],['/trainer','和弦复习']],
  8:[[chordUrl('C'),'C 指法'],['/trainer','练习转换']],
  9:[[chordUrl('G'),'G 指法'],['/trainer','练习转换']],
  10:[['/trainer','四和弦训练'],['/practice-center','练习记录']],
  11:[['/visual-lessons','扫弦动画'],['/practice-tools','节奏工具']],
  12:[['/practice-tools','节奏练习'],['/trainer','和弦训练'],['https://chord.cafe/','和弦间 · 找谱弹唱 ↗']],
  13:[['/practice-tools','音名游戏'],[scaleUrl('major'),'C 大调音阶']],
  14:[['/practice-center','查看学习记录'],['/roadmap','后续学习路线'],['https://chord.cafe/','和弦间 · 查找曲谱 ↗']]
};

export function readLessons(html) {
  const lessons=[];
  for(const m of html.matchAll(/<article\b[^>]*\bid=["']day-(\d+)["'][^>]*>([\s\S]*?)<\/article>/g)){
    const day=Number(m[1]),body=m[2];
    const title=strip(body.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1]||'');
    const paragraphs=[...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(x=>strip(x[1]));
    if(!title||paragraphs.length<3||!extraLessons[day]) throw new Error('Lesson '+day+' missing learning material');
    lessons.push({day,title,summary:paragraphs[0],session:paragraphs[1],goal:paragraphs[2]});
  }
  if(lessons.length!==14||new Set(lessons.map(l=>l.day)).size!==14||lessons.some((l,i)=>l.day!==i+1))throw new Error('Expected 14 ordered beginner lessons');
  return lessons;
}
function lessonPage(l,lessons) {
  const related=[];
  if(l.day>1)related.push([lessonUrl(l.day-1),'← 第 '+(l.day-1)+' 天：'+lessons[l.day-2].title]);
  if(l.day<14)related.push([lessonUrl(l.day+1),'第 '+(l.day+1)+' 天：'+lessons[l.day].title+' →']);
  related.push(['/beginner#day-'+l.day,'返回总课程打卡']);
  return layout({
    title:'零基础吉他第 '+l.day+' 天｜'+l.title,description:'14 天吉他入门课程第 '+l.day+' 天：'+l.summary+' 15 分钟练习安排与验收：'+l.goal,url:lessonUrl(l.day),category:{label:'14 天入门课',url:'/beginner'},heading:'第 '+l.day+' 天 · '+l.title,eyebrow:'零基础入门 · DAY '+String(l.day).padStart(2,'0')+' / 14',lead:l.summary,
    heroBody:'<div class="detail-progress" aria-label="课程第 '+l.day+' 天，共14天"><div style="width:'+(l.day/14*100)+'%"></div></div><p class="detail-note">今天约 15 分钟，可按自己的速度重复练习。</p>',
    sections:[
      articleSection('今天的 15 分钟','<p class="detail-lesson-plan">'+escape(l.session)+'</p><h3>具体怎么练</h3>'+list(extraLessons[l.day])),
      articleSection('动手练习工具','<p>打开对应工具来完成今日练习。无须注册，练习按自己的速度进行。</p><div class="detail-actions">'+lessonTools[l.day].map(([url,label])=>button(url,label)).join('')+'</div>'),
      articleSection('验收标准','<p class="detail-goal">'+escape(l.goal)+'</p><p>还没达到也没关系，可以重复今天的练习。完成后在课程总览中记录进度。</p>'+button('/beginner#day-'+l.day,'返回第 '+l.day+' 天打卡')),
      panel('继续学习','保持双手放松，先巩固基础，再尝试增加速度。',[['/practice-center','进入练习中心']])
    ],related
  });
}

// Keep the cross-site footer link in the built HTML, even without JavaScript.
const cafeFooterLink='<a class="cafe-footer-link" href="https://chord.cafe/">和弦间 Chord Cafe · 吉他曲谱 ↗</a>';
export function withSiteLinks(html) {
  html=html.replace(/css\/style\.css\?v=14/g,'css/style.css?v=15')
           .replace(/js\/nav\.js\?v=10/g,'js/nav.js?v=11');
  const footerPattern=/<footer\b[^>]*>[\s\S]*?<\/footer>/i;
  if(footerPattern.test(html)) {
    return html.replace(footerPattern,footer=>{
      const old=/<a\b[^>]*href=["']https:\/\/chord\.cafe\/?["'][^>]*>[\s\S]*?<\/a>/i;
      return old.test(footer)?footer.replace(old,cafeFooterLink):footer.replace(/<\/footer>/i,cafeFooterLink+'</footer>');
    });
  }
  return html.replace(/<\/body>/i,'<footer class="footer">'+cafeFooterLink+'</footer></body>');
}

function copyPublicTree(source,target,extensions=/\.(?:js|mjs|css|json|svg|png|jpe?g|webp|woff2?)$/i){
  if(!fs.existsSync(source))return;
  fs.mkdirSync(target,{recursive:true});
  for(const e of fs.readdirSync(source,{withFileTypes:true})){
    if(e.name.startsWith('.'))continue;
    const a=path.join(source,e.name),b=path.join(target,e.name);
    if(e.isDirectory())copyPublicTree(a,b,extensions);
    else if(e.isFile()&&extensions.test(e.name))fs.copyFileSync(a,b);
  }
}
export function build({root=ROOT,out=path.join(root,'dist')}={}){
  if(path.resolve(root)===path.resolve(out))throw new Error('Refusing to replace repository source directory');
  const chords=JSON.parse(fs.readFileSync(path.join(root,'data/chords.json'),'utf8')).chords;
  if(!Array.isArray(chords)||!chords.length)throw new Error('Expected non-empty chord catalog');
  const scales=readScaleCatalog(fs.readFileSync(path.join(root,'scales.html'),'utf8'));
  const lessons=readLessons(fs.readFileSync(path.join(root,'beginner.html'),'utf8'));
  const pages=[
    ...chords.map(c=>[chordUrl(c.name),chordPage(c,chords)]),
    ...scales.map(s=>[scaleUrl(s.id),scalePage(s,scales)]),
    ...lessons.map(l=>[lessonUrl(l.day),lessonPage(l,lessons)])
  ];
  const urls=new Set();
  for(const [url] of pages){if(urls.has(url))throw new Error('Duplicate URL '+url);urls.add(url);}
  const baseSitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
  const baseUrls=[...baseSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1].trim());
  const sitemapUrls=[...new Set([...baseUrls,...pages.map(([u])=>SITE+u)])];
  if(!baseUrls.length)throw new Error('Base sitemap must contain URLs');
  fs.rmSync(out,{recursive:true,force:true});
  fs.mkdirSync(out,{recursive:true});
  for(const e of fs.readdirSync(root,{withFileTypes:true}))if(e.isFile()){
    if(/\.html$/.test(e.name))fs.writeFileSync(path.join(out,e.name),withSiteLinks(fs.readFileSync(path.join(root,e.name),'utf8')));
    else if(['robots.txt','favicon.ico','manifest.webmanifest'].includes(e.name))fs.copyFileSync(path.join(root,e.name),path.join(out,e.name));
  }
  for(const dir of ['css','js','data'])copyPublicTree(path.join(root,dir),path.join(out,dir));
  copyPublicTree(path.join(root,'licenses'),path.join(out,'licenses'),/\.(?:txt|md)$/i);
  for(const [url,body] of pages){
    const target=path.join(out,url.slice(1),'index.html');
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,withSiteLinks(body));
  }
  fs.writeFileSync(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+sitemapUrls.map(u=>'  <url><loc>'+escape(u)+'</loc></url>').join('\n')+'\n</urlset>\n');
  return {chords:chords.length,scales:scales.length,lessons:lessons.length,sitemap:sitemapUrls.length,pages:pages.map(([u])=>u),out};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=build();
  console.log('Static SEO build: '+result.chords+' chords, '+result.scales+' scales, '+result.lessons+' lessons; '+result.sitemap+' sitemap URLs.');
}
