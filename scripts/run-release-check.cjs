const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.cache/final-release-check');fs.mkdirSync(out,{recursive:true});
const groups={
 blocks:['test-scratch-web','test-orbit-ui','test-python-generator','test-python-view','test-blocks-ml-discovery'],
 junior:['test-junior-studio','test-junior-connections','test-junior-behavior','test-junior-runtime','test-junior-scenes','test-junior-editing','test-junior-vector','test-junior-pen','test-junior-media-compatibility','test-junior-wizbot-audit'],
 python:['test-py-editor','test-py-editor-controls','test-py-editor-tools','test-py-editor-files','test-py-editor-menus','test-py-editor-transitions','test-py-editor-sprite-behavior','test-py-editor-backdrop-tools','test-py-editor-costume-tools','test-py-editor-backpack'],
 notebook:['test-py-notebook','test-py-notebook-ui','test-py-notebook-layout','test-py-notebook-files-magic','test-py-notebook-upgrades'],
 paint:['test-creative-paint','test-paint-vector','test-paint-subcontrols','test-paint-bridge'],
 xr:['test-xr-tools','test-xr-workflows','test-xr-controls','test-xr-blocks','test-xr-content','test-xr-quiz','test-xr-widgets','test-xr-content-style','test-xr-input','test-xr-logic','test-xr-ui'],
 ml:['test-creative-ml-ui','test-py-editor-ml'],
 boards:['test-board-workspaces','test-board-upgrades','test-board-wireless-browser','test-board-wireless-xr'],
 sounds:['test-natural-sounds','test-natural-sounds-blocks-xr','test-natural-sounds-storage'],
 release:['test-release-navigation','test-release-ml-projects','test-release-layout','test-release-distribution'],
 deployment:['test-scratch-web-server','test-vercel-ignore','test-audio-removal','test-ml-licenses']
};
const args=process.argv.slice(2),available=Object.values(groups).flat();
const names=[...new Set((args.length?args:Object.keys(groups)).flatMap(n=>groups[n]||available.includes(n)&&[n]||(()=>{throw Error('Unknown check '+n);})()))];
let results=[];try{results=JSON.parse(fs.readFileSync(path.join(out,'results.json'),'utf8')).filter(r=>!names.includes(r.name));}catch{}
let next=0;async function worker(){while(next<names.length){const name=names[next++],started=Date.now();console.log('RUN '+name);const result=await new Promise(resolve=>{const child=spawn(process.execPath,['--require',path.join(__dirname,'release-check-guard.cjs'),path.join(__dirname,name+'.cjs')],{cwd:root,windowsHide:true,env:{...process.env,TEMP:path.join(root,'.cache/temp'),TMP:path.join(root,'.cache/temp')}});let log='',timedOut=false;const timer=setTimeout(()=>{timedOut=true;child.kill();},240000);child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);child.on('error',e=>log+=e.stack);child.on('close',code=>{clearTimeout(timer);fs.writeFileSync(path.join(out,name+'.log'),log);resolve({name,code,timedOut,seconds:Math.round((Date.now()-started)/1000),summary:log.split('\n').filter(s=>/PASS|FAIL|Error|Timeout/.test(s)).slice(-8).map(s=>s.slice(0,280))});});});results.push(result);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log((result.code===0?'PASS ':'FAIL ')+name+' '+result.seconds+'s'+(result.code?' '+result.summary.join(' | '):''));}}
(async()=>{const health=await fetch('http://localhost:8601/healthz');if(!health.ok)throw Error('Start the local server first');await Promise.all([worker(),worker()]);const current=results.filter(r=>names.includes(r.name));console.log(JSON.stringify({passed:current.filter(r=>r.code===0).length,failed:current.filter(r=>r.code!==0).length}));process.exitCode=current.some(r=>r.code!==0)?1:0;})().catch(e=>{console.error(e);process.exitCode=1;});
