// Browsing aliases only. A session keeps its real path and ID in both modes.
// Starter crosswalk for the legacy 2014-style topics; admin can refine per session.
export const TEACH_TOPICS=[
 {id:"stoichiometry",label:"Stoichiometric relationships",codes:["S1.1","S1.4","S1.5","R2.1"]},
 {id:"atomic",label:"Atomic structure",codes:["S1.2","S1.3"]},
 {id:"periodicity",label:"Periodicity",codes:["S3.1"]},
 {id:"bonding",label:"Chemical bonding and structure",codes:["S2.1","S2.2","S2.3","S2.4"]},
 {id:"energetics",label:"Energetics / thermochemistry",codes:["R1.1","R1.2","R1.3","R1.4"]},
 {id:"kinetics",label:"Chemical kinetics",codes:["R2.2"]},
 {id:"equilibrium",label:"Equilibrium",codes:["R2.3"]},
 {id:"acids",label:"Acids and bases",codes:["R3.1"]},
 {id:"redox",label:"Redox processes",codes:["R3.2"]},
 {id:"organic",label:"Organic chemistry",codes:["S3.2","R3.3","R3.4"]},
 {id:"measurement",label:"Measurement and data processing",codes:[]},
];
export function syllabusTopic(code,path="") {
  const known=String(code||"").toUpperCase().match(/^[SR]\d\.\d+/)?.[0];
  if(known)return known;
  const m=String(path).match(/(?:^|[\s/])(structure|reactivity|s|r)\s*(\d)\.(\d{1,2})(?=[\s_.\-–—/]|$)/i);
  return m?m[1][0].toUpperCase()+m[2]+"."+m[3]:"";
}
export function sessionTopicTags(session) {
  const explicit=session.files?.filter(f=>Array.isArray(f.teaching_topics));
  if(explicit?.length)return [...new Set(explicit.flatMap(f=>f.teaching_topics))];
  const code=syllabusTopic(session.code,session.key);
  const tags=TEACH_TOPICS.filter(t=>t.codes.includes(code)).map(t=>t.id);
  if(/spectroscop|mass spectrom|analytical|measurement|uncertaint|data processing/i.test(session.key||""))tags.push("measurement");
  return [...new Set(tags)];
}
