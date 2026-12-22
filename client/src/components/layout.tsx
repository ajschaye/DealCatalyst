import { ReactNode, useState } from "react";
import DemoBanner from "@/components/demo-banner";
import Header from "@/components/header";
import Sidebar from "@/components/sidebar";
import { IS_DEMO } from "@/lib/demo";

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  // A new key discards the page's own state, such as its filters, when the demo is reset
  const [resetCount, setResetCount] = useState(0);

  return (
    <div className="min-h-screen flex flex-col">
      {IS_DEMO && <DemoBanner onReset={() => setResetCount((count) => count + 1)} />}
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main key={resetCount} className="flex-1 overflow-y-auto bg-background">{children}</main>
      </div>
    </div>
  );
}
