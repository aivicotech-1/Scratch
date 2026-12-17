// Run with the local development server on port 8601. No profile or personal media.
const {chromium}=require('../scratch-editor/node_modules/playwright');
const assert=require('node:assert/strict');
const origin='http://localhost:8601';
async function run(){
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.text().startsWith('CHECK '))console.log(m.text());});
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await page.addInitScript(()=>{
   window.attempts=0;
   navigator.mediaDevices.getUserMedia=async()=>{window.attempts++;throw Error('Capture disabled');};
  });
  await page.goto(origin+'/creative/tests/media-harness.html');
  const failures=await page.evaluate(async()=>{
   const E=await import('/creative/ml-engine.js'),R=await import('/creative/ml-runtime.js'),D=window.StudioMLData;
   const failed=[];
   function check(name,pass){
    console.log('CHECK '+(pass?'PASS ':'FAIL ')+name);
    if(!pass)failed.push(name);
   }
   // Draw original shapes over neutral backgrounds, with no shared photo data.
   function draw(kind,angle=0,gray=235,scale=1){
    const c=document.createElement('canvas');c.width=c.height=224;
    const g=c.getContext('2d');
    g.fillStyle='rgb('+[gray,gray,gray]+')';g.fillRect(0,0,224,224);
    g.translate(112,112);g.rotate(angle*Math.PI/180);g.scale(scale,scale);
    function rect(color,x,y,w,h,r=0){
     g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
    }
    if(kind==='Phone'){
     rect('#172029',-45,-90,90,180,12);rect('#568ca4',-40,-77,80,150,4);
     rect('white',-6,78,12,6,3);rect('black',-10,-86,20,4,2);
    }else if(kind==='Pen'){
     rect('#13235b',-7,-85,14,161,6);rect('#4168aa',-5,-32,5,103,2);
     rect('#8d999f',-10,-81,20,49,4);rect('#1f2736',-4,74,8,12);rect('#252525',-1,85,2,7);
    }else if(kind==='Bottle'){
     rect('#84c6d0',-14,-76,28,40,5);rect('#245898',-16,-85,32,15,4);
     rect('#7ec0cd',-34,-55,68,142,29);rect('#c2e4ea',-34,-25,68,109,10);
     rect('#159294',-34,-12,68,49);rect('white',-19,5,38,6,2);
    }else if(kind==='Notebook'){
     // A closed notebook with a dark phone-like border and ruled paper.
     rect('#344563',-51,-82,102,164,6);rect('#fff',-46,-78,92,140,3);rect('#444',-43,-81,5,157);
     for(let i=-60;i<55;i+=11)rect('#aaa',-32,i,68,1);
    }else if(kind==='Book'){
     rect('#c1521b',-78,-60,156,120,5);rect('#fff4d1',-71,-54,142,108,3);
     rect('#944516',-2,-55,4,110);
     for(let i=-40;i<48;i+=11)for(const x of [-64,10])rect('#78644e',x,i,51,2);
    }
    g.resetTransform();
    return c;
   }
   const names=['Phone','Pen','Bottle'],data={};
   async function add(name,image){
    const x=await E.visualFeatures('image',image);
    (data[name]??=[]).push({features:x});
   }
   async function train(kind,labels){
    const p=D.create(kind);
    p.classes=labels.map(name=>({name,id:D.id(),samples:data[name]}));
    const trained=await E.train(p);p.trained=trained.artifacts;trained.model.dispose();
    const saved=D.validate(JSON.parse(JSON.stringify(p)));
    await R.listModels();
    await new Promise((resolve,reject)=>{
     const open=indexedDB.open('blocks-orbit.ml.v1');
     open.onerror=()=>reject(open.error);
     open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('projects','readwrite');
      tx.objectStore('projects').put(saved);
      tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);
     };
    });
    return p.id;
   }
   for(const name of names){
    for(const a of [-30,0,30,60,90])await add(name,draw(name,a));
    console.log('CHECK extracted '+name);
   }
   const id=await train('image',names);
   for(const kind of [...names,'Book','Notebook','Blank']){
    for(const angle of [12,78]){
     const actual=await R.predict(id,'',{image:draw(kind,angle,angle===12?216:245,.92)});
     const known=names.includes(kind);
     check(kind+' '+angle+' predicted '+actual.label,known?actual.label===kind:
      actual.label==='Unknown object'&&actual.confidence===0&&actual.scores.length===0);
    }
   }
   for(const gray of [120,180,210,235,250])await add('Background',draw('Blank',0,gray));
   const obj=await train('obj',['Phone','Background']);
   async function detect(name,source,positive){
    const {boxes}=await R.predict(obj,'',{image:source});
    check(name+' boxes '+boxes.length,positive?boxes.length===1&&boxes[0].label==='Phone'&&
     boxes[0].bbox[0]>=112&&boxes[0].bbox[1]>=112:boxes.length===0);
   }
   // The object detector checks subregions. Place a phone in the bottom-right quarter.
   const scene=draw('Blank');
   scene.getContext('2d').drawImage(draw('Phone'),112,112,112,112);
   await detect('Phone present',scene,true);
   await detect('Blank background',draw('Blank',0,228),false);
   await detect('Unseen Book',draw('Book',13),false);
   const person=new Image();person.src='ml-fixtures/pose.jpg';await person.decode();
   await detect('Public pose scene without a phone',person,false);
   check('No capture requests',window.attempts===0);
   return failed;
  });
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
