import { useQuery } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Download, Star, Clock, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import type { Job, Log, Clip } from "@shared/schema";

const STEP_ORDER = ["queued", "downloading", "transcribing", "scoring", "clipping", "done"];

const STEP_LABELS: Record<string, string> = {
  queued: "Queued",
  downloading: "Download",
  transcribing: "Transcribe",
  scoring: "Score",
  clipping: "Clip & Subtitle",
  done: "Done",
};

function StepIndicator({ currentStatus }: { currentStatus: string }) {
  const currentIdx = STEP_ORDER.indexOf(currentStatus);

  return (
    <div className="flex items-center gap-0 mb-7">
      {STEP_ORDER.filter((s) => s !== "queued").map((step, i) => {
        const stepIdx = STEP_ORDER.indexOf(step);
        const done = currentIdx > stepIdx;
        const active = currentIdx === stepIdx;
        const isLast = i === STEP_ORDER.filter((s) => s !== "queued").length - 1;

        return (
          <div key={step} className="flex items-center">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all
                  ${done ? "bg-primary text-primary-foreground" : active ? "bg-primary/20 text-primary ring-2 ring-primary" : "bg-muted text-muted-foreground"}`}
              >
                {done ? <CheckCircle2 className="w-4 h-4" /> : active ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : i + 1}
              </div>
              <span className={`text-xs whitespace-nowrap ${done || active ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                {STEP_LABELS[step]}
              </span>
            </div>
            {!isLast && (
              <div className={`h-0.5 w-10 mb-4 mx-1 transition-all ${done ? "bg-primary" : "bg-border"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function formatDuration(start: number, end: number) {
  const secs = Math.round(end - start);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function ScoreBar({ score }: { score: number }) {
  const pct = (score / 10) * 100;
  const color = score >= 8 ? "bg-green-500" : score >= 6 ? "bg-amber-500" : "bg-muted-foreground";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold tabular-nums text-foreground">{score.toFixed(1)}</span>
    </div>
  );
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const jobId = Number(id);

  const isActive = (status: string) => !["done", "error"].includes(status);

  const { data: job, isLoading: jobLoading } = useQuery<Job>({
    queryKey: ["/api/jobs", jobId],
    queryFn: () => apiRequest("GET", `/api/jobs/${jobId}`).then(r => r.json()),
    refetchInterval: (data: any) => (isActive(data?.status ?? "queued") ? 2000 : false),
  });

  const { data: logs = [] } = useQuery<Log[]>({
    queryKey: ["/api/jobs", jobId, "logs"],
    queryFn: () => apiRequest("GET", `/api/jobs/${jobId}/logs`).then(r => r.json()),
    refetchInterval: job && isActive(job.status) ? 2000 : false,
  });

  const { data: clips = [] } = useQuery<Clip[]>({
    queryKey: ["/api/jobs", jobId, "clips"],
    queryFn: () => apiRequest("GET", `/api/jobs/${jobId}/clips`).then(r => r.json()),
    refetchInterval: job && isActive(job.status) ? 2000 : false,
  });

  if (jobLoading) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-40 rounded-lg" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <p>Job not found.</p>
        <Button variant="ghost" className="mt-3" onClick={() => navigate("/")}>Go back</Button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Back */}
      <button
        data-testid="button-back"
        onClick={() => navigate("/")}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-5 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>

      {/* Title */}
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-foreground">
          {job.title ?? "Processing episode..."}
        </h1>
        <p className="text-xs text-muted-foreground mt-1 font-mono truncate">{job.url}</p>
      </div>

      {/* Pipeline steps */}
      <StepIndicator currentStatus={job.status} />

      {/* Log feed */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-foreground mb-2">Pipeline Log</h2>
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground p-4">Waiting for pipeline to start...</p>
          ) : (
            <div className="divide-y divide-border max-h-52 overflow-y-auto">
              {logs.map((log) => (
                <div
                  key={log.id}
                  data-testid={`log-entry-${log.id}`}
                  className={`flex items-start gap-3 px-4 py-2.5 text-xs
                    ${log.level === "success" ? "text-green-600 dark:text-green-400" :
                      log.level === "error" ? "text-destructive" :
                      log.level === "warning" ? "text-amber-600 dark:text-amber-400" :
                      "text-muted-foreground"}`}
                >
                  <span className="font-mono text-[10px] text-muted-foreground/60 shrink-0 mt-0.5">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                  <span>{log.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Clips */}
      {clips.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-foreground mb-2">Extracted Clips ({clips.length})</h2>
          <div className="space-y-2">
            {clips.map((clip) => (
              <div
                key={clip.id}
                data-testid={`card-clip-${clip.id}`}
                className="rounded-lg border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{clip.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{clip.reason}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                      ${clip.format === "short" ? "bg-violet-500/10 text-violet-600 dark:text-violet-400" : "bg-blue-500/10 text-blue-600 dark:text-blue-400"}`}>
                      {clip.format === "short" ? "Short" : "Long-form"}
                    </span>
                    {clip.status === "done" && (
                      <Button
                        data-testid={`button-download-${clip.id}`}
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1.5"
                      >
                        <Download className="w-3 h-3" /> {clip.filename ?? "Download"}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 mt-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>{formatDuration(clip.startTime, clip.endTime)}</span>
                    <span className="mx-1">·</span>
                    <span>{Math.floor(clip.startTime / 60)}:{String(Math.floor(clip.startTime % 60)).padStart(2, "0")} → {Math.floor(clip.endTime / 60)}:{String(Math.floor(clip.endTime % 60)).padStart(2, "0")}</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-1 mb-0.5">
                      <Star className="w-3 h-3 text-amber-500" />
                      <span className="text-xs text-muted-foreground">Virality</span>
                    </div>
                    <ScoreBar score={clip.viralityScore} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error state */}
      {job.status === "error" && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex gap-3 mt-4">
          <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-destructive">Pipeline failed</p>
            <p className="text-xs text-muted-foreground mt-1">{job.errorMessage}</p>
          </div>
        </div>
      )}
    </div>
  );
}
