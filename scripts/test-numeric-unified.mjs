import assert from "node:assert/strict";
import {parseNumericWithUnit, answerHint} from "../src/lib/answerParse.js";
import {numericRangeForReview,formatNumericBound} from "../src/lib/numericRange.js";
for(const [raw,n] of [["308 K",308],["308",308],["0.25 mol dm^-3",.25],["1.3 × 10^-3 mol",.0013],["1.3 × 10⁻³ mol",.0013]]) {
 const parsed=parseNumericWithUnit(raw);assert.equal(parsed.ok,true,raw);assert.ok(Math.abs(parsed.value-n)<1e-14);
}
assert.equal(answerHint("308 K",{unit:"K"}).tone,"ok");assert.equal(answerHint("308",{unit:"K"}).tone,"ok");assert.equal(answerHint("308 C",{unit:"K"}).tone,"warn");
assert.deepEqual(numericRangeForReview({type:"numeric",value:55.92,numericRange:{mode:"absolute",value:.1}}),{expected:"55.92",lower:"55.82",upper:"56.02",unit:"",mode:"absolute"});
assert.equal(numericRangeForReview({type:"numeric",value:100,tolerance:.1}).lower,"90");
assert.equal(formatNumericBound("0.000000000000000002180"),"2.18e-18");
console.log("PASS: numeric unit inputs, warnings, explicit and legacy range previews");
