import { useUser } from "@clerk/vue";
import { computed } from "vue";

type UserResource = ReturnType<typeof useUser>["user"]["value"];

export type Role = "admin" | "editor";

export const getRole = (user: UserResource | null | undefined): Role | null => {
  const role = user?.publicMetadata?.role;
  return role === "admin" || role === "editor" ? role : null;
};

export const useIsAdmin = () => {
  const { user } = useUser();
  return computed(() => getRole(user.value) === "admin");
};
