import { Router as BaseRouter, Switch, Route } from "wouter";
import { ROUTER_BASE } from "./lib/demo";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Layout from "@/components/layout";
import Dashboard from "@/pages/dashboard";
import NewDeal from "@/pages/new-deal";
import DealDetail from "@/pages/deal-detail";
import AdminFields from "@/pages/admin-fields";

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/deals/new" component={NewDeal} />
        <Route path="/deals/:id" component={DealDetail} />
        <Route path="/admin/fields" component={AdminFields} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BaseRouter base={ROUTER_BASE}>
          <Router />
        </BaseRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
