// Exercise the actual browser ML pipeline without user projects, recordings or devices.
// Public MediaPipe test inputs stay under .cache. See the fixture list in
// https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/tasks/testdata/vision/BUILD
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'.cache/ml-condition-checks');
const {chromium}=require('../scratch-editor/node_modules/playwright');
const origin='http://localhost:8601';
const projectFixtures=path.join(root,'web/creative/tests/ml-fixtures');
const labels={pose:['pose','male_full_height_hands'],hand:['hand','fist'],image:['burger','cat'],audio:['low','high']};
const selected=process.argv.slice(2);
const kinds=selected.length?selected:Object.keys(labels);
async function main(){
 fs.mkdirSync(cache,{recursive:true});
 const inputs={};
 for(const kind of kinds){
  assert(Object.hasOwn(labels,kind));
  if(kind==='audio')continue;
  for(const name of [...labels[kind],...(kind==='hand'?['left_hands']:[])]){
   const file=name+'.jpg',dest=path.join(['hand','pose'].includes(name)?projectFixtures:cache,file);
   if(!fs.existsSync(dest)){
    const response=await fetch('https://storage.googleapis.com/mediapipe-assets/'+file);
    if(!response.ok)throw Error('Unavailable test fixture '+file);
    fs.writeFileSync(dest,Buffer.from(await response.arrayBuffer()));
   }
   inputs[name]='data:image/jpeg;base64,'+fs.readFileSync(dest).toString('base64');
  }
 }
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-background-timer-throttling']});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await page.addInitScript(()=>{
   window.captureAttempts=0;
   navigator.mediaDevices.getUserMedia=async()=>{window.captureAttempts++;throw Error('No devices in offline tests');};
  });
  await page.goto(origin+'/creative/tests/media-harness.html');
  const results=[];
  for(const kind of kinds){
   console.log('Testing '+kind);
   const result=await page.evaluate(async({kind,names,inputs})=>{
    const E=await import('/creative/ml-engine.js'),D=window.StudioMLData;
    const p=D.create(kind),audio=kind==='audio',images={};
    p.epochs=80;
    // For visual inputs [degrees, illumination multiplier, scale].
    // For tones [frequency ratio, amplitude, amplitude of seeded white noise].
    const training=audio?[[1,.5,0],[1,.23,0],[1,.12,.002],[1,.6,.012],[.99,.4,0],[1.01,.3,.006]]:
     [[0,1,1],[0,.9,1],[0,1.1,1],[3,1,.94],[-3,1,.94],[0,1,.9]];
    const variations=audio?{quiet:[1,.06,0],loud:[1,.86,0],noise:[1,.3,.025],pitch:[1.02,.42,.005]}:
     {dim:[0,.65,1],bright:[0,1.3,1],tilt:[12,1,.82],distance:[-6,.92,.76]};
    function tone(frequency,amp,noise){
     const rate=44100,buf=new ArrayBuffer(44+rate*2),v=new DataView(buf);
     const str=(n,s)=>Array.from(s,(c,i)=>v.setUint8(n+i,c.charCodeAt(0)));
     const int=(n,x)=>v.setUint32(n,x,true),short=(n,x)=>v.setUint16(n,x,true);
     str(0,'RIFF');int(4,buf.byteLength-8);str(8,'WAVEfmt ');int(16,16);short(20,1);short(22,1);
     int(24,rate);int(28,rate*2);short(32,2);short(34,16);str(36,'data');int(40,rate*2);
     let seed=123;
     for(let i=0;i<rate;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      v.setInt16(44+2*i,32767*(Math.sin(2*Math.PI*frequency*i/rate)*amp+noise*(seed/2147483648-1)),true);
     }
     return buf;
    }
    async function features(name,[a,b,c]){
     if(audio)return E.audioFeatures(tone((name==='low'?440:1600)*a,b,c));
     if(!images[name]){const im=new Image();im.src=inputs[name];await im.decode();images[name]=im;}
     const im=images[name],canvas=document.createElement('canvas');
     canvas.width=im.width;canvas.height=im.height;
     const g=canvas.getContext('2d');
     g.fillStyle='#808080';g.fillRect(0,0,im.width,im.height);
     g.translate(im.width/2,im.height/2);g.rotate(Math.PI*a/180);g.scale(c,c);
     g.filter='brightness('+b+')';g.drawImage(im,-im.width/2,-im.height/2);
     return E.visualFeatures(kind,canvas);
    }
    const report={kind,training:[],tests:[],errors:[]};
    try{
     for(const [k,name] of names.entries()){
      const group=p.classes[k];group.name=name;
      for(const settings of training){
       const x=await features(name,settings);
       if(x.length!==({image:1024,pose:99,hand:63,audio:2032})[kind]||!x.every(Number.isFinite))throw Error('Invalid features for '+name);
       group.samples.push({features:x});
      }
      report.training.push(group.samples.length);
     }
     const {model,artifacts}=await E.train(p);p.trained=artifacts;
     const saved=D.validate(JSON.parse(JSON.stringify(p)));
     const restored=await E.restore(saved.trained);
     async function evaluate(source,label,condition,settings){
      const row={label,source,condition};report.tests.push(row);
      try{
       const x=await features(source,settings);
       const first=await E.predict(model,artifacts,x),second=await E.predict(restored,saved.trained,x);
       const best=second.scores[0];
       row.actual=best.label;row.score=+best.score.toFixed(4);
       row.stable=first.scores.every((s,i)=>s.label===second.scores[i].label&&Math.abs(s.score-second.scores[i].score)<1e-5);
       row.ok=best.label===label&&row.stable;
      }catch(e){row.error=e.message;row.ok=false;}
     }
     try{
      for(const name of names)for(const [condition,settings] of Object.entries(variations))await evaluate(name,name,condition,settings);
      if(kind==='hand')await evaluate('left_hands','hand','other hand',[0,1,1]);
     }finally{model.dispose();restored.dispose();}
     if(kind==='pose'||kind==='hand'){
      const blank=document.createElement('canvas');blank.width=blank.height=320;
      try{await E.visualFeatures(kind,blank);report.errors.push('Detected landmarks on a blank frame');}
      catch(e){if(!/No (hand|body pose) detected/.test(e.message))throw e;}
     }
    }catch(e){report.errors.push(e.message);}
    return report;
   },{kind,names:labels[kind],inputs});
   results.push(result);
   fs.writeFileSync(path.join(cache,kind+'.json'),JSON.stringify(result,null,2));
   console.log(kind,result.tests.filter(x=>x.ok).length+'/'+result.tests.length,result.errors,result.tests.filter(x=>!x.ok));
  }
  assert.equal(await page.evaluate(()=>window.captureAttempts),0);
  assert.deepEqual(errors,[]);
  assert(results.every(r=>!r.errors.length&&r.tests.length&&r.tests.every(t=>t.ok)),'See .cache/ml-condition-checks for per-condition results');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
