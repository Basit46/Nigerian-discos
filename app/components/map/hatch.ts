import type { StyleImageInterface } from "maplibre-gl";

export const HATCH_IMAGE = "no-supply-hatch";

const SIZE = 8;
const LINE = [156, 163, 175, 255];
const BACKGROUND = [229, 231, 235, 255];

export const hatchImage = (): StyleImageInterface => {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      data.set((x + y) % SIZE < 2 ? LINE : BACKGROUND, (y * SIZE + x) * 4);
    }
  }
  return { width: SIZE, height: SIZE, data };
};
