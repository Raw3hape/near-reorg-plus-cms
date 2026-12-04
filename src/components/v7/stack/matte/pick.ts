// While the lit stack turns (../turn.ts), the drawing under it (StackArtV7's svg, which takes the pointer) is still the 45° view, so the pointer is
// looked up on the 3D model instead: StackMatteV7 puts its picker here, by the drawing's svg; StackArtV7 asks it. No three.js here, so the drawing
// doesn't load it.
export type Hit = { piece: number; box: number };
/* by the drawing's svg: the pieces under a viewport point (clientX, clientY), nearest first (indices in ./model.ts PIECES and in each piece's boxes) */
export const PICKERS = new WeakMap<SVGSVGElement, (x: number, y: number) => Hit[]>();
