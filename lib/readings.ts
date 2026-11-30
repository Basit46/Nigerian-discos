import type { AnyBulkWriteOperation } from "mongoose";
import { connectDB } from "@/lib/db";
import Reading from "@/lib/models/Reading";
import GencoReading from "@/lib/models/GencoReading";
import { fetchDiscos, fetchGencos } from "@/lib/scraper";

const SLOT_MS = 15 * 60 * 1000;

export const toSlot = (date: Date) =>
  new Date(Math.floor(date.getTime() / SLOT_MS) * SLOT_MS);

export const parseLoad = (raw: string) => {
  const value = Number.parseFloat(raw.replace(/,/g, ""));
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
};

type Upsert = { name: string; loadMw: number };

const upserts = (
  key: "disco" | "genco",
  rows: Upsert[],
  fetchedAt: Date,
): AnyBulkWriteOperation[] =>
  rows.map(({ name, loadMw }) => ({
    updateOne: {
      filter: { [key]: name, fetchedAt },
      update: { $set: { loadMw, version: 1 } },
      upsert: true,
    },
  }));

export async function ingestReadings(now = new Date()) {
  await connectDB();

  const fetchedAt = toSlot(now);
  const [discos, gencos] = await Promise.all([fetchDiscos(), fetchGencos()]);

  const discoOps = upserts(
    "disco",
    discos.map((d) => ({ name: d.discoName, loadMw: parseLoad(d.load) })),
    fetchedAt,
  );
  const gencoOps = upserts(
    "genco",
    gencos.map((g) => ({ name: g.gencoName, loadMw: parseLoad(g.load) })),
    fetchedAt,
  );

  await Promise.all([
    discoOps.length && Reading.bulkWrite(discoOps, { ordered: false }),
    gencoOps.length && GencoReading.bulkWrite(gencoOps, { ordered: false }),
  ]);

  return { fetchedAt, discos: discoOps.length, gencos: gencoOps.length };
}
