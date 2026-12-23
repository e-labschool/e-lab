import assert from "node:assert/strict";
import {clampLessonPage,challengeQuestionCount,challengePreset} from "../src/lib/premiumWorkspace.js";
let n=0;
for(const [value,count,expected] of [[Infinity,3,2],[0,3,0],[6,3,2],[-4,3,0],[NaN,3,0],["bad",3,0],[1.6,3,1],["2",3,2],[Infinity,0,0]]){
 assert.equal(clampLessonPage(value,count),expected);n++;
}
for(const [custom,preset,expected] of [["",10,10],["1",10,1],["40",10,40],["0",10,null],["41",10,null],["1.3",10,null],["bad",10,null],["-1",10,null],["",0,null]]){
 assert.equal(challengeQuestionCount(custom,preset),expected);n++;
}
for(const [query,expected] of [["mode=time&style=exam_ready",{mode:"time",style:"exam_ready"}],["mode=questions&style=balanced",{mode:"questions",style:"balanced"}],["mode=wrong&style=wrong",{mode:"questions",style:"balanced"}],["",{mode:"questions",style:"balanced"}]]){
 assert.deepEqual(challengePreset(new URLSearchParams(query)),expected);n++;
}
console.log(n+" premium teacher/student workspace helper checks passed.");
