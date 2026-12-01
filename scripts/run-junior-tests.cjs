const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');const out=path.join(root,'.cache/junior-audit');fs.mkdirSync(out,{recursive:true});
const available=fs.readdirSync(path.join(root,'scripts')).filter(f=>/^test-junior.*\.cjs$/.test(f)).sort();
const requested=new Set(process.argv.slice(2));
for(const name of requested)if(!available.includes(name))throw Error('Unknown Junior suite: '+name);
const scripts=available.filter(name=>!requested.size||requested.has(name));
let results=[];if(requested.size){try{results=JSON.parse(fs.readFileSync(path.join(out,'results.json'),'utf8')).filter(r=>available.includes(r.script)&&!requested.has(r.script));}catch{}}
let next=0;
async function worker(){while(next<scripts.length){const script=scripts[next++],started=Date.now();console.log('RUN',script);
 const result=await new Promise(resolve=>{const child=spawn(process.execPath,[path.join(root,'scripts',script)],{cwd:root,windowsHide:true});let log='',timedOut=false;const timer=setTimeout(()=>{timedOut=true;child.kill();},240000);child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);child.on('error',error=>log+=error.stack);child.on('close',code=>{clearTimeout(timer);fs.writeFileSync(path.join(out,script+'.log'),log);resolve({script,code,timedOut,seconds:Math.round((Date.now()-started)/1000),summary:log.split('\n').filter(s=>/PASS|FAIL|Error|Timeout/.test(s)).map(s=>s.slice(0,400)).slice(-12)});});});
 results.push(result);fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(result.code===0?'PASS':'FAIL',script,result.seconds+'s');}}
(async()=>{const health=await fetch('http://localhost:8601/healthz',{signal:AbortSignal.timeout(5000)});if(!health.ok)throw Error('Start npm run dev before running browser tests.');await Promise.all([worker(),worker()]);console.log(JSON.stringify(results,null,2));process.exitCode=results.some(r=>r.code!==0)?1:0;})().catch(error=>{console.error(error.message,'Start npm run dev before running browser tests.');process.exitCode=1;});
