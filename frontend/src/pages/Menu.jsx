import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Minus,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";

import { api } from "@/lib/api";
import { formatCurrency, titleCase } from "@/lib/format";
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

const EMPTY_FORM = {
  name: "",
  description: "",
  category: "general",
  price: "",
  is_available: true,
  ingredients: [],
};

export default function MenuPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const [categoryFilter, setCategoryFilter] = useState("all");
  const [availableFilter, setAvailableFilter] = useState("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null); // menu item being edited (null = create)
  const [form, setForm] = useState(EMPTY_FORM);

  const [viewItem, setViewItem] = useState(null);
  const [viewing, setViewing] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = {};
      if (categoryFilter !== "all") query.category = categoryFilter;
      if (availableFilter !== "all") query.available = availableFilter === "available";
      const res = await api("/api/menus", { query });
      setItems(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, availableFilter]);

  useEffect(() => {
    load();
  }, [load]);

  // Categories derived from loaded items
  const categories = useMemo(
    () => [...new Set(items.map((i) => i.category).filter(Boolean))].sort(),
    [items]
  );

  const loadInventory = async () => {
    try {
      const res = await api("/api/inventory");
      setInventory(res.data);
    } catch {
      setInventory([]);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, category: categories[0] || "general" });
    loadInventory();
    setDialogOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name,
      description: item.description || "",
      category: item.category || "general",
      price: item.price,
      is_available: item.is_available,
      ingredients: (item.ingredients || []).map((ing) => ({
        inventory_id: String(ing.inventory_id),
        quantity_required: ing.quantity_required,
        item_name: ing.item_name,
      })),
    });
    loadInventory();
    setDialogOpen(true);
  };

  const openView = async (item) => {
    setViewItem(item);
    setViewing(true);
    setViewLoading(true);
    setViewData(null);
    try {
      const res = await api(`/api/menus/${item.id}`);
      setViewData(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setViewLoading(false);
    }
  };

  const updateIngredient = (index, field, value) => {
    setForm((f) => {
      const ingredients = [...f.ingredients];
      ingredients[index] = { ...ingredients[index], [field]: value };
      return { ...f, ingredients };
    });
  };

  const addIngredient = () => {
    setForm((f) => ({
      ...f,
      ingredients: [...f.ingredients, { inventory_id: "", quantity_required: "" }],
    }));
  };

  const removeIngredient = (index) => {
    setForm((f) => ({
      ...f,
      ingredients: f.ingredients.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        description: form.description || null,
        category: form.category || "general",
        price: Number(form.price),
        is_available: form.is_available,
      };
      const ingredients = form.ingredients
        .filter((ing) => ing.inventory_id && ing.quantity_required)
        .map((ing) => ({
          inventory_id: Number(ing.inventory_id),
          quantity_required: Number(ing.quantity_required),
        }));

      if (editing) {
        await api(`/api/menus/update/${editing.id}`, { method: "PUT", body: payload });
        if (ingredients.length > 0) {
          await api(`/api/menus/${editing.id}/ingredients`, {
            method: "PUT",
            body: { ingredients },
          });
        }
        toast.success("Menu item updated");
      } else {
        await api("/api/menus/create", {
          method: "POST",
          body: { ...payload, ingredients },
        });
        toast.success("Menu item created");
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
      await api(`/api/menus/remove/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Menu item deleted");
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
        title="Menu Management"
        description="Manage dishes, prices and recipes."
        onAdd={isAdmin ? openCreate : undefined}
        addLabel="Add Menu Item"
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {titleCase(c)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={availableFilter} onValueChange={setAvailableFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Availability" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="available">Available</SelectItem>
            <SelectItem value="unavailable">Unavailable</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No menu items"
          description="Add your first dish to get started."
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <button
                      className="text-left font-medium hover:underline"
                      onClick={() => openView(item)}
                    >
                      {item.name}
                    </button>
                    {item.description && (
                      <p className="text-muted-foreground line-clamp-1 text-xs">
                        {item.description}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{titleCase(item.category)}</TableCell>
                  <TableCell>{formatCurrency(item.price)}</TableCell>
                  <TableCell>
                    <StatusBadge status={item.is_available ? "available" : "unavailable"} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openView(item)}
                        title="View recipe"
                      >
                        <UtensilsCrossed className="size-4" />
                      </Button>
                      {isAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEdit(item)}
                            title="Edit"
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete"
                          >
                            <Trash2 className="text-destructive size-4" />
                          </Button>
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

      {/* Create / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Menu Item" : "Add Menu Item"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the dish details and recipe."
                : "Create a new dish and optionally attach a recipe."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="menu-name">Name *</Label>
                <Input
                  id="menu-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="menu-desc">Description</Label>
                <Input
                  id="menu-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="menu-cat">Category</Label>
                <Input
                  id="menu-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="menu-price">Price ($) *</Label>
                <Input
                  id="menu-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Recipe (ingredients consumed per unit)</Label>
                <Button type="button" variant="outline" size="sm" onClick={addIngredient}>
                  <Plus /> Ingredient
                </Button>
              </div>
              <div className="space-y-2">
                {form.ingredients.length === 0 && (
                  <p className="text-muted-foreground text-xs">
                    No recipe yet. Inventory will not be deducted for this item.
                  </p>
                )}
                {form.ingredients.map((ing, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Select
                      value={ing.inventory_id}
                      onValueChange={(v) => updateIngredient(index, "inventory_id", v)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Inventory item" />
                      </SelectTrigger>
                      <SelectContent>
                        {inventory.map((inv) => (
                          <SelectItem key={inv.id} value={String(inv.id)}>
                            {inv.item_name} ({inv.unit})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Qty"
                      className="w-24"
                      value={ing.quantity_required}
                      onChange={(e) =>
                        updateIngredient(index, "quantity_required", e.target.value)
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeIngredient(index)}
                    >
                      <Minus className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="menu-available"
                type="checkbox"
                checked={form.is_available}
                onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                className="size-4 rounded border"
              />
              <Label htmlFor="menu-available" className="font-normal">
                Available for ordering
              </Label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {editing ? "Save changes" : "Create item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View dialog */}
      <Dialog open={viewing} onOpenChange={setViewing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{viewItem?.name}</DialogTitle>
            <DialogDescription>
              {titleCase(viewItem?.category)} · {formatCurrency(viewItem?.price)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {viewItem?.description && (
              <p className="text-sm">{viewItem.description}</p>
            )}
            <div>
              <p className="mb-2 text-sm font-medium">Recipe</p>
              {viewLoading ? (
                <LoadingState rows={2} />
              ) : viewData?.ingredients?.length ? (
                <ul className="divide-y rounded-md border">
                  {viewData.ingredients.map((ing, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between px-3 py-2 text-sm"
                    >
                      <span>{ing.item_name}</span>
                      <span className="text-muted-foreground">
                        {ing.quantity_required} {ing.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No recipe configured for this item.
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete menu item?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleteTarget?.name}&quot; will be permanently removed. This action
              cannot be undone.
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
