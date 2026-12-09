export const USER_ROLES = ["user", "admin", "banned"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ASSIGNABLE_ROLES = ["user", "banned"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];
