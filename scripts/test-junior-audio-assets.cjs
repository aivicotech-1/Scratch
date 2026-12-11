const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const page=await browser.newPage();await page.goto('http://localhost:8601/junior/index.html');
const result=await page.evaluate(async()=>{
 const {library}=await import('./library-catalog.js'),{instruments}=await import('./music-catalog.js'),{decodeSound}=await import('./audio.js');const ctx=new AudioContext();
 const names={};for(const i of library.sounds)names[i.name]=i.asset;
 const items=[...Object.entries(names).map(([name,asset])=>({name,url:'/internalapi/asset/'+asset+'/get/'})),...instruments.flatMap(i=>i.samples.map(n=>({name:i.name+' '+n,url:'../media-library/instruments/'+i.dirName+'/'+n+'.wav'})))];
 const failures=[];let passed=0;const queue=[...items];await Promise.all(Array.from({length:6},async()=>{while(queue.length){const item=queue.shift();try{const r=await fetch(item.url);if(!r.ok)throw Error('HTTP '+r.status);const buf=await decodeSound(ctx,await r.arrayBuffer());if(!buf.length)throw Error('Empty');passed++;}catch(e){failures.push({...item,error:e.message});}}}));await ctx.close();return {total:items.length,passed,failures};
});
assert.deepEqual(result.failures,[]);assert.equal(result.passed,result.total);console.log('PASS: all '+result.total+' sound and instrument files fetched and decoded.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
