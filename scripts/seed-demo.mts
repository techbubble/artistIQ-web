// Learns the bundled demo artists as public DNAs owned by the system demo account.
// Usage: npm run seed:demo
import nextEnv from "@next/env";
nextEnv.loadEnvConfig(process.cwd());
const { seedDemoDnas } = await import("../src/lib/demo/seed");
await seedDemoDnas();
process.exit(0);
