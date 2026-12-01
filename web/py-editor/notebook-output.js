/* Rich notebook outputs are data, never executable HTML or JavaScript. */
window.OrbitNotebookOutput=(()=>{
'use strict';
const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
const encode=value=>btoa(Array.from(new TextEncoder().encode(value),b=>String.fromCharCode(b)).join(''));
function imageURL(mime,value){
 if(Array.isArray(value))value=value.join('');if(typeof value!=='string')return null;
 if(mime==='image/svg+xml'){
  const doc=new DOMParser().parseFromString(DOMPurify.sanitize(value,{USE_PROFILES:{svg:true,svgFilters:true},FORBID_TAGS:['script','style','foreignObject','animate','set','animateTransform']}),'image/svg+xml');
  for(const el of doc.querySelectorAll('*'))for(const a of [...el.attributes])if((/href$/i.test(a.name)&&!a.value.startsWith('#')&&!/^data:image\/(png|jpeg|webp);base64,/.test(a.value))||(/url\(/i.test(a.value)&&!/url\(['"]?#[\w.-]+['"]?\)/.test(a.value)))el.removeAttribute(a.name);
  return 'data:image/svg+xml;base64,'+encode(new XMLSerializer().serializeToString(doc.documentElement));
 }
 if(!['image/png','image/jpeg','image/webp','image/gif'].includes(mime)||! /^[A-Za-z0-9+/=\s]+$/.test(value))return null;
 return 'data:'+mime+';base64,'+value.replace(/\s/g,'');
}
function safeHTML(target,value,attachments={}){
 const doc=new DOMParser().parseFromString(value,'text/html');
 for(const image of doc.querySelectorAll('img')){
  const src=image.getAttribute('src')||'';
  if(src.startsWith('attachment:')){const bundle=attachments[src.slice(11)];const mime=Object.keys(bundle||{}).find(k=>k.startsWith('image/'));const url=mime&&imageURL(mime,bundle[mime]);if(url)image.setAttribute('src',url);else image.remove();}
  else if(!/^data:image\/(png|jpeg|webp|gif);base64,/.test(src))image.remove();
 }
 const clean=DOMPurify.sanitize(doc.body.innerHTML,{ALLOWED_TAGS:['p','br','strong','em','b','i','s','del','code','pre','blockquote','ul','ol','li','h1','h2','h3','h4','h5','h6','hr','table','thead','tbody','tfoot','tr','th','td','div','span','a','img','details','summary'],ALLOWED_ATTR:['href','src','alt','title','colspan','rowspan'],ALLOW_DATA_ATTR:false});
 target.innerHTML=clean;
 for(const a of target.querySelectorAll('a')){if(!/^(https?:\/\/|#)/i.test(a.getAttribute('href')||''))a.removeAttribute('href');a.target='_blank';a.rel='noopener noreferrer';}
 for(const table of target.querySelectorAll('table')){
  const headers=[...table.querySelectorAll('thead th')];headers.forEach((th,col)=>{let direction=1;const label=th.textContent;th.replaceChildren();const button=text('button',label+' ↕');button.type='button';button.title='Sort by '+label;th.append(button);
   button.onclick=()=>{const body=table.tBodies[0];if(!body)return;const rows=[...body.rows];rows.sort((a,b)=>{const x=a.cells[col]?.textContent||'',y=b.cells[col]?.textContent||'',nx=Number(x),ny=Number(y);return direction*((x.trim()&&y.trim()&&Number.isFinite(nx)&&Number.isFinite(ny))?nx-ny:x.localeCompare(y,undefined,{numeric:true}));});body.append(...rows);th.setAttribute('aria-sort',direction===1?'ascending':'descending');direction*=-1;};
  });
 }
}
function math(target){if(window.renderMathInElement)renderMathInElement(target,{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},{left:'$',right:'$',display:false}],throwOnError:false,trust:false,maxExpand:1000});}
function markdown(target,value,attachments){safeHTML(target,marked.parse(value),attachments);math(target);}
function chart(target,spec){
 if(!spec||!Array.isArray(spec.data))return false;
 const traces=spec.data.slice(0,30).filter(t=>['scatter','bar',undefined].includes(t.type)&&Array.isArray(t.y)).map((t,i)=>({name:String(t.name||'Series '+(i+1)),type:t.type||'scatter',mode:t.mode||'lines',x:Array.isArray(t.x)?t.x:t.y.map((_,j)=>j),y:t.y,hidden:t.visible==='legendonly'}));
 if(!traces.length)return false;
 const wrap=document.createElement('section');wrap.className='nb-chart';const title=typeof spec.layout?.title==='object'?spec.layout.title.text:spec.layout?.title;wrap.append(text('strong',title||'Interactive chart'));
 const controls=document.createElement('div');controls.className='nb-chart-controls';const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 680 320');svg.setAttribute('role','img');svg.setAttribute('aria-label',title||'Interactive chart');
 const hint=text('p','Hover a point for values. Toggle a series using its button.');hint.className='nb-chart-values';hint.setAttribute('role','status');
 const colors=['#087f79','#6554c0','#df6e26','#207ec5','#c33d71'];let zoom=1;
 function node(tag,attrs,label){const el=document.createElementNS(svg.namespaceURI,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,String(v));if(label!==undefined)el.textContent=label;svg.append(el);return el;}
 function draw(){svg.replaceChildren();const points=traces.filter(t=>!t.hidden).flatMap(t=>t.y.slice(0,10000).map((y,i)=>({x:typeof t.x[i]==='number'?t.x[i]:i,y:Number(y)}))).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  let xmin=0,xmax=1,ymin=0,ymax=1;for(const p of points){xmin=Math.min(xmin,p.x);xmax=Math.max(xmax,p.x);ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y);}const mid=(ymin+ymax)/2,half=(ymax-ymin)/2/zoom;ymin=mid-half;ymax=mid+half;
  const x=v=>52+(v-xmin)/(xmax-xmin||1)*600,y=v=>280-(v-ymin)/(ymax-ymin||1)*240;
  for(let i=0;i<=4;i++){const val=ymin+(ymax-ymin)*i/4,yy=y(val);node('line',{x1:52,y1:yy,x2:652,y2:yy,stroke:'#dce6e7'});node('text',{x:45,y:yy+4,'text-anchor':'end',fill:'#456','font-size':11},Number(val.toPrecision(4)));}
  node('text',{x:52,y:305,fill:'#456','font-size':11},xmin);node('text',{x:652,y:305,'text-anchor':'end',fill:'#456','font-size':11},xmax);
  traces.forEach((t,index)=>{if(t.hidden)return;const valid=t.y.slice(0,10000).map((v,i)=>({vx:typeof t.x[i]==='number'?t.x[i]:i,vy:Number(v),label:t.x[i]})).filter(p=>Number.isFinite(p.vx)&&Number.isFinite(p.vy));
   if(t.type==='scatter'&&t.mode.includes('lines'))node('polyline',{points:valid.map(p=>x(p.vx)+','+y(p.vy)).join(' '),fill:'none',stroke:colors[index%colors.length],'stroke-width':2});
   for(const p of valid){if(y(p.vy)<35||y(p.vy)>285)continue;const point=t.type==='bar'?node('rect',{x:x(p.vx)-Math.max(2,240/Math.max(1,valid.length)),y:Math.min(y(p.vy),y(0)),width:Math.max(4,480/Math.max(1,valid.length)),height:Math.abs(y(0)-y(p.vy)),fill:colors[index%colors.length]}):node('circle',{cx:x(p.vx),cy:y(p.vy),r:t.mode.includes('markers')?4:3,fill:colors[index%colors.length]});
    const label=t.name+': '+p.label+' → '+p.vy;const tip=document.createElementNS(svg.namespaceURI,'title');tip.textContent=label;point.append(tip);point.onpointerenter=()=>hint.textContent=label;
   }
  });
 }
 traces.forEach((t,i)=>{const b=text('button',t.name);b.style.borderColor=colors[i%colors.length];b.setAttribute('aria-pressed',String(!t.hidden));b.onclick=()=>{t.hidden=!t.hidden;b.setAttribute('aria-pressed',String(!t.hidden));draw();};controls.append(b);});
 for(const [label,fn]of [['Zoom in',()=>zoom=Math.min(16,zoom*2)],['Zoom out',()=>zoom=Math.max(1,zoom/2)],['Reset chart',()=>zoom=1]]){const b=text('button',label);b.onclick=()=>{fn();draw();};controls.append(b);}
 wrap.append(controls,svg,hint);target.append(wrap);draw();return true;
}
function render(target,outputs){
 target.replaceChildren();
 for(const output of outputs){
  const box=document.createElement('div');box.className='nb-output-item';target.append(box);
  if(output.output_type==='stream'){box.append(text('pre',output.text));box.classList.toggle('nb-stderr',output.name==='stderr');continue;}
  if(output.output_type==='error'){box.classList.add('nb-error');box.append(text('pre',(output.traceback?.length?output.traceback.join('\n'):output.ename+': '+output.evalue).replace(/\x1b\[[0-9;]*m/g,'')));continue;}
  const data=output.data||{};
  if(data['application/vnd.blocks-orbit.widget+json']&&window.OrbitNotebookRich?.widget(box,data['application/vnd.blocks-orbit.widget+json']))continue;
  if(data['application/vnd.plotly.v1+json']&&(window.OrbitNotebookRich?.plot(box,data['application/vnd.plotly.v1+json'])||chart(box,data['application/vnd.plotly.v1+json'])))continue;
  const mime=['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'].find(k=>data[k]);
  if(mime){const url=imageURL(mime,data[mime]);if(url){const im=new Image();im.src=url;im.alt='Notebook image output';im.className='python-figure';box.append(im);const a=text('a','Download image');a.href=url;a.download='notebook-output.'+(mime==='image/svg+xml'?'svg':mime.slice(6));box.append(a);continue;}}
  if(data['text/html']){safeHTML(box,data['text/html']);math(box);continue;}
  if(data['text/markdown']){markdown(box,data['text/markdown']);continue;}
  if(data['text/latex']){try{katex.render(data['text/latex'].replace(/^\$\$?|\$\$?$/g,''),box,{displayMode:true,throwOnError:false,trust:false,maxExpand:1000});}catch(_){box.textContent=data['text/latex'];}continue;}
  if(data['application/json']!==undefined){box.append(text('pre',JSON.stringify(data['application/json'],null,2)));continue;}
  if(data['text/plain']!==undefined)box.append(text('pre',data['text/plain']));else box.append(text('p','Output stored. This MIME type is not displayed: '+Object.keys(data).join(', ')));
 }
}
return {render,markdown};
})();
