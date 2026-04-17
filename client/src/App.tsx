import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import Dashboard from "@/pages/dashboard";
import JobDetail from "@/pages/job-detail";
import Channels from "@/pages/channels";
import NotFound from "@/pages/not-found";
import Sidebar from "@/components/sidebar";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router hook={useHashLocation}>
        <div className="flex h-screen bg-background text-foreground overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto">
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/jobs/:id" component={JobDetail} />
              <Route path="/channels" component={Channels} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
        <Toaster />
      </Router>
    </QueryClientProvider>
  );
}
