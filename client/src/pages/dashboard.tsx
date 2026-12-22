import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, LayoutGrid, List, Columns } from "lucide-react";
import DealStats from "@/components/deal-stats";
import FilterBar from "@/components/filter-bar";
import DealTable from "@/components/deal-table";

export default function Dashboard() {
  const [viewMode, setViewMode] = useState<string>("table");
  const [search, setSearch] = useState<string>("");
  const [selectedTab, setSelectedTab] = useState<string>("active");
  const [filters, setFilters] = useState<{
    stage?: string;
    leadOwnerId?: number;
    dealType?: string;
  }>({});
  const [, navigate] = useLocation();

  // The business unit is in the page address, so the sidebar can link to it
  const businessUnitId = Number(new URLSearchParams(useSearch()).get("businessUnitId")) || undefined;

  // Search once typing stops for 300ms
  const [appliedSearch, setAppliedSearch] = useState<string>("");
  useEffect(() => {
    const timeoutId = setTimeout(() => setAppliedSearch(search), 300);
    return () => clearTimeout(timeoutId);
  }, [search]);

  const handleApplyFilters = ({
    businessUnitId: newUnitId,
    ...newFilters
  }: typeof filters & { businessUnitId?: number }) => {
    setFilters(newFilters);
    setAppliedSearch(search);
    if (newUnitId !== businessUnitId) {
      navigate(newUnitId ? `/?businessUnitId=${newUnitId}` : "/");
    }
  };

  // Shows the deals as a table, or a notice for the views that aren't built yet
  const renderDeals = (title: string, stage?: string) => {
    if (viewMode === "table") {
      return (
        <DealTable
          title={title}
          filters={{ ...filters, businessUnitId, search: appliedSearch, stage }}
        />
      );
    }
    const viewName = viewMode === "grid" ? "Grid" : "Kanban";
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-muted rounded-md mb-8">
        <h3 className="text-lg font-medium mb-2">{viewName} View</h3>
        <p className="text-muted-foreground">{viewName} view is coming soon.</p>
      </div>
    );
  };

  return (
    <div className="py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-semibold">Deal Dashboard</h1>
        <div className="flex space-x-4">
          <div className="relative">
            <Input
              type="text"
              placeholder="Search deals..."
              className="px-4 py-2 w-64"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && setAppliedSearch(search)}
            />
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full"
              onClick={() => setAppliedSearch(search)}
            >
              <Search className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
          <div className="flex">
            <Button
              variant={viewMode === "grid" ? "default" : "outline"}
              size="icon"
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className="rounded-r-none"
            >
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "table" ? "default" : "outline"}
              size="icon"
              aria-label="Table view"
              onClick={() => setViewMode("table")}
              className="rounded-l-none rounded-r-none"
            >
              <List className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "kanban" ? "default" : "outline"}
              size="icon"
              aria-label="Kanban view"
              onClick={() => setViewMode("kanban")}
              className="rounded-l-none"
            >
              <Columns className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <FilterBar businessUnitId={businessUnitId} onApplyFilters={handleApplyFilters} />
      <DealStats />

      <Tabs 
        defaultValue="active" 
        className="mb-8"
        value={selectedTab}
        onValueChange={(value) => setSelectedTab(value)}
      >
        <TabsList>
          <TabsTrigger value="active">Active Deals</TabsTrigger>
          <TabsTrigger value="closed">Closed Deals</TabsTrigger>
          <TabsTrigger value="all">All Deals</TabsTrigger>
        </TabsList>
        <TabsContent value="active" className="mt-4">
          {/* Leaves out closed deals, unless a stage is chosen */}
          {renderDeals("Active Deals", filters.stage ?? "active")}
        </TabsContent>
        <TabsContent value="closed" className="mt-4">
          {/* Ignores the stage filter: closed is the only stage this tab holds */}
          {renderDeals("Closed Deals", "closed")}
        </TabsContent>
        <TabsContent value="all" className="mt-4">
          {renderDeals("All Deals", filters.stage)}
        </TabsContent>
      </Tabs>
    </div>
  );
}
