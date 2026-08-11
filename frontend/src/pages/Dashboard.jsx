import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Clock,
  DollarSign,
  ShoppingCart,
  UtensilsCrossed,
} from "lucide-react";

import { api } from "@/lib/api";
import { formatCurrency, todayISO } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FullPageLoader, ErrorState } from "@/components/States";
import { useAuth } from "@/context/AuthContext";

function StatCard({ icon: Icon, label, value, hint, to }) {
  const inner = (
    <Card className="h-full">
      <CardContent className="flex items-start justify-between gap-2">
        <div>
          <p className="text-muted-foreground text-sm">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
          {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
        </div>
        <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );

  return to ? (
    <Link to={to} className="transition-opacity hover:opacity-80">
      {inner}
    </Link>
  ) : (
    inner
  );
}

const TABLE_STATUS = {
  available: { label: "Available", className: "bg-secondary text-secondary-foreground" },
  occupied: { label: "Occupied", className: "bg-primary text-primary-foreground" },
  reserved: { label: "Reserved", className: "bg-muted text-muted-foreground" },
  unavailable: { label: "Unavailable", className: "bg-destructive text-white" },
};

export default function Dashboard() {
  const { user, isAdmin, isStaff } = useAuth();
  const staffLevel = isAdmin || isStaff;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // "user" role has no access to /api/reports/* (admin/staff only), so its
  // dashboard is built from endpoints the role is allowed to read.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (staffLevel) {
        const res = await api("/api/reports/dashboard");
        setData(res.data);
        return;
      }

      const today = todayISO();
      const [ordersRes, tablesRes, reservationsRes] = await Promise.all([
        api("/api/orders"),
        api("/api/tables"),
        api("/api/reservations", { query: { date: today, status: "confirmed" } }),
      ]);

      const orders = ordersRes.data || [];
      const todayOrders = orders.filter((o) =>
        String(o.created_at || "").startsWith(today)
      );
      const activeOrders = orders.filter((o) =>
        ["pending", "preparing", "ready"].includes(o.status)
      );
      const revenue = todayOrders
        .filter((o) => o.status !== "cancelled")
        .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

      const tablesByStatus = {};
      for (const t of tablesRes.data || []) {
        tablesByStatus[t.status] = (tablesByStatus[t.status] || 0) + 1;
      }

      setData({
        today_orders: todayOrders.filter((o) => o.status !== "cancelled").length,
        today_revenue: revenue,
        active_orders_in_kitchen: activeOrders.length,
        tables_by_status: Object.entries(tablesByStatus).map(([status, count]) => ({
          status,
          count,
        })),
        low_stock_items: 0,
        reservations_today: reservationsRes.data?.length || 0,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [staffLevel]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <FullPageLoader />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const totalTables = (data.tables_by_status || []).reduce(
    (sum, t) => sum + Number(t.count),
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Dashboard</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Welcome back, {user?.username}. Here&apos;s what&apos;s happening today.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          to="/orders"
          icon={DollarSign}
          label="Today's Revenue"
          value={formatCurrency(data.today_revenue)}
          hint="Completed & active orders"
        />
        <StatCard
          to="/orders"
          icon={ShoppingCart}
          label="Orders Today"
          value={data.today_orders}
        />
        <StatCard
          to="/orders"
          icon={ChefHat}
          label="In Kitchen"
          value={data.active_orders_in_kitchen}
          hint="pending / preparing / ready"
        />
        <StatCard
          to="/reservations"
          icon={CalendarDays}
          label="Reservations Today"
          value={data.reservations_today}
          hint="Confirmed bookings"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b pb-3">
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Button asChild variant="outline" className="justify-start">
              <Link to="/orders">
                <ShoppingCart /> View / Place Orders
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/reservations">
                <CalendarDays /> Manage Reservations
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/tables">
                <UtensilsCrossed /> Table Status
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/menu">
                <ClipboardList /> View Menu
              </Link>
            </Button>
            {staffLevel && (
              <Button asChild variant="outline" className="justify-start">
                <Link to="/inventory">
                  {data.low_stock_items > 0 ? (
                    <AlertTriangle className="text-destructive" />
                  ) : (
                    <Clock />
                  )}
                  Inventory {data.low_stock_items > 0 && `(${data.low_stock_items} low)`}
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle className="text-base">Table Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data.tables_by_status || []).length === 0 ? (
              <p className="text-muted-foreground text-sm">No tables configured.</p>
            ) : (
              data.tables_by_status.map((t) => (
                <div key={t.status} className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className={TABLE_STATUS[t.status]?.className}>
                    {TABLE_STATUS[t.status]?.label || t.status}
                  </Badge>
                  <span className="text-sm font-medium">{t.count}</span>
                </div>
              ))
            )}
            <div className="border-t pt-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total tables</span>
                <span className="font-semibold">{totalTables}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
