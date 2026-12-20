import fs from 'node:fs';
import path from 'node:path';
import {ALL_SEED_RECIPES} from '../server/seedRecipes.js';

// Original, deterministic vector artwork based on each recipe's ingredients.
const out=path.resolve('public/recipes/illustrations');
fs.mkdirSync(out,{recursive:true});
const escapeXml=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function seed(s:string) {let n=2166136261;for(const c of s) n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
function random(initial:number) {let x=initial||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
const palettes:Record<string,string[]>={
  moroccan:['#e9d8b9','#b85e39','#f2c978'],korean:['#d6e0da','#617a71','#e7b370'],
  italian:['#ead6c4','#a66d53','#e7c796'],japanese:['#e5dacf','#767d91','#e4ae77'],
  mediterranean:['#d5e1d0','#64816a','#e7b77c'],french:['#e7d8d2','#78899c','#e7be80'],
  mexican:['#ecd3aa','#b35e46','#e7b355'],indian:['#ead4b6','#aa6944','#e4a94f'],
  turkish:['#e5d4bd','#9a684d','#e2ad70'],chinese:['#d9dfd3','#8d6252','#e6ae68'],
  american:['#e7d8c3','#9d7461','#e5b768']
};
for(const r of ALL_SEED_RECIPES) {
  const rnd=random(seed(r.slug)), pick=<T,>(a:T[])=>a[Math.floor(rnd()*a.length)];
  const [bg,accent,gold]=palettes[r.cuisine]||palettes.moroccan;
  const name=(r.slug+' '+r.title_en).toLowerCase();
  const test=(s:RegExp)=>s.test(name);
  const type=test(/pizza|lahmacun|focaccia|bruschetta/)?'flat':
    test(/sushi|onigiri|kimbap/)?'sushi':
    test(/taco|wrap|burrito|fajita|sandwich|croque|toast|burger|pita|quesadilla/)?'wrap':
    test(/pancake|crepe|baghrir|dorayaki|msemen|naan|borek/)?'cakes':
    test(/soup|soupe|harira|bissara|potage|veloute|minestrone/)?'soup':
    test(/ramen|ramyeon|noodle|nouille|japchae|yakisoba|chow-mein|lo-mein/)?'noodles':
    test(/pasta|pates|spaghetti|lasagn|gnocchi|mac-and-cheese|arrabbiata|alfredo/)?'pasta':
    test(/cake|mousse|flan|panna-cotta|pudding|pudding|sutlac|dessert|pain-perdu|french-toast|orange.*cannelle/)?'dessert':
    test(/tagine|tajine/)?'tagine':
    test(/curry|curry|chili|dahl|dahl|masala|loubia|lentille|adess|zaalouk|ratatouille|mujaddara/)?'stew':
    test(/omelette|frittata|quiche|menemen|rancheros|taktouka|egg-roll|tamagoyaki/)?'eggs':
    test(/salade|salad|bowl|bowl|houmous|hummus|grilled.*vegetable/)?'salad':'grain';
  const shapes:string[]=[];
  const add=(s:string)=>shapes.push(s);
  const f=(n:number)=>n.toFixed(1);
  const at=(x:number,y:number,rot:number,body:string,scale=1)=>`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(scale)})">${body}</g>`;
  const point=(radius=135)=>{const a=rnd()*Math.PI*2,d=Math.sqrt(rnd())*radius;return [Math.cos(a)*d,Math.sin(a)*d];};
  const ingredients=r.ingredients.map(i=>(i.name_en+' '+i.name_fr).toLowerCase());
  const has=(re:RegExp)=>ingredients.some(i=>re.test(i));
  const ellipse=(x:number,y:number,rx:number,ry:number,color:string,stroke='none')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${stroke}" stroke-width="1.3"/>`;
  const leaf=(c='#54804b')=>`<path d="M-14 2 Q-7 -13 14 -5 Q5 10 -14 2Z" fill="${c}" stroke="#365a37" stroke-width="1.2"/><path d="M-12 2L11 -4" stroke="#9db572" stroke-width="1"/>`;
  const tomato=()=>`<circle r="15" fill="#b94332" stroke="#843326" stroke-width="1.4"/><circle r="11" fill="#e86a48"/><path d="M0 -10 L2 -2 L10 4 L2 3 L-7 9 L-3 1 L-9 -5Z" fill="#f7ad70"/><g fill="#ffe0a0"><ellipse cx="-6" cy="-3" rx="2" ry="1"/><ellipse cx="5" cy="5" rx="2" ry="1"/></g>`;
  const egg=()=>`<path d="M-19 4 Q-22 -9 -9 -19 Q0 -27 11 -16 Q23 -6 18 8 Q11 21 -3 20 Q-15 18 -19 4Z" fill="#fff3d5" stroke="#bba789" stroke-width="1.5"/><circle r="8.5" fill="#e5a32e" stroke="#c38b29" stroke-width="1"/><circle cx="-2" cy="-3" r="2" fill="#f7c65b"/>`;
  const bean=(c:string)=>`<path d="M-8 -3 Q-7 -10 2 -8 Q10 -6 8 2 Q6 9 -2 7 Q-9 5 -8 -3Z" fill="${c}" stroke="#704a32" stroke-opacity=".48" stroke-width="1"/><path d="M-2 -5 Q-6 0 -1 4" fill="none" stroke="#fff2cb" stroke-opacity=".55" stroke-width="1.1"/>`;
  const carrot=()=>`<path d="M-11 -7L7 -10L12 5L-6 11Z" fill="#e58a35" stroke="#ad5523" stroke-width="1.2"/><path d="M-6 -4L6 -6" stroke="#ffc06d" stroke-width="2"/>`;
  const meat=(c:string)=>`<path d="M-15 -6 Q-12 -14 1 -12 L14 -6 Q19 1 9 11 L-7 13 Q-19 7 -15 -6Z" fill="${c}" stroke="#70432c" stroke-width="1.5"/><path d="M-10 -5L8 5 M-5 -10L13 0" stroke="#8a4c2c" stroke-width="2" opacity=".65"/>`;
  const ring=(c:string)=>`<ellipse rx="13" ry="9" fill="none" stroke="${c}" stroke-width="5"/><ellipse rx="11" ry="7" fill="none" stroke="#f7dba8" stroke-opacity=".5" stroke-width="1"/>`;
  const cheese=()=>`<path d="M-12 -8 L8 -12 L15 3 L-6 12Z" fill="#f5d77e" stroke="#c8a151" stroke-width="1"/><circle cx="3" cy="-1" r="2.5" fill="#d8b45c"/>`;
  const garnish=()=>{
    if(has(/tomato|tomate/)&&rnd()>.35) return tomato();
    if(has(/egg|oeuf|œuf/)&&rnd()>.45) return egg();
    if(has(/carrot|carotte/)&&rnd()>.3) return carrot();
    if(has(/cheese|fromage|mozzarella/)&&rnd()>.5) return cheese();
    if(has(/onion|oignon/)&&rnd()>.5) return ring('#ad7590');
    if(has(/pepper|poivron|zucchini|courgette/)&&rnd()>.4) return ring('#668845');
    if(has(/chicken|poulet/)&&rnd()>.35) return meat('#c58b54');
    if(has(/beef|meat|viande|kefta/)&&rnd()>.35) return meat('#9e5a39');
    if(has(/tuna|salmon|fish|thon|poisson/)&&rnd()>.45) return meat('#d78a65');
    if(has(/chickpea|pois chiches/)) return bean('#d9ae65');
    if(has(/lentil|lentille|bean|haricot/)) return bean('#a36b43');
    return leaf(pick(['#5c854b','#78964d','#49734d']));
  };
  if(type==='flat') {
    add(`<circle r="157" fill="#d79d51" stroke="#9e6435" stroke-width="3"/><circle r="143" fill="#bf5634" stroke="#a54a2d" stroke-width="2"/>`);
    for(let i=0;i<33;i++){const [x,y]=point(127);add(at(x,y,rnd()*360,rnd()>.5?cheese():garnish(),.7+rnd()*.45));}
    for(let i=0;i<12;i++){const a=i*Math.PI/6;add(at(Math.cos(a)*149,Math.sin(a)*149,a*180/Math.PI,ellipse(0,0,4,2,'#a96c35')));}
  } else if(type==='wrap'||type==='sushi') {
    const count=type==='sushi'?7:2;
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count, x=Math.cos(a)*(count===2?70:103),y=Math.sin(a)*(count===2?35:103);
      const body=type==='sushi'?`<circle r="36" fill="#344c37" stroke="#25392a" stroke-width="2"/><circle r="30" fill="#f5ead1"/><circle r="15" fill="#dd8959"/><path d="M-12 2L8 -13L13 3L0 12Z" fill="#739250"/>`:
      `<path d="M-74 -39 Q-12 -52 68 -29 L67 36 Q0 49 -74 32Z" fill="#e9c78d" stroke="#b88a52" stroke-width="2"/><ellipse cx="62" cy="2" rx="20" ry="33" fill="#b48754"/><ellipse cx="62" cy="2" rx="15" ry="27" fill="#62804c"/><path d="M49 -14L71 -7L66 11L48 15Z" fill="#bb6941"/><path d="M-49 -28L-32 25 M-17 -33L0 28 M14 -30L32 25" stroke="#b68b55" stroke-width="3" opacity=".7"/>`;
      add(at(x,y,type==='sushi'?rnd()*360:-30+i*60,body));
    }
  } else if(type==='cakes'||type==='dessert') {
    const count=type==='cakes'?3:1;
    for(let i=0;i<count;i++) {
      const x=count===1?0:(i-1)*16,y=count===1?0:45-i*39,rad=count===1?112:104;
      add(at(x,y,rnd()*12,`<ellipse rx="${rad}" ry="${rad*.78}" cy="6" fill="#ae7540" stroke="#986036" stroke-width="2"/><ellipse rx="${rad}" ry="${rad*.78}" fill="#e8bd78" stroke="#ba8a4e" stroke-width="2"/>`));
    }
    for(let i=0;i<18;i++){const [x,y]=point(73);add(at(x,y,rnd()*360,has(/fruit|orange|honey|miel|banana/)?ellipse(0,0,5+rnd()*5,4,pick(['#e9a94f','#d77444','#e5c76a'])):leaf('#779354'),.65));}
  } else if(type==='eggs') {
    add(`<circle r="149" fill="#be7540" stroke="#9b512e" stroke-width="3"/>`);
    for(let i=0;i<22;i++){const [x,y]=point(130);add(at(x,y,rnd()*360,garnish(),.8));}
    for(let i=0;i<4;i++){const a=i*Math.PI/2+.3;add(at(75*Math.cos(a),75*Math.sin(a),rnd()*360,egg(),1.6));}
  } else {
    const soup=type==='soup', stew=type==='stew'||type==='tagine', noodle=type==='noodles'||type==='pasta';
    const base=soup||stew? (has(/tomato|tomate|harira|chili|curry/)?'#b85d36':has(/lentil|lentille/)?'#a97842':'#c69552'):
      type==='salad'?'#819452':noodle?(has(/tomato|tomate/)?'#c96939':'#d6aa62'):'#d5ae69';
    add(`<circle r="150" fill="${base}" stroke="#a87945" stroke-width="2"/>`);
    if(noodle) {
      for(let i=0;i<65;i++){const [x,y]=point(105);add(at(x,y,rnd()*360,`<path d="M-26 -4 Q-14 -20 0 -3 T27 0 Q16 14 1 5 T-26 -4" fill="none" stroke="#9e7137" stroke-width="5" opacity=".55"/><path d="M-26 -5 Q-14 -21 0 -4 T27 -1 Q16 13 1 4 T-26 -5" fill="none" stroke="#f1ce83" stroke-width="3.5" stroke-linecap="round"/>`));}
    } else if(type==='grain'||type==='tagine') {
      for(let i=0;i<240;i++){const [x,y]=point(140);add(at(x,y,rnd()*180,ellipse(0,0,2.7+rnd()*2,1.4+rnd(),pick(['#f2d58b','#e6bd70','#b98948','#f5db9c']))));}
    } else {
      for(let i=0;i<42;i++){const [x,y]=point(138);add(at(x,y,rnd()*360,ellipse(0,0,2+rnd()*6,1+rnd()*3,pick(['#e0ad66','#a75d36','#b18d49'])),.8));}
    }
    const count=soup?13:stew?25:30;
    for(let i=0;i<count;i++){const [x,y]=point(125);add(at(x,y,rnd()*360,garnish(),.65+rnd()*.6));}
    if(type==='tagine') {
      for(let i=0;i<4;i++){const a=i*Math.PI/2+.35;add(at(78*Math.cos(a),78*Math.sin(a),a*180/Math.PI,`<path d="M-39 -8 Q0 -20 40 3 Q2 15 -39 5Z" fill="#dc8c3e" stroke="#a75b2b" stroke-width="2"/>`));}
    }
  }
  const isBowl=['soup','noodles','stew','tagine','grain','salad'].includes(type);
  const rim=isBowl?accent:'#e9e1cd';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="${escapeXml(r.title_en)}">
<title>${escapeXml(r.title_en)}</title>
<defs>
 <linearGradient id="bg" x2="1" y2="1"><stop stop-color="${bg}"/><stop offset="1" stop-color="#c6ae8d"/></linearGradient>
 <radialGradient id="plate"><stop stop-color="#fff5df"/><stop offset=".73" stop-color="#eee4cd"/><stop offset=".86" stop-color="${rim}"/><stop offset="1" stop-color="#f5e9d0"/></radialGradient>
 <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter>
 <clipPath id="food"><circle r="158"/></clipPath>
 <pattern id="weave" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 1H9 M1 0V9" stroke="#fff3d7" stroke-opacity=".24" stroke-width="1"/></pattern>
</defs>
<path fill="url(#bg)" d="M0 0H800V500H0Z"/>
<g transform="translate(${rnd()>.5?-22:590} -30) rotate(${rnd()>.5?-12:12})"><rect width="210" height="580" rx="7" fill="${accent}" opacity=".62"/><rect width="210" height="580" rx="7" fill="url(#weave)"/><path d="M14 0V580 M25 0V580 M185 0V580 M195 0V580" stroke="#f5dfb7" stroke-width="2" opacity=".65"/></g>
<ellipse cx="407" cy="263" rx="217" ry="211" fill="#4e3625" opacity=".27" filter="url(#shadow)"/>
<g transform="translate(400 250)">
 <circle r="207" fill="url(#plate)" stroke="#aa9272" stroke-width="2"/>
 <circle r="193" fill="none" stroke="${accent}" stroke-width="2" opacity=".8"/>
 <circle r="179" fill="none" stroke="${accent}" stroke-width="1.4" opacity=".6"/>
 ${isBowl?`<circle r="171" fill="${rim}" stroke="#a98d6b" stroke-width="2"/>`:''}
 <g clip-path="url(#food)"><g transform="rotate(${f(rnd()*360)})">${shapes.join('')}</g></g>
 <circle r="158" fill="none" stroke="#986c44" stroke-opacity=".45" stroke-width="1.4"/>
</g>
<g transform="translate(147 120) rotate(-9)" fill="#aa9981" stroke="#7c6c59" stroke-width="1.5"><path d="M-4 32L-5 205Q0 218 5 205L4 32L12 21L12 0L9 0L8 18L5 18L4 0L1 0L0 18L-3 18L-4 0L-7 0L-8 18L-11 18L-12 0L-15 0L-15 22Z"/></g>
<g transform="translate(655 135) rotate(8)" fill="#b7a58c" stroke="#81705b" stroke-width="1.5"><path d="M0 0Q17 4 15 65L5 76L6 190Q0 203 -5 190L-5 70Z"/></g>
</svg>`;
  fs.writeFileSync(path.join(out,r.slug+'.svg'),svg,'utf8');
}
console.log(`${ALL_SEED_RECIPES.length} illustrations created in ${out}`);
