/* PictoBlox Python archives use project.json plus ppy/*.py (verified official example). */
(() => {
'use strict';
const A=OrbitProjectAssets,api=StudioPython;
async function image(url){
 const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Image cannot be decoded.'));img.src=url;});return img;
}
async function raster(bytes,format){
 if(!['svg','png','jpg','jpeg','webp','gif'].includes(format))throw Error('Unsupported costume format: '+format);
 if(format==='svg'){
  const xml=new DOMParser().parseFromString(new TextDecoder().decode(bytes),'image/svg+xml');
  if(xml.querySelector('parsererror,script,foreignObject'))throw Error('Unsupported active SVG content.');
  for(const el of xml.querySelectorAll('*'))for(const attr of [...el.attributes])if(/^on/i.test(attr.name)||(/href$/i.test(attr.name)&&!attr.value.startsWith('#'))||/url\s*\(\s*[^#]/i.test(attr.value))throw Error('SVG contains external or active content.');
 }
 const source='data:image/'+(format==='svg'?'svg+xml':format)+';base64,'+A.encode(bytes),img=await image(source);
 const c=document.createElement('canvas');c.width=Math.max(1,Math.min(2048,img.naturalWidth));c.height=Math.max(1,Math.min(2048,img.naturalHeight));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/png');
}
async function parse(buffer){
 if(buffer.byteLength>48000000)throw Error('Project archive exceeds 48 MB.');
 const zip=await JSZip.loadAsync(buffer);let total=0,count=0;
 for(const [path,entry]of Object.entries(zip.files)){
  if(entry.dir)continue;
  if(++count>1000||(entry._data?.uncompressedSize||0)>32000000||(total+=entry._data?.uncompressedSize||0)>96000000)throw Error('Expanded project exceeds import limits.');
  if(entry.unsafeOriginalName&&entry.unsafeOriginalName!==path)throw Error('Archive contains an unsafe file path.');
 }
 const own=zip.file('orbit-python.json');
 if(own){const p=JSON.parse(await own.async('string'));StudioSceneModel.normalize(p.scene);return {project:OrbitLibraryAudio.compactProject(p),warnings:[]};}
 if(!zip.file('project.json'))throw Error('Missing project.json.');
 const data=JSON.parse(await zip.file('project.json').async('string'));
 if(!Array.isArray(data.targets)||data.targets.length<2||data.targets.length>101)throw Error('Expected a Python project with a stage and sprites.');
 const files={},assets={};
 for(const [path,entry] of Object.entries(zip.files)){
  if(entry.dir||!path.startsWith('ppy/'))continue;
  const name=path.slice(4);if(!A.path(name))throw Error('Unsupported Python file path: '+name);
  if(/\.(py|txt|csv|json|md)$/i.test(name))files[name]=await entry.async('string');
  else assets[name]={data:await entry.async('base64'),type:'application/octet-stream'};
 }
 if(!Object.keys(files).some(n=>n.endsWith('.py')))throw Error('This archive does not contain Python scripts in ppy/. Block-only projects open in Blocks.');
 async function asset(item){const path=item.md5ext||item.assetId+'.'+item.dataFormat;if(!/^[\w.-]+$/.test(path)||!zip.file(path))throw Error('Missing asset: '+path);return zip.file(path).async('uint8array');}
 async function costumes(target){return Promise.all((target.costumes||[]).map(async c=>({n:c.name,e:'',img:await raster(await asset(c),String(c.dataFormat).toLowerCase())})));}
 async function sounds(target){return Promise.all((target.sounds||[]).map(async s=>({n:s.name,url:'data:audio/'+(s.dataFormat==='mp3'?'mpeg':s.dataFormat)+';base64,'+A.encode(await asset(s))})));}
 const stage=data.targets.find(t=>t.isStage);if(!stage)throw Error('Missing stage.');
 const backdrops=(await costumes(stage)).map(c=>({n:c.n,c:'url('+c.img+') center/cover'})),sprites=[],soundsBySprite={};
 for(const target of data.targets.filter(t=>!t.isStage)){
  const list=await costumes(target);soundsBySprite[target.name]=await sounds(target);
  sprites.push({n:target.name,x:target.x||0,y:target.y||0,dir:target.direction??90,size:target.size??100,visible:target.visible!==false,cosI:Math.max(0,Math.min(list.length-1,target.currentCostume||0)),costumes:list,blocks:[]});
 }
 const scene=StudioSceneModel.normalize({version:1,sprites,soundsBySprite,stageSounds:await sounds(stage),activeSprite:0,backdrops,backdropIndex:Math.max(0,Math.min(backdrops.length-1,stage.currentCostume||0)),sounds:soundsBySprite[sprites[0].n],volume:1,pitch:1,extensions:[],backpack:[]});
 const warnings=['Scripts are imported unchanged. PictoBlox-only modules may need adaptation. SVG costumes are rasterized; original rotation centers and block scripts are not imported.'];
 if(data.extensions?.length)warnings.push('Reference extension IDs: '+data.extensions.join(', ')+'. Enable the corresponding available Python libraries.');
 return {project:{format:'block-studio-python',version:1,name:'Imported Python project',files,assets,active:Object.keys(files).find(n=>n!=='Stage.py')||Object.keys(files)[0],scene},warnings};
}
async function create(project=api.getProject()){
 const p=await OrbitLibraryAudio.embedProject(project),scene=StudioSceneModel.normalize(p.scene),zip=new JSZip();
 function add(bytes,format){const hash=md5(bytes),path=hash+'.'+format;zip.file(path,bytes);return {assetId:hash,md5ext:path,dataFormat:format};}
 async function costume(c,backdrop=false){
  let url=c.img;
  if(!url){
   const canvas=document.createElement('canvas');canvas.width=backdrop?480:96;canvas.height=backdrop?360:96;const g=canvas.getContext('2d');
   if(backdrop){const match=/^url\((data:image\/[^)]+)\)/.exec(c.c);if(match){g.drawImage(await image(match[1]),0,0,480,360);}else{if(c.c&&!CSS.supports('color',c.c))throw Error('Paint gradient backdrops before exporting .sb3.');g.fillStyle=c.c||'#ffffff';g.fillRect(0,0,480,360);}}
   else{g.font='64px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(c.e||'',48,48);}
   url=canvas.toDataURL('image/png');
  }
  const img=await image(url),bytes=A.decode(url.split(',')[1]);
  return {...add(bytes,url.slice(11,url.indexOf(';'))),name:c.n,bitmapResolution:1,rotationCenterX:img.naturalWidth/2,rotationCenterY:img.naturalHeight/2};
 }
 async function sound(s){
  if(!s.url)throw Error('Record synthesized sounds as audio before exporting .sb3.');
  const b=await OrbitSounds.buffer(s),url=OrbitWaveform.wav(b);
  return {...add(A.decode(url.split(',')[1]),'wav'),name:s.n,format:'',rate:b.sampleRate,sampleCount:b.length};
 }
 const common={variables:{},lists:{},broadcasts:{},blocks:{},comments:{}};
 const targets=[{...common,isStage:true,name:'Stage',currentCostume:scene.backdropIndex,costumes:await Promise.all(scene.backdrops.map(c=>costume(c,true))),sounds:await Promise.all((scene.stageSounds||[]).map(sound)),volume:100,layerOrder:0,tempo:60,videoTransparency:50,videoState:'off',textToSpeechLanguage:null}];
 for(const [i,s] of scene.sprites.entries())targets.push({...common,isStage:false,name:s.n,currentCostume:s.cosI,costumes:await Promise.all(s.costumes.map(c=>costume(c))),sounds:await Promise.all((scene.soundsBySprite?.[s.n]||scene.sounds).map(sound)),volume:scene.volume*100,layerOrder:i+1,visible:s.visible,x:s.x,y:s.y,size:s.size,direction:s.dir,draggable:false,rotationStyle:'all around'});
 zip.file('project.json',JSON.stringify({targets,monitors:[],extensions:[],codingMode:'python',boardSelected:'None',meta:{semver:'3.0.0',vm:'0.2.0',agent:'Blocks Orbit'}}));
 for(const [name,source]of Object.entries(p.files))zip.file('ppy/'+name,source);
 for(const [name,item]of Object.entries(p.assets||{}))zip.file('ppy/'+name,A.decode(item.data));
 zip.file('orbit-python.json',JSON.stringify(p));
 return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
const input=document.createElement('input');input.type='file';input.accept='.sb3';input.hidden=true;document.body.append(input);
input.onchange=async()=>{try{if(!input.files[0])return;const {project,warnings}=await parse(await input.files[0].arrayBuffer());if(!await api.ask('Import Python .sb3','Replace this Python project? '+warnings.join(' '),undefined,['Import project']))return;api.loadMetadata(project);StudioScene.restore(project.scene);document.getElementById('pname').value=project.name||'Imported Python project';document.getElementById('pname').dispatchEvent(new Event('input'));window.tab('tP');api.notify('Python .sb3 imported. '+warnings.join(' '),'system');}catch(e){api.notify(e.message,'error');}finally{input.value='';}};
const menu=document.querySelector('.orbit-tools-panel');
for(const [id,title,action]of [['orbit-import-sb3','Import Python .sb3',()=>input.click()],['orbit-export-sb3','Export Python .sb3',async()=>{try{api.download((document.getElementById('pname').value||'project')+'.sb3',await create(),'application/zip');}catch(e){api.notify(e.message,'error');}}]]){
 const b=document.createElement('button');b.id=id;b.textContent=title;b.onclick=action;menu.append(b);
}
window.OrbitPythonArchive={parse,create};
})();
