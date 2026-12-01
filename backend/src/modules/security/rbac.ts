export const ROLES = {
  CUSTOMER: 'CUSTOMER',
  SUPPORT: 'SUPPORT',
  SECURITY_ANALYST: 'SECURITY_ANALYST',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS = {
  // Espace Client (:own)
  ACCOUNTS_READ_OWN: 'accounts:read:own',
  ACCOUNTS_CREATE_OWN: 'accounts:create:own',
  TRANSFERS_CREATE_OWN: 'transfers:create:own',
  TRANSACTIONS_READ_OWN: 'transactions:read:own',
  BENEFICIARIES_MANAGE_OWN: 'beneficiaries:manage:own',
  NOTIFICATIONS_READ_OWN: 'notifications:read:own',
  PROFILE_READ_OWN: 'profile:read:own',
  PROFILE_UPDATE_OWN: 'profile:update:own',
  SESSIONS_MANAGE_OWN: 'sessions:manage:own',

  // Espace Administration & Supervision (:any)
  ADMIN_DASHBOARD_READ: 'admin:dashboard:read',
  ADMIN_USERS_READ: 'admin:users:read',
  ADMIN_USERS_MANAGE: 'admin:users:manage',
  ADMIN_ACCOUNTS_READ: 'admin:accounts:read',
  ADMIN_ACCOUNTS_MANAGE: 'admin:accounts:manage',
  ADMIN_TRANSACTIONS_READ: 'admin:transactions:read',
  ADMIN_AUDIT_READ: 'admin:audit:read',
  ADMIN_SECURITY_READ: 'admin:security:read',
  ADMIN_SECURITY_MANAGE: 'admin:security:manage',
  ADMIN_ROLES_MANAGE: 'admin:roles:manage',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const CUSTOMER_PERMISSIONS: readonly PermissionKey[] = [
  PERMISSIONS.ACCOUNTS_READ_OWN,
  PERMISSIONS.ACCOUNTS_CREATE_OWN,
  PERMISSIONS.TRANSFERS_CREATE_OWN,
  PERMISSIONS.TRANSACTIONS_READ_OWN,
  PERMISSIONS.BENEFICIARIES_MANAGE_OWN,
  PERMISSIONS.NOTIFICATIONS_READ_OWN,
  PERMISSIONS.PROFILE_READ_OWN,
  PERMISSIONS.PROFILE_UPDATE_OWN,
  PERMISSIONS.SESSIONS_MANAGE_OWN,
];

const SUPPORT_PERMISSIONS: readonly PermissionKey[] = [
  PERMISSIONS.ADMIN_DASHBOARD_READ,
  PERMISSIONS.ADMIN_USERS_READ,
  PERMISSIONS.ADMIN_ACCOUNTS_READ,
  PERMISSIONS.ADMIN_TRANSACTIONS_READ,
  PERMISSIONS.PROFILE_READ_OWN,
  PERMISSIONS.SESSIONS_MANAGE_OWN,
];

const SECURITY_ANALYST_PERMISSIONS: readonly PermissionKey[] = [
  PERMISSIONS.ADMIN_DASHBOARD_READ,
  PERMISSIONS.ADMIN_USERS_READ,
  PERMISSIONS.ADMIN_TRANSACTIONS_READ,
  PERMISSIONS.ADMIN_AUDIT_READ,
  PERMISSIONS.ADMIN_SECURITY_READ,
  PERMISSIONS.ADMIN_SECURITY_MANAGE,
  PERMISSIONS.PROFILE_READ_OWN,
  PERMISSIONS.SESSIONS_MANAGE_OWN,
];

const ADMIN_PERMISSIONS: readonly PermissionKey[] = [
  ...SUPPORT_PERMISSIONS,
  PERMISSIONS.ADMIN_USERS_MANAGE,
  PERMISSIONS.ADMIN_ACCOUNTS_MANAGE,
  PERMISSIONS.ADMIN_AUDIT_READ,
  PERMISSIONS.ADMIN_SECURITY_READ,
];

const SUPER_ADMIN_PERMISSIONS: readonly PermissionKey[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSIONS: Record<RoleName, readonly PermissionKey[]> = {
  [ROLES.CUSTOMER]: CUSTOMER_PERMISSIONS,
  [ROLES.SUPPORT]: SUPPORT_PERMISSIONS,
  [ROLES.SECURITY_ANALYST]: SECURITY_ANALYST_PERMISSIONS,
  [ROLES.ADMIN]: ADMIN_PERMISSIONS,
  [ROLES.SUPER_ADMIN]: SUPER_ADMIN_PERMISSIONS,
};

export function isValidRole(role: string): role is RoleName {
  return Object.values(ROLES).includes(role as RoleName);
}

/**
 * Resolves the deduplicated permission set for a user's roles and explicit DB permissions.
 */
export function resolvePermissions(
  roleNames: readonly string[],
  explicitPermissions: readonly string[] = []
): Set<string> {
  const granted = new Set<string>(explicitPermissions);

  for (const role of roleNames) {
    if (isValidRole(role)) {
      for (const perm of ROLE_PERMISSIONS[role]) {
        granted.add(perm);
      }
    }
  }

  return granted;
}

export function hasPermission(
  grantedPermissions: ReadonlySet<string>,
  required: PermissionKey
): boolean {
  return grantedPermissions.has(required);
}

export function hasAllPermissions(
  grantedPermissions: ReadonlySet<string>,
  required: readonly PermissionKey[]
): boolean {
  return required.every((perm) => grantedPermissions.has(perm));
}

export function hasAnyPermission(
  grantedPermissions: ReadonlySet<string>,
  required: readonly PermissionKey[]
): boolean {
  return required.some((perm) => grantedPermissions.has(perm));
}

export function isAdminAreaRole(roleNames: readonly string[]): boolean {
  return roleNames.some(
    (role) =>
      role === ROLES.SUPPORT ||
      role === ROLES.SECURITY_ANALYST ||
      role === ROLES.ADMIN ||
      role === ROLES.SUPER_ADMIN
  );
}
