(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.StudioXRQuiz=api;})(globalThis,()=>{
 'use strict';
 const question=()=>({prompt:'Which answer is correct?',multiple:false,options:['Answer A','Answer B'],correct:[0],explanation:'',image:'',target:''});
 const defaults=()=>({showScore:true,questions:[question()]});
 function validate(quiz){
  if(!quiz||typeof quiz.showScore!=='boolean'||!Array.isArray(quiz.questions)||!quiz.questions.length||quiz.questions.length>100)throw Error('A quiz needs 1–100 questions.');
  let imageBytes=0;
  for(const q of quiz.questions){
   if(!q||typeof q.prompt!=='string'||!q.prompt.trim()||q.prompt.length>1000||typeof q.explanation!=='string'||q.explanation.length>2000||typeof q.multiple!=='boolean')throw Error('Enter a question (up to 1,000 characters) and valid feedback.');
   if(!Array.isArray(q.options)||q.options.length<2||q.options.length>8||q.options.some(o=>typeof o!=='string'||!o.trim()||o.length>200))throw Error('Each question needs 2–8 nonempty answers (up to 200 characters each).');
   if(!Array.isArray(q.correct)||!q.correct.length||new Set(q.correct).size!==q.correct.length||q.correct.some(i=>!Number.isInteger(i)||i<0||i>=q.options.length)||(!q.multiple&&q.correct.length!==1))throw Error('Select the correct answer, or enable multiple answers to select more than one.');
   if(typeof q.target!=='string'||q.target.length>100)throw Error('Invalid question target.');
   if(typeof q.image!=='string'||q.image.length>1500000||(q.image&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(q.image)))throw Error('Use an embedded PNG, JPEG or WebP question image under 1 MB.');
   const encoded=q.image.split(',')[1]||'',bytes=encoded.length*3/4-(encoded.endsWith('==')?2:encoded.endsWith('=')?1:0);if(bytes>1000000)throw Error('Keep each question image under 1 MB.');imageBytes+=bytes;
  }
  if(imageBytes>4000000)throw Error('Keep total quiz images under 4 MB.');
  return quiz;
 }
 const fresh=(started=false)=>({phase:started?'question':'idle',index:0,answers:[],score:0});
 function submit(quiz,state,selection){
  if(state.phase!=='question')return null;
  const q=quiz.questions[state.index],picked=[...new Set(selection)].sort((a,b)=>a-b);
  if(!picked.length||picked.some(i=>!Number.isInteger(i)||i<0||i>=q.options.length)||(!q.multiple&&picked.length!==1))throw Error('Choose '+(q.multiple?'at least one answer.':'one answer.'));
  const correct=picked.length===q.correct.length&&picked.every(i=>q.correct.includes(i));
  state.answers[state.index]={selected:picked,correct};state.score+=correct?1:0;state.phase='feedback';return correct?'correct':'incorrect';
 }
 function next(quiz,state){if(state.phase!=='feedback')return false;if(state.index+1===quiz.questions.length){state.phase='results';return true;}state.index++;state.phase='question';return false;}
 function value(quiz,state,metric){if(metric==='score')return state.score;if(metric==='total')return quiz.questions.length;if(metric==='answered')return state.answers.length;if(metric==='accuracy')return state.answers.length?Math.round(state.score/state.answers.length*100):0;throw Error('Unknown quiz result.');}
 const selected=(state,question,option)=>!!state.answers[question-1]?.selected.includes(option-1);
 return {question,defaults,validate,fresh,submit,next,value,selected};
});
