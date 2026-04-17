import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc } from "drizzle-orm";
import { jobs, logs, clips, channels } from "@shared/schema";
import type { Job, Log, Clip, Channel, InsertJob, InsertLog, InsertClip, InsertChannel } from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool);

// Run migrations on startup
export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS jobs (
      id SERIAL PRIMARY KEY,
      url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      title TEXT,
      thumbnail TEXT,
      num_clips INTEGER NOT NULL DEFAULT 5,
      format TEXT NOT NULL DEFAULT 'both',
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      error_message TEXT
    );
    CREATE TABLE IF NOT EXISTS logs (
      id SERIAL PRIMARY KEY,
      job_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'info',
      created_at BIGINT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clips (
      id SERIAL PRIMARY KEY,
      job_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      start_time REAL NOT NULL,
      end_time REAL NOT NULL,
      virality_score REAL NOT NULL DEFAULT 0,
      reason TEXT,
      format TEXT NOT NULL DEFAULT 'short',
      filename TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
    );
    CREATE TABLE IF NOT EXISTS channels (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      max_clips_per_episode INTEGER NOT NULL DEFAULT 5,
      added_at BIGINT NOT NULL
    );
  `);
}

export interface IStorage {
  createJob(data: InsertJob): Promise<Job>;
  getJob(id: number): Promise<Job | undefined>;
  getAllJobs(): Promise<Job[]>;
  updateJob(id: number, data: Partial<Job>): Promise<Job | undefined>;
  deleteJob(id: number): Promise<void>;
  addLog(data: InsertLog): Promise<Log>;
  getJobLogs(jobId: number): Promise<Log[]>;
  addClip(data: InsertClip): Promise<Clip>;
  getJobClips(jobId: number): Promise<Clip[]>;
  updateClip(id: number, data: Partial<Clip>): Promise<Clip | undefined>;
  addChannel(data: InsertChannel): Promise<Channel>;
  getChannels(): Promise<Channel[]>;
  updateChannel(id: number, data: Partial<Channel>): Promise<Channel | undefined>;
  deleteChannel(id: number): Promise<void>;
}

export const storage: IStorage = {
  async createJob(data) {
    const now = Date.now();
    const [row] = await db.insert(jobs).values({ ...data, createdAt: now, updatedAt: now }).returning();
    return row;
  },
  async getJob(id) {
    const [row] = await db.select().from(jobs).where(eq(jobs.id, id));
    return row;
  },
  async getAllJobs() {
    return db.select().from(jobs).orderBy(desc(jobs.createdAt));
  },
  async updateJob(id, data) {
    const [row] = await db.update(jobs).set({ ...data, updatedAt: Date.now() }).where(eq(jobs.id, id)).returning();
    return row;
  },
  async deleteJob(id) {
    await db.delete(logs).where(eq(logs.jobId, id));
    await db.delete(clips).where(eq(clips.jobId, id));
    await db.delete(jobs).where(eq(jobs.id, id));
  },
  async addLog(data) {
    const [row] = await db.insert(logs).values({ ...data, createdAt: Date.now() }).returning();
    return row;
  },
  async getJobLogs(jobId) {
    return db.select().from(logs).where(eq(logs.jobId, jobId)).orderBy(logs.createdAt);
  },
  async addClip(data) {
    const [row] = await db.insert(clips).values(data).returning();
    return row;
  },
  async getJobClips(jobId) {
    return db.select().from(clips).where(eq(clips.jobId, jobId)).orderBy(desc(clips.viralityScore));
  },
  async updateClip(id, data) {
    const [row] = await db.update(clips).set(data).where(eq(clips.id, id)).returning();
    return row;
  },
  async addChannel(data) {
    const [row] = await db.insert(channels).values({ ...data, addedAt: Date.now() }).returning();
    return row;
  },
  async getChannels() {
    return db.select().from(channels);
  },
  async updateChannel(id, data) {
    const [row] = await db.update(channels).set(data).where(eq(channels.id, id)).returning();
    return row;
  },
  async deleteChannel(id) {
    await db.delete(channels).where(eq(channels.id, id));
  },
};
