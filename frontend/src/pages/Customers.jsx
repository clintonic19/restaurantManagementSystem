import RoleRoute from "@/components/RoleRoute";
import UserManagement from "@/components/UserManagement";

export default function Customers() {
  return (
    <RoleRoute roles={["admin"]}>
      <UserManagement
        title="Customers"
        description="Manage customer (user) accounts separately from admin and staff."
        roles={["user"]}
      />
    </RoleRoute>
  );
}
