import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  ChefHat,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Package,
  ShoppingCart,
  Users,
  UserCog,
  UserRound,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { initials, titleCase } from "@/lib/format";

function navItems(isAdmin, isStaff) {
  const staffLevel = isAdmin || isStaff;
  const items = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/orders", label: "Orders", icon: ShoppingCart },
    { to: "/reservations", label: "Reservations", icon: CalendarDays },
    { to: "/tables", label: "Tables", icon: UtensilsCrossed },
    { to: "/menu", label: "Menu", icon: ClipboardList },
  ];
  if (staffLevel) {
    items.push({ to: "/inventory", label: "Inventory", icon: Package });
    items.push({ to: "/reports", label: "Reports", icon: BarChart3 });
  }
  if (isAdmin) {
    items.push({ to: "/users", label: "Users", icon: Users });
    items.push({ to: "/customers", label: "Customers", icon: UserRound });
    items.push({ to: "/staff", label: "Staff", icon: UserCog });
  }
  return items;
}

function SidebarContent({ isAdmin, isStaff, onNavigate }) {
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center gap-3 px-2 py-2">
        <div className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-lg">
          <ChefHat className="size-5" />
        </div>
        <div>
          <p className="font-semibold leading-tight">Restaurant</p>
          <p className="text-muted-foreground text-xs">Management System</p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems(isAdmin, isStaff).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )
            }
          >
            <Icon className="size-4" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function Layout() {
  const { user, logout, isAdmin, isStaff } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const pageTitle = titleCase(
    location.pathname.split("/").filter(Boolean)[0] || "Dashboard"
  );

  return (
    <div className="min-h-screen w-full">
      {/* Desktop sidebar */}
      <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border fixed inset-y-0 left-0 z-30 hidden w-64 border-r lg:block">
        <SidebarContent isAdmin={isAdmin} isStaff={isStaff} />
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="bg-sidebar text-sidebar-foreground absolute inset-y-0 left-0 w-64 border-r shadow-xl">
            <div className="flex justify-end p-2">
              <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
            <SidebarContent isAdmin={isAdmin} isStaff={isStaff} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="lg:pl-64">
        <header className="border-b sticky top-0 z-20 flex h-16 items-center justify-between gap-4 bg-background/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <MenuIcon className="size-5" />
            </Button>
            <h1 className="text-lg font-semibold sm:text-xl">{pageTitle}</h1>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-10 gap-2 px-2">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                    {initials(user?.username)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-sm font-medium sm:inline">{user?.username}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <p className="text-sm font-medium">{user?.username}</p>
                <Badge variant="secondary" className="mt-1 capitalize">
                  {user?.role}
                </Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                <LogOut />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
