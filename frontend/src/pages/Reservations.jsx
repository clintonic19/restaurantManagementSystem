import { useCallback, useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";

import { api } from "@/lib/api";
import { formatDateTime, titleCase } from "@/lib/format";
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

const STATUSES = ["confirmed", "seated", "completed", "cancelled", "no_show"];

const EMPTY_FORM = {
  table_id: "",
  customer_name: "",
  customer_phone: "",
  party_size: "",
  reservation_time: "",
  duration_minutes: "90",
};

export default function Reservations() {
  const { isAdmin, isStaff } = useAuth();
  const canManage = isAdmin || isStaff;

  const [rows, setRows] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {};
      if (dateFilter) query.date = dateFilter;
      if (statusFilter !== "all") query.status = statusFilter;
      const res = await api("/api/reservations", { query });
      setRows(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const loadTables = async () => {
    try {
      const res = await api("/api/tables");
      setTables(res.data);
    } catch {
      setTables([]);
    }
  };

  const openCreate = () => {
    setForm(EMPTY_FORM);
    loadTables();
    setDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/reservations/create", {
        method: "POST",
        body: {
          table_id: Number(form.table_id),
          customer_name: form.customer_name,
          customer_phone: form.customer_phone,
          party_size: Number(form.party_size),
          reservation_time: new Date(form.reservation_time).toISOString(),
          duration_minutes: Number(form.duration_minutes),
        },
      });
      toast.success("Reservation created");
      setDialogOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (reservation, status) => {
    try {
      await api(`/api/reservations/${reservation.id}/status`, {
        method: "PUT",
        body: { status },
      });
      toast.success(`Reservation marked ${status}`);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api(`/api/reservations/delete/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Reservation deleted");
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
        title="Reservations"
        description="Book tables and manage the guest journey."
        onAdd={openCreate}
        addLabel="New Reservation"
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="res-date" className="text-muted-foreground">
            Date
          </Label>
          <Input
            id="res-date"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-44"
          />
          {dateFilter && (
            <Button variant="ghost" size="sm" onClick={() => setDateFilter("")}>
              Show all
            </Button>
          )}
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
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
      ) : rows.length === 0 ? (
        <EmptyState
          title="No reservations found"
          description={
            dateFilter || statusFilter !== "all"
              ? "Try clearing the date or status filter."
              : "Book a table to get started."
          }
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Guest</TableHead>
                <TableHead>Table</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Status</TableHead>
                {canManage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <p className="font-medium">{r.customer_name}</p>
                    <p className="text-muted-foreground text-xs">{r.customer_phone}</p>
                  </TableCell>
                  <TableCell>Table {r.table_number}</TableCell>
                  <TableCell>{r.party_size}</TableCell>
                  <TableCell>
                    <p>{formatDateTime(r.reservation_time)}</p>
                    <p className="text-muted-foreground text-xs">
                      {r.duration_minutes} min
                    </p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <Select
                        value={r.status}
                        onValueChange={(v) => changeStatus(r, v)}
                      >
                        <SelectTrigger size="sm" className="w-36">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => (
                            <SelectItem key={s} value={s} className="capitalize">
                              {titleCase(s)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-1"
                        onClick={() => setDeleteTarget(r)}
                        title="Delete"
                      >
                        <Trash2 className="text-destructive size-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Reservation</DialogTitle>
            <DialogDescription>
              Book a table. Overlapping bookings are rejected automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="res-table">Table *</Label>
                <Select
                  value={form.table_id}
                  onValueChange={(v) => setForm({ ...form, table_id: v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select table" />
                  </SelectTrigger>
                  <SelectContent>
                    {tables.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        Table {t.table_number} (seats {t.capacity})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="res-party">Party size *</Label>
                <Input
                  id="res-party"
                  type="number"
                  min="1"
                  value={form.party_size}
                  onChange={(e) => setForm({ ...form, party_size: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="res-name">Customer name *</Label>
                <Input
                  id="res-name"
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="res-phone">Phone *</Label>
                <Input
                  id="res-phone"
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="res-time">Reservation time *</Label>
                <Input
                  id="res-time"
                  type="datetime-local"
                  value={form.reservation_time}
                  onChange={(e) => setForm({ ...form, reservation_time: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="res-duration">Duration (minutes)</Label>
                <Input
                  id="res-duration"
                  type="number"
                  min="15"
                  step="15"
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                Book table
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete reservation?</AlertDialogTitle>
            <AlertDialogDescription>
              The booking for {deleteTarget?.customer_name} will be permanently removed.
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
