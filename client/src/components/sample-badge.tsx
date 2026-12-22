import { Badge } from "@/components/ui/badge";
import { IS_DEMO } from "@/lib/demo";

/** Marks AI text as a saved sample. Shows in the web demo only. */
export default function SampleBadge() {
  if (!IS_DEMO) return null;
  return (
    <Badge variant="outline" className="ml-2">
      Sample response
    </Badge>
  );
}
