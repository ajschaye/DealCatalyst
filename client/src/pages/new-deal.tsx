import { useLocation } from "wouter";
import { ChevronLeft } from "lucide-react";
import DealForm from "@/components/deal-form";
import { Button } from "@/components/ui/button";

export default function NewDeal() {
  const [, navigate] = useLocation();
  const goToDashboard = () => navigate("/");

  return (
    <div className="py-6 px-4 sm:px-6 lg:px-8">
      <div className="flex items-center mb-6">
        <Button variant="outline" size="sm" onClick={goToDashboard} className="mr-2">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Back to Dashboard
        </Button>
        <h1 className="text-2xl font-semibold">New Deal</h1>
      </div>
      <DealForm onSuccess={goToDashboard} />
    </div>
  );
}
