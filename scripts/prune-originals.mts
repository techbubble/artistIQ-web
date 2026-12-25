// One-off: delete uploaded originals for DNAs that were learned before originals were pruned automatically.
// Keeps a small reference copy of each current exemplar. Usage: npm run prune:originals
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const { db, dnas, dnaVersions } = await import("../src/db");
const { and, eq, isNull, isNotNull } = await import("drizzle-orm");
const { pruneOriginals } = await import("../src/lib/dna/build");
const rows = await db.select({ id: dnas.id, name: dnas.name, strand: dnaVersions.strand }).from(dnas)
  .innerJoin(dnaVersions, eq(dnaVersions.id, dnas.currentVersionId))
  .where(and(isNull(dnas.demoArtist), isNotNull(dnas.currentVersionId)));
for (const r of rows) {
  await pruneOriginals(r.id, r.strand.learnedFrom.exemplars);
  console.log(`${r.name}: pruned`);
}
process.exit(0);
