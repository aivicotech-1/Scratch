import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {createStore,combineReducers} from 'redux';
import {IntlProvider} from 'react-intl';
import DOMPurify from 'dompurify';
import {inlineSvgFonts} from '@scratch/scratch-svg-renderer';
import {closeFillColor,closeStrokeColor} from '../scratch-editor/packages/scratch-paint/src/reducers/modals';
import PaintEditor,{ScratchPaintReducer} from '../scratch-editor/packages/scratch-paint/src';
import '!style-loader!css-loader!./junior-paint.css';

const store=createStore(combineReducers({scratchPaint:ScratchPaintReducer}));
const encode=svg=>'data:image/svg+xml;base64,'+btoa(Array.from(new TextEncoder().encode(svg),b=>String.fromCharCode(b)).join(''));
function safeSvg(svg){
 const clean=DOMPurify.sanitize(svg,{USE_PROFILES:{svg:true,svgFilters:true},FORBID_TAGS:['foreignObject','script','style','animate','animateTransform','set']});
 const doc=new DOMParser().parseFromString(clean,'image/svg+xml');
 // Preserve local gradients and embedded bitmap images; never load remote media.
 for(const el of doc.querySelectorAll('*'))for(const attr of [...el.attributes]){
  const name=attr.name.toLowerCase(),value=attr.value.trim();
  if((name==='href'||name==='xlink:href')&&!value.startsWith('#')&&!/^data:image\/(png|jpeg|webp);base64,/i.test(value))el.removeAttribute(attr.name);
  if(/url\(/i.test(value)){
   const urls=[...value.matchAll(/url\(([^)]*)\)/gi)];
   if(!urls.length||urls.some(match=>!/^\s*['"]?#[\w.-]+['"]?\s*$/.test(match[1])))el.removeAttribute(attr.name);
  }
 }
 return new XMLSerializer().serializeToString(doc.documentElement);
}
function App(){
 const [initial,setInitial]=useState(null),[error,setError]=useState(''),[name,setName]=useState('Drawing');
 const current=useRef(null),session=useRef(null),options=useRef({}),center=useRef({}),revision=useRef(0);
 useEffect(()=>{
  const receive=async event=>{
   if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='orbit-paint-open'||session.current)return;
   session.current=event.data.session;options.current=event.data;setName(event.data.name||"Drawing");
   try{
    const url=event.data.url;let image,format='svg';
    if(url){const parsed=new URL(url,location.href);if(parsed.protocol!=='data:'&&parsed.origin!==location.origin)throw Error('Choose an image from this project.');
     const response=await fetch(url);if(!response.ok)throw Error('Could not load the drawing.');
     const blob=await response.blob();if(blob.size>3000000)throw Error('Drawing is too large.');
     if(blob.type.includes('svg')||parsed.pathname.endsWith('.svg'))image=safeSvg(await blob.text());
     else{format='png';image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});}
    }else image='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"></svg>';
    current.current=format==='svg'?encode(image):image;setInitial({image,imageFormat:format,imageId:'junior-drawing',zoomLevelId:event.data.session,rotationCenterX:event.data.rotationCenterX,rotationCenterY:event.data.rotationCenterY});
   }catch(e){setError(e.message);}
  };
  const escape=e=>{const modals=store.getState().scratchPaint.modals;if(e.key==='Escape'&&(modals.fillColor||modals.strokeColor)){e.preventDefault();e.stopImmediatePropagation();store.dispatch(closeFillColor());store.dispatch(closeStrokeColor());}};window.addEventListener('keydown',escape,true);
  window.addEventListener('message',receive);parent.postMessage({type:'orbit-paint-ready'},location.origin);
  return()=>{window.removeEventListener('message',receive);window.removeEventListener('keydown',escape,true);};
 },[]);
 async function update(vector,image,rotationCenterX,rotationCenterY){
  const version=++revision.current;
  center.current={rotationCenterX,rotationCenterY};
  if(vector)current.current=encode(safeSvg(image));
  else{const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;canvas.getContext('2d').putImageData(image,0,0);current.current=canvas.toDataURL();}
  if(options.current.autosave){
   const data={type:'orbit-paint-change',session:session.current,image:current.current,...center.current};parent.postMessage(data,location.origin);
   if(vector){try{const img=new Image();img.src=encode(inlineSvgFonts(safeSvg(image)));await img.decode();const canvas=document.createElement('canvas');canvas.width=Math.max(1,img.naturalWidth);canvas.height=Math.max(1,img.naturalHeight);if(img.naturalWidth&&img.naturalHeight)canvas.getContext('2d').drawImage(img,0,0);if(version===revision.current)parent.postMessage({...data,preview:canvas.toDataURL()},location.origin);}catch(e){setError('Could not render costume: '+e.message);}}
  }
 }
 function apply(){
  if(!current.current)return;
  if(current.current.length>3000000){setError('Drawing is too large. Reduce its size before applying.');return;}
  parent.postMessage({type:'orbit-paint-apply',session:session.current,image:current.current,...center.current},location.origin);
 }
 return <main className="orbit-paint"><header><strong>Blocks Orbit · Paint</strong><button type="button" disabled={!initial} onClick={apply}>Apply drawing</button></header>
  {error?<p role="alert">{error}</p>:initial?<PaintEditor {...initial} name={name} onUpdateName={value=>{setName(value);if(options.current.autosave)parent.postMessage({type:"orbit-paint-name",session:session.current,name:value},location.origin);}} onUpdateImage={update} fontInlineFn={inlineSvgFonts} rtl={false}/>:<p role="status">Opening paint editor…</p>}
 </main>;
}
createRoot(document.getElementById('paint-root')).render(<Provider store={store}><IntlProvider locale="en" defaultLocale="en"><App/></IntlProvider></Provider>);
