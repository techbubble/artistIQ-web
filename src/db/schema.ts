import {
  pgTable, uuid, text, timestamp, integer, jsonb, pgEnum, index, uniqueIndex, boolean,
} from "drizzle-orm/pg-core";
import type { Strand, ArtworkAnalysis, ArtworkFeatures } from "@/lib/dna/types";
import type { GateVerdict, DrawingReview } from "@/lib/draw/types";

export const visibilityEnum = pgEnum("visibility", ["private", "public"]);
export const dnaStatusEnum = pgEnum("dna_status", ["draft", "building", "refining", "ready", "failed"]);
export const drawingStatusEnum = pgEnum("drawing_status", ["pending", "refused", "generating", "reviewing", "ready", "failed"]);
export const artworkSourceEnum = pgEnum("artwork_source", ["upload", "demo"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  displayName: text("display_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const otpCodes = pgTable("otp_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("otp_email_idx").on(t.email, t.createdAt)]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256(token)
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dnas = pgTable("dnas", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  /** Stable identity, like a wallet address. Derived from the first learned strand; null until learned. */
  address: text("address"),
  /** Who is credited on every drawing made with this DNA. */
  artistName: text("artist_name").notNull(),
  /** Set when the DNA was learned from a bundled demo set (public-domain works). */
  demoArtist: text("demo_artist"),
  visibility: visibilityEnum("visibility").notNull().default("private"),
  status: dnaStatusEnum("status").notNull().default("draft"),
  statusDetail: text("status_detail"),
  progress: integer("progress").notNull().default(0),
  currentVersionId: uuid("current_version_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("dnas_slug_idx").on(t.slug),
  uniqueIndex("dnas_address_idx").on(t.address),
  index("dnas_owner_idx").on(t.ownerId),
]);

export const dnaVersions = pgTable("dna_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  dnaId: uuid("dna_id").notNull().references(() => dnas.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  strand: jsonb("strand").$type<Strand>().notNull(),
  /** sha256 of the canonical strand */
  fingerprint: text("fingerprint").notNull(),
  kind: text("kind").notNull(), // "learn" | "refine"
  instruction: text("instruction"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("dna_versions_unique").on(t.dnaId, t.version)]);

export const artworks = pgTable("artworks", {
  id: uuid("id").primaryKey().defaultRandom(),
  dnaId: uuid("dna_id").notNull().references(() => dnas.id, { onDelete: "cascade" }),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  source: artworkSourceEnum("source").notNull().default("upload"),
  /**
   * Blob pathname for uploads; public path (e.g. /demo/hokusai/01.jpg) for demo works.
   * After learning, uploaded originals are deleted: exemplars keep a small reference copy under refs/,
   * every other upload keeps only its measurements and analysis, with path set to "".
   */
  path: text("path").notNull(),
  title: text("title"),
  contentType: text("content_type"),
  bytes: integer("bytes"),
  width: integer("width"),
  height: integer("height"),
  features: jsonb("features").$type<ArtworkFeatures>(),
  analysis: jsonb("analysis").$type<ArtworkAnalysis>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("artworks_dna_idx").on(t.dnaId)]);

export const drawings = pgTable("drawings", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  dnaId: uuid("dna_id").notNull().references(() => dnas.id, { onDelete: "cascade" }),
  dnaVersionId: uuid("dna_version_id").notNull().references(() => dnaVersions.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  aspectRatio: text("aspect_ratio").notNull().default("1:1"),
  status: drawingStatusEnum("status").notNull().default("pending"),
  verdict: jsonb("verdict").$type<GateVerdict>(),
  /** Quality check of the released image (or the best rejected attempt). */
  review: jsonb("review").$type<DrawingReview>(),
  attempts: integer("attempts").notNull().default(0),
  /** 12 hex chars embedded in the invisible watermark */
  code: text("code").notNull(),
  pathname: text("pathname"),
  width: integer("width"),
  height: integer("height"),
  /** 64-bit dHash (hex) of the artwork region and of the full credited image */
  hashArt: text("hash_art"),
  hashFull: text("hash_full"),
  error: text("error"),
  isPublic: boolean("is_public").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("drawings_code_idx").on(t.code),
  index("drawings_user_idx").on(t.userId, t.createdAt),
  index("drawings_dna_idx").on(t.dnaId, t.createdAt),
]);

/** Each /verify check, so we can show how often credit was confirmed. No image or uploader data is kept. */
export const verifications = pgTable("verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  drawingId: uuid("drawing_id").references(() => drawings.id, { onDelete: "set null" }),
  found: boolean("found").notNull(),
  method: text("method"), // "watermark" | "perceptual" | null
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("verifications_created_idx").on(t.createdAt)]);

export type User = typeof users.$inferSelect;
export type Dna = typeof dnas.$inferSelect;
export type DnaVersion = typeof dnaVersions.$inferSelect;
export type Artwork = typeof artworks.$inferSelect;
export type Drawing = typeof drawings.$inferSelect;
