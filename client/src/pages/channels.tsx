import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Rss, Plus, Trash2, Loader2 } from "lucide-react";
import type { Channel } from "@shared/schema";

export default function Channels() {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [maxClips, setMaxClips] = useState("5");
  const { toast } = useToast();

  const { data: channels = [], isLoading } = useQuery<Channel[]>({
    queryKey: ["/api/channels"],
  });

  const addChannel = useMutation({
    mutationFn: () => apiRequest("POST", "/api/channels", { name, url, maxClipsPerEpisode: Number(maxClips), enabled: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/channels"] });
      setName("");
      setUrl("");
      toast({ title: "Channel added" });
    },
    onError: () => toast({ title: "Error", description: "Failed to add channel", variant: "destructive" }),
  });

  const deleteChannel = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/channels/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/channels"] }),
  });

  const toggleChannel = useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: number }) =>
      apiRequest("PATCH", `/api/channels/${id}`, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/channels"] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    addChannel.mutate();
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-7">
        <h1 className="text-xl font-semibold text-foreground">Channels</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Track podcast channels to scan for new episodes automatically.</p>
      </div>

      {/* Add channel form */}
      <Card className="mb-6 border-border shadow-none">
        <CardContent className="pt-5 pb-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">Channel name</label>
                <Input
                  data-testid="input-channel-name"
                  placeholder="JRE Clips"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">Max clips / episode</label>
                <Select value={maxClips} onValueChange={setMaxClips}>
                  <SelectTrigger data-testid="select-max-clips">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[3, 5, 7, 10].map((n) => (
                      <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Channel URL</label>
              <Input
                data-testid="input-channel-url"
                placeholder="https://www.youtube.com/@podcastname/videos"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="font-mono text-sm"
              />
            </div>
            <Button
              data-testid="button-add-channel"
              type="submit"
              disabled={!name.trim() || !url.trim() || addChannel.isPending}
              className="w-full"
            >
              {addChannel.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Adding...</>
              ) : (
                <><Plus className="w-4 h-4 mr-2" /> Add Channel</>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Channel list */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
        </div>
      ) : channels.length === 0 ? (
        <div className="text-center py-14">
          <Rss className="w-8 h-8 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No channels yet. Add one above.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {channels.map((channel) => (
            <div
              key={channel.id}
              data-testid={`row-channel-${channel.id}`}
              className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border bg-card"
            >
              <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                <Rss className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{channel.name}</p>
                <p className="text-xs text-muted-foreground truncate font-mono">{channel.url}</p>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                <span>{channel.maxClipsPerEpisode} clips/ep</span>
              </div>
              <Switch
                data-testid={`switch-channel-${channel.id}`}
                checked={Boolean(channel.enabled)}
                onCheckedChange={(checked) =>
                  toggleChannel.mutate({ id: channel.id, enabled: checked ? 1 : 0 })
                }
              />
              <button
                data-testid={`button-delete-channel-${channel.id}`}
                onClick={() => deleteChannel.mutate(channel.id)}
                className="p-1 rounded hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
