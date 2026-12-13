// The building, bottom to top: index 0 is the ground floor.
// `code` is what's written on the buttons and the floor column;
// `lines` is spelled out in the display box at the top right.
// Spanish for now; an English version can be a second list like this one.
export type Floor = { code: string; lines: string[] };

const pisos: Floor[] = Array.from({ length: 9 }, (_, i) => ({
  code: `${i + 1}P`,
  lines: [`${i + 1} PISO`],
}));

export const FLOORS: Floor[] = [
  { code: "PB", lines: ["PLANTA", "BAJA"] }, // planta baja: ground floor
  { code: "EP", lines: ["ENTRE", "PISO"] }, // entrepiso: mezzanine
  ...pisos,
  { code: "AZ", lines: ["AZOTEA"] }, // azotea: rooftop
];

export const floorIndex = (code: string) =>
  FLOORS.findIndex((floor) => floor.code === code);

// The red button panel from the cardboard mockup, row by row.
// null leaves a gap, like the empty corner top left.
export const BUTTON_ROWS: (string | null)[][] = [
  [null, "AZ", "EP"],
  [null, "6P", "7P"],
  [null, "4P", "5P"],
  ["9P", "2P", "3P"],
  ["8P", "PB", "1P"],
];
