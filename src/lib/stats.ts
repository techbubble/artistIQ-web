import "server-only";
import { unstable_cache } from "next/cache";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { DEMO_OWNER_EMAIL } from "@/lib/demo/seed";

export type SiteStats = {
  dnas: number; dnasWeek: number; publicDnas: number; artists: number;
  artworks: number; drawings: number; drawingsWeek: number; declined: number; confirmed: number;
  top: { name: string; slug: string; artistName: string; drawings: number }[];
};

/** Public, aggregate-only numbers for the home page. Totals include the demo artists; weekly deltas count only real artists. */
export const getSiteStats = unstable_cache(async (): Promise<SiteStats> => {
  const [r] = (await db.execute(sql`
    with demo as (select id from users where email = ${DEMO_OWNER_EMAIL}),
    real_dnas as (select * from dnas where owner_id not in (select id from demo))
    select
      (select count(*) from dnas where current_version_id is not null)::int as dnas,
      (select count(*) from real_dnas where current_version_id is not null and created_at > now() - interval '7 days')::int as "dnasWeek",
      (select count(*) from dnas where visibility = 'public' and current_version_id is not null)::int as "publicDnas",
      ((select count(distinct owner_id) from real_dnas where current_version_id is not null)
        + (select count(*) from dnas where owner_id in (select id from demo) and current_version_id is not null))::int as artists,
      (select count(*) from artworks where analysis is not null)::int as artworks,
      (select count(*) from drawings where status = 'ready')::int as drawings,
      (select count(*) from drawings where status = 'ready' and created_at > now() - interval '7 days')::int as "drawingsWeek",
      (select count(*) from drawings where status = 'refused')::int as declined,
      (select count(*) from verifications where found)::int as confirmed
  `)).rows as unknown as Omit<SiteStats, "top">[];
  const top = (await db.execute(sql`
    select d.name, d.slug, d.artist_name as "artistName", count(*)::int as drawings
    from drawings x join dnas d on d.id = x.dna_id
    where x.status = 'ready' and d.visibility = 'public'
    group by d.id order by drawings desc limit 3
  `)).rows as unknown as SiteStats["top"];
  return { ...r, top };
}, ["site-stats"], { revalidate: 60 });
