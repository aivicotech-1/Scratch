// Same-origin bridge to the bundled Scratch paint editor; no hosted service.
export function vectorEditor(url,apply){
 const root=document.createElement('section');root.className='junior-paint vector-editor';
 const frame=document.createElement('iframe');frame.title='Blocks Orbit vector paint editor';frame.src='/junior-paint.html';
 const session=crypto.randomUUID();
 const receive=event=>{
  if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
  if(event.data?.type==='orbit-paint-ready')frame.contentWindow.postMessage({type:'orbit-paint-open',session,url:url?new URL(url,location.href).href:null},location.origin);
  if(event.data?.type==='orbit-paint-apply'&&event.data.session===session&&typeof event.data.image==='string'&&event.data.image.length<=3000000&&/^data:image\/(png|svg\+xml);base64,/.test(event.data.image))apply(event.data.image);
 };
 window.addEventListener('message',receive);
 const observer=new MutationObserver(()=>{if(!root.isConnected){window.removeEventListener('message',receive);observer.disconnect();frame.src='about:blank';}});
 // The caller inserts the editor after returning. Start observing on the next task.
 setTimeout(()=>{if(root.isConnected)observer.observe(document.body,{childList:true,subtree:true});else window.removeEventListener('message',receive);},0);
 root.append(frame);return root;
}
