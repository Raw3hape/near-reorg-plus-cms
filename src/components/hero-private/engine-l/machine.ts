// Hero study "Engine L": the machine, part by part (built from ./parts.ts; driven by ./scene.ts). An isometric cipher machine on a plinth
// (world units, the paper is y = 0; the plinth's deck at y = D), its long axis along z: data comes in at +z (the screen's lower left, the copy's
// side) and goes out sealed at -z (upper right).
//   · spool: a reel of paper tape on a stand on the floor; the tape runs flat from its top into the feeder's mouth (legible ASCII printed on it).
//   · feeder: the intake, a block with a mouth (a lip over a slit), guide roller on brackets, vents, screws, a terminal on its top (in / rotor / out).
//   · bank: the rotor bank, five drums on one axle (ASCII engraved round their rims; they step like an Enigma's), spacer discs, a cradle, two end
//     plates (bearing bosses, screws), a hood of glass on posts and rails (inspection windows: top, front; a back pane), R1–R5 labels.
//   · drive: on the bank's right end, a pillow block, a big gear on the axle, a pinion on the motor's shaft, the motor (fins, vents, a label).
//   · bridge: a glass conduit (collars at both ends, a foot) carrying the ciphered stream into the chamber.
//   · chamber: the sealed core: a base, four posts, thick green glass walls, a cap with heat-spreader fins (green light in their gaps), the core
//     on a pedestal; an output module on its side (a slot, a lip) dropping the proof onto a conveyor tray (rollers, rails, legs).
//   · satellites: small blocks floating round it (cubes, a U-block, plates, a key block, a disc), each with a dashed guide to the floor; dashed
//     guides on the floor (the plinth's offset outline, an orbit round the chamber, the tape's line in).
// Every module is a group so the scene can build it in (it grows up from its footprint) and take it apart (the seal).
import * as THREE from "three";
import { type Kit, LAYER } from "./parts";

export const D = 0.24;                                   // the deck's top
export const PLINTH = { cx: 0.35, cz: -0.025, hx: 1.55, hz: 2.975 };
export const MOUTH = { z: 2.45, y: D + 0.42 };           // the feeder's mouth (the tape's line)
export const SPOOL = { z: 4.0, y: 0.4, r: 0.26 };
export const BANK = { y: D + 0.66, z: 0.4, r: 0.48, xs: [-0.74, -0.37, 0, 0.37, 0.74], w: 0.29 };
export const CHAMBER = { x: 0, z: -1.9, y: D + 0.56 };   // the core's centre (low enough to be seen under the cap, through the walls)
export const TRAY = { x0: 1.17, x1: 2.47, y: D + 0.3, z: -1.9, slotY: D + 0.56 };
export const GEAR = { x: 1.66, big: 22, small: 11, dy: 0.32, dz: -0.63 };

export type Machine = ReturnType<typeof buildMachine>;
type V3 = [number, number, number];

export function buildMachine(k: Kit, root: THREE.Group) {
  const grp = (name: string) => { const g = new THREE.Group(); g.name = name; root.add(g); return g; };
  const { box, cyl, gear, pane, screws } = k;

  /* the plinth */
  const plinth = grp("plinth");
  box(plinth, [3.1, 0.14, 5.95], [PLINTH.cx, 0.07, PLINTH.cz]);
  box(plinth, [2.98, 0.1, 5.83], [PLINTH.cx, 0.19, PLINTH.cz], { mat: k.whiteZ });
  screws(plinth, "y", [[-1.08, D + 0.006, 2.85], [1.78, D + 0.006, 2.85], [-1.08, D + 0.006, -2.9], [1.78, D + 0.006, -2.9]]);
  // a seam groove round the base, a row of vents on its right face
  for (let i = 0; i < 9; i++) box(plinth, [0.012, 0.05, 0.16], [1.906, 0.07, -2.6 + i * 0.22], { mat: k.slot, line: false });

  /* the spool on its stand (on the floor, in front of the plinth) */
  const spool = grp("spool");
  box(spool, [0.84, 0.05, 0.62], [0, 0.025, SPOOL.z]);
  for (const sx of [-0.4, 0.4]) {
    k.wedge(spool, [[0.05, -0.28], [0.05, 0.28], [0.5, 0.1], [0.5, -0.1]], 0.05, [sx, 0, SPOOL.z]);
    cyl(spool, 0.07, 0.03, "x", [sx * 1.08, SPOOL.y, SPOOL.z], { seg: 24 });
  }
  const spoolSpin = new THREE.Group(); spoolSpin.position.set(0, SPOOL.y, SPOOL.z); spool.add(spoolSpin);
  const roll = cyl(spoolSpin, SPOOL.r, 0.36, "x", [0, 0, 0], { rings: [-0.09, 0.09] });
  const hub = cyl(spoolSpin, 0.07, 0.74, "x", [0, 0, 0], { mat: k.mid, seg: 24 });
  const flanges = [-0.2, 0.2].map((x) => cyl(spoolSpin, 0.33, 0.025, "x", [x, 0, 0], { mat: k.mid }));
  // spokes on the flange (they show the reel turning)
  const spokes: THREE.Object3D[] = [];
  for (const f of flanges) for (let i = 0; i < 3; i++) {
    const s = box(f.spin, [0.04, 0.01, 0.4], [0, 0.0135 * Math.sign(f.holder.position.x), 0], { mat: k.dark, line: false });
    s.rotation.y = (i / 3) * Math.PI; spokes.push(s);
  }
  // the tape: a strip of paper from the reel's top into the mouth (its length set by the scene as the reel is drawn in)
  const tape = new THREE.Group(); tape.position.set(0, MOUTH.y, MOUTH.z); root.add(tape);
  const tapeLen = SPOOL.z - MOUTH.z;
  const tapeBody = box(tape, [0.36, 0.008, 1], [0, 0, 0.5]);
  tapeBody.scale.z = tapeLen;

  /* the feeder */
  const feeder = grp("feeder");
  box(feeder, [1.3, 0.78, 1.1], [-0.12, D + 0.39, 1.9]);
  box(feeder, [0.96, 0.03, 1.0], [-0.27, D + 0.795, 1.9], { mat: k.mid });                 // the terminal's bezel
  box(feeder, [0.18, 0.014, 0.52], [0.37, D + 0.787, 1.72], { mat: k.whiteZ });            // a key strip beside it
  box(feeder, [0.62, 0.075, 0.012], [0, MOUTH.y, MOUTH.z + 0.004], { mat: k.slot, line: false });   // the mouth
  box(feeder, [0.74, 0.05, 0.1], [0, MOUTH.y + 0.09, MOUTH.z + 0.05]);                     // its lip
  for (const sx of [-0.36, 0.36]) box(feeder, [0.04, 0.22, 0.32], [sx, D + 0.31, MOUTH.z + 0.16]);   // the roller's brackets
  const guide = cyl(feeder, 0.055, 0.68, "x", [0, MOUTH.y - 0.06, MOUTH.z + 0.24], { seg: 32 });
  for (let i = 0; i < 5; i++) box(feeder, [0.012, 0.035, 0.6], [0.536, D + 0.2 + i * 0.1, 1.9], { mat: k.slot, line: false });
  screws(feeder, "x", [[0.536, D + 0.68, 1.45], [0.536, D + 0.68, 2.35], [0.536, D + 0.08, 1.45], [0.536, D + 0.08, 2.35]]);
  screws(feeder, "z", [[-0.68, D + 0.7, 2.456], [0.44, D + 0.7, 2.456], [-0.68, D + 0.1, 2.456], [0.44, D + 0.1, 2.456]]);
  const led = box(feeder, [0.06, 0.02, 0.06], [0.37, D + 0.79, 2.25], { mat: k.slotHot });
  // the mouth's shutter (rolled up under the lip; it comes down as the machine seals)
  const shutMouth = new THREE.Group(); shutMouth.position.set(0, MOUTH.y + 0.062, MOUTH.z + 0.016); feeder.add(shutMouth);
  box(shutMouth, [0.68, 1, 0.022], [0, -0.5, 0]);
  // the duct from the feeder into the bank's cradle
  box(feeder, [0.5, 0.2, 0.32], [0, D + 0.1, 1.2]);

  /* the rotor bank */
  const bank = grp("bank");
  box(bank, [1.92, 0.42, 1.3], [0, D + 0.21, BANK.z]);                                   // the cradle
  for (const sx of [-1.02, 1.02]) box(bank, [0.12, 1.32, 1.3], [sx, D + 0.66, BANK.z]);   // the end plates
  screws(bank, "x", [[1.081, D + 1.2, -0.15], [1.081, D + 1.2, 0.95], [1.081, D + 0.12, -0.15], [1.081, D + 0.12, 0.95]]);
  screws(bank, "z", BANK.xs.map((x) => [x, D + 0.08, 1.051] as V3));
  for (const x of BANK.xs) box(bank, [0.2, 0.012, 0.05], [x, D + 0.42 + 0.006, 1.0], { mat: k.slot, line: false });   // the reading slits
  cyl(bank, 0.17, 0.08, "x", [1.12, BANK.y, BANK.z], { seg: 40 });                         // the bearing boss
  const axle = cyl(bank, 0.05, 2.8, "x", [0.4, BANK.y, BANK.z], { mat: k.mid, seg: 20 });
  const drums = BANK.xs.map((x) => cyl(bank, BANK.r, BANK.w, "x", [x, BANK.y, BANK.z], { mat: k.white, seg: 64 }));
  for (const x of [-0.555, -0.185, 0.185, 0.555]) cyl(bank, 0.39, 0.08, "x", [x, BANK.y, BANK.z], { mat: k.mid, seg: 48 });
  // the hood: posts, rails, glass
  for (const sx of [-0.93, 0.93]) for (const sz of [-0.22, 1.02]) box(bank, [0.06, 0.88, 0.06], [sx, D + 0.86, sz]);
  for (const sz of [-0.22, 1.02]) box(bank, [1.92, 0.06, 0.06], [0, D + 1.3, sz]);
  const hoodTop = pane(bank, [1.8, 0.04, 1.18], [0, D + 1.3, BANK.z], true);
  // the hood's lid (slides out over the top glass as the machine seals)
  const shutHood = new THREE.Group(); shutHood.position.set(0, D + 1.338, -0.19); bank.add(shutHood);
  box(shutHood, [1.84, 0.035, 1], [0, 0, 0.5]);
  const hoodFront = pane(bank, [1.8, 0.82, 0.04], [0, D + 0.86, 1.0], true);
  pane(bank, [1.8, 0.82, 0.04], [0, D + 0.86, -0.2], false);

  /* the drive */
  const drive = grp("drive");
  box(drive, [0.3, 0.56, 0.4], [1.33, D + 0.28, BANK.z]);                                   // the pillow block
  box(drive, [0.3, 0.2, 0.3], [1.33, BANK.y + 0.02, BANK.z]);
  screws(drive, "x", [[1.481, D + 0.45, 0.25], [1.481, D + 0.45, 0.55]]);
  const bigGear = gear(drive, GEAR.big, 0.5, 0.45, 0.07, 5, "x", [GEAR.x, BANK.y, BANK.z]);
  const pc: V3 = [GEAR.x, BANK.y + GEAR.dy, BANK.z + GEAR.dz];
  const pinion = gear(drive, GEAR.small, 0.26, 0.215, 0.07, 0, "x", pc);
  cyl(drive, 0.035, 0.16, "x", [GEAR.x - 0.04, pc[1], pc[2]], { mat: k.mid, seg: 16 });
  box(drive, [0.44, 1.12, 0.62], [1.37, D + 0.56, -0.3], { mat: k.whiteZ });                // the motor
  for (let i = 0; i < 5; i++) box(drive, [0.4, 0.13, 0.03], [1.37, D + 1.185, -0.54 + i * 0.12]);
  for (let i = 0; i < 4; i++) box(drive, [0.012, 0.03, 0.4], [1.591, D + 0.16 + i * 0.08, -0.3], { mat: k.slot, line: false });
  screws(drive, "x", [[1.591, D + 1.04, -0.56], [1.591, D + 1.04, -0.04], [1.591, D + 0.5, -0.56], [1.591, D + 0.5, -0.04]]);

  /* the bridge */
  const bridge = grp("bridge");
  box(bridge, [0.3, 0.4, 0.22], [0, D + 0.2, -0.65]);
  for (const sz of [-0.29, -1.01]) box(bridge, [0.7, 0.54, 0.07], [0, D + 0.62, sz]);
  const conduit = pane(bridge, [0.56, 0.4, 0.68], [0, D + 0.62, -0.65], true);

  /* the chamber */
  const chamber = grp("chamber");
  const C = CHAMBER;
  box(chamber, [1.8, 0.16, 1.8], [0, D + 0.08, C.z]);
  // posts at three corners; the front one is a bare glass seam (so the core shows, not hidden behind a post)
  for (const [sx, sz] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78]]) box(chamber, [0.14, 1.34, 0.14], [sx, D + 0.83, C.z + sz]);
  box(chamber, [1.88, 0.16, 1.88], [0, D + 1.58, C.z]);
  const finSlots: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) box(chamber, [1.4, 0.2, 0.035], [0, D + 1.76, C.z + (i - 3) * 0.2]);
  for (let i = 0; i < 6; i++) finSlots.push(box(chamber, [1.3, 0.008, 0.11], [0, D + 1.664, C.z + (i - 2.5) * 0.2], { mat: k.slotHot, line: false }));
  screws(chamber, "y", [[-0.78, D + 1.664, C.z - 0.78], [0.78, D + 1.664, C.z - 0.78], [-0.78, D + 1.664, C.z + 0.78], [0.78, D + 1.664, C.z + 0.78]]);
  screws(chamber, "x", [[0.901, D + 0.08, C.z - 0.6], [0.901, D + 0.08, C.z + 0.6]]);
  const wallX = pane(chamber, [0.06, 1.34, 1.53], [0.78, D + 0.83, C.z + 0.055], true);
  const wallZ = pane(chamber, [1.51, 1.34, 0.06], [-0.005, D + 0.83, C.z + 0.78], true);
  pane(chamber, [0.06, 1.34, 1.42], [-0.78, D + 0.83, C.z], false);
  pane(chamber, [1.42, 1.34, 0.06], [0, D + 0.83, C.z - 0.78], false);
  cyl(chamber, 0.3, 0.12, "y", [0, D + 0.22, C.z], { seg: 48 });
  cyl(chamber, 0.2, 0.06, "y", [0, D + 0.31, C.z], { seg: 40, mat: k.mid });
  // the output module, its slot; the tray
  box(chamber, [0.32, 0.72, 0.62], [1.01, D + 0.52, C.z]);
  box(chamber, [0.012, 0.06, 0.34], [1.176, TRAY.slotY, C.z], { mat: k.slotHot, line: false });
  box(chamber, [0.07, 0.035, 0.46], [1.205, TRAY.slotY + 0.075, C.z]);
  screws(chamber, "x", [[1.171, D + 0.82, C.z - 0.24], [1.171, D + 0.82, C.z + 0.24]]);
  const shutOut = new THREE.Group(); shutOut.position.set(1.187, TRAY.slotY + 0.055, C.z); chamber.add(shutOut);
  box(shutOut, [0.02, 1, 0.42], [0, -0.5, 0]);
  const tray = grp("tray");
  box(tray, [1.3, 0.08, 0.5], [(TRAY.x0 + TRAY.x1) / 2, TRAY.y - 0.06, C.z]);
  for (const sz of [-0.23, 0.23]) box(tray, [1.3, 0.07, 0.035], [(TRAY.x0 + TRAY.x1) / 2, TRAY.y + 0.01, C.z + sz]);
  const rollers = Array.from({ length: 6 }, (_, i) => cyl(tray, 0.03, 0.42, "z", [TRAY.x0 + 0.12 + i * 0.21, TRAY.y - 0.005, C.z], { seg: 16 }));
  for (const sz of [-0.19, 0.19]) box(tray, [0.06, TRAY.y - 0.1, 0.06], [2.38, (TRAY.y - 0.1) / 2, C.z + sz]);

  /* the satellites: [kind, position] */
  const sats: { g: THREE.Group; p: THREE.Vector3; ph: number }[] = [];
  const satDefs: [string, V3][] = [
    ["cube", [-1.7, 2.75, -0.5]], ["u", [2.15, 2.05, -2.75]], ["plates", [-1.05, 2.55, -2.55]], ["key", [3.1, 1.6, 0.4]],
    ["tiny", [2.85, 0.95, -1.0]], ["cube", [-1.95, 1.4, -1.1]], ["disc", [1.0, 3.0, -3.3]], ["tiny", [-0.9, 2.5, 0.6]],
  ];
  const sg = grp("sats");
  const satLines: number[] = [];
  satDefs.forEach(([kind, p], i) => {
    const g = new THREE.Group(); g.position.set(...p); sg.add(g);
    if (kind === "cube") box(g, [0.2, 0.2, 0.2], [0, 0, 0]);
    else if (kind === "tiny") box(g, [0.11, 0.11, 0.11], [0, 0, 0], { mat: k.whiteZ });
    else if (kind === "u") { box(g, [0.3, 0.06, 0.24], [0, -0.1, 0]); box(g, [0.06, 0.18, 0.24], [-0.12, 0.02, 0]); box(g, [0.06, 0.18, 0.24], [0.12, 0.02, 0]); }
    else if (kind === "plates") { box(g, [0.3, 0.035, 0.22], [0, 0, 0]); box(g, [0.3, 0.035, 0.22], [0, 0.07, 0]); box(g, [0.3, 0.035, 0.22], [0, 0.14, 0]); }
    else if (kind === "key") { box(g, [0.24, 0.24, 0.24], [0, 0, 0]); box(g, [0.08, 0.012, 0.08], [0, 0.126, 0], { mat: k.slotHot, line: false }); }
    else if (kind === "disc") cyl(g, 0.14, 0.05, "y", [0, 0, 0], { seg: 32 });
    sats.push({ g, p: new THREE.Vector3(...p), ph: i * 1.37 });
    satLines.push(p[0], p[1] - 0.16, p[2], p[0], 0, p[2]);
  });
  const satGuides = k.addLines(sg, satLines, k.dash, LAYER.BACK);

  /* the floor's guides: the plinth's offset outline, an orbit round the chamber, the tape's line in, the proof's line out */
  const floorG = grp("guides");
  const pts: number[] = [];
  const rect = (x0: number, z0: number, x1: number, z1: number) => pts.push(x0, 0.003, z0, x1, 0.003, z0, x1, 0.003, z0, x1, 0.003, z1, x1, 0.003, z1, x0, 0.003, z1, x0, 0.003, z1, x0, 0.003, z0);
  rect(PLINTH.cx - PLINTH.hx - 0.3, PLINTH.cz - PLINTH.hz - 0.3, PLINTH.cx + PLINTH.hx + 0.3, PLINTH.cz + PLINTH.hz + 0.3);
  const arc = (cx: number, cz: number, r: number, a0: number, a1: number, out: number[]) => {
    const n = Math.ceil(Math.abs(a1 - a0) * r * 6);
    for (let i = 0; i < n; i++) {
      const u0 = a0 + ((a1 - a0) * i) / n, u1 = a0 + ((a1 - a0) * (i + 1)) / n;
      out.push(cx + Math.cos(u0) * r, 0.003, cz + Math.sin(u0) * r, cx + Math.cos(u1) * r, 0.003, cz + Math.sin(u1) * r);
    }
  };
  arc(C.x, C.z, 3.05, -0.4, 4.4, pts);
  pts.push(0, 0.003, SPOOL.z + 0.5, 0, 0.003, 6.6);
  pts.push(TRAY.x1 + 0.2, 0.003, C.z, 4.3, 0.003, C.z);
  k.addLines(floorG, pts, k.dash, LAYER.BACK);
  const gpts: number[] = []; arc(C.x, C.z, 2.2, 3.6, 6.6, gpts);
  const orbitG = k.addLines(floorG, gpts, k.dashG, LAYER.BACK);

  /* a cable from the motor round to the chamber's base */
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.6, D + 0.14, -0.55), new THREE.Vector3(1.75, D + 0.06, -0.9), new THREE.Vector3(1.5, D + 0.05, -1.08),
    new THREE.Vector3(1.05, D + 0.05, -1.05), new THREE.Vector3(0.91, D + 0.1, -1.25),
  ]);
  const cp = cable.getPoints(28), cpts: number[] = [];
  for (let i = 0; i < cp.length - 1; i++) cpts.push(cp[i].x, cp[i].y, cp[i].z, cp[i + 1].x, cp[i + 1].y, cp[i + 1].z);
  k.addLines(drive, cpts, k.wire, LAYER.BACK);

  return {
    plinth, spool, reel: [roll, hub, ...flanges], tape, tapeBody, tapeLen, feeder, guide, led, bank, axle, drums, hoodTop, hoodFront, drive, bigGear, pinion,
    bridge, conduit, chamber, finSlots, shutMouth, shutHood, shutOut, wallX, wallZ, tray, rollers, sats, satGuides, floorG, orbitG, spokes,
    /** the modules in build order, each with the point it grows from */
    order: [plinth, chamber, bank, feeder, drive, bridge, tray, spool, tape] as THREE.Object3D[],
  };
}
