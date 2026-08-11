import RoleRoute from "@/components/RoleRoute";
import UserManagement from "@/components/UserManagement";

export default function Staff() {
  return (
    <RoleRoute roles={["admin"]}>
      <UserManagement
        title="Staff"
        description="Manage staff accounts. Staff can manage orders, tables and inventory."
        roleFilter="staff"
      />
    </RoleRoute>
  );
}
