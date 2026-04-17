import { pgTable, text, integer, real, serial, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  url: text("url").notNull(),
  status: text("status").notNull().default("queued"),
  title: text("title"),
  thumbnail: text("thumbnail"),
  numClips: integer("num_clips").notNull().default(5),
  format: text("format").notNull().default("both"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  errorMessage: text("error_message"),
});

export const logs = pgTable("logs", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  message: text("message").notNull(),
  level: text("level").notNull().default("info"),
  createdAt: integer("created_at").notNull(),
});

export const clips = pgTable("clips", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  title: text("title").notNull(),
  startTime: real("start_time").notNull(),
  endTime: real("end_time").notNull(),
  viralityScore: real("virality_score").notNull().default(0),
  reason: text("reason"),
  format: text("format").notNull().default("short"),
  filename: text("filename"),
  status: text("status").notNull().default("pending"),
});

export const channels = pgTable("channels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  maxClipsPerEpisode: integer("max_clips_per_episode").notNull().default(5),
  addedAt: integer("added_at").notNull(),
});

export const insertJobSchema = createInsertSchema(jobs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertLogSchema = createInsertSchema(logs).omit({ id: true, createdAt: true });
export const insertClipSchema = createInsertSchema(clips).omit({ id: true });
export const insertChannelSchema = createInsertSchema(channels).omit({ id: true, addedAt: true });

export type Job = typeof jobs.$inferSelect;
export type Log = typeof logs.$inferSelect;
export type Clip = typeof clips.$inferSelect;
export type Channel = typeof channels.$inferSelect;
export type InsertJob = z.infer<typeof insertJobSchema>;
export type InsertLog = z.infer<typeof insertLogSchema>;
export type InsertClip = z.infer<typeof insertClipSchema>;
export type InsertChannel = z.infer<typeof insertChannelSchema>;
