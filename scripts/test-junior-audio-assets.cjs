const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const page=await browser.newPage();await page.goto('http://localhost:8601/junior/index.html');
const result=await page.evaluate(async()=>{
 const {library}=await import('./library-catalog.js'),{instruments}=await import('./music-catalog.js'),{decodeSound}=await import('./audio.js');const ctx=new AudioContext();
 const aliases={Grunt:'caa0a1685ef7a5334413834c6c818c5a',Bark:'cd8fa8390b0efdd281882533fbfcfcfb',Boing:'53a3c2e27d1fb5fdb14aaf0cb41e7889',Chirp:'3b8236bbb288019d93ae38362e865972',Meow:'83c36d806dc92327b9e7049a565c6bff',Pop:'83a9787d4cb6f3b7632b4ddfebf74367'};
 const names=Object.fromEntries(Object.entries(aliases).map(([name,asset])=>[name,asset+'.wav']));for(const i of library.sounds)names[i.name]=i.asset;
 const items=[...Object.entries(names).map(([name,asset])=>({name,url:'/internalapi/asset/'+asset+'/get/'})),...instruments.flatMap(i=>i.samples.map(n=>({name:i.name+' '+n,url:'./instruments/'+i.dirName+'/'+n+'.mp3'})))];
 const failures=[];let passed=0;const queue=[...items];await Promise.all(Array.from({length:6},async()=>{while(queue.length){const item=queue.shift();try{const r=await fetch(item.url);if(!r.ok)throw Error('HTTP '+r.status);const buf=await decodeSound(ctx,await r.arrayBuffer());if(!buf.length)throw Error('Empty');passed++;}catch(e){failures.push({...item,error:e.message});}}}));await ctx.close();return {total:items.length,passed,failures};
});
assert.deepEqual(result.failures,[]);assert.equal(result.passed,result.total);console.log('PASS: all '+result.total+' sound and instrument files fetched and decoded.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
