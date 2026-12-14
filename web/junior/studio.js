import {legacyAssets,legacySounds} from './media-compatibility.js';
import {robotGroups,robotConditions,isRobot,robotSpecs,robotMenus,robotValue} from './robot-blocks.js';
import {robotPicker} from './robot-ui.js';
import {robotCategoryImage,robotBlockImage} from './robot-art.js';
import {groups,faceGroup,bodyGroup,definitions,hats,costumes,backgrounds,freshProject,freshScene,freshSprite,clamp,validProject} from './blocks.js';
import {camera} from './camera.js';
import {layout,colors,decorate,displayValue,keyPicker,selectedArt} from './palette.js';
import {panel,optionsPicker,numberPicker,positionPicker,notePicker} from './controls.js';
import {groupOps,groupEnd,balanceGroups,selectionEnd,tailEnd} from './structure.js';
import {instruments,playNote,playClip,stopNotes,speakText,stopSpeech} from './audio.js';
import {library} from './library-catalog.js';
import {libraryView} from './library-view.js';
import {paintEditor} from './paint.js';
import {transportIcon} from './ui-icons.js';
import {tobiImage,characterCostumes,applyCostume,sameCostume} from './tobi-costumes.js';
import {showExtensions} from './extensions.js';
import {faceOptions,faceIcon,facePicture} from './face-ui.js';
import {bodyOptions,bodyIcon,bodyPicture} from './body-ui.js';
import {findBlockDrop} from './block-drop.js';
import {drawPenLine} from './pen.js';
import {installBoardControls} from './boards.js';
import {boardCharacterKey,boardCharacterCostume} from './board-characters.js';
import {speedFactor,moveDuration,turnDuration,hopDuration,hopOffset,wrapPosition,randomPosition} from './motion.js';
import {createActorGeometry} from './actor-geometry.js';

let robots;
let wizbotMode="grid";
const paletteExtras=new Map();
const paletteValues=new Map();
const bearUrl=tobiImage('standing');
const soundLibrary={};
for(const item of library.sounds)soundLibrary[item.name]=item.asset;
const assetUrl=asset=>asset?'/internalapi/asset/'+(legacyAssets[asset]||asset)+'/get/':null;
const costumeUrl=a=>a.image||assetUrl(a.asset)||tobiImage(a.builtin)||(['arduino','esp32','microbit'].includes(a.boardCharacter)&&!a.icon?'./art/'+a.boardCharacter+'-board.svg':null)||(a.icon==='🐻'?bearUrl:null);

const $ = id => document.getElementById(id);
const canvas = $('stage'), ctx = canvas.getContext('2d');
const drawing = document.createElement('canvas');
drawing.width = 800; drawing.height = 600;
const pen = drawing.getContext('2d');
const draftKey = 'orbit.junior.project.v1';
let project = freshProject(), sceneIndex = 0, spriteIndex = 0;
try { const saved = JSON.parse(localStorage.getItem(draftKey)); if (validProject(saved)) project = saved; } catch {}
let legacyMediaNoticeShown=false;
function noteLegacyMedia(){
 const linked=item=>item&&!item.image&&Object.hasOwn(legacyAssets,item.asset);
 const oldImage=project.scenes.some(s=>linked(s)||s.sprites.some(a=>linked(a)||(a.costumes||[]).some(linked)));
 const oldSound=project.scenes.some(s=>s.sprites.some(a=>a.scripts.some(t=>t.blocks.some(b=>b.op==='play'&&legacySounds[b.v]&&!soundLibrary[b.v]))));
 if((oldImage||oldSound)&&!legacyMediaNoticeShown){legacyMediaNoticeShown=true;setTimeout(()=>dialog('Updated library media',document.createTextNode('This project refers to the former media library. Reviewed alternatives are displayed and played. Please check its characters, backdrops and sounds. Your saved file and uploaded media are unchanged.')),0);}
}
function normalizeProject(){noteLegacyMedia();for(const s of project.scenes)for(const a of s.sprites)for(const script of a.scripts){
 script.blocks=balanceGroups(script.blocks);
 if(script.blocks.some(b=>definitions.get(b.op)?.category==='Face detection')&&!groups.includes(faceGroup))groups.push(faceGroup);
 if(script.blocks.some(b=>definitions.get(b.op)?.category==='Human Body')&&!groups.includes(bodyGroup))groups.push(bodyGroup);
}}
normalizeProject();
let category = 0, selection = null, zoom = 1, grid = false;
let actors = [], generation = 0, audio, voices = new Set(), keys = new Set(), contacts = new Set();
let videoFrame;
const faceStatus=document.createElement('p');faceStatus.className='face-status';faceStatus.setAttribute('role','status');faceStatus.hidden=true;
faceStatus.textContent='Analyzing face… First use loads the face models.';canvas.parentElement.append(faceStatus);
camera.onChange=()=>draw();
const history = [], future = [];
const scene = () => project.scenes[sceneIndex];
const sprite = () => scene().sprites[spriteIndex];
const scripts = () => sprite().scripts;
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
const images = new Map();
function imageFor(url) {
 if(!url)return null;
 if(!images.has(url)){const img=new Image();img.onload=draw;img.src=url;images.set(url,img);}
 const img=images.get(url);return img.complete&&img.naturalWidth?img:null;
}
function uploadImage(apply) {
 const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';
 input.onchange=async()=>{try{
 const img=await createImageBitmap(input.files[0]);const c=document.createElement('canvas'),scale=Math.min(1,640/img.width,640/img.height);
 c.width=Math.max(1,img.width*scale);c.height=Math.max(1,img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();
 apply(c.toDataURL());$('dialog').close();}catch{alert('Choose a PNG, JPEG or WebP picture.');}};input.click();
}
async function paintImage(title,url,apply){dialog(title,await paintEditor(url,image=>{apply(image);$('dialog').close();}));}
async function capturePhoto(apply){
 let stream;
 try{
 stream=await navigator.mediaDevices.getUserMedia({video:true});const video=document.createElement('video');video.autoplay=true;video.muted=true;video.playsInline=true;video.srcObject=stream;video.className='capture-preview';
 const close=()=>stream.getTracks().forEach(t=>t.stop());
 dialog('Take a photo',video,button('Capture','Capture photo',()=>{if(!video.videoWidth)return;const c=document.createElement('canvas');c.width=480;c.height=360;c.getContext('2d').drawImage(video,0,0,480,360);close();apply(c.toDataURL());$('dialog').close();}));
 $('dialog').addEventListener('close',close,{once:true});await video.play();
 }catch{stream?.getTracks().forEach(t=>t.stop());alert('Camera is unavailable. Check camera permission.');}
}
async function recordSound() {
 let stream;
 try{stream=await navigator.mediaDevices.getUserMedia({audio:true});const rec=new MediaRecorder(stream), chunks=[];
 let data=null;
 const name=document.createElement('input');name.value='Recording '+((project.recordings?.length||0)+1);name.maxLength=70;name.setAttribute('aria-label','Recording name');
 const player=document.createElement('audio');player.controls=true;player.setAttribute('aria-label','Recording preview');
 const finish=()=>{if(rec.state==='recording')rec.stop();};
 const save=button('Save recording','Save recording',()=>{if(!data)return;const id='recording:'+crypto.randomUUID();edit(()=>{project.recordings??=[];project.recordings.push({id,name:name.value.trim()||'Recording',data});paletteValues.set('play',id);});$('dialog').close();});save.disabled=true;
 const end=button('Stop recording','Stop recording',()=>{finish();end.disabled=true;});
 const timeout=setTimeout(finish,10000);rec.ondataavailable=e=>chunks.push(e.data);
 rec.onstop=()=>{clearTimeout(timeout);stream.getTracks().forEach(t=>t.stop());
 const reader=new FileReader();reader.onload=()=>{data=reader.result;player.src=data;save.disabled=false;end.disabled=true;};reader.readAsDataURL(new Blob(chunks,{type:rec.mimeType}));};
 rec.start();dialog('Record sound · up to 10 seconds',name,end,player,save);$('dialog').addEventListener('close',()=>{finish();player.pause();},{once:true});
 }catch{stream?.getTracks().forEach(t=>t.stop());alert('Microphone recording is unavailable. Check microphone permission.');}
}
const copy = value => JSON.parse(JSON.stringify(value));
function persist() { try { localStorage.setItem(draftKey,JSON.stringify(project)); } catch { $('save').title = 'Browser storage full. Save a file.'; } }
function stopSound() {
 stopNotes();
 stopSpeech();
 for (const node of voices) { try {node.stop();} catch {} }
 voices.clear();
}
function stop() { if(robots)boardConnection.halt().catch(error=>console.warn('Robot stop:',error.message)); generation++; stopSound(); active.clear();executing.clear();highlightExecution();for(const a of actors)a.bubble='';camera.stop(); }
const active = new Map();
const executing = new Map();
function highlightExecution(){
 for(const el of $('scripts').querySelectorAll('.piece[data-script]')){
  const on=executing.get(spriteIndex+'/'+el.dataset.script)===Number(el.dataset.index);
  el.classList.toggle('executing',on);
  if(on)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 }
}
function resetStage() {
 stop(); contacts.clear(); pen.clearRect(0,0,800,600);
 actors = scene().sprites.map(a => ({...a,angle:0,size:1,visible:true,mirror:1,bubble:'',speed:1,ink:'#0000ff',down:false,instrument:1}));
 draw();
}
function paintActor(context,a) {
 context.save(); context.translate(a.x*40,600-a.y*40); context.rotate(a.angle*Math.PI/180);
 context.scale(a.mirror*a.size,a.size); context.font='100px "Segoe UI Emoji",sans-serif';context.textAlign='center';context.textBaseline='middle';
 const image=imageFor(costumeUrl(a));
 if(image){const scale=(a.boardCharacter?192:a.image||a.asset?120:192)/Math.max(image.width,image.height);context.drawImage(image,-image.width*scale/2,-image.height*scale/2,image.width*scale,image.height*scale);}
 else if(a.icon!=='🐻')context.fillText(a.icon,0,0);
 context.restore();
}
const geometry=createActorGeometry(paintActor,a=>{
 const url=costumeUrl(a),image=imageFor(url);
 return (url||a.icon)+'/'+(image?.naturalWidth||0)+'/'+(image?.naturalHeight||0);
});
function setSize(a,value){
 const image=imageFor(costumeUrl(a));
 const scale=image?(a.boardCharacter?192:a.image||a.asset?120:192)/Math.max(image.width,image.height):1;
 // Convert the displayed costume to the reference's 480 × 360 logical stage.
 const w=(image?image.width*scale:100)*.6,h=(image?image.height*scale:100)*.6;
 a.size=clamp(value,Math.min(1,Math.max(5/w,5/h)),Math.min(720/w,540/h));
}
function draw() {
 cancelAnimationFrame(videoFrame);faceStatus.hidden=!camera.busy;
 faceStatus.textContent=camera.analysisKind==='hands'?'Analyzing hand… First use loads the hand models.':'Analyzing face… First use loads the face models.';
 ctx.fillStyle=scene().color;ctx.fillRect(0,0,800,600);const bg=imageFor(scene().image||assetUrl(scene().asset));if(bg)ctx.drawImage(bg,0,0,800,600);ctx.drawImage(drawing,0,0);
 camera.draw(ctx,800,600);
 if(grid){ctx.strokeStyle='#7774';ctx.beginPath();for(let x=0;x<=800;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,600);}
 for(let y=0;y<=600;y+=40){ctx.moveTo(0,y);ctx.lineTo(800,y);}ctx.stroke();}
 for(const a of actors){if(!a.visible)continue;paintActor(ctx,a);
 if(a.bubble){
  ctx.font='22px sans-serif';ctx.textAlign='left';ctx.textBaseline='alphabetic';
  const lines=[];let line='';
  for(const char of String(a.bubble).slice(0,200)){
   if(char==='\n'||ctx.measureText(line+char).width>300){lines.push(line);line=char==='\n'?'':char;}else line+=char;
  }
  if(line||!lines.length)lines.push(line);
  const width=Math.max(44,...lines.map(l=>ctx.measureText(l).width+24)),height=lines.length*27+16;
  const bounds=geometry.bounds(a),anchorX=bounds?.right??a.x*40,anchorY=bounds?.top??600-a.y*40;
  const x=clamp(anchorX-12,2,798-width),y=clamp(anchorY-height-12,2,598-height);
  ctx.fillStyle='white';ctx.strokeStyle='#a0a0a0';ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(x,y,width,height,12);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(x+16,y+height-1);ctx.lineTo(x+10,y+height+10);ctx.lineTo(x+34,y+height-1);ctx.fill();ctx.stroke();
  ctx.fillStyle='#33243d';lines.forEach((l,i)=>ctx.fillText(l,x+12,y+28+i*27));
 }}
 if(camera.video.srcObject)videoFrame=requestAnimationFrame(draw);
}
function edit(change,reset=false) {
 history.push(JSON.stringify(project));if(history.length>50)history.shift();future.length=0;stop();
 change();persist();if(reset)resetStage();render();
}
function restore(from,to) {
 if(!from.length)return;to.push(JSON.stringify(project));project=JSON.parse(from.pop());sceneIndex=0;spriteIndex=0;selection=null;
 normalizeProject();resetStage();persist();render();
}
function button(text,title,click) {
 const b=document.createElement('button');b.type='button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.onclick=click;return b;
}
function dialog(title,...nodes) {
 $('dialog').classList.toggle('library-dialog',nodes.some(n=>n.classList?.contains('library-view')||n.classList?.contains('junior-paint')));
 $('dialogBack').hidden=!nodes.some(n=>n.classList?.contains('library-view'));
 $('heading').textContent=title;$('options').replaceChildren(...nodes);if(!$('dialog').open)$('dialog').showModal();
}
$('dialogClose').onclick=$('dialogBack').onclick=()=>$('dialog').close();
const outsideDialog=e=>{const r=$('dialog').getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
let dialogPointerOutside=false;
$('dialog').addEventListener('pointerdown',e=>{dialogPointerOutside=e.target===$('dialog')&&outsideDialog(e);});
$('dialog').addEventListener('click',e=>{if(dialogPointerOutside&&e.target===$('dialog')&&outsideDialog(e))$('dialog').close();dialogPointerOutside=false;});
$('dialog').addEventListener('close',()=>{if($('heading').textContent==='Sound library')stopSound();});
const spriteCostumes=characterCostumes;
function addCostume(a,c){edit(()=>{a.costumes=[...spriteCostumes(a),c];applyCostume(a,c);},true);}
function soundPicker(anchor,current,set){
 const {box,open,dismiss}=panel(anchor,'Choose sound','#d65cd6');box.classList.add('sound-picker');
 const heading=document.createElement('div');heading.className='sound-picker-heading';
 const title=document.createElement('strong');title.textContent='Choose sound';heading.append(title,button('×','Close sound picker',dismiss));
 box.addEventListener('toggle',()=>{if(!box.matches(':popover-open'))stopSound();});
 const search=document.createElement('input');search.type='search';search.placeholder='Search sounds';search.setAttribute('aria-label','Search sounds');
 const list=document.createElement('div');list.className='sound-list';
 const render=()=>{list.replaceChildren();const all=[...Object.keys(soundLibrary).map(name=>({id:name,name})),...(project.recordings||[])];if(project.recording)all.push({id:'recording',name:'Recording'});
 for(const item of all.filter(i=>i.name.toLowerCase().includes(search.value.toLowerCase()))){const row=document.createElement('div');const choose=button(item.name,item.name,()=>{dismiss();set(item.id);});choose.setAttribute('aria-pressed',item.id===current);row.append(choose,button('▶','Preview '+item.name,()=>previewSound(item.id)));list.append(row);}};
 search.oninput=render;box.append(heading,search,list,button('Record','Record a new sound',()=>{dismiss();recordSound();}));render();open();
}
function openLibrary(kind,apply){
 if(kind==='sounds'){stopSound();return window.OrbitSoundLibrary.open({onChoose:item=>apply({name:item.name,asset:item.md5ext}),label:'Choose'});}
 const items=library[kind];
 if(kind==='sounds'&&!items.length)return dialog('Sound library',document.createTextNode('Bundled sounds are unavailable for now. Use Record to add your own sound.'));
 dialog(kind==='sounds'?'Sound library':kind==='sprites'?'Character library':'Backdrop library',libraryView(items,item=>{apply(item);$('dialog').close();},{image:kind==='sounds'?null:item=>assetUrl(item.asset||item.costumes[0].asset),preview:kind==='sounds'?item=>previewSound(item.name):null}));
}
function audioError(error){dialog('Could not play audio',document.createTextNode(error.message||'Please try the sound again.'));}
function previewSound(value){stopSound();playSound(value).catch(audioError);}
async function playSound(value){
 const recording=project.recordings?.find(r=>r.id===value);
 const url=recording?.data||(value==='recording'?project.recording:Object.hasOwn(soundLibrary,value)?assetUrl(soundLibrary[value]):legacySounds[value]?assetUrl(legacySounds[value].asset):null);
 if(!url)throw Error('This sound is unavailable. Choose a recording from the sound library or record your own sound.');
 await playClip(url);
}
function choose(title,values,fn) {
 dialog(title,...values.map(v=>button(v,v,()=>{$('dialog').close();fn(v);})));
}
function valueFor(block,anchor,source) {
 const d=definitions.get(block.op),input=document.createElement('input');
 const choices={speed:['slow','normal','fast'],costume:costumes,instrument:['sine','square','triangle','sawtooth'],play:Object.keys(soundLibrary),send:['red','blue','green','yellow'],receive:['red','blue','green','yellow']};
 const set=v=>{if(source)edit(()=>{block.v=v;});else{paletteValues.set(block.op,v);render();}};
 const hue=colors[layout.findIndex(row=>row.includes(block.op))]||d.color;
 if(isRobot(block.op))return robotPicker(anchor,d,block,set);
 if(block.op==='scene'){
  const destinations=project.scenes.map((s,i)=>({value:i+1,title:s.name,image:s.image||assetUrl(s.asset)})).filter(item=>item.value!==sceneIndex+1);
  if(destinations.length)return optionsPicker(anchor,d.label,hue,destinations,block.v??d.value,set,'scene');
  const {box,open,dismiss}=panel(anchor,d.label,hue);box.classList.add('scene');
  const message=document.createElement('p');message.textContent='No other scenes yet.';
  box.append(message,button('Add another scene','Add another scene',()=>{dismiss();$('addScene').click();}));open();return;
 }
 if(bodyOptions[block.op])return optionsPicker(anchor,d.label,hue,bodyOptions[block.op].map(([value,title,icon])=>({value,title,symbol:'',image:bodyIcon(icon)})),block.v??d.value,set,'face-icons');
 if(faceOptions[block.op])return optionsPicker(anchor,d.label,hue,faceOptions[block.op].map(([value,title,icon])=>({value,title,symbol:['follow','ifexpression'].includes(block.op)?'':title,image:faceIcon(icon)})),block.v??d.value,set,['follow','ifexpression'].includes(block.op)?'face-icons':'face-options');
 if(block.op==='key'||block.op==='ifkey')return keyPicker(anchor,block.v,set);
 if(block.op==='goto')return positionPicker(anchor,hue,block.v,set);
 if(block.op==='note')return notePicker(anchor,hue,block.v,set,n=>playNote(n,paletteValues.get('instrument')??actors[spriteIndex]?.instrument).catch(audioError));
 if(block.op==='costume'){
  const list=spriteCostumes(sprite());
  return optionsPicker(anchor,d.label,hue,list.map((c,i)=>({value:'costume:'+i,title:c.name,image:costumeUrl(c),symbol:costumeUrl(c)?'':c.icon})),block.v,set,'costume');
 }
 if(block.op==='play')return soundPicker(anchor,block.v,set);
 if(block.op==='instrument')return optionsPicker(anchor,'Instrument',hue,instruments.map((item,i)=>({value:i+1,title:item.name,symbol:item.name})),block.v,set,'instrument');
 if(block.op==='goto'&&block.v==='home')input.placeholder='10,8';
 choices.play=Object.keys(soundLibrary);
 choices.width=[1,2,3,4,5,6];
 choices.bump=['top edge','left edge','any edge','right edge','bottom edge',...scene().sprites.filter(a=>a!==sprite()).map(a=>a.name)];
 choices.send=choices.receive=['blue','red','purple','green','magenta','orange'];
 choices.random=['top edge','left edge','stage','right edge','bottom edge'];
 if(project.recording)choices.play.push('recording');
 if(block.op==='ink')choices.ink=['#ea3323','#75fbfd','#5ac44d','#f6ca45','#ea33f7','#0000f5','#f2a93b','#010101','random'];
 if(choices[block.op]){
   const makeOption=value=>{
     const item={value};
     if(['send','receive','ink'].includes(block.op))Object.assign(item,{color:value,symbol:block.op==='ink'?'':'✉'});
     if(block.op==='ink'&&value==='random')Object.assign(item,{color:null,symbol:'',title:'Rainbow colors'});
     if(block.op==='bump'){const other=scene().sprites.find(a=>a.name===value);Object.assign(item,{image:other?costumeUrl(other):bearUrl,symbol:other?.name||({'top edge':'▔','left edge':'▏','any edge':'□','right edge':'▕','bottom edge':'▁'})[value]});}
     if(block.op==='speed'){item.image=bearUrl;item.symbol=({slow:'–',normal:'═',fast:'≡'})[value];}
     if(block.op==='random')item.symbol=({'top edge':'⤒','left edge':'⇤',stage:'⚲','right edge':'⇥','bottom edge':'⤓'})[value];
     if(block.op==='costume'&&value==='🐻')Object.assign(item,{image:bearUrl,title:'Orbit',symbol:''});
     if(block.op==='instrument')item.symbol=({sine:'🪈',square:'🎹',triangle:'🎶',sawtooth:'🎻'})[value];
     if(block.op==='width')item.symbol='●';
     if(block.op==='width')item.title=value+' pixels';
     const picture=selectedArt(block.op,value);
     if(picture){item.image=picture;item.color=null;item.symbol='';}
     return item;
   };
   return optionsPicker(anchor,d.label,hue,choices[block.op].map(makeOption),block.v,set,block.op==='ink'?'swatches':block.op);
 }
 if(typeof d.value==='number')return numberPicker(anchor,d.label,hue,block.v??d.value,set);
 input.type=typeof d.value==='number'?'number':block.op==='ink'?'color':'text';input.value=block.v;input.maxLength=120;
 const apply=button('Apply','Apply value',()=>{let v=input.value;if(input.type==='number'){v=Number(v);if(!Number.isFinite(v))return;}
 if(block.op==='goto'&&v!=='home'&&!/^\s*\d+\s*,\s*\d+\s*$/.test(v)){input.setCustomValidity('Enter home or x,y, for example 10,8');input.reportValidity();return;}
 set(v);$('dialog').close();});
 input.oninput=()=>input.setCustomValidity('');input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click();}};
 dialog(d.label,input,apply);input.focus();
}
let drag;
function tile(block,source) {
 const d=definitions.get(block.op),el=document.createElement('div');el.className='piece';el.style.setProperty('--hue',d.color);
 const glyph=button(d.glyph,d.label,()=>{if(suppress)return;if(source){selection=source;render();start(spriteIndex,source.script);}else insert(block);});
 glyph.className='glyph';
 glyph.onpointerdown=e=>{if(e.button!==0)return;suppress=false;e.preventDefault();glyph.setPointerCapture(e.pointerId);drag={block,source,x:e.clientX,y:e.clientY};};
 glyph.ondragstart=e=>e.preventDefault();
 el.append(glyph);decorate(el,block.op);
 if(isRobot(block.op)){el.dataset.op=block.op;el.classList.add('face-piece','robot-piece');if(hats.has(block.op))el.classList.add('robot-hat');if(robotConditions.has(block.op))el.classList.add('robot-condition');
  const src=robotBlockImage(block.op,block.v??d.value);if(src){const img=new Image();img.src=src;img.alt='';img.className='robot-glyph';glyph.replaceChildren(img);}
 }
 if(d.category==='Human Body'){
  el.dataset.op=block.op;el.classList.add('face-piece','body-piece');
  const img=new Image();img.src=bodyPicture(block.op,block.v??d.value);img.alt='';glyph.replaceChildren(img);
 }
 if(d.category==='Face detection'){
  el.dataset.op=block.op;el.classList.add('face-piece');
  const img=new Image();img.src=facePicture(block.op,block.v??d.value);img.alt='';glyph.replaceChildren(img);
 }
 const picture=selectedArt(block.op,block.v);
 if(picture){const icon=new Image();icon.src=picture;icon.alt='';icon.className='chosen-picture';glyph.replaceChildren(icon);}
 if(block.op==='say'||block.op==='speak'){
 const field=document.createElement('input');field.className='param';field.maxLength=120;field.value=block.v??d.value;field.setAttribute('aria-label',d.label+' text');
 field.onchange=()=>{if(source)edit(()=>block.v=field.value);else{block.v=field.value;paletteValues.set(block.op,field.value);}};el.append(field);
 }else if(typeof d.value==='number'&&!isRobot(block.op)&&!['note','instrument','width','scene'].includes(block.op)){
 const param=document.createElement('input');param.type='number';param.className='param number-param';param.value=block.v??d.value;param.setAttribute('aria-label',d.label+' value');
 param.onchange=()=>{const v=Number(param.value);if(!param.value.trim()||!Number.isFinite(v)){param.value=block.v??d.value;return;}if(source)edit(()=>block.v=v);else{block.v=v;paletteValues.set(block.op,v);}};
 param.onkeydown=e=>{if(e.key==='Enter')param.blur();};el.append(param);
 }else if(d.value!==undefined){const v=block.v??d.value;
 let label=isRobot(block.op)?robotValue(block.op,v):displayValue(block.op,v);if(block.op==='costume'&&String(v).startsWith('costume:'))label=spriteCostumes(sprite())[Number(String(v).slice(8))]?.name||'Costume';
 if(block.op==='scene')label=project.scenes[Number(v)-1]?.name||label;
 if(block.op==='play'&&String(v).startsWith('recording:'))label=project.recordings?.find(r=>r.id===v)?.name||'Recording';
 const param=button(label,d.label+' value',()=>valueFor(block,param,source));param.className='param';param.title=d.label+': '+v;
 if(robotSpecs[block.op]?.menu){param.textContent=block.op==='q_sound'?robotMenus.sound.find(o=>o.value===v)?.title||String(v):'▾';}
 if(robotSpecs[block.op]?.menu==='color'){param.textContent='▾';param.style.backgroundColor=v;param.style.color=['#ffffff','#ffc800','#00ffff','#00ff00'].includes(v)?'#172334':'white';}
 if(block.op==='ink'){
  if(v==='random'){param.dataset.colorMode='rainbow';param.title='Pen color: Rainbow colors';}
  else param.style.backgroundColor=v;
 }el.append(param);}
 if(block.op==='q_text'||block.op==='q_pattern'){
 const extra=source?block:paletteExtras.get(block.op)||{};
 const applyExtra=(key,v)=>{if(source)edit(()=>block[key]=v);else{paletteExtras.set(block.op,{...extra,[key]:v});render();}};
 const param=button(block.op==='q_text'?'●':String(extra.delay??1),block.op==='q_text'?'Text color':'Pattern delay seconds',()=>{
 if(block.op==='q_text')optionsPicker(param,'Text color',d.color,robotMenus.color,extra.color||'#ffc800',v=>applyExtra('color',v),'swatches');
 else numberPicker(param,'Pattern delay seconds',d.color,extra.delay??1,v=>applyExtra('delay',Math.max(0,Math.min(65,v))));
 });param.className='param robot-extra';if(block.op==='q_text')param.style.color=extra.color||'#ffc800';el.append(param);
 }
 if(source){el.dataset.script=source.script;el.dataset.index=source.index;if(selection?.script===source.script&&selection.index===source.index)el.classList.add('chosen');
 el.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();selection=source;cardMenu(el,'Block actions',button('Duplicate','Duplicate block',()=>edit(()=>{const b=scripts()[source.script].blocks;const end=selectionEnd(b,source.index);b.splice(end,0,...copy(b.slice(source.index,end)));})),button('Delete','Delete block',()=>deleteSelection()));};}
 return el;
}
function insert(block,source=null,target=null,point=null) {
 const movedEnd=source?tailEnd(scripts()[source.script].blocks,source.index):0;
 if(source&&target?.script===source.script&&target.index>=source.index&&target.index<movedEnd)return;
 edit(()=>{
 const list=scripts(),dest=target&&list[target.script];
 let index=target?.index ?? 0;
 let pieces=groupOps.has(block.op)?[copy(block),{op:'end'}]:[copy(block)];
 if(source){const original=list[source.script];pieces=original.blocks.splice(source.index,movedEnd-source.index);
 if(dest===original&&index>=movedEnd)index-=pieces.length;
 if(!original.blocks.length&&original!==dest)list.splice(list.indexOf(original),1);}
 let chain=dest;
 if(!chain && !point && !hats.has(block.op)){chain=list[selection?.script??list.length-1];
 const selected=chain?.blocks[selection?.index];if(selected){index=groupOps.has(selected.op)?groupEnd(chain.blocks,selection.index):selection.index+1;target={script:selection.script,index};}}
 if(!chain){chain={x:point?.x??30,y:point?.y??35+list.length*90,blocks:[]};list.push(chain);}
 if(!dest&&!target)index=chain.blocks.length;
 chain.blocks.splice(index,0,...pieces);selection={script:list.indexOf(chain),index};
 });
}
let suppress=false, ghost, dropMarker, dropElement;
function clearDropPreview(){dropMarker?.remove();dropMarker=null;dropElement?.classList.remove('drop-zone');dropElement=null;}
function dropAt(x,y){
 const r=$('scroll').getBoundingClientRect();
 return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom?findBlockDrop($('scripts'),scripts(),drag?.source,x,y,zoom):null;
}
window.addEventListener('pointermove',e=>{
 if(!drag||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!ghost)return;
 if(!ghost){ghost=document.createElement('div');ghost.className='ghost';ghost.append(tile(copy(drag.block)));document.body.append(ghost);
 if(drag.source){const end=tailEnd(scripts()[drag.source.script].blocks,drag.source.index);for(const el of $('scripts').querySelectorAll('.piece[data-script]'))if(+el.dataset.script===drag.source.script&&+el.dataset.index>=drag.source.index&&+el.dataset.index<end)el.classList.add('drag-source');}}
 ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
 clearDropPreview();const dest=dropAt(e.clientX,e.clientY);
 if(dest){dropMarker=document.createElement('div');dropMarker.className='block-drop-marker';dropMarker.setAttribute('aria-label','Connect block here');dropMarker.style.left=dest.x+'px';dropMarker.style.top=(dest.y-dest.height/2)+'px';dropMarker.style.height=dest.height+'px';document.body.append(dropMarker);dropElement=dest.element;dropElement.classList.add('drop-zone');}
});
function cancelDrag(){drag=null;ghost?.remove();ghost=null;clearDropPreview();$('scripts').querySelectorAll('.drag-source').forEach(el=>el.classList.remove('drag-source'));}
window.addEventListener('pointercancel',()=>{const wasDragging=!!drag;cancelDrag();if(wasDragging)suppress=true;});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag){cancelDrag();suppress=true;}});
window.addEventListener('pointerup',e=>{
 if(!drag){if(suppress)setTimeout(()=>suppress=false,0);return;}const item=drag,moved=!!ghost,dest=moved?dropAt(e.clientX,e.clientY):null;cancelDrag();if(!moved)return;
 suppress=true;setTimeout(()=>suppress=false,0);
 const hit=document.elementFromPoint(e.clientX,e.clientY);
 if(!hit?.closest('#scroll'))return;
 const rect=$('scripts').getBoundingClientRect();
 insert(item.block,item.source,dest,{x:Math.max(0,(e.clientX-rect.left)/zoom-20),y:Math.max(0,(e.clientY-rect.top)/zoom-18)});
});
function card(title,icon,selected,click,modify,preview,remove){
 const wrap=document.createElement('div');wrap.className='card-wrap';
 const b=button(icon,title,click);b.className='card'+(selected?' active':'');
 if(icon==='🐻'){const img=new Image();img.src=bearUrl;img.alt='';img.className='bear-thumb';b.replaceChildren(img);}
 const label=document.createElement('span');label.textContent=title;b.append(label);b.ondblclick=modify;wrap.append(b);
 if(preview)b.replaceChildren(preview,label);
 b.oncontextmenu=e=>{e.preventDefault();modify(e);};
 if(selected){const editButton=button('✎','Edit '+title,modify);editButton.className='card-edit';wrap.append(editButton);
 if(remove){const del=button('×','Delete '+title,remove);del.className='card-delete';wrap.append(del);}}return wrap;
}
function renderSequence(blocks,script,from=0,to=blocks.length){
 const nodes=[];
 for(let i=from;i<to;i++){
  const b=blocks[i];if(b.op==='end')continue;
  const el=tile(b,{script,index:i});
  if(groupOps.has(b.op)){
   const end=groupEnd(blocks,i);el.classList.add('group-piece');
   const body=document.createElement('div');body.className='group-body';body.dataset.script=script;body.dataset.end=end;body.setAttribute('aria-label',definitions.get(b.op).label+' body');
   body.append(...renderSequence(blocks,script,i+1,end));el.append(body);
   i=end;
  }
  nodes.push(el);
 }
 return nodes;
}
function deleteSelection(){if(selection)edit(()=>{const s=scripts()[selection.script];s.blocks.splice(selection.index,selectionEnd(s.blocks,selection.index)-selection.index);if(!s.blocks.length)scripts().splice(selection.script,1);selection=null;});}
function render() {
 const avatar=$('paperAvatar');const url=costumeUrl(sprite());avatar.replaceChildren();if(url)avatar.append(thumb(url));else avatar.textContent=sprite().icon;
 $('name').value=project.name;$('undo').disabled=!history.length;$('redo').disabled=!future.length;$('remove').disabled=!selection;
 $('cats').replaceChildren(...groups.map(([name,icon,color],i)=>{const b=button(icon,name,()=>{category=i;render();$('palette').scrollLeft=0;});b.style.setProperty('--hue',color);b.setAttribute('aria-pressed',i===category);return b;}));
 for(const b of $('cats').children){const src=robotCategoryImage(b.getAttribute('aria-label'));if(src){const img=new Image();img.src=src;img.alt='';img.className='robot-category-icon';b.replaceChildren(img);}}
   const faceButton=$('cats').querySelector('[aria-label="Face detection"]');
   if(faceButton){const img=new Image();img.src=faceIcon('analyze');img.alt='';img.width=28;img.height=28;faceButton.replaceChildren(img);}
 const bodyButton=$('cats').querySelector('[aria-label="Human Body"]');
 if(bodyButton){const img=new Image();img.src=bodyIcon('show-hand_detection');img.alt='';img.width=28;img.height=28;bodyButton.replaceChildren(img);}
 const add=button('🧩','Add extension',()=>{stop();draw();showExtensions(id=>{
 const group=id==='body'?bodyGroup:faceGroup;
 if(!groups.includes(group))groups.push(group);category=groups.indexOf(group);render();},{face:groups.includes(faceGroup),body:groups.includes(bodyGroup)});});add.className='extension';$('cats').append(add);
 [...$('cats').children].slice(0,6).forEach((b,i)=>{b.style.setProperty('--hue',colors[i]);b.style.backgroundImage='url(./art/cat'+i+'.svg)';b.classList.add('cat-art');});
 const order=layout[category]||groups[category][3].map(([op])=>op).filter(op=>!['w_grid','w_draw'].includes(op));
 $('palette').replaceChildren(...order.map(op=>tile({op,v:paletteValues.get(op)??definitions.get(op).value,...paletteExtras.get(op)})));
 if(groups[category][0]==='Wizbot'){
  const modes=document.createElement('div');modes.className='wizbot-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Wizbot movement mode');
  for(const mode of ['grid','draw']){
   const b=button('',mode==='grid'?'Grid mode':'Draw mode',()=>{
    wizbotMode=mode;render();syncWizbotMode();
   });b.setAttribute('aria-pressed',String(wizbotMode===mode));
   const img=new Image();img.src=robotBlockImage('w_'+mode);img.alt='';b.append(img);modes.append(b);
  }
  $('palette').prepend(modes);
 }
 if(groups[category][0]==='Sound'){
  const record=button('','Record sound',recordSound),libraryButton=button('','Choose library sound',()=>openLibrary('sounds',v=>{paletteValues.set('play',v.name);render();}));
  record.innerHTML=transportIcon('record');libraryButton.innerHTML=transportIcon('soundLibrary');
  record.className=libraryButton.className='sound-tool';$('palette').prepend(record,libraryButton);
 }
 $('scripts').style.zoom=zoom;$('scripts').replaceChildren(...scripts().map((script,i)=>{
 const row=document.createElement('div');row.className='chain';row.dataset.row=i;row.style.left=script.x+'px';row.style.top=script.y+'px';
 row.append(...renderSequence(script.blocks,i));return row;}));
 highlightExecution();
 $('sprites').replaceChildren(...scene().sprites.map((a,i)=>card(a.name,a.icon,i===spriteIndex,()=>{spriteIndex=i;selection=null;render();},e=>editSprite(i,e.currentTarget),costumeUrl(a)?thumb(costumeUrl(a)):null,scene().sprites.length>1?()=>edit(()=>{scene().sprites.splice(i,1);spriteIndex=0;selection=null;},true):null)));
 $('scenes').replaceChildren(...project.scenes.map((s,i)=>card(s.name,'🎞',i===sceneIndex,()=>selectScene(i),e=>editScene(i,e.currentTarget),sceneThumb(s),project.scenes.length>1?()=>edit(()=>{project.scenes.splice(i,1);sceneIndex=0;spriteIndex=0;selection=null;},true):null)));
}
function thumb(url){const img=new Image();img.alt='';img.src=url;img.className='bear-thumb';return img;}
function sceneThumb(s){
 const tile=document.createElement('div');tile.className='scene-thumb';tile.style.backgroundColor=s.color;
 if(s.image||s.asset)tile.append(thumb(s.image||assetUrl(s.asset)));
 for(const a of s.sprites){const icon=document.createElement('i');if(costumeUrl(a))icon.append(thumb(costumeUrl(a)));else icon.textContent=a.icon;
 icon.style.left=(a.x*5)+'%';icon.style.bottom=(a.y*100/15)+'%';tile.append(icon);}return tile;
}
function cardMenu(anchor,title,...actions){
 const {box,open,dismiss}=panel(anchor,title,'#60247d');box.classList.add('card-actions');
 for(const action of actions){action.addEventListener('click',dismiss,{capture:true});box.append(action);}open();
}
function editSprite(i,anchor){
 const a=scene().sprites[i];cardMenu(anchor,a.name,
 button('Duplicate','Duplicate character',()=>{edit(()=>{const duplicate=copy(a);duplicate.name=(a.name+' copy').slice(0,70);scene().sprites.push(duplicate);spriteIndex=scene().sprites.length-1;selection=null;},true);$('dialog').close();}),
 button('Export','Export character',()=>{const p=freshProject();p.name=a.name;p.scenes[0].sprites=[copy(a)];if(project.recording)p.recording=project.recording;if(project.recordings)p.recordings=copy(project.recordings);download(URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'})),a.name+'.orbitjr',true);$('dialog').close();}),
 button('Costumes','Choose costume',()=>costumeEditor(a)),
 button('Upload costume','Upload costume',()=>uploadImage(url=>addCostume(a,{name:'Uploaded costume',image:url,icon:''}))),
 button('Camera','Camera costume',()=>capturePhoto(image=>addCostume(a,{name:'Photo',image,icon:''}))),
 button('Paint costume','Paint costume',()=>paintImage('Paint costume',costumeUrl(a),url=>addCostume(a,{name:'Painted costume',image:url,icon:''}))),
 button('Rename','Rename',()=>{const n=prompt('Character name',a.name);if(n)edit(()=>a.name=n.slice(0,70));$('dialog').close();}),
 button('Delete','Delete',()=>{if(scene().sprites.length>1){edit(()=>{scene().sprites.splice(i,1);spriteIndex=0;selection=null;},true);}$('dialog').close();}));
}
function costumeEditor(a){
 const items=spriteCostumes(a),list=document.createElement('div');list.className='costume-list';
 items.forEach((c,i)=>{const card=document.createElement('div'),select=button(c.name,c.name,()=>{edit(()=>applyCostume(a,c),true);$('dialog').close();});
 const url=costumeUrl(c);if(url)select.prepend(thumb(url));else select.prepend(document.createTextNode(c.icon||''));
 card.append(select,button('✎','Rename costume '+c.name,()=>{const name=prompt('Costume name',c.name);if(name?.trim())edit(()=>{a.costumes=copy(items);a.costumes[i].name=name.trim().slice(0,70);});costumeEditor(a);}),button('×','Delete costume '+c.name,()=>{if(items.length<2)return;edit(()=>{a.costumes=copy(items);a.costumes.splice(i,1);applyCostume(a,a.costumes[0]);},true);costumeEditor(a);}));list.append(card);});
 dialog('Costumes',list,button('Library','Add costume from library',()=>openLibrary('sprites',item=>{edit(()=>{a.costumes=[...spriteCostumes(a),...item.costumes];},true);})),button('Upload','Upload costume',()=>uploadImage(url=>addCostume(a,{name:'Uploaded costume',image:url,icon:''}))),button('Paint','Paint a new costume',()=>paintImage('Paint costume',null,url=>addCostume(a,{name:'Painted costume',image:url,icon:''}))));
}
function editScene(i,anchor){
 cardMenu(anchor,'Scene settings',button('Duplicate','Duplicate scene',()=>{edit(()=>{const s=copy(project.scenes[i]);s.name=(s.name+' copy').slice(0,70);project.scenes.push(s);sceneIndex=project.scenes.length-1;spriteIndex=0;selection=null;},true);$('dialog').close();}),
 button('Rename','Rename scene',()=>{const name=prompt('Scene name',project.scenes[i].name);if(name?.trim())edit(()=>project.scenes[i].name=name.trim().slice(0,70));$('dialog').close();}),
 button('Backdrop color','Backdrop color',()=>choose('Backdrop',backgrounds,v=>edit(()=>{project.scenes[i].color=v;delete project.scenes[i].image;delete project.scenes[i].asset;},true))),
 button('Upload backdrop','Upload backdrop',()=>uploadImage(url=>edit(()=>project.scenes[i].image=url,true))),
 button('Camera','Camera backdrop',()=>capturePhoto(image=>edit(()=>project.scenes[i].image=image,true))),
 button('Backdrop library','Choose library backdrop',()=>openLibrary('backdrops',item=>edit(()=>{project.scenes[i].asset=item.asset;delete project.scenes[i].image;},true))),
 button('Paint backdrop','Paint backdrop',()=>paintImage('Paint backdrop',project.scenes[i].image||assetUrl(project.scenes[i].asset),url=>edit(()=>project.scenes[i].image=url,true))),
 button('Delete scene','Delete scene',()=>{if(project.scenes.length>1){edit(()=>{project.scenes.splice(i,1);sceneIndex=0;spriteIndex=0;selection=null;},true);}$('dialog').close();}));
}
function selectScene(i){sceneIndex=i;spriteIndex=0;selection=null;resetStage();render();}
function move(a,x,y) {
 x=clamp(x,0,20+1/24);y=clamp(y,0,15+1/24);
 drawPenLine(pen,a,x,y);
 a.x=x;a.y=y;
 const edges=[];
 const actorIndex=actors.indexOf(a);
 const touchingEdges=geometry.edges(a);
 for(const edge of ['left edge','right edge','bottom edge','top edge']){
 const touching=touchingEdges.includes(edge);
 const key='edge/'+actorIndex+'/'+edge;
 if(touching&&a.visible){if(!contacts.has(key)){contacts.add(key);edges.push(edge);}}else contacts.delete(key);
 }
 if(edges.length){const i=actors.indexOf(a);edges.forEach(edge=>trigger('bump',edge,i));trigger('bump','any edge',i);}
 for(const other of actors){if(other===a)continue;const i=actors.indexOf(a),j=actors.indexOf(other),key=[Math.min(i,j),Math.max(i,j)].join('/');
 const touching=geometry.touches(a,other);
 if(touching&&!contacts.has(key)){contacts.add(key);trigger('bump',other.name,i);trigger('bump',a.name,j);}
 if(!touching)contacts.delete(key);}
}
async function animate(a,update,duration,running){
 const begin=performance.now();
 if(duration<=0){if(running()){update(1);draw();}return;}
 while(running()){const progress=Math.min(1,(performance.now()-begin)/duration);update(progress);draw();if(progress===1)return;await pause(16);}
}
async function travel(a,dx,dy,steps,running){
 const x=a.x,y=a.y;
 await animate(a,t=>{
  const nx=wrapPosition(x+dx*t,'x'),ny=wrapPosition(y+dy*t,'y'),crossed=Math.abs(nx-a.x)>10||Math.abs(ny-a.y)>7.5;
  const down=a.down;if(crossed)a.down=false;move(a,nx,ny);a.down=down;
 },moveDuration(steps,a.speed),running);
}
function sound(note,wave='sine',duration=.2){
 try{audio??=new AudioContext();audio.resume().catch(()=>{});const osc=audio.createOscillator(),gain=audio.createGain();osc.type=wave;
 osc.frequency.value=440*2**((clamp(note,0,127)-69)/12);gain.gain.value=.09;gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
 osc.connect(gain);gain.connect(audio.destination);voices.add(osc);osc.onended=()=>{voices.delete(osc);osc.disconnect();gain.disconnect();};osc.start();osc.stop(audio.currentTime+duration);}catch{}
}
function trigger(op,value=null,only=null) {
 scene().sprites.forEach((a,i)=>{if(only!==null&&only!==i)return;a.scripts.forEach((s,j)=>{const b=s.blocks[0];if(b?.op===op&&(value===null||op==='bump'&&(!b.v||b.v==='any')||String(b.v).toLowerCase()===String(value).toLowerCase()))start(i,j,['flag','tap','receive'].includes(op));});});
}
async function start(i,j,restart=false){
 const token=generation,id=i+'/'+j;if(active.has(id)&&!restart)return;
 const runId=Symbol(id);active.set(id,runId);
 const running=()=>token===generation&&active.get(id)===runId;
 const a=actors[i],ops=copy(scene().sprites[i].scripts[j].blocks),loops=[];
 try{for(let k=0;k<ops.length&&running();k++){
 const {op,v}=ops[k],n=clamp(Number(v)||0,-999,999);
 if(op!=='end'){executing.set(id,k);highlightExecution();}
 if(isRobot(op)){
 const result=op.startsWith('h_')?await boardConnection.executeJunior(op,v):await robots.execute(op,v,ops[k]);if(!running())return;
 if(['h_read','h_analog','h_button','h_accel','h_temperature'].includes(op))a.bubble=String(result);
 if(op==='w_grid'||op==='w_draw'){wizbotMode=op==='w_grid'?'grid':'draw';render();}
 if(robotConditions.has(op)){const end=groupEnd(ops,k);if(!result)k=end;else loops.push({start:k,end,count:1});}
 }
 switch(op){
 case 'camera':case 'bodycamera':await camera.start(v??'on');break;
 case 'off':camera.stop();break;
 case 'analyze':case 'count':case 'follow':case 'expression':{
 const faces=await camera.analyze(op==='analyze'?(v??'show'):undefined);if(!running())return;
 if(op==='count')a.bubble=String(faces.length);
 if(op==='expression')a.bubble=faces.length?'Expression: '+faces[0].expression:'No face detected';
 if(op==='follow'&&faces.length){const p=camera.point(faces[0],v??'nose');if(p)move(a,p.x*20,(1-p.y)*15);}break;}
 case 'bodyanalyze':case 'bodyfollow':case 'bodysign':{
 const hands=await camera.analyzeHands(op==='bodyanalyze'?(v??'show'):undefined);if(!running())return;
 if(op==='bodysign')a.bubble=hands[0]?.sign||(hands.length?'Sign not recognized':'No hand detected');
 if(op==='bodyfollow'){const p=camera.handPoint(hands[0],v??'thumb');if(p)move(a,p.x*20,(1-p.y)*15);}break;}
 case 'right':case 'left':case 'up':case 'down':{
 const angle=a.angle*Math.PI/180,dx=op==='right'?n:op==='left'?-n:0,dy=op==='up'?n:op==='down'?-n:0;
 await travel(a,dx*Math.cos(angle)+dy*Math.sin(angle),-dx*Math.sin(angle)+dy*Math.cos(angle),n,running);break;}
 case 'cw':case 'ccw':{const angle=a.angle,delta=30*n*(op==='cw'?1:-1);await animate(a,t=>a.angle=angle+delta*t,turnDuration(delta,a.speed),running);break;}
 case 'heading':a.angle=30*n;break;
 case 'speed':a.speed=speedFactor(v);break;
 case 'hop':{const y=a.y;await animate(a,t=>move(a,a.x,wrapPosition(y+hopOffset(n,t),'y')),hopDuration(n),running);break;}
 case 'home':move(a,10,7.5);break;
 case 'goto':{if(v==='home')move(a,10,7.5);else{const [x,y]=String(v).split(',').map(Number);if(Number.isFinite(x)&&Number.isFinite(y))move(a,x,y);}break;}
 case 'random':{
 const {x,y}=randomPosition(v);move(a,x,y);draw();await pause(100);break;}
 case 'say':a.bubble=String(v);break;case 'show':a.visible=true;break;case 'hide':a.visible=false;break;
 case 'grow':setSize(a,a.size+n*.5);break;case 'shrink':setSize(a,a.size-n*(a.size>.5?.5:.1));break;case 'size':setSize(a,1);break;
 case 'flip':a.mirror*=-1;break;
 case 'next':case 'costume':{
 const list=spriteCostumes(scene().sprites[i]);
 const current=list.findIndex(c=>sameCostume(a,c));
 const index=op==='next'?(current+1)%list.length:String(v).startsWith('costume:')?Number(String(v).slice(8)):-1;
 if(list[index])applyCostume(a,list[index]);
 else if(op==='costume'){applyCostume(a,{icon:v});}break;}
 case 'send':trigger('receive',String(v).toLowerCase());break;case 'stop':stop();return;
 case 'wait':await pause(clamp(n,0,60)*1000);break;
 case 'repeat':case 'forever':case 'ifkey':case 'ifexpression':case 'ifhandsign':{
 const end=groupEnd(ops,k);
 let match=false;
 if(op==='ifexpression'){const faces=await camera.analyze();if(!running())return;match=faces[0]?.expression===(v??'happy');}
 if(op==='ifhandsign'){const hands=await camera.analyzeHands();if(!running())return;match=hands[0]?.sign===(v??'1');}
 const count=op==='forever'?Infinity:op==='repeat'?Math.floor(n):Number(['ifexpression','ifhandsign'].includes(op)?match:keys.has(String(v).toLowerCase()));
 if(count<=0){k=end;break;}loops.push({start:k,end,count});break;}
 case 'scene':{const target=clamp(Math.round(n)-1,0,project.scenes.length-1);if(target===sceneIndex)break;selectScene(target);trigger('flag');return;}
 case 'play':await playSound(v);break;case 'note':await playNote(n,a.instrument);break;
 case 'width':a.width=clamp(n,1,30);break;
 case 'instrument':a.instrument=clamp(Number(v)||1,1,21);break;
 case 'quiet':stopSound();break;case 'speak':await speakText(v);break;
 case 'pendown':a.down=true;break;case 'penup':a.down=false;break;case 'ink':a.ink=v;if(v==='random')a.inkHue=0;break;case 'stamp':paintActor(pen,a);break;case 'clear':pen.clearRect(0,0,800,600);break;
 }
 if(!running())return;
 draw();
 // Reference Looks blocks have their own delays. Speed changes affect motion,
 // not sounds, waits, conditions, messages, or pen blocks. Yield a frame so an
 // empty forever loop still permits Stop, input and other scripts to execute.
 await pause(['show','hide'].includes(op)?500:['costume','next'].includes(op)?150:16);
 while(loops.length){const loop=loops[loops.length-1];if(k<Math.min(ops.length-1,loop.end))break;
 if(--loop.count>0){k=loop.start;break;}loops.pop();}
 }}catch(error){if(running()){stop();draw();dialog('Could not run block',document.createTextNode(error.message));}}
 finally{if(running()){active.delete(id);executing.delete(id);highlightExecution();}}
}
function download(url,name,revoke=false){const link=document.createElement('a');link.href=url;link.download=name;link.click();if(revoke)setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('name').onchange=e=>edit(()=>project.name=e.target.value.slice(0,70)||'My Project');
$('new').onclick=()=>{if(confirm('Start a new Junior project?'))edit(()=>{project=freshProject();sceneIndex=0;spriteIndex=0;selection=null;},true);};
$('open').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const p=JSON.parse(await f.text());if(!validProject(p))throw Error();
 edit(()=>{project=p;normalizeProject();sceneIndex=0;spriteIndex=0;selection=null;},true);}catch{alert('Choose a valid Blocks Orbit Junior project.');}};
$('save').onclick=()=>download(URL.createObjectURL(new Blob([JSON.stringify(project)],{type:'application/json'})),project.name+'.orbitjr',true);
$('home').onclick=()=>{if(parent===window)location.href='/#welcome';else parent.postMessage('orbit-junior-home',location.origin);};
$('learn').onclick=()=>dialog('Junior Blocks',document.createTextNode('Choose a color, then drag picture blocks onto the dots. Drop beside a block to join it. Tap a number to edit it. Tap a stack to run it, or start with a flag and press the green flag. Double-click a character or scene card to edit it.'));
function createCharacter(c){edit(()=>{const a=freshSprite(c.name||'Character '+(scene().sprites.length+1),c.icon||'');Object.assign(a,c);scene().sprites.push(a);spriteIndex=scene().sprites.length-1;selection=null;},true);$('dialog').close();}
function createScene(props){edit(()=>{const s=freshScene('Scene '+(project.scenes.length+1));Object.assign(s,props);project.scenes.push(s);sceneIndex=project.scenes.length-1;spriteIndex=0;selection=null;},true);$('dialog').close();}
$('addSprite').onclick=()=>dialog('Add character',button('Character library','Choose character from library',()=>openLibrary('sprites',item=>createCharacter({name:item.name,asset:item.costumes[0].asset,costumes:item.costumes}))),button('Upload','Upload character',()=>uploadImage(image=>createCharacter({name:'Uploaded character',image}))),button('Paint','Paint character',()=>paintImage('Paint character',null,image=>createCharacter({name:'Painted character',image}))),...costumes.map(icon=>button(icon,icon,()=>createCharacter({icon}))));
$('addScene').onclick=()=>{
 const swatches=document.createElement('div');swatches.className='scene-backgrounds';
 const names=['White','Sky blue','Light green','Sand','Lavender','Night'];
 backgrounds.forEach((color,index)=>{
  const choice=button(names[index],names[index],()=>createScene({color}));
  const preview=document.createElement('span');preview.className='color-preview';preview.setAttribute('aria-hidden','true');preview.style.setProperty('--scene-color',color);
  choice.prepend(preview);swatches.append(choice);
 });
 dialog('New scene backdrop',button('Backdrop library','Choose backdrop from library',()=>openLibrary('backdrops',item=>createScene({asset:item.asset}))),button('Upload','Upload new backdrop',()=>uploadImage(image=>createScene({image}))),button('Paint','Paint new backdrop',()=>paintImage('Paint backdrop',null,image=>createScene({image}))),swatches);
};
$('undo').onclick=()=>restore(history,future);$('redo').onclick=()=>restore(future,history);
$('remove').onclick=deleteSelection;
for(const [id,value] of [['zoomIn',.15],['zoomOut',-.15],['zoomReset',0]])$(id).onclick=()=>{zoom=value?clamp(zoom+value,.5,2):1;render();};
$('run').onclick=()=>{resetStage();trigger('flag');};$('stop').onclick=()=>{stop();draw();};$('reset').onclick=resetStage;
$('grid').onclick=()=>{grid=!grid;draw();};$('snapshot').onclick=()=>download(canvas.toDataURL(),'stage.png');
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():canvas.requestFullscreen();
window.onkeydown=e=>{if(e.target.matches('input,select,textarea')||document.querySelector('dialog[open]')||e.target.closest('.jr-picker,.key-picker'))return;keys.add(e.key.toLowerCase());if(!e.repeat)trigger('key',e.key.toLowerCase());};
window.onkeyup=e=>keys.delete(e.key.toLowerCase());window.onblur=()=>keys.clear();
let held;
function xy(e){const r=canvas.getBoundingClientRect();return {x:clamp((e.clientX-r.left)/r.width*20,0,20),y:clamp((r.bottom-e.clientY)/r.height*15,0,15)};}
canvas.onpointerdown=e=>{
 if(e.button!==0||held)return;
 const p=xy(e),i=actors.findLastIndex(a=>geometry.atPoint(a,p.x*40,600-p.y*40));
 if(i<0)return;e.preventDefault();
 const actor=actors[i];held={i,p,actor,scene:scene(),origin:{x:actor.x,y:actor.y},clientX:e.clientX,clientY:e.clientY,pointerId:e.pointerId,moved:false};
 canvas.setPointerCapture(e.pointerId);
};
function dragActor(e){
 if(!held||e.pointerId!==held.pointerId)return;
 if(!held.moved){if(Math.hypot(e.clientX-held.clientX,e.clientY-held.clientY)<4)return;held.moved=true;stop();canvas.classList.add('dragging-actor');}
 const q=xy(e);
 held.actor.x=clamp(held.origin.x+q.x-held.p.x,0,20);
 held.actor.y=clamp(held.origin.y+q.y-held.p.y,0,15);
 draw();
}
function releaseActor(){
 const previous=held;held=null;canvas.classList.remove('dragging-actor');
 if(previous&&canvas.hasPointerCapture(previous.pointerId))canvas.releasePointerCapture(previous.pointerId);
 return previous;
}
function cancelActorDrag(){
 const previous=releaseActor();if(previous?.moved&&actors.includes(previous.actor)){Object.assign(previous.actor,previous.origin);draw();}
}
canvas.onpointermove=dragActor;
canvas.onpointerup=e=>{
 if(!held||e.pointerId!==held.pointerId)return;dragActor(e);
 const previous=releaseActor();if(previous.scene!==scene()||actors[previous.i]!==previous.actor)return;
 spriteIndex=previous.i;selection=null;
 if(previous.moved){const {x,y}=previous.actor;edit(()=>Object.assign(sprite(),{x,y}));}
 else{render();trigger('tap',null,spriteIndex);}
};
canvas.onpointercancel=canvas.onlostpointercapture=cancelActorDrag;
window.addEventListener('blur',cancelActorDrag);
window.addEventListener('keydown',e=>{if(held&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancelActorDrag();}},{capture:true});
document.querySelectorAll('button[title]:not([aria-label])').forEach(b=>b.setAttribute('aria-label',b.title));
for(const id of ['run','stop','reset','snapshot','grid','full'])$(id).innerHTML=transportIcon(id);
const headerMenus=[...document.querySelectorAll('.orbit-header details')];
for(const menu of headerMenus){
 menu.addEventListener('toggle',()=>{if(menu.open)headerMenus.forEach(other=>{if(menu!==other)other.open=false;});});
 menu.addEventListener('click',e=>{if(e.target.closest('button'))menu.open=false;});
}
document.addEventListener('pointerdown',e=>headerMenus.forEach(m=>{if(!m.contains(e.target))m.open=false;}));
document.addEventListener('keydown',e=>{if(e.key==='Escape')headerMenus.forEach(m=>m.open=false);});
for(const [id,target] of Object.entries({menuSave:'save',menuGrid:'grid',menuZoom:'zoomReset',menuUndo:'undo',menuRedo:'redo',menuDelete:'remove'}))$(id).onclick=()=>$(target).click();
window.addEventListener('pagehide',stop);
for(const [id,count] of [['xaxis',20],['yaxis',15]])for(let i=0;i<=count;i++){const s=document.createElement('span');s.textContent=id==='xaxis'?i:count-i;$(id).append(s);}
resetStage();render();
const boardConnection=installBoardControls($('board'),$('connect'));
 boardConnection.uploadJunior=scripts;
 robots=boardConnection.runtime;
 let lastBoard,lastCharacter,lastPhase='disconnected';
 function selectBoardCharacter(state){
  const key=boardCharacterKey(state),costume=boardCharacterCostume(key);
  if(!costume)return;
  const existing=scene().sprites.findIndex(a=>a.boardCharacter===key);
  if(existing>=0){spriteIndex=existing;selection=null;render();return;}
  if(scene().sprites.length>=100)return;
  edit(()=>{
   const a={...freshSprite(costume.name,''),...costume,boardCharacter:key,x:7,y:10};
   scene().sprites.unshift(a);spriteIndex=0;selection=null;
  },true);
 }

 function syncWizbotMode(){
  if(boardConnection.state.board?.id!=='wizbot'||boardConnection.state.phase!=='connected')return;
  robots.execute('w_'+wizbotMode).catch(error=>{if(error.name!=='AbortError')dialog('Could not set robot mode',document.createTextNode(error.message));});
 }
 boardConnection.subscribe(state=>{
 const justConnected=lastPhase!=='connected'&&state.phase==='connected';
 if(lastPhase==='connected'&&state.phase!=='connected'){generation++;robots.epoch++;active.clear();executing.clear();highlightExecution();}
 lastPhase=state.phase;
 const characterKey=boardCharacterKey(state)??null;
 if(characterKey!==lastCharacter){wizbotMode='grid';lastCharacter=characterKey;selectBoardCharacter(state);}
 const boardId=state.board?.id??null;
 if(boardId!==lastBoard){
  lastBoard=boardId;
  const selected=groups[category],prefix=boardId==='quarky'?'Quarky':boardId==='wizbot'?'Wizbot':boardId==='arduino'?'Arduino':boardId==='esp32'?'ESP32':boardId==='microbit'?'micro:bit':null;
  const visible=prefix?robotGroups.filter(g=>prefix==='Wizbot'?g[0]==='Wizbot':g[0].startsWith(prefix)):[];
  groups.splice(0,groups.length,...groups.filter(g=>!robotGroups.includes(g)),...visible);
  category=Math.max(0,groups.indexOf(visible[0]||selected));
  document.querySelectorAll('.jr-picker:popover-open').forEach(p=>p.hidePopover());render();
 }
 if(justConnected)syncWizbotMode();
 });
 boardConnection.onSensors((current,previous)=>{
 if(current.stop){stop();return;}
 if(boardConnection.state.phase!=='connected'||boardConnection.state.board.id!=='wizbot')return;
 if(current.buttons?.[6]&&!previous.buttons?.[6])$('run').click();
 current.buttons?.forEach((pressed,i)=>{if(pressed&&!previous.buttons?.[i])trigger('w_when',String(i+1));});
 });
