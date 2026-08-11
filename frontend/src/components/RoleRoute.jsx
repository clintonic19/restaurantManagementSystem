import { useAuth } from "@/context/AuthContext";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ShieldAlert } from "lucide-react";

export default function RoleRoute({ roles, children }) {
  const { user } = useAuth();

  if (!roles.includes(user?.role)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <Alert className="max-w-md">
          <ShieldAlert className="size-4" />
          <AlertTitle>Access restricted</AlertTitle>
          <AlertDescription>
            This page requires the{" "}
            <strong>{roles.join(" / ")}</strong> role. You are logged in as{" "}
            <strong>{user?.role || "unknown"}</strong>.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return children;
}
