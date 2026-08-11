import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Trash2, Users } from "lucide-react";

import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/components/ui/sonner";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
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
import { EmptyState, ErrorState, FullPageLoader } from "@/components/States";
import { cn } from "@/lib/utils";

const STATUSES = ["available", "occupied", "reserved", "unavailable"];

const STATUS_STYLES = {
  available: {
    card: "border-emerald-300 bg-emerald-50",
    dot: "bg-emerald-500",
    text: "text-emerald-900",
    activeBtn: "bg-emerald-600 text-white hover:bg-emerald-600",
  },
  occupied: {
    card: "border-red-300 bg-red-50",
    dot: "bg-red-500",
    text: "text-red-900",
    activeBtn: "bg-red-600 text-white hover:bg-red-600",
  },
  reserved: {
    card: "border-amber-300 bg-amber-50",
    dot: "bg-amber-500",
    text: "text-amber-900",
    activeBtn: "bg-amber-600 text-white hover:bg-amber-600",
  },
  unavailable: {
    card: "border-slate-300 bg-slate-100",
    dot: "bg-slate-400",
    text: "text-slate-700",
    activeBtn: "bg-slate-600 text-white hover:bg-slate-600",
  },
};

const EMPTY_FORM = { table_number: "", capacity: "", status: "available" };

export default function Tables() {
  const { isAdmin, isStaff } = useAuth();
  const canManage = isAdmin || isStaff;
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [saving, setSaving] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {};
      if (statusFilter !== "all") query.status = statusFilter;
      const res = await api("/api/tables", { query });
      setTables(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (table) => {
    setEditing(table);
    setForm({
      table_number: table.table_number,
      capacity: table.capacity,
      status: table.status,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        table_number: form.table_number,
        capacity: Number(form.capacity),
        status: form.status,
      };
      if (editing) {
        await api(`/api/tables/update/${editing.id}`, {
          method: "PUT",
          body: payload,
        });
        toast.success("Table updated");
      } else {
        await api("/api/tables/create", { method: "POST", body: payload });
        toast.success("Table created");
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
      await api(`/api/tables/delete/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Table deleted");
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const changeStatus = async (table, status) => {
    try {
      await api(`/api/tables/update/${table.id}`, {
        method: "PUT",
        body: { status },
      });
      toast.success(`Table ${table.table_number} marked ${status}`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading && tables.length === 0) return <FullPageLoader />;

  return (
    <div>
      <PageHeader
        title="Table Management"
        description="Track table capacity and live status."
        onAdd={canManage ? openCreate : undefined}
        addLabel="Add Table"
      />

      <div className="mb-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="capitalize">
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tables.length === 0 ? (
        <EmptyState
          title="No tables found"
          description="Add a table to start seating guests."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tables.map((table) => {
            const style = STATUS_STYLES[table.status] || STATUS_STYLES.unavailable;
            return (
              <div
                key={table.id}
                className={cn(
                  "rounded-xl border p-5 shadow-sm transition-colors",
                  style.card
                )}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={cn("size-2.5 shrink-0 rounded-full", style.dot)} />
                      <p className={cn("text-xl font-semibold", style.text)}>
                        Table {table.table_number}
                      </p>
                    </div>
                    <div className="text-muted-foreground mt-1 flex items-center gap-1.5 text-sm">
                      <Users className="size-4" />
                      Seats {table.capacity}
                    </div>
                  </div>
                  <StatusBadge status={table.status} />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {canManage && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openEdit(table)}>
                        <Pencil /> Edit
                      </Button>
                      {isAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteTarget(table)}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      )}
                    </>
                  )}
                </div>

                {canManage && (
                  <div className="mt-3">
                    <p className="text-muted-foreground mb-1.5 text-xs">Set status</p>
                    <div className="flex flex-wrap gap-1.5">
                      {STATUSES.map((s) => (
                        <Button
                          key={s}
                          variant="ghost"
                          size="sm"
                          className={cn(
                            "h-7 px-2 text-xs capitalize",
                            table.status === s && STATUS_STYLES[s].activeBtn
                          )}
                          onClick={() => changeStatus(table, s)}
                        >
                        {s}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Table" : "Add Table"}</DialogTitle>
            <DialogDescription>
              Set the table number, seating capacity and initial status.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="table-number">Table number *</Label>
              <Input
                id="table-number"
                value={form.table_number}
                onChange={(e) => setForm({ ...form, table_number: e.target.value })}
                placeholder="T7"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="table-capacity">Capacity (seats) *</Label>
              <Input
                id="table-capacity"
                type="number"
                min="1"
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {editing ? "Save changes" : "Create table"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete table?</AlertDialogTitle>
            <AlertDialogDescription>
              Table {deleteTarget?.table_number} will be permanently removed.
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
