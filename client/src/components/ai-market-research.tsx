import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import SampleBadge from "@/components/sample-badge";
import { RefreshCw, FileText, Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface AiMarketResearchProps {
  dealId: number;
  reportLink?: string | null;
  report?: string | null;
  isGenerating: boolean;
  onGenerate: () => void;
}

export default function AiMarketResearch({
  dealId,
  reportLink,
  report,
  isGenerating,
  onGenerate,
}: AiMarketResearchProps) {
  const [showReport, setShowReport] = useState(false);

  if (isGenerating) {
    return (
      <div>
        <h3 className="text-sm font-medium text-muted-foreground mb-2">AI Market Research</h3>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-center py-4">
              <div className="flex flex-col items-center">
                <RefreshCw className="h-8 w-8 text-primary animate-spin mb-2" />
                <p className="text-sm text-muted-foreground">Generating market research...</p>
                <p className="text-xs text-muted-foreground mt-2">This may take up to a minute.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-medium text-muted-foreground mb-2">AI Market Research</h3>
      {reportLink ? (
        <div className="flex items-center justify-between p-3 bg-muted rounded-md">
          <div className="flex items-center">
            <FileText className="text-primary mr-2" />
            <span className="text-sm">{reportLink}</span>
            <SampleBadge />
          </div>
          <div className="flex space-x-2">
            <Dialog open={showReport} onOpenChange={setShowReport}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                >
                  View Report
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-3xl">
                <DialogHeader>
                  <DialogTitle className="flex items-center">
                    Market Research Report
                    <SampleBadge />
                  </DialogTitle>
                  <DialogDescription>
                    Comprehensive AI-generated market research for this deal.
                  </DialogDescription>
                </DialogHeader>
                <div
                  className="max-h-[60vh] overflow-y-auto mt-4"
                  role="region"
                  aria-label="Report"
                  tabIndex={0}
                >
                  <div className="prose prose-sm max-w-none p-4">
                    {report ? (
                      // An image would contact another site as soon as the report opens
                      <Markdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]}>
                        {report}
                      </Markdown>
                    ) : (
                      // Reports made before the app saved their text have only a title
                      <p>The text of this report was not saved. Generate it again to read it.</p>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Regenerate report"
              onClick={onGenerate}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-muted rounded-md flex flex-col items-center text-center">
          <p className="text-sm text-muted-foreground mb-3">
            No market research report has been generated yet.
          </p>
          <Button
            variant="default"
            onClick={onGenerate}
            className="text-white"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Generate Market Research
          </Button>
        </div>
      )}
    </div>
  );
}
