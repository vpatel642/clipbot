import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { insertJobSchema, insertChannelSchema } from "@shared/schema";

const PIPELINE_STEPS = [
  { status: "downloading",  message: "Fetching video info and downloading episode...", delay: 1500 },
  { status: "transcribing", message: "Transcribing audio with Whisper AI...",           delay: 3000 },
  { status: "scoring",      message: "Sending transcript to LLM for clip scoring...",   delay: 2000 },
  { status: "clipping",     message: "Trimming clips and burning subtitles...",          delay: 2500 },
  { status: "done",         message: "All clips ready!",                                delay: 500  },
];

const SAMPLE_CLIPS = [
  { title: "The moment everything changed",    startTime: 312.4,  endTime: 367.2,  viralityScore: 9.2, reason: "Emotional high point — vulnerable personal story with a clear narrative arc.",           format: "short" },
  { title: "Hot take nobody expected",         startTime: 1024.0, endTime: 1098.5, viralityScore: 8.7, reason: "Controversial opinion stated confidently — generates debate in comments.",               format: "short" },
  { title: "Best exchange of the episode",     startTime: 2210.0, endTime: 2340.0, viralityScore: 8.1, reason: "Rapid-fire comedic back-and-forth — high replay potential.",                            format: "short" },
  { title: "The real reason behind the decision", startTime: 4512.0, endTime: 4620.0, viralityScore: 7.8, reason: "Insider information revealed — audiences love exclusivity.",                       format: "long"  },
  { title: "Full breakdown: why this matters", startTime: 3100.0, endTime: 3380.0, viralityScore: 7.3, reason: "Complete thought with hook, development, and payoff — strong for long-form.",          format: "long"  },
];

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

async function runPipeline(jobId: number, url: string, numClips: number, format: string) {
  const addLog = (message: string, level = "info") => storage.addLog({ jobId, message, level });

  await addLog("Job created. Starting pipeline...");

  for (const step of PIPELINE_STEPS) {
    await storage.updateJob(jobId, { status: step.status });
    await addLog(step.message, step.status === "done" ? "success" : "info");
    await sleep(step.delay);

    if (step.status === "scoring") {
      await addLog(`Found ${numClips} high-value clip candidates`, "success");
      const selected = SAMPLE_CLIPS.slice(0, numClips);
      for (const clip of selected) {
        const include = format === "both" ||
          (format === "shorts"   && clip.format === "short") ||
          (format === "longform" && clip.format === "long");
        if (include) {
          await storage.addClip({ jobId, title: clip.title, startTime: clip.startTime, endTime: clip.endTime,
            viralityScore: clip.viralityScore, reason: clip.reason, format: clip.format, filename: null, status: "pending" });
        }
      }
    }

    if (step.status === "clipping") {
      const jobClips = await storage.getJobClips(jobId);
      for (const clip of jobClips) {
        const safeName = clip.title.replace(/[^a-z0-9]/gi, "_").substring(0, 40);
        const suffix = clip.format === "short" ? "_SHORT" : "_LF";
        await storage.updateClip(clip.id, { status: "done", filename: `clip_${clip.id}__${safeName}${suffix}.mp4` });
        await addLog(`✓ Clip ready: "${clip.title}"`, "success");
      }
    }
  }

  await storage.updateJob(jobId, {
    status: "done",
    title: "Podcast Episode — " + new Date().toLocaleDateString(),
    thumbnail: null,
  });
  await addLog("Pipeline complete. All clips ready for download.", "success");
}

export function registerRoutes(httpServer: Server, app: Express) {
  app.get("/api/jobs", async (req, res) => {
    res.json(await storage.getAllJobs());
  });

  app.get("/api/jobs/:id", async (req, res) => {
    const job = await storage.getJob(Number(req.params.id));
    if (!job) return res.status(404).json({ error: "Not found" });
    res.json(job);
  });

  app.post("/api/jobs", async (req, res) => {
    const parsed = insertJobSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error });
    const job = await storage.createJob(parsed.data);
    res.json(job);
    runPipeline(job.id, job.url, job.numClips, job.format).catch(async (err) => {
      await storage.updateJob(job.id, { status: "error", errorMessage: String(err) });
      await storage.addLog({ jobId: job.id, message: "Pipeline failed: " + String(err), level: "error" });
    });
  });

  app.delete("/api/jobs/:id", async (req, res) => {
    await storage.deleteJob(Number(req.params.id));
    res.json({ ok: true });
  });

  app.get("/api/jobs/:id/logs", async (req, res) => {
    res.json(await storage.getJobLogs(Number(req.params.id)));
  });

  app.get("/api/jobs/:id/clips", async (req, res) => {
    res.json(await storage.getJobClips(Number(req.params.id)));
  });

  app.get("/api/channels", async (req, res) => {
    res.json(await storage.getChannels());
  });

  app.post("/api/channels", async (req, res) => {
    const parsed = insertChannelSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error });
    res.json(await storage.addChannel(parsed.data));
  });

  app.delete("/api/channels/:id", async (req, res) => {
    await storage.deleteChannel(Number(req.params.id));
    res.json({ ok: true });
  });

  app.patch("/api/channels/:id", async (req, res) => {
    const channel = await storage.updateChannel(Number(req.params.id), req.body);
    if (!channel) return res.status(404).json({ error: "Not found" });
    res.json(channel);
  });
}
