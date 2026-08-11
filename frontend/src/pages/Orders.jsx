import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, Loader2, Minus, Plus, Trash2 } from "lucide-react";

import { api } from "@/lib/api";
import { formatCurrency, formatDateTime, titleCase } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/components/ui/sonner";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LoadingState, EmptyState, ErrorState } from "@/components/States";

const ORDER_STATUSES = ["pending", "preparing", "ready", "served", "completed", "cancelled"];
const ORDER_TYPES = ["dine_in", "takeaway", "delivery"];

export default function Orders() {
  const { isAdmin, isStaff } = useAuth();
  const canManage = isAdmin || isStaff;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  const [viewOrder, setViewOrder] = useState(null);
  const [viewData, setViewData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [creating, setCreating] = useState(false);
  const [orderForm, setOrderForm] = useState({
    order_type: "dine_in",
    table_id: "",
    customer_name: "",
    lines: [{ menu_item_id: "", quantity: 1 }],
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {};
      if (statusFilter !== "all") query.status = statusFilter;
      if (dateFilter) query.date = dateFilter;
      const res = await api("/api/orders", { query });
      setOrders(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, dateFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = async () => {
    setOrderForm({
      order_type: "dine_in",
      table_id: "",
      customer_name: "",
      lines: [{ menu_item_id: "", quantity: 1 }],
    });
    try {
      const [tablesRes, menuRes] = await Promise.all([
        api("/api/tables"),
        api("/api/menus"),
      ]);
      setTables(tablesRes.data);
      setMenu(menuRes.data);
    } catch (err) {
      toast.error(err.message);
    }
    setCreateOpen(true);
  };

  const openView = async (order) => {
    setViewOrder(order);
    setViewLoading(true);
    setViewData(null);
    try {
      const res = await api(`/api/orders/${order.id}`);
      setViewData(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setViewLoading(false);
    }
  };

  const updateLine = (index, field, value) => {
    setOrderForm((f) => {
      const lines = [...f.lines];
      lines[index] = { ...lines[index], [field]: value };
      return { ...f, lines };
    });
  };

  const addLine = () => {
    setOrderForm((f) => ({
      ...f,
      lines: [...f.lines, { menu_item_id: "", quantity: 1 }],
    }));
  };

  const removeLine = (index) => {
    setOrderForm((f) => ({
      ...f,
      lines: f.lines.length > 1 ? f.lines.filter((_, i) => i !== index) : f.lines,
    }));
  };

  const orderTotal = useMemo(() => {
    return orderForm.lines.reduce((sum, line) => {
      const item = menu.find((m) => String(m.id) === String(line.menu_item_id));
      return sum + (item ? Number(item.price) * Number(line.quantity || 0) : 0);
    }, 0);
  }, [orderForm.lines, menu]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const items = orderForm.lines
        .filter((line) => line.menu_item_id && line.quantity > 0)
        .map((line) => ({
          menu_item_id: Number(line.menu_item_id),
          quantity: Number(line.quantity),
        }));

      if (items.length === 0) {
        toast.error("Add at least one item");
        return;
      }

      const payload = {
        order_type: orderForm.order_type,
        customer_name: orderForm.customer_name || null,
        items,
      };
      if (orderForm.order_type === "dine_in" && orderForm.table_id) {
        payload.table_id = Number(orderForm.table_id);
      }

      const res = await api("/api/orders/create", { method: "POST", body: payload });
      toast.success(`Order #${res.data?.id} placed`);
      if (res.low_stock_warnings?.length) {
        toast.warning(
          `Low stock after order: ${res.low_stock_warnings
            .map((w) => w.item_name)
            .join(", ")}`
        );
      }
      setCreateOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const changeStatus = async (order, status) => {
    try {
      await api(`/api/orders/${order.id}/status`, { method: "PUT", body: { status } });
      toast.success(`Order #${order.id} marked ${status}`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api(`/api/orders/delete/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Order deleted");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Place and manage orders. Inventory is deducted automatically."
        onAdd={openCreate}
        addLabel="New Order"
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="order-date" className="text-muted-foreground">
            Date
          </Label>
          <Input
            id="order-date"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-44"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {titleCase(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders found"
          description="Place an order to get started."
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <p className="font-medium">#{order.id}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatDateTime(order.created_at)}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {order.order_type.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>{order.table_number ? `Table ${order.table_number}` : "—"}</TableCell>
                  <TableCell>{order.customer_name || "—"}</TableCell>
                  <TableCell className="font-medium">
                    {formatCurrency(order.total_amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openView(order)} title="View">
                        <Eye className="size-4" />
                      </Button>
                      {canManage && (
                        <>
                          <Select value={order.status} onValueChange={(v) => changeStatus(order, v)}>
                            <SelectTrigger size="sm" className="w-36">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ORDER_STATUSES.map((s) => (
                                <SelectItem key={s} value={s} className="capitalize">
                                  {titleCase(s)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteTarget(order)}
                              title="Delete"
                            >
                              <Trash2 className="text-destructive size-4" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* New order dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>New Order</DialogTitle>
            <DialogDescription>
              Orders validate stock and deduct inventory automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Order type</Label>
                <Select
                  value={orderForm.order_type}
                  onValueChange={(v) => setOrderForm({ ...orderForm, order_type: v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORDER_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="capitalize">
                        {t.replace("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {orderForm.order_type === "dine_in" ? (
                <div className="space-y-2">
                  <Label>Table</Label>
                  <Select
                    value={orderForm.table_id}
                    onValueChange={(v) => setOrderForm({ ...orderForm, table_id: v })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select table" />
                    </SelectTrigger>
                    <SelectContent>
                      {tables.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          Table {t.table_number} ({t.status})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="order-customer">Customer name</Label>
                  <Input
                    id="order-customer"
                    value={orderForm.customer_name}
                    onChange={(e) =>
                      setOrderForm({ ...orderForm, customer_name: e.target.value })
                    }
                    placeholder="Walk-in"
                  />
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Items</Label>
                <Button type="button" variant="outline" size="sm" onClick={addLine}>
                  <Plus /> Item
                </Button>
              </div>
              <div className="space-y-2">
                {orderForm.lines.map((line, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Select
                      value={line.menu_item_id}
                      onValueChange={(v) => updateLine(index, "menu_item_id", v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select dish" />
                      </SelectTrigger>
                      <SelectContent>
                        {menu.map((m) => (
                          <SelectItem
                            key={m.id}
                            value={String(m.id)}
                            disabled={!m.is_available}
                          >
                            {m.name} — {formatCurrency(m.price)}
                            {!m.is_available ? " (unavailable)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min="1"
                      className="w-20"
                      value={line.quantity}
                      onChange={(e) => updateLine(index, "quantity", e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeLine(index)}
                    >
                      <Minus className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border bg-muted/40 px-4 py-3">
              <span className="text-sm">Estimated total</span>
              <span className="text-lg font-semibold">{formatCurrency(orderTotal)}</span>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating && <Loader2 className="size-4 animate-spin" />}
                Place order
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View order dialog */}
      <Dialog open={!!viewOrder} onOpenChange={() => setViewOrder(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Order #{viewOrder?.id}</DialogTitle>
            <DialogDescription>
              {formatDateTime(viewOrder?.created_at)} ·{" "}
              <span className="capitalize">{viewOrder?.order_type.replace("_", " ")}</span>
              {viewOrder?.table_number && ` · Table ${viewOrder.table_number}`}
            </DialogDescription>
          </DialogHeader>
          {viewLoading ? (
            <LoadingState rows={3} />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <StatusBadge status={viewData?.status} />
                <span className="text-lg font-semibold">
                  {formatCurrency(viewData?.total_amount)}
                </span>
              </div>
              <ul className="divide-y rounded-md border">
                {(viewData?.items || []).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between px-3 py-2 text-sm"
                  >
                    <span>
                      <span className="font-medium">{item.quantity}×</span>{" "}
                      {item.menu_item_name}
                    </span>
                    <span className="text-muted-foreground">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewOrder(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete order?</AlertDialogTitle>
            <AlertDialogDescription>
              Order #{deleteTarget?.id} will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
