// Artwork and order follow the six Junior palettes.
export const layout = [
 'right left up down cw ccw heading speed hop goto random',
 'say show hide grow shrink size next costume flip',
 'flag tap bump receive send key',
 'wait repeat forever ifkey stop scene',
 'play instrument note speak quiet',
 'pendown penup stamp clear width ink'
].map(row=>row.split(' '));
export const colors=['#5098ff','#9966ff','#ffcc00','#ffab19','#d65cd6','#0fbd8c'];
const widths={say:135,costume:135,repeat:67,forever:65,ifkey:66,scene:119,play:119,speak:119};
const inline=new Set(['say','costume','scene','play','speak']);
export function decorate(el,op) {
 if(!layout.some(row=>row.includes(op)))return;
 el.dataset.op=op;el.classList.add('picture-piece');
 el.style.setProperty('--piece-width',(widths[op]||45)+'px');
 const artwork={heading:'hop',hop:'home'}[op]||op;
 if(op!=='wait')el.style.setProperty('--art','url("./art/'+artwork+'.png")');
 if(inline.has(op))el.classList.add('has-inline');
}
export function selectedArt(op,value){
 const prefix=({speed:'speed',random:'random',bump:'bump',receive:'receive',send:'send',width:'width'})[op];
 if(!prefix)return null;
 const supported={speed:['slow','normal','fast'],random:['top','left','stage','right','bottom'],bump:['top','left','any','right','bottom'],receive:['blue','red','purple','green','magenta','orange'],send:['blue','red','purple','green','magenta','orange'],width:['1','2','3','4','5','6']};
 const key=String(value).split(' ')[0];
 return supported[prefix]?.includes(key)?'picker-art/'+prefix+'-'+key+(prefix==='send'?'.svg':'.png'):null;
}
export const keyOptions=[
 ['ArrowLeft','⬅'],['ArrowUp','⬆'],['ArrowRight','➡'],
 [' ','␣'],['ArrowDown','⬇'],['Enter','↵'],
 ['a','A'],['w','W'],['d','D'],['s','S']
];
export function displayValue(op,v) {
 if(['bodycamera','bodyanalyze','bodyfollow','ifhandsign'].includes(op))return '▾';
 if(['camera','analyze','follow','ifexpression'].includes(op))return '▾';
 if(['key','ifkey'].includes(op))return keyOptions.find(([key])=>key.toLowerCase()===String(v).toLowerCase())?.[1]||v;
 if(op==='costume'&&v==='🐻')return 'Tobi';
 if(op==='scene')return 'Scene '+v;
 if(op==='note'){const n=Number(v);return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][((n%12)+12)%12]+'('+ (Math.floor(n/12)-1)+')';}
 if(op==='ink')return '';
 if(['speed','goto','random','receive','send','bump','instrument','width'].includes(op))return '▾';
 return String(v);
}
export function keyPicker(anchor,current,set) {
 document.querySelector('.key-picker')?.remove();
 const box=document.createElement('div');box.className='key-picker';box.setAttribute('role','group');box.setAttribute('aria-label','Choose a key');
 document.body.append(box);
 for(const [key,label] of keyOptions){const b=document.createElement('button');b.type='button';b.textContent=label;b.title=key===' '?'Space':key;
 const art=({'ArrowLeft':'left','ArrowUp':'up','ArrowRight':'right','ArrowDown':'down',' ':'space',a:'a',w:'w',d:'d',s:'s'})[key];
 if(art){const img=new Image();img.src='picker-art/key-'+art+'.png';img.width=26;img.height=26;img.alt='';b.replaceChildren(img);b.setAttribute('aria-label',b.title);}
 b.setAttribute('aria-pressed',key.toLowerCase()===String(current).toLowerCase());
 b.onclick=()=>{box.hidePopover();set(key);};box.append(b);}
 box.setAttribute('popover','auto');box.addEventListener('toggle',()=>{if(!box.matches(':popover-open'))box.remove();});
 box.showPopover();const a=anchor.getBoundingClientRect();
 box.style.left=Math.min(innerWidth-box.offsetWidth-4,Math.max(4,a.left+a.width/2-box.offsetWidth/2))+'px';
 box.style.backgroundColor=anchor.closest('.piece')?.style.getPropertyValue('--hue')||'#ffab23';
 box.style.top=(a.bottom+box.offsetHeight+9<=innerHeight?a.bottom+8:Math.max(2,a.top-box.offsetHeight-7))+'px';box.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
