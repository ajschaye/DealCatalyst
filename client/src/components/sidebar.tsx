import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, ADMIN_NAV_ITEMS, DEFAULT_BUSINESS_UNITS } from "@/lib/constants";
import { useComingSoon } from "@/hooks/use-coming-soon";
import { useQuery } from "@tanstack/react-query";
import type { BusinessUnit } from "@shared/schema";

const itemClass = "flex w-full items-center px-4 py-2 text-sm font-medium rounded-md transition-colors";
const hoverClass = "text-white hover:bg-primary hover:bg-opacity-30";

function NavItem({ item }: { item: (typeof NAV_ITEMS)[number] }) {
  const [location] = useLocation();
  const showComingSoon = useComingSoon();

  const content = (
    <>
      <i className={`fas fa-${item.icon} w-6`}></i>
      <span>{item.name}</span>
    </>
  );

  if (!item.path) {
    return (
      <button type="button" className={cn(itemClass, hoverClass)} onClick={() => showComingSoon(item.name)}>
        {content}
      </button>
    );
  }
  return (
    <Link
      href={item.path}
      className={cn(itemClass, location === item.path ? "bg-primary bg-opacity-30" : hoverClass)}
    >
      {content}
    </Link>
  );
}

export default function Sidebar() {
  // Fetch business units from API. The placeholders have no id, so they can't be links.
  const { data: businessUnits = [] } = useQuery<(Omit<BusinessUnit, "id"> & { id?: number })[]>({
    queryKey: ["/api/business-units"],
    staleTime: 1000 * 60 * 5, // 5 minutes
    placeholderData: DEFAULT_BUSINESS_UNITS,
  });

  return (
    <aside className="hidden md:block bg-secondary text-white w-56 flex-shrink-0">
      <nav className="mt-6 px-2">
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavItem key={item.name} item={item} />
          ))}
        </div>

        <div className="mt-8">
          <h3 className="px-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">
            Business Units
          </h3>
          <div className="mt-2 space-y-1">
            {businessUnits.map((unit) => {
              const content = (
                <>
                  <span 
                    className="w-2 h-2 rounded-full mr-2" 
                    style={{ backgroundColor: unit.color }}
                  ></span>
                  <span>{unit.name}</span>
                </>
              );
              return unit.id ? (
                <Link
                  key={unit.name}
                  href={`/?businessUnitId=${unit.id}`}
                  className={cn(itemClass, hoverClass)}
                >
                  {content}
                </Link>
              ) : (
                <div key={unit.name} className={itemClass}>
                  {content}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-8">
          <h3 className="px-3 text-xs font-semibold text-gray-300 uppercase tracking-wider">
            Admin
          </h3>
          <div className="mt-2 space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => (
              <NavItem key={item.name} item={item} />
            ))}
          </div>
        </div>
      </nav>
    </aside>
  );
}
