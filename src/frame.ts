// Draws one 64x64 picture of the elevator for the Pixoo, following the
// cardboard mockup: the floor column with the sliding car on the left, the
// spelled-out floor in a box at the top right, and the floor code big below it.

import type { ElevatorView } from "./elevator";
import type { Floor } from "./floors";
import { LARGE, SMALL, eachTextPixel, textWidth } from "./font";

export const SIZE = 64;

type RGB = [number, number, number];

const COLORS = {
  label: [200, 200, 200] as RGB,
  labelAlt: [70, 130, 255] as RGB, // every other row, so the rows don't run together
  labelHere: [255, 210, 0] as RGB,
  slot: [45, 45, 45] as RGB,
  car: [150, 80, 40] as RGB, // the brown cardboard tab
  rivet: [255, 200, 60] as RGB, // its brass rivet
  box: [80, 80, 80] as RGB,
  boxText: [255, 176, 0] as RGB,
  bigCode: [255, 40, 40] as RGB,
  arrow: [30, 220, 90] as RGB,
  doorFrame: [90, 90, 90] as RGB,
  door: [140, 150, 170] as RGB, // brushed steel
  doorEdge: [70, 75, 90] as RGB,
  cabin: [110, 80, 20] as RGB, // the lit inside of the car
};

// The floor column: one 5-pixel row per floor, top floor at the top.
const COLUMN_TOP = 2;
const ROW = 5;
const SLOT_X = 13;

// Every language has the same number of floors.
const FLOOR_COUNT = 12;

const rowTop = (position: number) =>
  Math.round(COLUMN_TOP + (FLOOR_COUNT - 1 - position) * ROW);

// The box at the top right.
const BOX = { left: 18, right: 63, top: 1, bottom: 22 };
const RIGHT_CENTER = (BOX.left + BOX.right + 1) / 2;

export const renderFrame = (view: ElevatorView, floors: Floor[]) => {
  const pixels = new Uint8Array(SIZE * SIZE * 3);
  const set = (x: number, y: number, [r, g, b]: RGB) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const i = (y * SIZE + x) * 3;
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
  };
  const text = (font: typeof SMALL, s: string, x: number, y: number, color: RGB, scale = 1) =>
    eachTextPixel(font, s, x, y, (px, py) => set(px, py, color), scale);

  const here = Math.round(view.position);

  // Floor column: labels, a little arrow pointing at the slot, and the slot.
  floors.forEach((floor, i) => {
    const top = rowTop(i);
    const color = i === here ? COLORS.labelHere : i % 2 ? COLORS.labelAlt : COLORS.label;
    // Centered in the label column, so 1-letter English codes line up too.
    const x = 1 + Math.floor((7 - textWidth(SMALL, floor.code)) / 2);
    text(SMALL, floor.code, x, top, color);
    set(9, top + 2, color);
    set(10, top + 2, color);
  });
  for (let y = COLUMN_TOP - 1; y <= rowTop(0) + ROW; y++) set(SLOT_X, y, COLORS.slot);

  // The car slides along the slot, between floors too.
  const carTop = rowTop(view.position);
  for (let y = carTop; y < carTop + ROW; y++)
    for (let x = SLOT_X - 2; x <= SLOT_X + 2; x++) set(x, y, COLORS.car);
  set(SLOT_X, carTop + 2, COLORS.rivet);

  // Display box, with the floor spelled out.
  for (let x = BOX.left; x <= BOX.right; x++) {
    set(x, BOX.top, COLORS.box);
    set(x, BOX.bottom, COLORS.box);
  }
  for (let y = BOX.top; y <= BOX.bottom; y++) {
    set(BOX.left, y, COLORS.box);
    set(BOX.right, y, COLORS.box);
  }
  const lines = floors[here].lines;
  const blockHeight = lines.length * LARGE.height + (lines.length - 1) * 2;
  let lineTop = Math.round((BOX.top + BOX.bottom + 1 - blockHeight) / 2);
  for (const line of lines) {
    const x = Math.round(RIGHT_CENTER - textWidth(LARGE, line) / 2);
    text(LARGE, line, x, lineTop, COLORS.boxText);
    lineTop += LARGE.height + 2;
  }

  // The floor code, big, like a real elevator's red numbers.
  const code = floors[here].code;
  const codeX = Math.round(RIGHT_CENTER - textWidth(LARGE, code, 2) / 2);
  text(LARGE, code, codeX, 25, COLORS.bigCode, 2);

  // At a floor, the doors slide open and closed where the arrow goes,
  // then stay on screen closed for a while.
  if (view.showDoors) {
    const DOOR = { left: 29, right: 52, top: 42, bottom: 62 };
    for (let x = DOOR.left; x <= DOOR.right; x++) set(x, DOOR.top, COLORS.doorFrame);
    for (let y = DOOR.top; y <= DOOR.bottom; y++) {
      set(DOOR.left, y, COLORS.doorFrame);
      set(DOOR.right, y, COLORS.doorFrame);
    }
    const inLeft = DOOR.left + 1;
    const inRight = DOOR.right - 1;
    const half = (inRight - inLeft + 1) / 2;
    const panel = Math.round(half * (1 - view.doorOpen));
    for (let y = DOOR.top + 1; y <= DOOR.bottom; y++) {
      for (let x = inLeft; x <= inRight; x++) {
        const inLeftPanel = x < inLeft + panel;
        const inRightPanel = x > inRight - panel;
        const edge = x === inLeft + panel - 1 || x === inRight - panel + 1;
        set(x, y, inLeftPanel || inRightPanel ? (edge ? COLORS.doorEdge : COLORS.door) : COLORS.cabin);
      }
    }
  }

  // Up or down arrow while moving.
  if (view.direction !== 0) {
    const tipY = view.direction > 0 ? 49 : 57;
    for (let row = 0; row < 5; row++) {
      const y = tipY + view.direction * row;
      for (let dx = -row; dx <= row; dx++) set(Math.round(RIGHT_CENTER) + dx, y, COLORS.arrow);
    }
    const stemFrom = view.direction > 0 ? 54 : 49;
    for (let y = stemFrom; y < stemFrom + 4; y++)
      for (let dx = -1; dx <= 1; dx++) set(Math.round(RIGHT_CENTER) + dx, y, COLORS.arrow);
  }

  return pixels;
};
