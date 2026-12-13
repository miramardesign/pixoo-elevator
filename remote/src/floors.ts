// The building, bottom to top: index 0 is the ground floor. Each language
// names the same floors. `code` is what's written on the buttons and the
// floor column; `lines` is spelled out in the display box at the top right.
export type Lang = "es" | "en";
export type Floor = { code: string; lines: string[] };

const numbered = (lines: (n: number) => string[], code: (n: number) => string) =>
  Array.from({ length: 9 }, (_, i) => ({ code: code(i + 1), lines: lines(i + 1) }));

export const FLOORS: Record<Lang, Floor[]> = {
  es: [
    { code: "PB", lines: ["PLANTA", "BAJA"] }, // planta baja: ground floor
    { code: "EP", lines: ["ENTRE", "PISO"] }, // entrepiso: mezzanine
    ...numbered((n) => [`${n} PISO`], (n) => `${n}P`),
    { code: "AZ", lines: ["AZOTEA"] }, // azotea: rooftop
  ],
  en: [
    { code: "G", lines: ["GROUND", "FLOOR"] },
    { code: "M", lines: ["MEZZA", "NINE"] },
    ...numbered((n) => [`FLOOR ${n}`], (n) => `${n}`),
    { code: "R", lines: ["ROOF"] },
  ],
};

export const GROUND_FLOOR = 0;

// The red button panel from the cardboard mockup, row by row, as floor
// indexes (written with the Spanish codes it was drawn with).
// null leaves a gap, like the empty corner top left.
const esIndex = (code: string) => FLOORS.es.findIndex((f) => f.code === code);
export const BUTTON_ROWS: (number | null)[][] = [
  [null, "AZ", "EP"],
  [null, "6P", "7P"],
  [null, "4P", "5P"],
  ["9P", "2P", "3P"],
  ["8P", "PB", "1P"],
].map((row) => row.map((code) => (code ? esIndex(code) : null)));
