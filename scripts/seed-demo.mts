// Learns the bundled demo artists as public DNAs owned by the system demo account.
// Usage: npm run seed:demo        (learn missing demos)
//        npm run seed:demo:relearn (re-study every demo work and re-learn)
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const { seedDemoDnas } = await import("../src/lib/demo/seed");
await seedDemoDnas(console.log, process.argv.includes("--relearn") || process.env.RELEARN === "1");
process.exit(0);
