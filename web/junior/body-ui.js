// Junior Human Body menus, in the reference's order. Values are stable project data.
export const handSigns=['1','2','3','4','5','Up','Down','Left','Right','Ok','U','L'];
export const bodyOptions={
 bodycamera:[['on','Camera on','camera-on'],['off','Camera off','camera-off'],['onFlipped','Camera flip','camera-flip']],
 bodyanalyze:[['show','Show detection','show-hand_detection'],['hide','Hide detection','hide-hand_detection']],
 bodyfollow:[['thumb','Thumb','track-thumb'],['index','Index finger','track-index-finger'],['middle','Middle finger','track-middle-finger'],['ring','Ring finger','track-ring-finger'],['little','Little finger','track-little-finger'],['palm','Palm','track-palm']],
 ifhandsign:[['1','One','handpose-one'],['2','Two','handpose-two'],['3','Three','handpose-three'],['4','Four','handpose-four'],['5','Five','handpose-five'],['Up','Thumbs up','handpose-thumbs-up'],['Down','Thumbs down','handpose-thumbs-down'],['Left','Thumbs left','handpose-thumbs-left'],['Right','Thumbs right','handpose-thumbs-right'],['Ok','OK','handpose-ok'],['U','U','handpose-U'],['L','L','handpose-L']]
};
export const bodyIcon=name=>'./art/hands/'+name+'.svg';
export function bodyPicture(op,value){
 return bodyIcon(bodyOptions[op]?.find(([v])=>v===value)?.[2]||(op==='bodysign'?'guess-sign':'show-hand_detection'));
}
