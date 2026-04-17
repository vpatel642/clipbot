import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Play, Trash2, ChevronRight, CheckCircle2, Loader2, AlertCircle, Clock } from "lucide-react";
import type { Job } from "@shared/schema";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  queued:       { label: "Queued",       color: "bg-muted text-muted-foreground",       icon: <Clock className="w-3 h-3" /> },
  downloading:  { label: "Downloading",  color: "bg-blue-500/10 text-blue-500",         icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  transcribing: { label: "Transcribing", color: "bg-violet-500/10 text-violet-500",     icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  scoring:      { label: "Scoring",      color: "bg-amber-500/10 text-amber-500",       icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  clipping:     { label: "Clipping",     color: "bg-orange-500/10 text-orange-500",     icon: <Loader2 className="w-3 h-3 animate-spin" /> },
  done:         { label: "Done",         color: "bg-green-500/10 text-green-500",       icon: <CheckCircle2 className="w-3 h-3" /> },
  error:        { label: "Error",        color: "bg-destructive/10 text-destructive",   icon: <AlertCircle className="w-3 h-3" /> },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.queued;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${cfg.color}`}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Dashboard() {
  const [url, setUrl] = useState("");
  const [numClips, setNumClips] = useState("5");
  const [format, setFormat] = useState("both");
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ["/api/jobs"],
    refetchInterval: 3000,
  });

  const createJob = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/jobs", { url, numClips: Number(numClips), format });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      setUrl("");
      toast({ title: "Job started", description: "Processing your episode..." });
      navigate(`/jobs/${data.id}`);
    },
    onError: () => toast({ title: "Error", description: "Failed to create job", variant: "destructive" }),
  });

  const deleteJob = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/jobs/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/jobs"] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    createJob.mutate();
  };

  const activeJobs = jobs.filter((j) => !["done", "error"].includes(j.status));
  const completedJobs = jobs.filter((j) => ["done", "error"].includes(j.status));

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-7">
        <h1 className="text-xl font-semibold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Paste a podcast episode URL and extract viral clips automatically.</p>
      </div>

      {/* Submit form */}
      <Card className="mb-6 border-border shadow-none">
        <CardContent className="pt-5 pb-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">YouTube URL</label>
              <Input
                data-testid="input-url"
                placeholder="https://www.youtube.com/watch?v=..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="font-mono text-sm"
              />
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-sm font-medium text-foreground mb-1.5 block">Number of clips</label>
                <Select value={numClips} onValueChange={setNumClips}>
                  <SelectTrigger data-testid="select-num-clips">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[3, 5, 7, 10].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n} clips</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="text-sm font-medium text-foreground mb-1.5 block">Output format</label>
                <Select value={format} onValueChange={setFormat}>
                  <SelectTrigger data-testid="select-format">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="both">Shorts + Long-form</SelectItem>
                    <SelectItem value="shorts">Shorts only (≤60s, 9:16)</SelectItem>
                    <SelectItem value="longform">Long-form only (16:9)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button
              data-testid="button-submit"
              type="submit"
              disabled={!url.trim() || createJob.isPending}
              className="w-full"
            >
              {createJob.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Starting...</>
              ) : (
                <><Play className="w-4 h-4 mr-2" /> Extract Clips</>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Active jobs */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
        </div>
      ) : (
        <>
          {activeJobs.length > 0 && (
            <section className="mb-5">
              <h2 className="text-sm font-semibold text-foreground mb-2">In Progress</h2>
              <div className="space-y-2">
                {activeJobs.map((job) => (
                  <JobRow key={job.id} job={job} onDelete={() => deleteJob.mutate(job.id)} onClick={() => navigate(`/jobs/${job.id}`)} />
                ))}
              </div>
            </section>
          )}

          {completedJobs.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-foreground mb-2">Completed</h2>
              <div className="space-y-2">
                {completedJobs.map((job) => (
                  <JobRow key={job.id} job={job} onDelete={() => deleteJob.mutate(job.id)} onClick={() => navigate(`/jobs/${job.id}`)} />
                ))}
              </div>
            </section>
          )}

          {jobs.length === 0 && (
            <div className="text-center py-14 text-muted-foreground">
              <p className="text-sm">No jobs yet. Paste a YouTube URL above to get started.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function JobRow({ job, onDelete, onClick }: { job: Job; onDelete: () => void; onClick: () => void }) {
  return (
    <div
      data-testid={`row-job-${job.id}`}
      className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border bg-card hover:bg-muted/40 cursor-pointer transition-colors group"
      onClick={onClick}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">
          {job.title ?? new URL(job.url.startsWith("http") ? job.url : "https://" + job.url).hostname.replace("www.", "")}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">{job.url}</p>
      </div>
      <StatusBadge status={job.status} />
      <button
        data-testid={`button-delete-${job.id}`}
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-all"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
    </div>
  );
}
