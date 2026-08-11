import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, DollarSign, Package } from "lucide-react";

import { api } from "@/lib/api";
import { formatCurrency, todayISO } from "@/lib/format";
import RoleRoute from "@/components/RoleRoute";
import PageHeader from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LoadingState, EmptyState, ErrorState } from "@/components/States";

export default function Reports() {
  return (
    <RoleRoute roles={["admin", "staff"]}>
      <ReportsContent />
    </RoleRoute>
  );
}

function ReportsContent() {
  const [tab, setTab] = useState("daily");

  // daily
  const [dailyDate, setDailyDate] = useState(todayISO());
  const [daily, setDaily] = useState(null);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyError, setDailyError] = useState(null);

  // range
  const [start, setStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [end, setEnd] = useState(todayISO());
  const [range, setRange] = useState(null);
  const [rangeLoading, setRangeLoading] = useState(false);
  const [rangeError, setRangeError] = useState(null);

  // stock alerts
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsError, setAlertsError] = useState(null);

  const loadDaily = useCallback(async () => {
    setDailyLoading(true);
    setDailyError(null);
    try {
      const res = await api("/api/reports/sales/daily", { query: { date: dailyDate } });
      setDaily(res.data);
    } catch (err) {
      setDailyError(err.message);
    } finally {
      setDailyLoading(false);
    }
  }, [dailyDate]);

  const loadRange = useCallback(async () => {
    setRangeLoading(true);
    setRangeError(null);
    try {
      const res = await api("/api/reports/sales/range", { query: { start, end } });
      setRange(res.data);
    } catch (err) {
      setRangeError(err.message);
    } finally {
      setRangeLoading(false);
    }
  }, [start, end]);

  const loadAlerts = useCallback(async () => {
    setAlertsLoading(true);
    setAlertsError(null);
    try {
      const res = await api("/api/reports/stock-alerts");
      setAlerts(res.data);
    } catch (err) {
      setAlertsError(err.message);
    } finally {
      setAlertsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "daily") loadDaily();
    if (tab === "range") loadRange();
    if (tab === "alerts") loadAlerts();
  }, [tab, loadDaily, loadRange, loadAlerts]);

  const maxRevenue = Math.max(1, ...(range?.daily || []).map((d) => Number(d.revenue)));

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Sales insights and stock alerts."
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="daily">
            <CalendarDays /> Daily Sales
          </TabsTrigger>
          <TabsTrigger value="range">
            <DollarSign /> Sales Range
          </TabsTrigger>
          <TabsTrigger value="alerts">
            <Package /> Stock Alerts
          </TabsTrigger>
        </TabsList>

        {/* Daily sales */}
        <TabsContent value="daily">
          <div className="mb-4 flex items-end gap-3">
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="w-44"
              />
            </div>
            <Button onClick={loadDaily} disabled={dailyLoading}>
              Load
            </Button>
          </div>

          {dailyLoading ? (
            <LoadingState />
          ) : dailyError ? (
            <ErrorState message={dailyError} onRetry={loadDaily} />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">Revenue</p>
                    <p className="mt-1 text-2xl font-semibold">
                      {formatCurrency(daily?.summary?.total_revenue)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">Orders</p>
                    <p className="mt-1 text-2xl font-semibold">
                      {daily?.summary?.order_count}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">Cancelled</p>
                    <p className="mt-1 text-2xl font-semibold">
                      {daily?.summary?.cancelled_orders}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader className="border-b pb-3">
                    <CardTitle className="text-base">Top Selling Items</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {daily?.top_selling_items?.length ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Item</TableHead>
                            <TableHead className="text-right">Units</TableHead>
                            <TableHead className="text-right">Revenue</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {daily.top_selling_items.map((item) => (
                            <TableRow key={item.name}>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell className="text-right">{item.units_sold}</TableCell>
                              <TableCell className="text-right">
                                {formatCurrency(item.revenue)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <EmptyState title="No sales yet" description="Orders placed on this date will appear here." />
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="border-b pb-3">
                    <CardTitle className="text-base">By Order Type</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {(daily?.by_order_type || []).length === 0 ? (
                      <p className="text-muted-foreground text-sm">No data.</p>
                    ) : (
                      <ul className="space-y-3">
                        {daily.by_order_type.map((t) => (
                          <li
                            key={t.order_type}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="capitalize">{t.order_type.replace("_", " ")}</span>
                            <span className="font-medium">
                              {formatCurrency(t.revenue)}
                              <span className="text-muted-foreground ml-2 text-xs">
                                {t.order_count} orders
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Sales range */}
        <TabsContent value="range">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label>Start</Label>
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="w-40" />
            </div>
            <div className="space-y-2">
              <Label>End</Label>
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="w-40" />
            </div>
            <Button onClick={loadRange} disabled={rangeLoading}>
              Load
            </Button>
          </div>

          {rangeLoading ? (
            <LoadingState />
          ) : rangeError ? (
            <ErrorState message={rangeError} onRetry={loadRange} />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Card>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">Total Revenue</p>
                    <p className="mt-1 text-2xl font-semibold">
                      {formatCurrency(range?.totals?.revenue)}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">Total Orders</p>
                    <p className="mt-1 text-2xl font-semibold">{range?.totals?.order_count}</p>
                  </CardContent>
                </Card>
              </div>

              {range?.daily?.length ? (
                <Card>
                  <CardHeader className="border-b pb-3">
                    <CardTitle className="text-base">Revenue per day</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="space-y-2">
                      {range.daily.map((d) => (
                        <div key={d.date} className="flex items-center gap-3">
                          <span className="w-28 shrink-0 text-sm">{d.date}</span>
                          <div className="bg-primary/20 h-6 flex-1 overflow-hidden rounded-sm">
                            <div
                              className="bg-primary flex h-full items-center rounded-sm px-2 text-xs text-white"
                              style={{ width: `${Math.max(6, (Number(d.revenue) / maxRevenue) * 100)}%` }}
                            >
                              {formatCurrency(d.revenue)}
                            </div>
                          </div>
                          <span className="text-muted-foreground w-20 shrink-0 text-right text-xs">
                            {d.order_count} orders
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <EmptyState title="No sales in range" />
              )}
            </div>
          )}
        </TabsContent>

        {/* Stock alerts */}
        <TabsContent value="alerts">
          {alertsLoading ? (
            <LoadingState />
          ) : alertsError ? (
            <ErrorState message={alertsError} onRetry={loadAlerts} />
          ) : alerts.length === 0 ? (
            <EmptyState title="No stock alerts" description="All items are above reorder level." />
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">On Hand</TableHead>
                    <TableHead className="text-right">Reorder Level</TableHead>
                    <TableHead>Unit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alerts.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.item_name}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="size-3" />
                          {Number(item.quantity)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{Number(item.reorder_level)}</TableCell>
                      <TableCell>{item.unit}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
