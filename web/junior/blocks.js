import {robotGroups} from './robot-blocks.js';
// Each block has a stable project opcode, a pictogram, an accessible label and an optional value.
import {isTobiPose} from './tobi-costumes.js';
export const groups = [
 ['Motion','🏃','#498ef0',[
 ['right','➜','Move right',1],['left','⬅','Move left',1],['up','⬆','Move up',1],['down','⬇','Move down',1],
 ['cw','⟳','Turn clockwise',3],['ccw','⟲','Turn counterclockwise',3],['heading','↑','Set clock direction',3],['hop','⇡','Hop',3],['speed','🐇','Movement speed','normal'],
 ['home','⌂','Go home'],['goto','⚲','Go to grid position','10,8'],['random','⚄','Random position','stage']]],
 ['Looks','👕','#a367e9',[
 ['say','💬','Say','Hello!'],['show','☀','Show'],['hide','◌','Hide'],['grow','⊕','Grow',1],['shrink','⊖','Shrink',1],['size','＝','Reset size'],
 ['next','🎭','Next costume'],['costume','👕','Choose costume','costume:0'],['flip','⇆','Mirror']]],
 ['Events','⚑','#eab500',[
 ['flag','⚑','When green flag'],['tap','☝','When tapped'],['bump','💥','When touching','any'],['receive','✉','When message received','blue'],
 ['send','➤','Send message','red'],['key','⌨','When key pressed','a']]],
 ['Control','⌛','#f59b17',[
 ['wait','⌛','Wait seconds',1],['repeat','⟳','Repeat following blocks',10],['forever','∞','Forever'],['ifkey','⌨','If key held','ArrowLeft'],
 ['end','⏹','End group'],['stop','■','Stop all'],['scene','🎬','Go to scene',1]]],
 ['Sound','♪','#cd57cf',[
 ['play','♫','Play sound','Birdsong in the Forest'],['note','♬','Play MIDI note',48],['instrument','🎹','Instrument',1],['quiet','🔇','Stop sound'],['speak','🗣','Speak','Hello!']]],
 ['Pen','✎','#00a782',[
 ['pendown','✎','Pen down'],['penup','↥','Pen up'],['stamp','▣','Stamp'],['ink','🎨','Pen color','#0000ff'],['clear','⌫','Erase drawing'],['width','⌁','Line thickness',3]]]
];
export const faceGroup = ['Face detection','☺','#c74242',[
 ['camera','📹','CameraSwitch','on'],['analyze','◎','Analyse image','show'],['count','№','Count faces'],
 ['expression','☺','Guess emotion'],['follow','⌖','Move with face','nose'],['ifexpression','☺','When expression detected','happy']]];
export const bodyGroup = ['Human Body','✋','#c64342',[
 ['bodycamera','📹','Camera switch','on'],['bodyanalyze','✋','Analyse hand','show'],['bodyfollow','✋','Move with hand','thumb'],
 ['bodysign','✋','Guess finger sign'],['ifhandsign','✋','When sign detected','1']]];
export const definitions = new Map([...groups,faceGroup,bodyGroup,...robotGroups].flatMap(([category,icon,color,blocks]) =>
 blocks.map(([op,glyph,label,value]) => [op,{op,glyph,label,value,color,category}])));
// Keep projects saved with the former separate camera-off block readable.
definitions.set('off',{op:'off',glyph:'◼',label:'Turn camera off',color:'#c74242',category:'Face detection'});
export const hats = new Set(['flag','tap','bump','receive','key','w_when']);
export const costumes = ['🐻','🐱','🚀','🦊','🐢','🐰','🦋','🐳','⭐','🤖'];
export const backgrounds = ['#ffffff','#e8f9ff','#eaf7d9','#fff0d5','#e9dff8','#18243f'];
export const freshSprite = (name = 'Orbit', icon = '🐻') => ({name,icon,x:10,y:8,scripts:[]});
export const freshScene = (name = 'Scene 1') => ({name,color:'#ffffff',sprites:[freshSprite()]});
export const freshProject = () => ({format:'blocks-orbit-junior',version:1,name:'My Project',scenes:[freshScene()]});
export const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
export function validProject(p) {
 const string = x => typeof x === 'string' && x.length <= 200;
 const list = (xs,limit,test) => Array.isArray(xs) && xs.length <= limit && xs.every(x => x !== null && typeof x === 'object' && !Array.isArray(x) && test(x));
 const point = o => Number.isFinite(o.x) && Number.isFinite(o.y);
 const media = (v,prefix) => v == null || (typeof v==='string' && v.startsWith(prefix) && v.length<=3000000);
 const image = v => v == null || (typeof v==='string' && /^data:image\/(png|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length<=3000000);
 const asset = v => v == null || /^[a-f0-9]{32}\.(svg|png|jpg|wav|mp3)$/.test(v);
 const builtin = v => v == null || isTobiPose(v);
 const costume = c => string(c.name) && string(c.icon||'') && builtin(c.builtin) && asset(c.asset) && image(c.image);
 const recording = r => string(r.id) && string(r.name) && typeof r.data==='string' && media(r.data,'data:audio/');
 return p?.format === 'blocks-orbit-junior' && p.version === 1 && string(p.name) && media(p.recording,'data:audio/') && p.scenes?.length > 0 &&
 (p.recordings==null||list(p.recordings,50,recording)) &&
 list(p.scenes,100,s => string(s.name) && asset(s.asset) && image(s.image) && /^#[0-9a-f]{6}$/i.test(s.color) && s.sprites?.length > 0 &&
 list(s.sprites,100,a => (a.boardCharacter==null||['quarky','wizbot','maxx','arduino','esp32','microbit'].includes(a.boardCharacter)) && string(a.name) && string(a.icon) && builtin(a.builtin) && asset(a.asset) && image(a.image) &&
 (a.costumes==null||list(a.costumes,100,costume)) && point(a) && list(a.scripts,300,t =>
 point(t) && t.blocks?.length > 0 && list(t.blocks,500,b => definitions.has(b.op) &&
 (b.v == null || Number.isFinite(b.v) || string(b.v)) && (b.color==null||/^#[0-9a-f]{6}$/i.test(b.color)) && (b.delay==null||Number.isFinite(b.delay)&&b.delay>=0&&b.delay<=65)))));
}
