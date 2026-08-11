import RoleRoute from "@/components/RoleRoute";
import UserManagement from "@/components/UserManagement";

export default function Users() {
  return (
    <RoleRoute roles={["admin"]}>
      <UserManagement
        title="Users"
        description="Manage admin and staff accounts on this page."
        roles={["admin", "staff"]}
        roleTabs
      />
    </RoleRoute>
  );
}
