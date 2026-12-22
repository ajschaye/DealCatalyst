import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

/** Shown in the web demo only. `onReset` runs once the sample data is back. */
export default function DemoBanner({ onReset }: { onReset: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const handleReset = async () => {
    const { getDemoApi } = await import("@/demo/api");
    getDemoApi().reset();
    navigate("/");
    onReset();
    queryClient.resetQueries();
    toast({
      title: "Demo Reset",
      description: "The sample deals are back.",
    });
  };

  return (
    <div
      role="note"
      className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-muted border-b border-border px-4 py-2 text-sm"
    >
      <p>
        <strong>Web demo.</strong> Your changes stay in this browser, and AI responses are saved samples.
      </p>
      <Button variant="outline" size="sm" onClick={handleReset}>
        Reset demo
      </Button>
    </div>
  );
}
