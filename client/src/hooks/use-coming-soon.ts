import { useToast } from "@/hooks/use-toast";

/** Shows the notice for a part of the app that isn't built yet. */
export function useComingSoon() {
  const { toast } = useToast();
  return (name: string) => toast({ title: name, description: "This feature is coming soon." });
}
