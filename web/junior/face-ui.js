// Original SVG pictograms for the Junior face blocks and their option panels.
export const faceOptions={
 camera:[['on','Camera on','camera'],['off','Camera off','off'],['onFlipped','Camera flipped','flip']],
 analyze:[['show','Show face boxes','analyze'],['hide','Hide face boxes','expression']],
 follow:[['leftEye','Left eye','leftEye'],['rightEye','Right eye','rightEye'],['mouth','Mouth','mouth'],['nose','Nose','nose'],['face','Face','face']],
 ifexpression:[['happy','Happy','happy'],['angry','Angry','angry'],['fearful','Fearful','fearful'],['neutral','Neutral','neutral'],['sad','Sad','sad'],['surprised','Surprised','surprised'],['disgusted','Disgusted','disgusted']]
};
const eyes='<circle cx="10" cy="11" r="1" fill="white"/><circle cx="22" cy="11" r="1" fill="white"/>';
const expressionEyes={
 angry:'<path d="M5 9 L13 12 Q12 18 7 15 Z M27 9 L19 12 Q20 18 25 15 Z" fill="white" stroke="none"/>',
 sad:'<path d="M5 13 L13 10 Q14 17 8 16 Z M27 13 L19 10 Q18 17 24 16 Z" fill="white" stroke="none"/>',
 fearful:'<path d="M7 12 Q10 6 13 12 M19 12 Q22 6 25 12"/>',
 disgusted:'<path d="M6 7 L12 11 L6 15 M26 7 L20 11 L26 15"/>',
};
const smiles={happy:'M9 18 Q16 27 23 18',expression:'M9 18 Q16 27 23 18',ifexpression:'M9 18 Q16 27 23 18',neutral:'M10 21 H22',sad:'M10 23 Q16 16 22 23',angry:'M7 6 L12 8 M25 6 L20 8 M10 23 Q16 17 22 23',disgusted:'M8 7 H13 M20 7 H25 M10 22 L14 19 L18 22 L22 19',fearful:'M8 7 L12 5 M20 5 L24 7 M11 21 Q16 16 21 21 Z',surprised:'M12 21 A4 5 0 1 0 20 21 A4 5 0 1 0 12 21'};
const paths={
 camera:'<path d="M4 10 H10 L12 6 H20 L22 10 H28 V26 H4 Z"/><circle cx="16" cy="18" r="5"/>',
 off:'<path d="M4 10 H10 L12 6 H20 L22 10 H28 V26 H4 Z M3 3 L29 29"/>',
 flip:'<path d="M4 10 H10 L12 6 H20 L22 10 H28 V26 H4 Z M10 18 H22 M10 18 L13 15 M10 18 L13 21 M22 18 L19 15 M22 18 L19 21"/>',
 analyze:'<path d="M3 10 V3 H10 M22 3 H29 V10 M29 22 V29 H22 M10 29 H3 V22"/><ellipse cx="16" cy="15" rx="8" ry="10"/>'+eyes+'<path d="M12 20 Q16 23 20 20"/>',
 count:'<circle cx="10" cy="10" r="4" fill="white"/><circle cx="23" cy="10" r="4" fill="white"/><path d="M3 25 Q3 16 10 16 Q17 16 17 25 Z M20 17 Q29 14 29 25 H20" fill="white"/>',
 follow:'<path d="M2 11 Q8 3 14 11 Q8 19 2 11 Z M19 6 V18 H24 M9 26 Q16 31 23 26"/><circle cx="8" cy="11" r="2" fill="white"/>',
 eye:'<path d="M3 16 Q16 1 29 16 Q16 31 3 16 Z"/><circle cx="16" cy="16" r="5"/>',
 leftEye:'<path d="M2 16 Q9 7 16 16 Q9 25 2 16 Z M22 10 V22 H29"/><circle cx="9" cy="16" r="3" fill="white"/>',
 rightEye:'<path d="M16 16 Q23 7 30 16 Q23 25 16 16 Z M3 22 V10 H8 Q14 10 13 15 Q12 18 4 17 M8 17 L13 22"/><circle cx="23" cy="16" r="3" fill="white"/>',
 mouth:'<path d="M5 11 Q16 32 27 11 M3 10 L6 12 L8 10 M24 10 L27 12 L29 10"/>',
 nose:'<path d="M12 3 Q12 14 7 21 Q3 27 10 26 Q16 21 22 26 Q29 27 25 21 Q20 14 20 3"/>',
 face:'<path d="M6 17 Q3 10 9 5 Q16 0 23 5 Q29 10 26 17 M6 15 Q4 21 9 22 Q16 34 23 22 Q28 21 26 15 M7 14 Q16 16 20 8 Q20 14 25 14 M12 23 Q16 26 20 23"/>',
 chin:'<path d="M5 5 V16 Q16 36 27 16 V5 M12 27 H20"/>',
 brow:'<path d="M4 10 Q16 2 28 10 M6 20 Q16 13 26 20"/>',
};
export function faceIcon(kind){
 const mouth=({angry:'M10 24 Q16 17 22 24',fearful:'M8 23 L12 20 L16 23 L20 20 L24 23',disgusted:'M8 24 L12 21 L16 24 L20 21 L24 24'})[kind]||smiles[kind]||smiles.happy;
 const content=paths[kind]||(expressionEyes[kind]||eyes)+'<path d="'+mouth+'"/>';
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><g fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+content+'</g></svg>');
}
export function facePicture(op,value){
 return faceIcon(faceOptions[op]?.find(([v])=>v===value)?.[2]||op);
}
