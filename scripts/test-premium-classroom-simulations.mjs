import assert from "node:assert/strict";
import {initialPracticeTopics,practiceTopicPath,publishedLessonForTopic,orderedStudentTasks} from "../src/lib/workspacePresentation.js";
import {getLearnCmsCurriculumTree} from "../src/data/learnCmsCurriculum.js";
import {filterSimulations} from "../src/lib/simulationLibraryModel.js";
import {readFileSync} from "node:fs";
const tree=getLearnCmsCurriculumTree();
const p=(v)=>new URLSearchParams("topic="+encodeURIComponent(v));
assert.deepEqual(initialPracticeTopics(p("s1.1")),["S1.1"]);
assert.deepEqual(initialPracticeTopics(p("R3.1")),["R3.1"]);
assert.deepEqual(initialPracticeTopics(p("S0.3")),[]);
assert.deepEqual(initialPracticeTopics(p("javascript:alert(1)")),[]);
assert.equal(practiceTopicPath("s1.1"),"/student/solve/new?topic=S1.1");
assert.equal(practiceTopicPath("unknown"),"/student/solve/new");
const rows=[
 {id:"hl",parent_topic:"structure-1.1",level:"HL",display_order_hl:0},
 {id:"second",parent_topic:"structure-1.1",level:"SL/HL",display_order_sl:2,display_order_hl:2},
 {id:"first",parent_topic:"structure-1.1",level:"SL/HL",display_order_sl:1,display_order_hl:1},
 {id:"other",parent_topic:"structure-1.2",level:"SL/HL"},
];
assert.equal(publishedLessonForTopic(rows,tree,"S1.1","SL"),"first");
assert.equal(publishedLessonForTopic(rows,tree,"S1.1","HL"),"hl");
assert.equal(publishedLessonForTopic([rows[0]],tree,"S1.1","SL"),null);
assert.equal(publishedLessonForTopic(rows,tree,"R2.2","SL"),null);
assert.equal(publishedLessonForTopic([{id:"real-id",lesson_code:"R3.1.1",level:"SL"}],tree,"R3.1","SL"),"real-id");
const tasks=[
 {status:"graded",task:{title:"B",due_at:"2026-12-20"}},
 {status:"returned",task:{title:"D",due_at:"2026-12-25"}},
 {status:"open",task:{title:"A"}},
 {status:"overdue",task:{title:"C",due_at:"2026-12-22"}}
];
assert.deepEqual(orderedStudentTasks(tasks).map(r=>r.status),["returned","overdue","open","graded"]);
assert.deepEqual(orderedStudentTasks(tasks,"due").map(r=>r.status),["graded","overdue","returned","open"]);
assert.deepEqual(orderedStudentTasks(tasks,"title").map(r=>r.task.title),["A","B","C","D"]);
assert.equal(tasks[0].status,"graded");
const lib=readFileSync(new URL("../src/components/simulation-library/SimulationLibrary.jsx",import.meta.url),"utf8");
assert.match(lib,/sessionKey\("simulation-library", role, userId \|\| "guest"/);
assert.match(lib,/savedChip\.kind === "tier" && tierUi/);
const media=readFileSync(new URL("../src/lib/protectedMedia.js",import.meta.url),"utf8");
assert.doesNotMatch(media,/getPublicUrl|\/object\/public\//);
const config=readFileSync(new URL("../supabase/config.toml",import.meta.url),"utf8");
assert.match(config,/\[functions\.protected-media\]\s+verify_jwt = false/);
console.log("19 classroom, progress, simulation library and protected-media helper/source checks passed.");
