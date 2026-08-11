import { Badge } from "@/components/ui/badge";

const STATUS_VARIANTS = {
  available: "secondary",
  occupied: "default",
  reserved: "outline",
  unavailable: "destructive",
  confirmed: "secondary",
  seated: "default",
  completed: "secondary",
  cancelled: "destructive",
  no_show: "destructive",
  pending: "secondary",
  preparing: "default",
  ready: "outline",
  served: "default",
  active: "default",
};

export default function StatusBadge({ status }) {
  return (
    <Badge variant={STATUS_VARIANTS[status] || "outline"} className="capitalize">
      {String(status || "").replace(/_/g, " ")}
    </Badge>
  );
}
