import { useCallback, useEffect, useState } from "react";
import { ArrowDownUp, History, Loader2, PackagePlus, Pencil, Trash2 } from "lucide-react";

import { api } from "@/lib/api";
import { formatCurrency, formatDateTime, titleCase } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/components/ui/sonner";
import RoleRoute from "@/components/RoleRoute";
import PageHeader from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { LoadingState, EmptyState, ErrorState, FullPageLoader } from "@/components/States";
import { cn } from "@/lib/utils";

const EMPTY_FORM = { item_name: "", unit: "", quantity: "0", reorder_level: "0", unit_cost: "0" };

export default function Inventory() {
  return (
    <RoleRoute roles={["admin", "staff"]}>
      <InventoryContent />
    </RoleRoute>
  );
}

function InventoryContent() {
  const { isAdmin, isStaff } = useAuth();
  const canManage = isAdmin || isStaff;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lowOnly, setLowOnly] = useState(false);
  const [saving, setSaving] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState("create"); // create | edit | restock | adjust
  const [current, setCurrent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [amount, setAmount] = useState("");

  const [txTarget, setTxTarget] = useState(null);
  const [txData, setTxData] = useState([]);
  const [txLoading, setTxLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {};
      if (lowOnly) query.low_stock = "true";
      const res = await api("/api/inventory", { query });
      setItems(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [lowOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setDialogMode("create");
    setCurrent(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (item) => {
    setDialogMode("edit");
    setCurrent(item);
    setForm({
      item_name: item.item_name,
      unit: item.unit,
      quantity: String(item.quantity),
      reorder_level: String(item.reorder_level),
      unit_cost: String(item.unit_cost || 0),
    });
    setDialogOpen(true);
  };

  const openAction = (mode, item) => {
    setDialogMode(mode);
    setCurrent(item);
    setAmount("");
    setDialogOpen(true);
  };

  const openHistory = async (item) => {
    setTxTarget(item);
    setTxLoading(true);
    setTxData([]);
    try {
      const res = await api(`/api/inventory/${item.id}/transactions`);
      setTxData(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTxLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (dialogMode === "create") {
        await api("/api/inventory/create", {
          method: "POST",
          body: {
            item_name: form.item_name,
            unit: form.unit,
            quantity: Number(form.quantity),
            reorder_level: Number(form.reorder_level),
            unit_cost: Number(form.unit_cost),
          },
        });
        toast.success("Inventory item created");
      } else if (dialogMode === "edit") {
        await api(`/api/inventory/update/${current.id}`, {
          method: "PUT",
          body: {
            item_name: form.item_name,
            unit: form.unit,
            reorder_level: Number(form.reorder_level),
            unit_cost: Number(form.unit_cost),
          },
        });
        toast.success("Inventory item updated");
      } else if (dialogMode === "restock") {
        await api(`/api/inventory/${current.id}/restock`, {
          method: "POST",
          body: { quantity: Number(amount), reason: "manual restock" },
        });
        toast.success(`${amount} ${current.unit} added`);
      } else if (dialogMode === "adjust") {
        await api(`/api/inventory/${current.id}/adjust`, {
          method: "POST",
          body: { quantity: Number(amount), reason: "manual adjustment" },
        });
        toast.success("Stock adjusted");
      }
      setDialogOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api(`/api/inventory/delete/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Inventory item deleted");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading && items.length === 0) return <FullPageLoader />;

  const dialogTitle = {
    create: "Add Inventory Item",
    edit: `Edit ${current?.item_name || "Item"}`,
    restock: `Restock ${current?.item_name || ""}`,
    adjust: `Adjust ${current?.item_name || ""}`,
  }[dialogMode];

  const dialogDescription = {
    create: "Add a new raw stock item.",
    edit: "Update metadata. Use Restock / Adjust to change quantity.",
    restock: "Add a positive amount of stock.",
    adjust: "Apply a positive or negative adjustment (e.g. spoilage, waste).",
  }[dialogMode];

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Track stock levels and audit every change."
        onAdd={canManage ? openCreate : undefined}
        addLabel="Add Inventory Items"
      />

      <div className="mb-4">
        <Button
          variant={lowOnly ? "secondary" : "outline"}
          onClick={() => setLowOnly((v) => !v)}
        >
          <ArrowDownUp />
          Low stock only
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title={lowOnly ? "No low stock items" : "No inventory items"}
          description={lowOnly ? "Everything is well stocked." : "Add your first stock item."}
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Unit Cost</TableHead>
                <TableHead>Reorder Level</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const low = Number(item.quantity) <= Number(item.reorder_level);
                return (
                  <TableRow key={item.id} className={cn(low && "bg-destructive/5")}>
                    <TableCell className="font-medium">{item.item_name}</TableCell>
                    <TableCell>
                      <span className="font-semibold">{Number(item.quantity)}</span>{" "}
                      <span className="text-muted-foreground text-xs">{item.unit}</span>
                    </TableCell>
                    <TableCell>{formatCurrency(item.unit_cost)}</TableCell>
                    <TableCell>
                      {Number(item.reorder_level)} {item.unit}
                    </TableCell>
                    <TableCell>
                      {low ? (
                        <Badge variant="destructive">Low stock</Badge>
                      ) : (
                        <Badge variant="secondary">OK</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {canManage && (
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openHistory(item)}
                            title="Transaction history"
                          >
                            <History className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openAction("restock", item)}
                            title="Restock"
                          >
                            <PackagePlus className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openAction("adjust", item)}
                            title="Adjust"
                          >
                            <ArrowDownUp className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(item)}
                            title="Edit"
                          >
                            <Pencil className="size-4" />
                          </Button>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteTarget(item)}
                              title="Delete"
                            >
                              <Trash2 className="text-destructive size-4" />
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create/Edit/Restock/Adjust dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{dialogDescription}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {dialogMode === "create" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="inv-name">Item name *</Label>
                  <Input
                    id="inv-name"
                    value={form.item_name}
                    onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="inv-unit">Unit *</Label>
                    <Input
                      id="inv-unit"
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      placeholder="kg, pcs, l…"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inv-qty">Quantity</Label>
                    <Input
                      id="inv-qty"
                      type="number"
                      min="0"
                      step="any"
                      value={form.quantity}
                      onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inv-reorder">Reorder level</Label>
                    <Input
                      id="inv-reorder"
                      type="number"
                      min="0"
                      step="any"
                      value={form.reorder_level}
                      onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inv-cost">Unit cost ($)</Label>
                    <Input
                      id="inv-cost"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.unit_cost}
                      onChange={(e) => setForm({ ...form, unit_cost: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            {dialogMode === "edit" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="inv-name-edit">Item name *</Label>
                  <Input
                    id="inv-name-edit"
                    value={form.item_name}
                    onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="inv-unit-edit">Unit *</Label>
                    <Input
                      id="inv-unit-edit"
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inv-reorder-edit">Reorder level</Label>
                    <Input
                      id="inv-reorder-edit"
                      type="number"
                      min="0"
                      step="any"
                      value={form.reorder_level}
                      onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="inv-cost-edit">Unit cost ($)</Label>
                    <Input
                      id="inv-cost-edit"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.unit_cost}
                      onChange={(e) => setForm({ ...form, unit_cost: e.target.value })}
                    />
                  </div>
                </div>
              </>
            )}

            {(dialogMode === "restock" || dialogMode === "adjust") && (
              <>
                <p className="text-muted-foreground text-sm">
                  Current stock: <strong>{Number(current?.quantity)}</strong> {current?.unit}
                </p>
                <div className="space-y-2">
                  <Label htmlFor="inv-amount">
                    {dialogMode === "restock" ? "Quantity to add *" : "Adjustment (can be negative) *"}
                  </Label>
                  <Input
                    id="inv-amount"
                    type="number"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {titleCase(dialogMode === "edit" ? "Save changes" : dialogMode)}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transactions dialog */}
      <Dialog open={!!txTarget} onOpenChange={() => setTxTarget(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              <History className="mr-2 inline size-4" />
              {txTarget?.item_name} — Transaction Log
            </DialogTitle>
          </DialogHeader>
          {txLoading ? (
            <LoadingState rows={4} />
          ) : txData.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
              No transactions recorded yet.
            </p>
          ) : (
            <ul className="max-h-80 divide-y overflow-y-auto rounded-md border">
              {txData.map((tx) => (
                <li key={tx.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <div>
                    <span
                      className={cn(
                        "font-semibold",
                        Number(tx.change_amount) < 0 ? "text-destructive" : "text-green-600"
                      )}
                    >
                      {Number(tx.change_amount) > 0 ? "+" : ""}
                      {Number(tx.change_amount)}
                    </span>{" "}
                    <span className="text-muted-foreground">{tx.reason}</span>
                  </div>
                  <span className="text-muted-foreground text-xs">
                    {formatDateTime(tx.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTxTarget(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete inventory item?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleteTarget?.item_name}&quot; will be permanently removed.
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
