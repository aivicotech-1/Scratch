/* Original Blocks Orbit SVG geometry. No third-party artwork is read or traced. */
const fs=require('node:fs'),path=require('node:path');
const root=process.env.ORBIT_ASSET_ROOT||path.resolve(__dirname,'..');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const svg=(title,body,box='0 0 64 64')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img"><title>${esc(title)}</title>${body}</svg>\n`;
const line=d=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
const text=(s,x=32,y=57,size=12)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="${size}" fill="currentColor">${esc(s)}</text>`;
const circle=(x,y,r,fill='currentColor')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect=(x,y,w,h,r=4)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="currentColor" stroke-width="3"/>`;
const ink=b=>`<g color="#fff">${b}</g>`;
const arrow=(direction='up',cx=32,cy=29,size=1)=>`<g transform="translate(${cx} ${cy}) rotate(${{up:0,right:90,down:180,left:270}[direction]}) scale(${size})">${line('M0 18V-17M-11-6 0-17 11-6')}</g>`;
const robot=()=>rect(17,22,30,27,8)+line('M32 22v-8M11 31v10M53 31v10M23 49v5M41 49v5')+circle(32,10,4)+circle(25,32,3)+circle(39,32,3)+line('M25 41h14');
const bulb=()=>line('M23 36c-18-21 36-27 18 0l-4 6H27zM27 48h10M29 54h6M32 3v5M11 12l4 4M53 12l-4 4M5 30h6M59 30h-6');
const note=()=>line('M25 42V15l23-5v26M25 23l23-5')+`<ellipse cx="18" cy="44" rx="8" ry="6" fill="currentColor"/><ellipse cx="41" cy="38" rx="8" ry="6" fill="currentColor"/>`;
const grid=()=>rect(12,12,40,40,3)+line('M25 12v40M39 12v40M12 25h40M12 39h40');
const pencil=()=>line('m14 45-3 10 11-3 31-31-8-8zM39 19l8 8M15 44l7 8');
const stop=()=>'<path d="M23 12h18l13 13v16L41 54H23L10 41V25z" fill="currentColor"/><path d="M24 24h16v18H24z" fill="#536ac7"/>';
const repeat=()=>line('M12 26c6-21 37-19 41 2M53 13v15H39M52 39C46 60 15 58 11 37M11 52V37h14');
const speed=n=>line('M10 44a22 22 0 1 1 44 0M13 28l5 3M32 12v6M51 28l-5 3')+line(`M32 38l${[-13,0,14][n-1]} ${[-4,-16,-9][n-1]}`)+circle(32,38,4)+text(['I','II','III'][n-1],32,59);
function face(kind){
 let eyes=circle(23,26,3)+circle(41,26,3),mouth=line('M22 38q10 12 20 0');
 if(kind==='angry'){eyes=line('m18 20 10 5m18-5-10 5')+circle(23,28,2)+circle(41,28,2);mouth=line('M23 44q9-10 18 0');}
 if(kind==='crying'){mouth=line('M24 43q8-10 16 0');eyes+=line('M20 33v7M44 33v7');}
 if(kind==='blinking')eyes=line('M18 27h10')+circle(41,26,3);
 if(kind==='nerdy')eyes=rect(15,20,15,13,3)+rect(34,20,15,13,3)+line('M30 25h4');
 if(kind==='thinking'){eyes=line('M18 24h9M37 20l9 5');mouth=line('M27 42h12')+line('M49 47l-7-8');}
 return rect(8,10,48,46,14)+eyes+mouth;
}
function board(kind){
 const teal=kind==='quarky'?'#19bcb3':kind==='maxx'?'#efaa39':'#4989dd';
 if(kind==='quarky'){
  let dots='';for(let y=0;y<5;y++)for(let x=0;x<7;x++)dots+=circle(32+x*9,34+y*9,2.5,(x+y)%3===0?'#ffcb57':'#277d85');
  return svg('Quarky compatible board illustration',`<g stroke="#163d50" stroke-width="3"><rect x="16" y="8" width="96" height="112" rx="18" fill="${teal}"/><rect x="24" y="22" width="80" height="57" rx="7" fill="#163d50"/>${dots}<circle cx="36" cy="94" r="8" fill="#effefe"/><circle cx="92" cy="94" r="8" fill="#effefe"/><path d="M45 112v8m13-8v8m13-8v8m13-8v8" stroke="#ffcb57"/><rect x="53" y="86" width="22" height="13" rx="2" fill="#effefe"/></g>`,'0 0 128 128');
 }
 return svg(kind==='maxx'?'Wizbot Maxx compatible robot illustration':'Wizbot compatible robot illustration',`<g stroke="#163d50" stroke-width="3"><rect x="9" y="49" width="19" height="51" rx="9" fill="#274657"/><rect x="100" y="49" width="19" height="51" rx="9" fill="#274657"/><ellipse cx="64" cy="69" rx="45" ry="49" fill="${teal}"/><rect x="36" y="31" width="56" height="27" rx="12" fill="#173d50"/><circle cx="50" cy="44" r="5" fill="#c4fff4"/><circle cx="78" cy="44" r="5" fill="#c4fff4"/><path d="M64 70v25M52 82h24" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="41" cy="103" r="5" fill="#fff"/><circle cx="87" cy="103" r="5" fill="#fff"/><path d="M55 15h18" stroke="#efaa39" stroke-width="6" stroke-linecap="round"/></g>`,'0 0 128 128');
}
function robotIcon(name){
 if(name==='wizbot-board')return board('wizbot');if(name==='wizbot-maxx-board')return board('maxx');
 let b;
 if(['happy','angry','crying','blinking','nerdy','thinking'].includes(name))b=face(name);
 else if(/category|block$/.test(name))b=/led/.test(name)?grid():/line/.test(name)?line('M15 54V34q0-16 17-16t17 16V54')+circle(32,18,7):/advanced/.test(name)?robot()+text('+',53,16,18):robot();
 else if(/switchToGrid/.test(name))b=grid();
 else if(/switchToDraw/.test(name))b=pencil();
 else if(/stopRobot/.test(name))b=stop();
 else if(/repeat/.test(name))b=repeat();
 else if(name==='wizbot-!')b=text('!',32,48,48);
 else if(name==='wizbot-play')b='<path d="m20 12 30 20-30 20z" fill="currentColor"/>';
 else if(/offLED/.test(name))b=bulb()+line('M8 8l48 48');
 else if(/setLED/.test(name))b=bulb();
 else if(/clearScreen/.test(name))b=rect(8,13,48,33)+line('m22 23 20 14m0-14L22 37M24 54h16');
 else if(/colourMatrix/.test(name))b=grid()+circle(20,20,3,'#ffbd45')+circle(32,32,3,'#29e5cc')+circle(46,46,3,'#ff77bc');
 else if(/displayText/.test(name))b=rect(7,13,50,38)+text('Ab',32,40,23);
 else if(/playNote|playSound/.test(name))b=note();
 else if(/sound/.test(name)){const n=Number(name.match(/(\d)$/)?.[1]||1);b=`<g transform="translate(0 -4) scale(.85)">${note()}</g>`+text(n,48,57,18);}
 else if(/touch-pin/.test(name)){const n=Number(name.match(/(\d)$/)[1]);b=rect(14,13,36,39,7)+circle(32,30,9)+text(n,32,35,14)+line('M25 57h14');}
 else if(/ButtonPressed|buttonPressed|TouchPressed/.test(name))b=rect(17,13,30,23,7)+circle(32,24,5)+line('M32 54V39m-8 8 8-8 8 8');
 else if(/slow|normal|fast|setSpeed/.test(name))b=speed(/slow/.test(name)?1:/fast/.test(name)?3:2);
 else if(/black|white/.test(name)){const sides=name.split('-');b=rect(8,16,48,32,7)+sides.map((s,i)=>`<circle cx="${21+i*22}" cy="32" r="8" fill="${s==='white'?'#fff':'#243c53'}" stroke="#fff" stroke-width="2"/>`).join('');}
 else if(/calibrateir/.test(name))b=line('M15 12v40M32 12v40M49 12v40')+circle(15,24,6)+circle(32,42,6)+circle(49,22,6);
 else if(/IRDetection/.test(name))b=line('M13 50V34q19-31 38 0v16M22 47V36q10-15 20 0v11')+circle(32,45,5);
 else if(/doLineFollowing/.test(name))b=line('M18 56V40q0-12 14-12t14-12V8')+arrow('up',18,25,.5);
 else if(/moveServo/.test(name))b=rect(13,30,38,23)+circle(32,31,8)+line('M32 31 46 12M40 12h11v11');
 else if(/drawArc|Clockwise|Anticlockwise/.test(name)){
  const anti=/Anticlockwise/.test(name),back=/Back/.test(name);b=`<g transform="${anti?'translate(64 0) scale(-1 1)':''}">${line('M14 44C3 9 55 4 52 35M42 26l10 9 6-12')}</g>`+text(/2r/.test(name)?'2R':'R',28,57,13)+(back?arrow('down',53,49,.3):'');
 }
 else if(/rotateDirection|rotateLeft|rotateRight/.test(name))b=`<g transform="${/Left/.test(name)?'translate(64 0) scale(-1 1)':''}">${line('M12 49V31c0-18 35-18 35 0v6M36 28l11 9 10-9')}</g>`;
 else if(/runLeftMotor|runRightMotor|[LR]-motor/.test(name))b=rect(13,19,38,28)+circle(32,33,9)+text(/Left|L-motor/.test(name)?'L':'R',32,38,14)+arrow(/back-/i.test(name)?'down':'up',54,30,.35);
 else if(/diagonal/.test(name))b=`<g transform="rotate(45 32 32)">${arrow(/Back/.test(name)?'down':'up')}</g>`;
 else if(/forward|back|left|right/i.test(name))b=arrow(/back/i.test(name)?'down':/left/i.test(name)?'left':/right/i.test(name)?'right':'up')+(/Steps/.test(name)?text('1',53,57,15):'');
 else if(/runRobot/.test(name))b=`<g transform="translate(-7 0) scale(.85)">${robot()}</g>`+arrow('right',51,33,.4);
 else throw Error('Missing original icon design: '+name);
 return svg(name.replace(/-/g,' '),ink(b));
}
function handGlyph(extended=[true,true,true,true,true],highlight=-1){
 const base=rect(22,29,25,25,8)+line('M26 54v5h16v-5');
 const fingers=[[[22,43],[11,35],[7,26]],[[25,31],[24,20],[23,9]],[[32,30],[32,16],[32,5]],[[39,31],[40,20],[41,10]],[[45,34],[49,25],[52,19]]];
 return base+fingers.map((pts,i)=>{
  const [a,b,c]=pts,points=extended[i]?[a,b,c]:[a,[a[0]+(i?0:-5),a[1]-4],[a[0]+(i?3:-2),a[1]+4]];
  return `<g color="${highlight===i?'#ffd35a':'#fff'}">${line(points.map((p,j)=>(j?'L':'M')+p.join(' ')).join(''))}${highlight===i?circle(...points.at(-1),4):''}</g>`;
 }).join('');
}
function handIcon(name){
 let b;
 if(name.startsWith('camera'))b=rect(8,19,36,29,5)+line('m44 27 12-6v25l-12-6')+(name==='camera-off'?line('M10 9l45 47'):name==='camera-flip'?`<g transform="translate(17 26) scale(.45)">${repeat()}</g>`:circle(26,33,7));
 else if(name.includes('hand_detection'))b=handGlyph()+ (name.startsWith('hide')?line('M8 9l48 48'):line('M8 18V8h10M46 8h10v10M8 46v10h10M46 56h10V46'));
 else if(name==='guess-sign')b=handGlyph()+text('?',12,17,19);
 else if(name.startsWith('track-')){const index=['thumb','index-finger','middle-finger','ring-finger','little-finger'].indexOf(name.slice(6));b=handGlyph(undefined,index)+(index<0?circle(34,43,5,'#ffd35a'):'');}
 else if(name.includes('thumbs-')){const angle={up:0,right:90,down:180,left:270}[name.split('-').at(-1)];b=`<g transform="rotate(${angle} 32 32)">${rect(24,30,25,23,8)}${line('M24 44H15V30l9-7 4-14q9-3 9 6l-2 15')}</g>`;}
 else if(name==='handpose-ok')b=handGlyph([false,false,true,true,true])+`<circle cx="17" cy="29" r="7" fill="none" stroke="#fff" stroke-width="4"/>`;
 else if(name==='handpose-L')b=handGlyph([true,true,false,false,false]);
 else if(name==='handpose-U')b=handGlyph([false,true,true,false,false])+line('M24 9h8');
 else {const n=['one','two','three','four','five'].indexOf(name.slice(9))+1;if(!n)throw Error('Missing hand design '+name);b=handGlyph(n===5?[true,true,true,true,true]:[false,...Array.from({length:4},(_,i)=>i<n)]);}
 return svg(name.replace(/-/g,' '),ink(b));
}
function mascot(pose){
 const walk={'walking-1':[-10,13,12,-12],'walking-2':[4,-4,-4,4],'walking-3':[13,-10,-12,12]}[pose]||[0,0,0,0];
 const jump=pose==='jump',quiet=pose==='mouth-closed';
 const limb=(x,y,r,d,fill)=>`<g transform="rotate(${r} ${x} ${y})"><path d="${d}" fill="${fill}" stroke="#153c50" stroke-width="3" stroke-linejoin="round"/></g>`;
 const body=`<g transform="translate(0 ${jump?-10:0})">
 ${limb(48,109,jump?20:walk[0],'M39 106h18v32q-8 10-23 3v-9l5-5z','#209d9c')}
 ${limb(80,109,jump?-20:walk[1],'M71 106h18l5 21v14q-15 7-23-3z','#209d9c')}
 ${limb(34,77,jump?135:walk[2],'M28 73q9-5 13 6l-8 27q-6 9-13 0z','#ffb849')}
 ${limb(94,77,jump?-135:walk[3],'M87 79q4-11 13-6l8 33q-7 9-13 0z','#ffb849')}
 <rect x="34" y="66" width="60" height="52" rx="19" fill="#27c9be" stroke="#153c50" stroke-width="3"/>
 <path d="M46 77h36v24H46z" fill="#e7fffa"/>
 <ellipse cx="64" cy="88" rx="13" ry="5" transform="rotate(-28 64 88)" fill="none" stroke="#169d9c" stroke-width="3"/>
 <circle cx="64" cy="88" r="4" fill="#ffb849"/>
 <path d="M64 27V17" stroke="#153c50" stroke-width="3"/><circle cx="64" cy="12" r="6" fill="#ffb849" stroke="#153c50" stroke-width="3"/>
 <rect x="21" y="29" width="86" height="43" rx="20" fill="#27c9be" stroke="#153c50" stroke-width="3"/>
 <rect x="30" y="37" width="68" height="26" rx="12" fill="#153c50"/>
 <path d="M43 46v6M82 46v6" stroke="#d1fff2" stroke-width="6" stroke-linecap="round"/>
 <path d="${quiet?'M58 55h12':'M58 53q6 7 12 0'}" fill="none" stroke="#d1fff2" stroke-width="2.5" stroke-linecap="round"/>
 <path d="M15 43v15M113 43v15" stroke="#ffb849" stroke-width="6" stroke-linecap="round"/>
 </g>`;
 return svg('Orbit '+pose,body,'0 -20 128 180');
}
const robotNames=`2rAnticlockwiseBack 2rAnticlockwiseForward 2rClockwiseBack 2rClockwiseForward angry back-L-motor back-R-motor back-robot black-black black-white blinking crying fast forward-L-motor forward-R-motor forward-robot happy left-robot nerdy normal quarky-backward quarky-block quarky-category quarky-forward quarky-led-block quarky-led-category quarky-led-clearScreen quarky-led-colourMatrix quarky-led-displayText quarky-led-setLED quarky-playSound quarky-rotateLeft quarky-rotateRight quarky-runRobot quarky-setSpeed quarky-sound-1 quarky-sound-2 quarky-sound-3 quarky-sound-4 quarky-sound-5 quarky-sound-6 quarky-stopRobot quarky-whenButtonPressed quarky-whenTouchPressed rAnticlockwiseBack rAnticlockwiseForward rClockwiseBack rClockwiseForward right-robot slow thinking touch-pin-1 touch-pin-2 touch-pin-3 touch-pin-4 touch-pin-5 white-black white-white wizbot-! wizbot-advanced-block wizbot-advanced-buttonPressed wizbot-advanced-category wizbot-advanced-diagonalBack wizbot-advanced-diagonalForward wizbot-advanced-drawArc wizbot-advanced-rotateDirectionLeft wizbot-advanced-rotateDirectionRight wizbot-advanced-runLeftMotor wizbot-advanced-runRightMotor wizbot-advanced-runRobot wizbot-advanced-setSpeed wizbot-advanced-switchToDrawMode wizbot-advanced-switchToGridMode wizbot-back wizbot-backWithSteps wizbot-block wizbot-board wizbot-category wizbot-fast wizbot-forward wizbot-forwardWithSteps wizbot-left wizbot-leftWithSteps wizbot-line-block wizbot-line-calibrateir wizbot-line-category wizbot-line-doLineFollowing wizbot-line-IRDetection wizbot-line-moveServo wizbot-maxx-board wizbot-normal wizbot-offLED wizbot-play wizbot-playNote wizbot-repeat wizbot-right wizbot-rightWithSteps wizbot-run-back wizbot-run-forward wizbot-run-left wizbot-run-right wizbot-setLED wizbot-sound1 wizbot-sound2 wizbot-sound3 wizbot-sound4 wizbot-sound5 wizbot-sound6 wizbot-stopRobot wizbot-switchToDrawModeToggle wizbot-switchToGridModeToggle wizbot-whenButtonPressed`.split(' ');
const handNames=`camera-flip camera-off camera-on guess-sign handpose-five handpose-four handpose-L handpose-ok handpose-one handpose-three handpose-thumbs-down handpose-thumbs-left handpose-thumbs-right handpose-thumbs-up handpose-two handpose-U hide-hand_detection show-hand_detection track-index-finger track-little-finger track-middle-finger track-palm track-ring-finger track-thumb`.split(' ');
const poses=['standing','walking-1','walking-2','walking-3','mouth-closed','jump'];
const envelope=(color,open=false)=>`<g color="${color}"><path d="${open?'M9 25 32 8l23 17v27H9z':'M9 17h46v35H9z'}" fill="currentColor"/>${open?'<path d="M20 22h24v22H20z" fill="#fff"/><path d="m9 25 23 16 23-16v27H9z" fill="currentColor" opacity=".8"/>':'<path d="m10 18 22 17 22-17M10 51l15-15m29 15L39 36" fill="none" stroke="#fff" stroke-width="2.5"/>'}</g>`;
const mascotGlyph=`<g transform="translate(8 3) scale(.75)">${robot()}</g>`;
const core={
 right:arrow('right'),left:arrow('left'),up:arrow(),down:arrow('down'),cw:repeat(),ccw:`<g transform="translate(64 0) scale(-1 1)">${repeat()}</g>`,hop:line('M16 52V17q16-25 32 0v35M8 44l8 8 8-8m16 0 8 8 8-8'),home:line('M10 32 32 10l22 22M18 29v25h28V29M28 54V39h8v15'),
 speed:speed(2),goto:line('M32 54S10 36 10 22a22 22 0 0 1 44 0c0 14-22 32-22 32z')+circle(32,24,6),random:rect(13,13,38,38,7)+circle(23,23,3)+circle(41,41,3)+circle(32,32,3),
 say:rect(7,10,50,34,8)+line('M17 44v11l14-11M17 22h29M17 31h21'),show:mascotGlyph,hide:mascotGlyph+line('M10 10l45 45'),grow:mascotGlyph+text('+',53,19,21),shrink:mascotGlyph+text('−',53,19,21),size:mascotGlyph+line('M6 16v35m-4-4 4 4 4-4'),next:mascotGlyph+arrow('right',52,45,.4),costume:mascotGlyph+line('M44 9h12v12M56 9 45 20'),flip:mascotGlyph+line('M8 10v44M4 20l4-4 4 4'),
 flag:line('M15 57V9')+'<path d="M17 10c14-8 18 8 34 0v26c-16 8-20-8-34 0z" fill="#46b44b"/>',tap:handGlyph([false,true,false,false,false])+line('M16 5l4 4M34 3v5M45 9l-5 3'),bump:mascotGlyph+line('M53 10v44M48 29h8'),receive:envelope('#39d8ff',true),send:envelope('#39d8ff'),key:rect(9,13,46,38,6)+text('A',32,40,22),ifkey:rect(9,13,46,38,6)+text('↵',32,40,22),repeat:repeat(),forever:line('M32 32c-30-35-39 35 0 0s39 35 0 0'),stop:stop(),scene:rect(9,22,46,31,3)+line('M9 22V10h46v12M16 10l8 12M32 10l8 12M48 10l7 10'),
 play:line('M8 24h10l14-12v40L18 40H8zM41 22q12 10 0 20M47 15q20 17 0 34'),instrument:note(),note:note(),speak:text('T',24,43,35)+line('M42 16q16 16 0 32'),quiet:note()+line('M8 8l48 48'),pendown:pencil()+arrow('down',13,23,.4),penup:pencil()+arrow('up',13,23,.4),stamp:line('M15 45h34v11H15zM22 45l4-12c-14-24 26-24 12 0l4 12'),clear:line('m9 36 22-26 25 21-21 25H23zM22 22l25 21M13 56h42'),width:line('M12 16h40')+'<path d="M12 32h40M12 49h40" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>',ink:pencil()+circle(49,49,9,'#31d7c7'),extension:rect(10,17,40,37,5)+line('M30 17V9M26 9h8M43 9h16M51 1v16'),bear:mascotGlyph
};
const coreCategories=[core.right+line('M9 14h18M9 21h11'),line('M23 12 10 22l9 12 5-4v24h16V30l5 4 9-12-13-10q-9 9-18 0z'),core.flag,line('M13 49h38v8H13zM32 48V26')+circle(32,19,10),core.play,pencil()];
coreCategories.forEach((b,i)=>core['cat'+i]=b);
const write=(file,content)=>{const p=path.join(root,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);};
for(const name of robotNames)write('web/junior/art/robots/'+name+'.svg',robotIcon(name));
for(const name of handNames)write('web/junior/art/hands/'+name+'.svg',handIcon(name));
for(const pose of poses)write('web/junior/art/tobi/'+pose+'.svg',mascot(pose));
for(const [name,b]of Object.entries(core))write('web/junior/art/'+name+'.svg',svg(name,ink(b)));
write('web/junior/art/quarky-board.svg',board('quarky'));
write('web/junior/art/wizbot-board.svg',board('wizbot'));
for(const [color,hex] of Object.entries({blue:'#16b6df',red:'#ef584e',purple:'#854fea',green:'#53b831',magenta:'#dd39b5',orange:'#f39217'}))for(const kind of ['send','receive'])write(`web/junior/picker-art/${kind}-${color}.svg`,svg(kind+' '+color,envelope(hex,kind==='receive')));
for(const [name,n]of [['slow',1],['normal',2],['fast',3]])write(`web/junior/picker-art/speed-${name}.svg`,svg(name,ink(speed(n))));
for(let i=1;i<=6;i++)write(`web/junior/picker-art/width-${i}.svg`,svg('Pen width '+i,`<path d="M12 32h40" fill="none" stroke="#fff" stroke-width="${i*2}" stroke-linecap="round"/>`));
for(const key of ['left','up','right','down','space','a','w','d','s'])write(`web/junior/picker-art/key-${key}.svg`,svg(key,ink(['left','up','right','down'].includes(key)?arrow(key):key==='space'?line('M12 27v15h40V27'):text(key.toUpperCase(),32,45,36))));
for(const kind of ['bump','random'])for(const position of ['left','top','right','bottom',kind==='bump'?'any':'stage'])write(`web/junior/picker-art/${kind}-${position}.svg`,svg(kind+' '+position,ink(rect(7,7,50,50,5)+(['any','stage'].includes(position)?circle(32,32,7):arrow({top:'up',bottom:'down',left:'left',right:'right'}[position],32,32,.65)))));
write('web/junior/art/body-extension.svg',svg('Hand tracking','<rect width="540" height="336" rx="22" fill="#153c50"/><circle cx="270" cy="160" r="125" fill="#147c82"/><g transform="translate(168 45) scale(3.2)">'+ink(handGlyph())+'</g>','0 0 540 336'));
write('web/junior/art/face-extension.svg',svg('Face detection','<rect width="540" height="336" rx="22" fill="#153c50"/><circle cx="270" cy="168" r="125" fill="#a85672"/><g transform="translate(174 70) scale(3)">'+ink(face('happy'))+'</g>','0 0 540 336'));
const provenance=`# Original Blocks Orbit artwork\n\nGenerated from original SVG geometry in scripts/generate-orbit-art.cjs on 11 December 2026. No PictoBlox image bytes or traced paths are used. Distributed under the repository AGPL-3.0-only license.\n\nHardware names identify supported devices; schematic illustrations do not imply manufacturer endorsement. Historical filenames are retained for saved-project compatibility. The art/tobi paths now contain Orbit, the Blocks Orbit robot mascot.\n`;
for(const dir of ['robots','hands','tobi'])write('web/junior/art/'+dir+'/PROVENANCE.md',provenance);
write('web/junior/art/PROVENANCE.md',provenance);
write('web/junior/picker-art/PROVENANCE.md',provenance);
console.log(JSON.stringify({robotIcons:robotNames.length,handIcons:handNames.length,mascotPoses:poses.length}));
