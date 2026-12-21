import { CellFocus, CellLens, CellReadout, ChargePath, lensReveal } from "../electrochem-shared/CellTeaching.jsx";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { BatteryCharging } from "lucide-react";
import InteractiveFrame from "../../components/interactive-shell/InteractiveFrame.jsx";
import SimulationActions from "../../components/interactive-shell/SimulationActions.jsx";
import { useSimulationPresentation } from "../../components/interactive-shell/SimulationPresentation.js";
import { ModeSwitch, NextBar } from "../shared-learn-explore/index.js";
import { METALS, metalById, daniellCell, sheCell, gibbs, kText, dGText, fmtV, ionLabel } from "../electrochem-shared/data.js";
import { Chips, Segment, Slider, EqBox, Bar, PredictBar, Electrons, Stream, Drift, Tag, Lamp, Meter, Beaker, Bubbles, IonKey, GibbsStrip, useEcEnv, useTicker, fmtNum } from "../electrochem-shared/ui.jsx";
import { PRIMARY_TYPES, SECONDARY_TYPES, typesFor, typeById, createState, tick, currentEquations, roles, terminalV, nominalE } from "./model.js";

// VOLTAIC CELLS -- two tabs: PRIMARY (not rechargeable) and SECONDARY (rechargeable).  See docs/ELECTROCHEMISTRY_SIMS.md.
const reduce = (s, a) => {
  switch (a.type) {
    case "patch": return { ...s, ...a.patch };
    case "tab": { const f = createState(a.tab); return { ...f, a: s.a, b: s.b, nernst: s.nernst, concA: s.concA, concB: s.concB }; }
    case "type": return { ...createState(s.tab), typeId: a.id, a: s.a, b: s.b, nernst: s.nernst, concA: s.concA, concB: s.concB };
    case "tick": return tick(s, a.dt);
    case "mode": return { ...s, mode: a.mode, closed: false, flat: false, full: false, note: "" };
    case "reset": return { ...createState(s.tab), typeId: s.typeId, a: s.a, b: s.b };
    default: return s;
  }
};
const ELECTRODE_COL = { "lead-acid": ["#4b5563", "#7c2d12"], "li-ion": ["#374151", "#1e3a8a"], "ni-cd": ["#6b7280", "#365314"], "ni-mh": ["#52525b", "#365314"], "zinc-carbon": ["#9aa3b2", "#1f2937"], alkaline: ["#9aa3b2", "#292524"], "silver-oxide": ["#9aa3b2", "#94a3b8"], lithium: ["#cbd5e1", "#44403c"] };
const WASH = { "lead-acid": "#fde9b8", "li-ion": "#e9ecf5", "ni-cd": "#d9f2ee", "ni-mh": "#d9f2ee", "zinc-carbon": "#f1e9d2", alkaline: "#d9f2ee", "silver-oxide": "#d9f2ee", lithium: "#e9ecf5" };
const wrap = (text, n = 11) => { const lines = []; let cur = ""; for (const w of text.split(" ")) { if ((cur + " " + w).trim().length > n && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); } if (cur) lines.push(cur); return lines; };

function learnSteps(s, t, cell) {
  if (t.layout === "she") {
    const m = cell.metal; const ion = ionLabel(m.sym, m.z);
    return [
      { title: "The reference", cap: "The standard hydrogen electrode (SHE) is the reference half-cell: platinum in 1 mol dm⁻³ H⁺ with H₂ gas bubbling over it at 100 kPa. Its potential is DEFINED as 0.00 V.", patch: { closed: false }, reveal: {} },
      { title: "A metal half-cell", cap: `${m.sym} in 1 mol dm⁻³ ${ion}, joined to the SHE by a salt bridge. A high-resistance voltmeter measures the difference. Predict the direction electrons would travel if a load replaced the voltmeter.`, patch: { closed: false }, reveal: {} },
      { title: "Connect the voltmeter", cap: "Close the circuit. The reading is E⦵ of the metal half-cell, because the SHE contributes exactly 0.00 V.", patch: { closed: true }, reveal: { meter: true } },
      { title: "The anode", cap: cell.metalIsAnode ? `${m.sym} is more reactive than hydrogen (E⦵ ${fmtV(m.E)} V). It loses electrons, so it is the anode and the negative electrode.` : "Hydrogen is more reactive than the metal here, so H₂ loses electrons on the platinum. The SHE is the anode.", patch: { closed: true }, reveal: { meter: true, anode: true } },
      { title: "The cathode", cap: cell.metalIsAnode ? "H⁺ ions take the electrons and form H₂ on the platinum. The SHE is the cathode." : `${ion} ions take the electrons and form ${m.sym}. The metal is the cathode (E⦵ ${fmtV(m.E)} V).`, patch: { closed: true }, reveal: { meter: true, anode: true, cathode: true } },
      { title: "The salt bridge", cap: "The bridge provides ionic continuity. With a high-resistance meter, sustained charge transfer is negligible.", patch: { closed: true }, reveal: { meter: true, anode: true, cathode: true, flow: true, ions: true } },
      { title: "Read off E⦵", cap: `E⦵(${m.sym}) = ${fmtV(m.E)} V. ${cell.metalIsAnode ? "Negative: the metal gives electrons to H⁺, so it reacts with dilute acid." : "Positive: the metal ion takes electrons from H₂, so the metal does not react with dilute acid."}`, patch: { closed: true }, reveal: { meter: true, anode: true, cathode: true, flow: true, ions: true, calc: true } },
    ];
  }
  if (t.layout === "salt") {
    if (!cell.valid) return [];
    const A = cell.anode; const C = cell.cathode;
    return [
      { title: "Two half-cells", cap: `${A.sym} in ${A.salt}(aq), and ${C.sym} in ${C.salt}(aq). Which metal is more reactive? Predict, then press Next.`, patch: { closed: false, load: "voltmeter", extent: 0 }, reveal: {} },
      { title: "Join the circuit", cap: "Close the circuit. The high-resistance voltmeter measures the potential difference with negligible current.", patch: { closed: true, load: "voltmeter" }, reveal: { meter: true } },
      { title: "Oxidation at the anode", cap: `${A.sym} is more reactive (E⦵ ${fmtV(A.E)} V), so it loses electrons. Connect a lamp instead of the meter: electrons now flow from the negative anode.`, patch: { closed: true, load: "lamp" }, reveal: { meter: true, anode: true, flow: true } },
      { title: "Reduction at the cathode", cap: `${ionLabel(C.sym, C.z)} ions gain those electrons (E⦵ ${fmtV(C.E)} V). It is the cathode, the positive electrode.`, patch: { closed: true, load: "lamp" }, reveal: { meter: true, anode: true, cathode: true, flow: true } },
      { title: "The salt bridge", cap: "Ions move through the salt bridge and keep each beaker electrically neutral. Without it the circuit is broken and the reaction stops.", patch: { closed: true, load: "lamp" }, reveal: { meter: true, anode: true, cathode: true, flow: true, ions: true } },
      { title: "Calculate E⦵cell", cap: `${cell.workings}. Positive, so the reaction is spontaneous.`, patch: { closed: true, load: "lamp" }, reveal: { meter: true, anode: true, cathode: true, flow: true, ions: true, calc: true } },
    ];
  }
  const base = [
    { title: "The parts", cap: `${t.anodeName} is one electrode, ${t.cathodeName} is the other, in ${t.electrolyte}. Predict which will give electrons away.`, patch: { closed: false, mode: "discharge" }, reveal: {} },
    { title: "Connect a lamp", cap: "Close the circuit: electrons flow from the negative terminal, through the lamp, to the positive terminal.", patch: { closed: true, mode: "discharge" }, reveal: { flow: true } },
    { title: "Oxidation at the anode", cap: `At the negative electrode: ${t.anode.join(" → ")}. Electrons are released.`, patch: { closed: true, mode: "discharge" }, reveal: { flow: true, anode: true } },
    { title: "Reduction at the cathode", cap: `At the positive electrode: ${t.cathode.join(" → ")}. Electrons are used up.`, patch: { closed: true, mode: "discharge" }, reveal: { flow: true, anode: true, cathode: true } },
    { title: "Ions carry charge inside", cap: "Inside the cell, ions (not electrons) carry the current and complete the circuit.", patch: { closed: true, mode: "discharge" }, reveal: { flow: true, anode: true, cathode: true, ions: true } },
  ];
  if (!t.rechargeable) base.push({ title: "It cannot be recharged", cap: "The reaction is not reversible in practice. When the reactants are used up the cell is flat. Forcing current through it can make it leak or burst.", patch: { closed: true, mode: "discharge", soc: 0.12 }, reveal: { flow: true, anode: true, cathode: true, ions: true, flat: true } });
  else base.push({ title: "Recharge it", cap: "Connect a charger and the same reactions run BACKWARDS. The negative electrode is now the cathode and the positive electrode is the anode: the cell has become an electrolytic cell.", patch: { closed: true, mode: "charge", soc: 0.25 }, reveal: { flow: true, anode: true, cathode: true, ions: true, flat: true, charge: true } });
  return base;
}
const ALL = { meter: true, anode: true, cathode: true, ions: true, calc: true, flow: true, flat: true, charge: true };

function predictFor(s, t, cell) {
  if (t.layout === "she") return { q: `Will electrons flow from ${cell.metal.sym} to the hydrogen electrode, or the other way? Is E⦵ positive or negative?`, a: cell.metalIsAnode ? `From ${cell.metal.sym} to the hydrogen electrode: ${cell.metal.sym} is more reactive than H₂, so it is the anode. E⦵(${cell.metal.sym}) = ${fmtV(cell.metal.E)} V (negative).` : `From the hydrogen electrode to ${cell.metal.sym}: H₂ is more reactive than ${cell.metal.sym}, so the SHE is the anode. E⦵(${cell.metal.sym}) = ${fmtV(cell.metal.E)} V (positive).` };
  if (t.layout === "salt") return { q: "Which electrode is the anode, and which way do the electrons flow in the wire?", a: cell.valid ? `${cell.anode.sym} is the anode (more negative E⦵, ${fmtV(cell.anode.E)} V). Electrons leave it and flow through the wire to ${cell.cathode.sym}, the cathode. ${cell.workings}.` : "Choose two different metals." };
  if (s.tab === "secondary") return { q: s.mode === "charge" ? "During charging, which electrode is the anode, and what happens to the electrons?" : "Press Charge later: which electrode will be the anode then?", a: s.mode === "charge" ? "The POSITIVE electrode is the anode now: oxidation still happens at the anode. Electrons are pushed back into the negative electrode, which becomes the cathode." : "On discharge the negative electrode is the anode. When charging, the reactions reverse, so the POSITIVE electrode becomes the anode and the negative one becomes the cathode." };
  return { q: "Which electrode is the anode, and why can this cell not be recharged?", a: `The negative electrode (${t.anodeName}) is the anode: ${t.anode.join(" → ")}. A primary cell cannot be recharged because its reaction does not reverse cleanly.` };
}

function SaltStage({ s, cell, env, rev }) {
  const { reduced } = env;
  if (!cell.valid) return (<svg className="ec-svg" viewBox="20 14 760 512" role="img" aria-label="Choose two different metals"><text x="400" y="260" textAnchor="middle" className="ec-lbl">Choose two different metals.</text></svg>);
  const A = metalById(s.a); const B = metalById(s.b); // left and right
  const anodeLeft = cell.anode.id === A.id; const xA = 203; const xC = 593;
  const xAnode = anodeLeft ? xA : xC; const xCath = anodeLeft ? xC : xA;
  const closed = s.closed; const lamp = s.load === "lamp"; const running = closed && lamp && !s.reverse && s.bridgeConnected && s.extent < 1; const flow = running && rev.flow;
  const ext = s.extent;
  const level = running ? Math.min(1, cell.E / 2) : 0;
  const nA = (m, c) => Math.round(Math.max(3, Math.min(11, 7 + 3 * Math.log10(c))));
  const bridge = "M290 310 V232 Q290 200 322 200 H478 Q510 200 510 232 V310";
  const sideInfo = [{ m: A, x: 90, cx: xA, role: anodeLeft ? "ox" : "re", conc: s.concA }, { m: B, x: 480, cx: xC, role: anodeLeft ? "re" : "ox", conc: s.concB }];
  const meterVal = closed && s.bridgeConnected ? fmtV(cell.E) : "—";
  return (
    <svg className="ec-svg" viewBox="20 14 760 512" role="img" aria-label={`Voltaic cell: ${cell.anode.sym} anode (negative) and ${cell.cathode.sym} cathode (positive) joined by a wire and a salt bridge. ${cell.workings}`} data-testid="stage-salt">
      <rect className="ec-bench" x="40" y="470" width="720" height="14" rx="7" />
      {sideInfo.map(({ m, x, cx, role, conc }, i) => {
        const isAnode = role === "ox"; const n = s.nernst ? nA(m, conc) : 7;
        const w = isAnode ? Math.max(8, 26 - ext * 16) : 26 + ext * 12;
        return (
          <g key={i} data-testid={`half-${isAnode ? "anode" : "cathode"}`}>
            <Beaker x={x} y={250} w={230} h={220} level={0.8} liquid={m.sol} opacity={s.nernst ? 0.35 + Math.min(0.5, conc * 0.25) : 0.7} />
            <rect x={cx - w / 2} y={160} width={w} height={270} rx="3" fill={m.metal} stroke="#475569" strokeWidth="1.5" />
            {!isAnode && ext > 0 && <rect x={cx - w / 2 - 1} y={290} width={w + 2} height={140} rx="3" fill={m.id === "Cu" ? "#c4713d" : m.metal} opacity={0.35 + ext * 0.5} />}
            <Drift x={x + 10} y={300} w={212} h={140} n={n} color={m.ion} label={ionLabel(m.sym, m.z)} seed={i + 3} r={8} reduced={reduced} still={!closed} />
            <text className="ec-lbl--s ec13-on-liquid" x={x + 115} y={462} textAnchor="middle">{m.salt}(aq){s.nernst ? `  ${conc.toFixed(2)} mol dm⁻³` : ""}</text>
            {(isAnode ? rev.anode : rev.cathode) ? <Tag x={x + 115} y={504} kind={isAnode ? "ox" : "re"} text={`${m.sym}  ${isAnode ? "Anode (−) oxidation" : "Cathode (+) reduction"}`} w={230} /> : <text className="ec-lbl" x={x+115} y={504} textAnchor="middle">{m.sym} half-cell</text>}
            {running && (rev.products ?? (isAnode ? rev.anode : rev.cathode)) && (isAnode
              ? <Stream d={`M${cx + (cx < 400 ? 16 : -16)} 380 H${cx + (cx < 400 ? 66 : -66)}`} on dir={1} n={3} dur={3} color={m.ion} reduced={reduced} r={6} />
              : <Stream d={`M${cx + (cx < 400 ? 66 : -66)} 380 H${cx + (cx < 400 ? 16 : -16)}`} on dir={1} n={3} dur={3} color={m.ion} reduced={reduced} r={6} />)}
          </g>);
      })}
      {/* salt bridge */}
      <path d={bridge} fill="none" stroke="#e7d9a8" opacity={s.bridgeConnected ? 1 : .18} strokeWidth="26" strokeLinecap="round" /><path d={bridge} fill="none" stroke="#b9a86a" strokeWidth="2" strokeLinecap="round" opacity={s.bridgeConnected ? .6 : .1} transform="translate(0 -12)" />
      <text className="ec-lbl--s" x="400" y="186" textAnchor="middle">salt bridge (KNO₃)</text>
      {running && rev.ions && <>
        <ChargePath d="M282 310 V232 Q282 192 322 192 H478 Q518 192 518 232 V310" on dir={anodeLeft ? 1 : -1} n={3} dur={5} color="#f59e0b" reduced={reduced} r={7} />
        <ChargePath d="M298 310 V232 Q298 208 322 208 H478 Q502 208 502 232 V310" on dir={anodeLeft ? -1 : 1} n={3} dur={5} color="#16a34a" reduced={reduced} r={7} />
        <g className="ec-lbl--s" aria-hidden="true"><circle cx="338" cy="218" r="6" fill="#f59e0b" /><text x="348" y="222">K⁺</text><circle cx="398" cy="218" r="6" fill="#16a34a" /><text x="408" y="222">NO₃⁻</text></g></>}
      {/* wire, switch, meter / lamp */}
      <path className="ec-wire" d={`M${xA} 160 V90 H300`} /><path className="ec-wire" d={`M${xC} 160 V90 H500`} />
      <path className="ec-wire" d="M338 90 H362" /><path className="ec-wire" d="M438 90 H462" />
      <path className="ec-wire" d={closed ? "M300 90 H338" : "M300 90 L326 58"} /><path className="ec-wire" d="M462 90 H500" />
      <circle cx="300" cy="90" r="6" fill="#64748b" /><circle cx="338" cy="90" r="6" fill="#64748b" />
      <ChargePath electron d={`M${xA} 160 V90 H${xC} V160`} on={flow} dir={anodeLeft ? 1 : -1} n={8} dur={3} reduced={reduced} />
      {lamp ? <Lamp x={400} y={90} level={level} label="Lamp" /> : <Meter x={400} y={90} value={meterVal} label="V" />}
      {flow && <text className="ec-lbl--s" x={xAnode + (xAnode < 400 ? -14 : 14)} y="140" textAnchor={xAnode < 400 ? "end" : "start"}>e⁻ leave</text>}
      {flow && <text className="ec-lbl--s" x={xCath + (xCath < 400 ? -14 : 14)} y="140" textAnchor={xCath < 400 ? "end" : "start"}>e⁻ arrive</text>}
      <text className="ec-lbl--s" x="400" y="40" textAnchor="middle">{!closed ? "Circuit open: no current" : !s.bridgeConnected ? "Salt bridge removed: no sustained current" : s.reverse ? "Hypothetical reverse reaction: not spontaneous" : !lamp ? "High-resistance voltmeter: negligible current" : s.extent >= 1 ? "Reactants depleted: lamp off" : "Circuit closed: electrons travel through the wire"}</text>
    </svg>);
}

const H_COL = "#dc2626";
function SheStage({ s, cell, env, rev }) {
  const { reduced } = env; const m = cell.metal; const closed = s.closed; const anodeLeft = !cell.metalIsAnode; // SHE is always on the left
  const xL = 203; const xR = 593;
  const bridge = "M290 310 V232 Q290 200 322 200 H478 Q510 200 510 232 V310";
  const value = closed ? fmtV(m.E) : "—";
  return (
    <svg className="ec-svg" viewBox="20 14 760 512" role="img" aria-label={`Standard hydrogen electrode on the left joined to a ${m.sym} half-cell on the right. The voltmeter reads E standard of ${m.sym}: ${fmtV(m.E)} volts.`} data-testid="stage-she">
      <rect className="ec-bench" x="40" y="470" width="720" height="14" rx="7" />
      {/* left: standard hydrogen electrode */}
      <g data-testid="she-half">
        <Beaker x={90} y={250} w={230} h={220} level={0.8} liquid="#fde2e2" opacity={0.75} />
        <rect x={xL - 34} y={150} width="68" height="250" rx="10" fill="rgba(190,215,245,0.25)" stroke="#8aa3c8" strokeWidth="2.5" />
        <rect x={xL - 8} y={160} width="16" height="230" rx="3" fill="#3f3f46" stroke="#18181b" strokeWidth="1.5" />
        <text className="ec-lbl--s" x={xL - 42} y={236} textAnchor="end">Pt electrode</text>
        <path d={`M100 128 H${xL - 18} V176`} fill="none" stroke="#64748b" strokeWidth="7" strokeLinecap="round" /><path d={`M100 128 H${xL - 18} V176`} fill="none" stroke="var(--ec-solid)" strokeWidth="3" strokeLinecap="round" />
        <text className="ec-lbl--s" x="98" y="112" textAnchor="start">H₂ gas in</text><text className="ec-lbl--s" x="98" y="150" textAnchor="start">100 kPa</text>
        <Bubbles x={xL - 18} y0={392} y1={176} on n={9} spread={22} reduced={reduced} size={5} />
        <Drift x={100} y={300} w={210} h={140} n={6} color={H_COL} label="H⁺" seed={2} r={8} reduced={reduced} still={!closed} />
        <text className="ec-lbl--s ec13-on-liquid" x={xL} y={462} textAnchor="middle">H⁺(aq)  1 mol dm⁻³</text>
        <Tag x={xL} y={504} kind={anodeLeft ? "ox" : "re"} text={`SHE  ${anodeLeft ? "Anode (−) oxidation" : "Cathode (+) reduction"}`} w={230} />
      </g>
      {/* right: metal half-cell */}
      <g data-testid="metal-half">
        <Beaker x={480} y={250} w={230} h={220} level={0.8} liquid={m.sol} opacity={0.7} />
        <rect x={xR - 13} y={160} width="26" height="270" rx="3" fill={m.metal} stroke="#475569" strokeWidth="1.5" />
        <text x={xR} y={300} textAnchor="middle" transform={`rotate(-90 ${xR} 300)`} style={{ fontSize: 14, fontWeight: 800 }} fill="#0f172a">{m.sym}</text>
        <Drift x={490} y={300} w={212} h={140} n={6} color={m.ion} label={ionLabel(m.sym, m.z)} seed={5} r={8} reduced={reduced} still={!closed} />
        <text className="ec-lbl--s ec13-on-liquid" x={xR} y={462} textAnchor="middle">{m.salt}(aq)  1 mol dm⁻³</text>
        <Tag x={xR} y={504} kind={anodeLeft ? "re" : "ox"} text={`${m.sym}  ${anodeLeft ? "Cathode (+) reduction" : "Anode (−) oxidation"}`} w={230} />
      </g>
      {/* salt bridge */}
      <path d={bridge} fill="none" stroke="#e7d9a8" opacity={s.bridgeConnected ? 1 : .18} strokeWidth="26" strokeLinecap="round" /><path d={bridge} fill="none" stroke="#b9a86a" strokeWidth="2" strokeLinecap="round" opacity={s.bridgeConnected ? .6 : .1} transform="translate(0 -12)" />
      <text className="ec-lbl--s" x="400" y="186" textAnchor="middle">salt bridge (KNO₃)</text>
      {/* wire and voltmeter */}
      <path className="ec-wire" d={`M${xL} 160 V90 H360`} /><path className="ec-wire" d={`M${xR} 160 V90 H440`} />
      
      <Meter x={400} y={90} value={value} label="V" />
      
      
      <text className="ec-lbl--s" x="400" y="40" textAnchor="middle">{closed ? "High-resistance voltmeter: E⦵ of metal; negligible current" : "Circuit open: no reading"}</text>
    </svg>);
}

/** Electrochemical series chooser: the SHE sits at 0.00 V and every metal is measured against it. */
function Series({ value, onPick }) {
  const rows = [...METALS.map((m) => ({ id: m.id, label: m.sym, sub: ionLabel(m.sym, m.z), E: m.E, col: m.ion })), { id: "H", label: "H₂", sub: "H⁺ (the SHE)", E: 0, col: H_COL, ref: true }].sort((a, b) => a.E - b.E);
  const span = 2.6;
  return (
    <ul className="ec-series" data-testid="series" aria-label="Electrode potentials, most negative at the top">
      {rows.map((r) => {
        const w = Math.min(50, (Math.abs(r.E) / span) * 50);
        return (
          <li key={r.id}>
            <button type="button" className={"ec-ser" + (value === r.id ? " is-on" : "") + (r.ref ? " is-ref" : "")} disabled={r.ref} aria-pressed={value === r.id} data-testid={`ser-${r.id}`} onClick={() => !r.ref && onPick(r.id)}>
              <i className="ec-ser-dot" style={{ background: r.col }} aria-hidden="true" />
              <span className="ec-ser-name">{r.label}<small>{r.sub}</small></span>
              <span className="ec-ser-bar" aria-hidden="true"><b style={{ width: `${w}%`, [r.E < 0 ? "right" : "left"]: "50%" }} className={r.E < 0 ? "neg" : "pos"} /></span>
              <span className="ec-ser-v">{r.ref ? "0.00 V" : `${fmtV(r.E)} V`}</span>
            </button>
          </li>);
      })}
    </ul>);
}

function SingleStage({ s, t, env, rev }) {
  const { reduced } = env; const charging = s.mode === "charge"; const closed = s.closed;
  const [cn, cp] = ELECTRODE_COL[t.id] ?? ["#4b5563", "#7c2d12"];
  const V = terminalV(t, s.soc, s.mode); const lampLevel = !charging && closed ? Math.min(1, 0.35 + s.soc * 0.65) : 0;
  const goRight = (q) => (q > 0) === !charging; // cations travel to the CATHODE: right on discharge, left on charge
  const anodeH = t.rechargeable ? 200 : 200 * (0.35 + 0.65 * s.soc);
  const coat = t.id === "lead-acid" ? 1 - s.soc : 0;
  const lay = t.layered;
  const circuit = "M240 205 V110 H560 V205";
  const nl = Math.round(s.soc * 8); const nr = 8 - nl;
  const neg = roles(s.mode);
  return (
    <svg className="ec-svg" viewBox="20 14 760 512" role="img" aria-label={`${t.name} cell, ${charging ? "charging" : "discharging"}. Terminal voltage ${V.toFixed(2)} volts.`} data-testid="stage-single">
      <rect className="ec-bench" x="40" y="470" width="720" height="14" rx="7" />
      <rect x="170" y="230" width="460" height="240" rx="26" fill={WASH[t.id] ?? "#e9ecf5"} stroke="#64748b" strokeWidth="5" opacity={0.95 - (t.id === "lead-acid" ? (1 - s.soc) * 0.35 : 0)} />
      <rect x="226" y="208" width="28" height="22" rx="4" fill="#475569" /><rect x="546" y="208" width="28" height="22" rx="4" fill="#475569" />
      <text x="240" y="222" textAnchor="middle" style={{ fontSize: 20, fontWeight: 900 }} fill="#fff">−</text><text x="560" y="222" textAnchor="middle" style={{ fontSize: 20, fontWeight: 900 }} fill="#fff">+</text>
      {/* electrodes */}
      <rect x="190" y={450 - anodeH} width="100" height={anodeH} rx="6" fill={cn} stroke="#1f2937" strokeWidth="2" data-testid="electrode-neg" />
      <rect x="510" y="250" width="100" height="200" rx="6" fill={cp} stroke="#1f2937" strokeWidth="2" data-testid="electrode-pos" />
      {coat > 0 && <><rect x="190" y="250" width="100" height="200" rx="6" fill="#f8fafc" opacity={coat * 0.6} /><rect x="510" y="250" width="100" height="200" rx="6" fill="#f8fafc" opacity={coat * 0.6} /></>}
      {lay && [0, 1, 2, 3, 4, 5].map((i) => (<g key={i}><line x1="198" x2="282" y1={278 + i * 28} y2={278 + i * 28} stroke="#9ca3af" strokeWidth="3" /><line x1="518" x2="602" y1={278 + i * 28} y2={278 + i * 28} stroke="#93c5fd" strokeWidth="3" /></g>))}
      {lay && Array.from({ length: 8 }, (_, i) => (<g key={i}>{i < nl && <circle cx={216 + (i % 4) * 22} cy={292 + Math.floor(i / 4) * 56 + (i % 2) * 14} r="7" fill="#ef4444" stroke="#fff" strokeWidth="1.2" />}{i < nr && <circle cx={536 + (i % 4) * 22} cy={292 + Math.floor(i / 4) * 56 + (i % 2) * 14} r="7" fill="#ef4444" stroke="#fff" strokeWidth="1.2" />}</g>))}
      {!lay && wrap(t.anodeName.replace(/ \([−+]\)/, "")).map((l, i) => (<text key={i} x="240" y={330 + i * 18} textAnchor="middle" style={{ fontSize: 14, fontWeight: 800 }} fill="#fff">{l}</text>))}
      {!lay && wrap(t.cathodeName.replace(/ \([−+]\)/, "")).map((l, i) => (<text key={i} x="560" y={330 + i * 18} textAnchor="middle" style={{ fontSize: 14, fontWeight: 800 }} fill="#fff">{l}</text>))}
      {lay && <><text x="240" y="268" textAnchor="middle" style={{ fontSize: 12, fontWeight: 800 }} fill="#fff">graphite layers</text><text x="560" y="268" textAnchor="middle" style={{ fontSize: 12, fontWeight: 800 }} fill="#fff">LiCoO₂ layers</text></>}
      {coat > 0.15 && <text x="240" y="438" textAnchor="middle" style={{ fontSize: 12, fontWeight: 800 }} fill="#0f172a">PbSO₄</text>}
      {coat > 0.15 && <text x="560" y="438" textAnchor="middle" style={{ fontSize: 12, fontWeight: 800 }} fill="#0f172a">PbSO₄</text>}
      <line x1="400" x2="400" y1="240" y2="460" stroke="#64748b" strokeWidth="3" strokeDasharray="8 6" /><text className="ec-lbl--s" x="400" y="256" textAnchor="middle">separator</text>
      {/* ions inside the cell */}
      {t.ions.map((ion, i) => {
        const right = goRight(ion.q); const y = 300 + i * 56;
        return (<g key={ion.s}>
          <Drift x={296} y={270 + i * 24} w={208} h={180} n={3 + (i === 0 ? 1 : 0)} color={ion.c} label={ion.s} seed={i + 7} r={9} reduced={reduced} still={!closed} />
          {closed && rev.ions && <ChargePath d={right ? `M300 ${y} H500` : `M500 ${y} H300`} on dir={1} n={3} dur={4} color={ion.c} reduced={reduced} r={8} />}
        </g>);
      })}
      {lay && closed && rev.ions && <ChargePath d={goRight(1) ? "M290 380 H510" : "M510 380 H290"} on dir={1} n={3} dur={4} color="#ef4444" reduced={reduced} r={8} />}
      <text className="ec-lbl--s ec13-on-liquid" x="400" y="462" textAnchor="middle">{t.electrolyte}</text>
      <Tag x={240} y={504} kind={neg.anodeTerminal === "−" ? "ox" : "re"} text={`${neg.anodeTerminal === "−" ? "Anode (−) oxidation" : "Cathode (−) reduction"}`} w={210} />
      <Tag x={560} y={504} kind={neg.anodeTerminal === "−" ? "re" : "ox"} text={`${neg.anodeTerminal === "−" ? "Cathode (+) reduction" : "Anode (+) oxidation"}`} w={210} />
      {/* external circuit */}
      <path className="ec-wire" d="M240 205 V110 H300" /><path className="ec-wire" d="M500 110 H560 V205" /><path className="ec-wire" d={closed ? "M300 110 H338" : "M300 110 L326 78"} /><path className="ec-wire" d="M462 110 H500" />
      <circle cx="300" cy="110" r="6" fill="#64748b" /><circle cx="338" cy="110" r="6" fill="#64748b" />
      {!charging ? <Lamp x={400} y={106} level={lampLevel} label="Lamp" /> : (
        <g data-testid="charger"><rect x="352" y="84" width="112" height="52" rx="8" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="3" /><text x="408" y="108" textAnchor="middle" style={{ fontSize: 13, fontWeight: 800 }} fill="#fff">CHARGER</text><text x="368" y="127" textAnchor="middle" style={{ fontSize: 18, fontWeight: 900 }} fill="#fff">−</text><text x="448" y="127" textAnchor="middle" style={{ fontSize: 18, fontWeight: 900 }} fill="#fff">+</text></g>)}
      {charging ? <><ChargePath electron d="M560 205 V110 H464" on={closed && rev.flow} reduced={reduced}/><ChargePath electron d="M352 110 H240 V205" on={closed && rev.flow} reduced={reduced}/></> : <ChargePath electron d={circuit} on={closed && rev.flow} n={8} dur={3} reduced={reduced} />}
      <text className="ec-lbl--s" x="400" y="40" textAnchor="middle">{closed ? (charging ? "Charging: the charger pushes electrons into the negative terminal" : "Discharging: electrons leave the negative terminal") : "Circuit open: no current"}</text>
      <g data-testid="voltage-badge"><rect x="626" y="22" width="140" height="44" rx="12" fill="var(--ec-solid)" stroke="#64748b" strokeWidth="2" /><text x="696" y="40" textAnchor="middle" className="ec-lbl--s">terminal voltage</text><text x="696" y="59" textAnchor="middle" style={{ fontSize: 17, fontWeight: 800 }}>{closed ? `${V.toFixed(2)} V` : "—"}</text></g>
    </svg>);
}

function Shell({ standalone }) {
  const { frameRef, simulationId, isViewport } = useSimulationPresentation();
  const env = useEcEnv();
  const [s, dispatch] = useReducer(reduce, "primary", createState);
  const sRef = useRef(s); sRef.current = s;
  const [mode, setMode] = useState("explore"); const [step, setStep] = useState(-1); const [predict, setPredict] = useState(false);
  const [focus, setFocus] = useState(false); const [lens,setLens] = useState("all");
  useEffect(() => { const h = { getState: () => sRef.current, dispatch, setMode, setStep }; globalThis.__EC_VOLTAIC = h; return () => { if (globalThis.__EC_VOLTAIC === h) delete globalThis.__EC_VOLTAIC; }; }, []);
  useTicker(s.closed, (dt) => dispatch({ type: "tick", dt }));
  const t = typeById(s.tab, s.typeId); const cell = useMemo(() => (t.layout === "salt" ? daniellCell(s.a, s.b, { concA: s.concA, concC: s.concB, nernstOn: s.nernst }) : t.layout === "she" ? sheCell(s.a) : { valid: false }), [t, s.a, s.b, s.concA, s.concB, s.nernst]);
  const steps = useMemo(() => (mode === "learn" ? learnSteps(s, t, cell) : []), [mode, s.tab, s.typeId, s.a, s.b, cell, t]);
  const rev = mode === "explore" ? ALL : (steps[step]?.reveal ?? {});
  const visual = lensReveal(rev,lens,mode);
  const applyStep = (i) => { setStep(i); const p = steps[i]?.patch; if (p) dispatch({ type: "patch", patch: p }); };
  useEffect(() => { setStep(-1); setPredict(false); }, [s.tab, s.typeId, s.a, s.b, mode]);
  const changeMode = (m) => { setMode(m); setStep(-1); if (m === "learn") dispatch({ type: "patch", patch: { closed: false, extent: 0, bridgeConnected:true, reverse:false, soc:s.tab==="secondary"?.8:1, flat:false, full:false } }); };
  const pr = predictFor(s, t, cell); const eqs = currentEquations(t, s.mode); const E = t.layout === "salt" ? (cell.valid ? cell.E : 0) : terminalV(t, s.soc, s.mode);
  const set = (patch) => dispatch({ type: "patch", patch });
  const flatMsg = s.flat ? (s.tab === "primary" ? "The cell is flat: the reactants are used up. A primary cell cannot be recharged." : "The cell is flat. Switch to Charge to restore it.") : s.full ? "Fully charged." : "";
  const lamp = s.load === "lamp";
  const keyItems = t.layout === "she" ? [{ c: H_COL, label: "H⁺" }, { c: cell.metal.ion, label: ionLabel(cell.metal.sym, cell.metal.z) }, { c: "#f59e0b", label: "K⁺ (salt bridge)" }, { c: "#16a34a", label: "NO₃⁻ (salt bridge)" }, { c: "#ffffff", label: "H₂ gas bubbles" }, { c: "#f97316", label: "electrons (e⁻)" }] : t.layout === "salt" && cell.valid
    ? [{ c: metalById(s.a).ion, label: ionLabel(s.a, metalById(s.a).z) }, { c: metalById(s.b).ion, label: ionLabel(s.b, metalById(s.b).z) }, { c: "#f59e0b", label: "K⁺ (salt bridge)" }, { c: "#16a34a", label: "NO₃⁻ (salt bridge)" }, { c: "#f97316", label: "electrons (e⁻)" }]
    : [...(t.ions ?? []).map((i) => ({ c: i.c, label: i.s })), ...(t.layered ? [{ c: "#ef4444", label: "Li⁺ in the layers" }] : []), { c: "#f97316", label: "electrons (e⁻)" }];
  const gSrc = t.layout === "salt" && cell.valid ? { n: cell.n, E0: cell.E0, Es: cell.E } : t.layout === "she" ? { n: cell.n, E0: cell.Ecell, Es: cell.Ecell } : null;
  const gb = gSrc && gibbs(gSrc.n, s.reverse ? -gSrc.E0 : gSrc.E0, { Estart: s.reverse ? -gSrc.Es : gSrc.Es, xi: s.reverse || t.layout === "she" ? 0 : s.extent });
  const lampLevelSalt = s.closed && lamp && cell.valid && s.bridgeConnected && !s.reverse && s.extent < 1 ? Math.min(1, cell.E / 2) : 0;

  return (
    <div ref={env.rootRef} className="ec-root elab-sim" data-ec13="true" data-focus={focus ? "1" : "0"} data-testid="voltaic-cell" data-layout={env.layout} data-theme={env.dark ? "dark" : "light"} data-viewport={isViewport ? "1" : "0"} data-tab={s.tab} data-type={s.typeId} data-mode={s.mode}>
      <header className="ec-header">
        <div className="ec-brand"><span className="ec-logo" aria-hidden="true"><BatteryCharging size={19} /></span>
          <div><h2 className="ec-title">Voltaic Cells</h2><p className="ec-sub">Chemical energy into electrical energy: primary and secondary cells, and how standard electrode potentials are measured against the hydrogen electrode.</p></div></div>
        <div className="ec-tabs" role="tablist" aria-label="Type of voltaic cell">
          {[["primary", "Primary cell", "not rechargeable"], ["secondary", "Secondary cell", "rechargeable"], ["she", "Electrode potentials", "hydrogen reference"]].map(([id, l, sm]) => (
            <button key={id} type="button" role="tab" aria-selected={s.tab === id} className={"ec-tab" + (s.tab === id ? " is-on" : "")} data-testid={`tab-${id}`} onClick={() => s.tab !== id && dispatch({ type: "tab", tab: id })}>{l}<small>{sm}</small></button>))}
        </div>
        <div className="ec-actions"><CellFocus focus={focus} setFocus={setFocus} /><ModeSwitch mode={mode} onChange={changeMode} testId="ec-mode" /><SimulationActions targetRef={frameRef} simulationId={simulationId} iconOnly /></div>
      </header>

      <main className="ec-body">
        <div className="ec-col ec-left">
          {t.layout === "she"
            ? <section className="ec-card"><h3 className="ec-h">Pick a metal to test against the SHE</h3><Series value={s.a} onPick={(id) => set({ a: id, closed: true })} /></section>
            : <section className="ec-card"><h3 className="ec-h">{s.tab === "primary" ? "Choose a primary cell" : "Choose a rechargeable cell"}</h3>
              <Chips items={typesFor(s.tab).map((x) => ({ id: x.id, label: x.name, sub: x.use }))} value={s.typeId} onPick={(id) => dispatch({ type: "type", id })} label="Cell type" wide /></section>}
          {t.layout === "salt" && (
            <section className="ec-card"><h3 className="ec-h">Left beaker</h3>
              <Chips items={METALS.map((m) => ({ id: m.id, label: m.sym, disabled: m.id === s.b }))} value={s.a} onPick={(id) => set({ a: id, closed: false, extent: 0 })} label="Metal in the left beaker" />
              <h3 className="ec-h" style={{ marginTop: 10 }}>Right beaker</h3>
              <Chips items={METALS.map((m) => ({ id: `r${m.id}`, label: m.sym, disabled: m.id === s.a }))} value={`r${s.b}`} onPick={(id) => set({ b: id.slice(1), closed: false, extent: 0 })} label="Metal in the right beaker" />
              <div style={{ marginTop: 10 }}><div className="ec-h">Connect with</div><Segment items={[{ id: "voltmeter", label: "Voltmeter" }, { id: "lamp", label: "Lamp" }]} value={s.load} onPick={(id) => set({ load: id })} label="What is in the circuit" testId="load" /></div>
              <label className="ec-check"><input type="checkbox" checked={s.nernst} onChange={(e) => set({ nernst: e.target.checked })} data-testid="nernst-toggle" /> Concentration effect (Nernst)</label>
              {s.nernst && <><Slider label="Left ion" value={Math.log10(s.concA)} min={-2} max={0.3} step={0.05} onChange={(v) => set({ concA: +(10 ** v).toFixed(4) })} text={`${s.concA.toFixed(2)} mol dm⁻³`} testId="conc-a" /><Slider label="Right ion" value={Math.log10(s.concB)} min={-2} max={0.3} step={0.05} onChange={(v) => set({ concB: +(10 ** v).toFixed(4) })} text={`${s.concB.toFixed(2)} mol dm⁻³`} testId="conc-b" /></>}
            </section>)}
          {s.tab === "secondary" && (
            <section className="ec-card"><h3 className="ec-h">Mode</h3><Segment items={[{ id: "discharge", label: "Discharge" }, { id: "charge", label: "Charge" }]} value={s.mode} onPick={(m) => dispatch({ type: "mode", mode: m })} label="Discharge or charge" testId="cellmode" />
              <p className="ec-faint" style={{ marginTop: 6 }}>Terminal signs never change. Which electrode is the ANODE does.</p></section>)}
          {(t.layout === "salt" || t.layout === "she") && (
            <section className="ec-card"><h3 className="ec-h">Spontaneous?</h3>
              <label className="ec-check"><input type="checkbox" checked={s.reverse} onChange={(e) => set({ reverse: e.target.checked, extent: 0 })} data-testid="reverse-toggle" /> Calculate the hypothetical REVERSE reaction</label>
              <p className="ec-faint" style={{ marginTop: 4 }}>E⦵cell and ΔG⦵ change sign: it will not go by itself.</p></section>)}
          <IonKey items={keyItems} />
          {s.tab === "primary" && t.layout === "single" && (
            <section className="ec-card"><button type="button" className="ec-btn ec-btn--small" data-testid="try-recharge" onClick={() => set({ note: "Do not do this! A primary cell's reaction does not reverse cleanly. Forcing current through it makes gas, so it can leak or burst." })}>Try to recharge it</button>{s.note && <p className="ec-note" role="alert" style={{ marginTop: 8 }} data-testid="recharge-note">{s.note}</p>}</section>)}
        </div>

        <section className="ec-stagecard" aria-label="Cell diagram">
          <CellLens value={lens} onChange={setLens} status={t.layout==="she" ? "Potential measurement · negligible current" : t.layout==="salt" && !s.bridgeConnected ? "Ionic circuit interrupted" : s.closed ? (t.layout==="salt" && !lamp ? "Voltmeter · negligible current" : t.layout==="salt" && s.extent>=1 ? "Reactants depleted" : s.reverse ? "Hypothetical reverse" : s.mode==="charge"?"Charging":"Circuit connected") : "Circuit open"} learn={mode==="learn" || t.layout==="she"}>{t.layout==="salt" && mode==="explore" && <button type="button" className="ec-btn ec-btn--small" data-testid="bridge-toggle" aria-pressed={s.bridgeConnected} onClick={()=>set({bridgeConnected:!s.bridgeConnected})}>{s.bridgeConnected?"Remove salt bridge":"Replace salt bridge"}</button>}</CellLens>
          {t.layout === "salt" ? <SaltStage s={s} cell={cell} env={env} rev={visual} /> : t.layout === "she" ? <SheStage s={s} cell={cell} env={env} rev={rev} /> : <SingleStage s={s} t={t} env={env} rev={visual} />}
          {gb && rev.calc && !focus && <><div className="ec13-schematic">Thermodynamic trend (schematic; not measured terminal voltage)</div><GibbsStrip g={gb} kt={kText(gb.log10K)} fv={fmtV} reverse={s.reverse} running={s.closed && lamp && s.bridgeConnected && s.extent > 0 && s.extent<1 && !s.reverse} nernstOn={s.nernst && t.layout === "salt"} /></>}
          {focus && <CellReadout>{mode==="explore" && <>{t.layout!=="she" && <label>Cell <select value={s.typeId} onChange={e=>dispatch({type:"type",id:e.target.value})}>{typesFor(s.tab).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}{(t.layout==="salt" || t.layout==="she") && <label>Metal <select value={s.a} onChange={e=>set({a:e.target.value,extent:0,closed:false})}>{METALS.filter(m=>t.layout==="she" || m.id!==s.b).map(m=><option key={m.id} value={m.id}>{m.sym}</option>)}</select></label>}{t.layout==="salt" && <><label>Right metal <select value={s.b} onChange={e=>set({b:e.target.value,extent:0,closed:false})}>{METALS.filter(m=>m.id!==s.a).map(m=><option key={m.id} value={m.id}>{m.sym}</option>)}</select></label><label>Load <select value={s.load} onChange={e=>set({load:e.target.value})}><option value="lamp">Lamp</option><option value="voltmeter">Voltmeter</option></select></label></>}</>}{rev.anode && <b>{eqs ? eqs.negative.text : cell.anodeEq}</b>}{rev.cathode && <b>{eqs ? eqs.positive.text : cell.cathodeEq}</b>}{t.layout==="single" && <span>Charge: {Math.round(s.soc*100)}% · {nominalE(t).toFixed(2)} V nominal</span>}{rev.calc && t.layout==="salt" && cell.valid && <span>Calculated E = {fmtV(cell.E)} V</span>}{rev.calc && t.layout==="she" && <span>E⦵({cell.metal.sym}) = {fmtV(cell.metal.E)} V</span>}</CellReadout>}
          {mode === "learn" && <div className="ec-learnwrap"><NextBar index={step} total={steps.length} title={steps[step]?.title} caption={steps[step]?.cap} onNext={() => applyStep(Math.min(step + 1, steps.length - 1))} onBack={() => applyStep(Math.max(step - 1, 0))} onFinish={() => changeMode("explore")} endHint="That is the whole story. Try Explore to change the cell yourself." /></div>}
        </section>

        <div className="ec-col ec-right">
          {t.layout === "she" ? (
            <>
              <section className="ec-card"><h3 className="ec-h">Half-equations</h3>
                {rev.anode && <EqBox kind="ox" label={cell.metalIsAnode ? `Anode (−): ${cell.metal.sym} is oxidised` : "Anode (−): H₂ is oxidised"} text={cell.anodeEq} testId="eq-anode" />}
                {rev.cathode && <EqBox kind="re" label={cell.metalIsAnode ? "Cathode (+): H⁺ is reduced" : `Cathode (+): ${ionLabel(cell.metal.sym, cell.metal.z)} is reduced`} text={cell.cathodeEq} testId="eq-cathode" />}
                {rev.cathode && rev.anode && <EqBox kind="all" label="Overall" text={cell.overall} testId="eq-overall" />}
                {!rev.anode && <p className="ec-faint">Press Connect, then reveal the half-equations.</p>}</section>
              <section className="ec-card ec-calc" data-testid="calc"><h3 className="ec-h">Electrode potential</h3>
                <div className="ec-readout"><span className="ec-big" data-testid="e-metal">{fmtV(cell.metal.E)} V</span><span className="ec-faint">E⦵({ionLabel(cell.metal.sym, cell.metal.z)} | {cell.metal.sym})</span></div>
                <p>E⦵(SHE) = 0.00 V by definition, so E⦵cell = E⦵(metal).</p>
                {rev.calc && <><p>{cell.workings}</p><p>{dGText(cell.n, cell.Ecell)}</p></>}
                <p className="ec-faint">{cell.metalIsAnode ? `Negative E⦵: ${cell.metal.sym} is above hydrogen in the series. It reacts with dilute acid and H₂ fizzes off.` : `Positive E⦵: ${cell.metal.sym} is below hydrogen in the series. It does not react with dilute acid.`}</p></section>
              <section className="ec-card"><h3 className="ec-h">The SHE: standard conditions</h3><p>Platinum coated with fine platinum black, 1 mol dm⁻³ H⁺, H₂ at 100 kPa, 298 K. Platinum is inert: it only carries electrons.</p>
                <p className="ec-why">Every E⦵ in the data booklet is the voltage of that half-cell joined to this one. Because the SHE is fragile in practice, labs often use a secondary reference such as a calomel electrode.</p></section>
            </>
          ) : t.layout === "salt" ? (
            <>
              <section className="ec-card"><h3 className="ec-h">Half-equations</h3>
                {cell.valid && rev.anode && <EqBox kind="ox" label="Anode (−): oxidation" text={cell.anodeEq} testId="eq-anode" />}
                {cell.valid && rev.cathode && <EqBox kind="re" label="Cathode (+): reduction" text={cell.cathodeEq} testId="eq-cathode" />}
                {cell.valid && rev.cathode && rev.anode && <EqBox kind="all" label="Overall" text={cell.overall} testId="eq-overall" />}
                {!(rev.anode) && <p className="ec-faint">Press Connect, then reveal the half-equations.</p>}</section>
              {cell.valid && rev.calc && (
                <section className="ec-card ec-calc" data-testid="calc"><h3 className="ec-h">Cell voltage</h3>
                  <div className="ec-readout"><span className="ec-big" data-testid="ecell">{fmtV(cell.E)} V</span><span className={"ec-pill " + (s.reverse ? "ec-pill--bad" : "ec-pill--ok")}>{s.reverse ? "forward reaction shown; reverse is not spontaneous" : "spontaneous"}</span></div>
                  <p>{cell.workings}</p><p>{dGText(cell.n, cell.E0)}</p>
                  {s.nernst && <p data-testid="nernst-line"><strong>Nernst (A Level):</strong> E = E⦵ − (0.0592 / {cell.n}) log Q = {cell.E.toFixed(3)} V at these concentrations.</p>}
                  <p className="ec-faint">At standard conditions the half-cell with the more negative reduction potential is the anode. Concentration can affect potentials.</p></section>)}
              {cell.valid && s.closed && lamp && <section className="ec-card"><Bar label="Reaction progress (schematic)" value={s.extent} right={`${Math.round(s.extent * 100)}%`} /><p className="ec-faint" style={{ marginTop: 6 }}>Lamp {lampLevelSalt > 0.3 ? "lit" : lampLevelSalt > 0 ? "dim" : "off"}: a cell of {fmtV(cell.E)} V.</p></section>}
            </>
          ) : (
            <>
              <section className="ec-card"><h3 className="ec-h">{s.mode === "charge" ? "Charging: reactions reversed" : "Half-equations"}</h3>
                {rev.anode && eqs && <EqBox kind={eqs.negative.kind} label={eqs.negative.label} text={eqs.negative.text} testId="eq-neg" />}
                {rev.cathode && eqs && <EqBox kind={eqs.positive.kind} label={eqs.positive.label} text={eqs.positive.text} testId="eq-pos" />}
                {rev.cathode && eqs && <EqBox kind="all" label="Overall" text={eqs.overall} testId="eq-overall" />}
                {!rev.anode && <p className="ec-faint">The half-equations appear as you step through, or in Explore.</p>}</section>
              <section className="ec-card"><h3 className="ec-h">The cell</h3>
                <div className="ec-readout"><span className="ec-big" data-testid="vnom">{nominalE(t).toFixed(2)} V</span><span className="ec-faint">nominal cell voltage</span></div>
                {t.Epos != null && <p className="ec-faint">= E⦵(PbO₂ | PbSO₄) − E⦵(PbSO₄ | Pb) = ({fmtV(t.Epos)}) − ({fmtV(t.Eneg)}) V</p>}
                {t.rechargeable && <div style={{ marginTop: 8 }}><Bar label={t.gauge?.label ?? "Charge"} value={s.soc} low={s.soc < 0.15} /></div>}
                {!t.rechargeable && <div style={{ marginTop: 8 }}><Bar label="Reactants left" value={s.soc} low={s.soc < 0.15} /></div>}
                {flatMsg && <p className="ec-note" role="status" data-testid="flat-msg" style={{ marginTop: 8 }}>{flatMsg}</p>}
                {t.rechargeable && <p className="ec-faint" style={{ marginTop: 6 }}>Charge cycles completed: <b data-testid="cycles">{s.cycles}</b></p>}</section>
              <section className="ec-card"><h3 className="ec-h">Used in</h3><p>{t.use}.</p><p className="ec-why">{t.fact}</p></section>
            </>
          )}
        </div>
      </main>

      <PredictBar question={pr.q} answer={pr.a} shown={predict} onToggle={() => setPredict((v) => !v)}>
        <div className="ec-actions">
          <button type="button" className="ec-btn" onClick={() => dispatch({ type: "reset" })} data-testid="reset">Reset</button>
          {s.tab === "secondary" && <button type="button" className="ec-btn" data-testid="flip-mode" onClick={() => dispatch({ type: "mode", mode: s.mode === "charge" ? "discharge" : "charge" })}>{s.mode === "charge" ? "Switch to discharge" : "Switch to charge"}</button>}
          <button type="button" className={"ec-btn ec-btn--go" + (s.closed ? " is-on" : "")} data-testid="connect" aria-pressed={s.closed} disabled={t.layout === "salt" && !cell.valid} onClick={() => set({ closed: !s.closed, flat: false, full: false, ...(s.tab !== "secondary" && s.flat ? { soc: 1 } : {}), ...(s.soc <= 0 && s.mode === "discharge" && s.tab === "secondary" ? { soc: 0.0 } : {}) })}>
            {s.closed ? "Disconnect" : s.mode === "charge" ? "Connect the charger" : "Connect the wire"}</button>
        </div>
      </PredictBar>
    </div>
  );
}

// Registered under the id "voltaic-cell"; the title MUST equal the catalogue label (InteractiveFrame resolves "Open in New Tab" from it).
export default function VoltaicCell({ compact = false, standalone = false }) {
  return (
    <InteractiveFrame title="Voltaic Cells" subtitle="Primary and secondary cells, and electrode potentials" compact={compact} standalone={standalone} dashboard>
      <Shell standalone={standalone} />
    </InteractiveFrame>
  );
}
