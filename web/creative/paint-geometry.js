/* Affine transforms and cubic paths shared by Paint rendering, selection and SVG. */
(function(root){
 'use strict';
 const M=root.StudioPaintModel,base={...M},I=[1,0,0,1,0,0];
 const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
 const pt=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
 function inverse(m){const d=m[0]*m[3]-m[1]*m[2];if(Math.abs(d)<1e-10)throw Error('Transform is too small.');return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];}
 function box(points){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);const x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(.01,Math.max(...xs)-x),h:Math.max(.01,Math.max(...ys)-y)};}
 const corners=b=>[[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.h],[b.x,b.y+b.h]];
 function localBounds(o){if(o.type!=='path')return base.bounds(o);return box(o.paths.flatMap(p=>p.nodes.flatMap(n=>[n.p,[n.p[0]+n.i[0],n.p[1]+n.i[1]],[n.p[0]+n.o[0],n.p[1]+n.o[1]]])));}
 function matrix(o){const b=localBounds(o),cx=b.x+b.w/2,cy=b.y+b.h/2;return mul(o.matrix||I,[o.flipX?-1:1,0,0,o.flipY?-1:1,o.flipX?2*cx:0,o.flipY?2*cy:0]);}
 function bounds(o){return o.matrix?box(corners(localBounds(o)).map(p=>pt(o.matrix,p))):localBounds(o);}
 function transform(o,m){o.matrix=mul(m,o.matrix||I);return o;}
 function translate(o,x,y){if(o.matrix||o.type==='path')return transform(o,[1,0,0,1,x,y]);return base.translate(o,x,y);}
 function scale(o,b){const old=bounds(o);if(o.matrix||o.type==='path')return transform(o,[b.w/old.w,0,0,b.h/old.h,b.x-old.x*b.w/old.w,b.y-old.y*b.h/old.h]);return base.scale(o,b);}
 function union(items){return box(items.flatMap(o=>corners(bounds(o))));}
 function rotation(angle,c){const a=angle*Math.PI/180,co=Math.cos(a),si=Math.sin(a);return [co,si,-si,co,c[0]*(1-co)+c[1]*si,c[1]*(1-co)-c[0]*si];}
 function trace(c,o){for(const path of o.paths){const ns=path.nodes;if(!ns.length)continue;c.moveTo(...ns[0].p);for(let j=1;j<ns.length+(path.closed?1:0);j++){const a=ns[j-1],b=ns[j%ns.length];c.bezierCurveTo(a.p[0]+a.o[0],a.p[1]+a.o[1],b.p[0]+b.i[0],b.p[1]+b.i[1],...b.p);}if(path.closed)c.closePath();}}
 function pathData(o){const cmds=[];trace({moveTo:(...p)=>cmds.push('M'+p.join(' ')),bezierCurveTo:(...p)=>cmds.push('C'+p.join(' ')),closePath:()=>cmds.push('Z')},o);return cmds.join(' ');}
 function validate(value){
  const v=base.clone(value),finite=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=100000;
  if(!Array.isArray(v?.objects))return base.validate(v);
  for(const o of v.objects){
   if(o.matrix&&(!Array.isArray(o.matrix)||o.matrix.length!==6||!o.matrix.every(finite)||Math.abs(o.matrix[0]*o.matrix[3]-o.matrix[1]*o.matrix[2])<1e-10))throw Error('Invalid artwork transform.');
   if(o.group!==undefined&&(typeof o.group!=='string'||o.group.length>100))throw Error('Invalid group.');
   if(o.opacity!==undefined&&(!finite(o.opacity)||o.opacity<0||o.opacity>1))throw Error('Invalid opacity.');
   if(o.fillRule!==undefined&&!['nonzero','evenodd'].includes(o.fillRule))throw Error('Invalid fill rule.');
   for(const key of ['fillGradient','strokeGradient']){const g=o[key];if(g!==undefined){if(!g||typeof g.radial!=='boolean'||!Array.isArray(g.stops)||g.stops.length<2||g.stops.length>1000||!['origin','destination'].every(k=>Array.isArray(g[k])&&g[k].length===2&&g[k].every(finite))||g.stops.some(s=>!Array.isArray(s)||s.length!==2||typeof s[0]!=='string'||!/^#[0-9a-f]{6}$/i.test(s[0])||!finite(s[1])||s[1]<0||s[1]>1))throw Error('Invalid gradient.');}}
   if(o.type==='path'){
    if(!Array.isArray(o.paths)||!o.paths.length||o.paths.length>2000)throw Error('Invalid vector paths.');
    let count=0;for(const p of o.paths){if(typeof p.closed!=='boolean'||!Array.isArray(p.nodes)||!p.nodes.length)throw Error('Invalid vector path.');count+=p.nodes.length;for(const n of p.nodes)for(const k of ['p','i','o'])if(!Array.isArray(n[k])||n[k].length!==2||!n[k].every(finite))throw Error('Invalid curve point.');}if(count>20000)throw Error('Too many curve points.');
   }
  }
  base.validate({...v,objects:v.objects.map(o=>o.type==='path'?{...o,type:'rect',x:0,y:0,w:1,h:1}:o)});return v;
 }
 Object.assign(M,{identity:I,mul,point:pt,inverse,box,corners,localBounds,matrix,bounds,translate,scale,transform,union,rotation,trace,pathData,validate});
 if(!M.types.includes('path'))M.types.push('path');
})(globalThis);
