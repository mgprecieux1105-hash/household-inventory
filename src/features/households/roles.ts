/** Rôles d'un foyer (référentiel fixe côté base, table public.roles). */
export type RoleKey = 'owner' | 'admin' | 'member' | 'viewer';

export const ROLE_RANK: Record<RoleKey, number> = { owner: 100, admin: 50, member: 20, viewer: 10 };

export const ROLE_LABEL: Record<RoleKey, string> = {
  owner: 'Propriétaire',
  admin: 'Administrateur',
  member: 'Membre',
  viewer: 'Lecteur',
};

export const ROLE_DESCRIPTION: Record<Exclude<RoleKey, 'owner'>, string> = {
  admin: 'Gère le stock, les courses et les membres.',
  member: 'Gère le stock et les listes de courses.',
  viewer: 'Consulte seulement.',
};

/** Rôles qu'un membre peut attribuer : strictement inférieurs au sien, jamais propriétaire. */
export function assignableRoles(myRole: RoleKey): Exclude<RoleKey, 'owner'>[] {
  return (['admin', 'member', 'viewer'] as const).filter((r) => ROLE_RANK[r] < ROLE_RANK[myRole]);
}

export function canManageMembers(role: RoleKey | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

/** Peut-on retirer ce membre ? (règle identique à public.remove_member) */
export function canRemove(myRole: RoleKey, myId: string, target: { userId: string; role: RoleKey }): boolean {
  if (target.role === 'owner') return false;
  if (target.userId === myId) return true;
  return canManageMembers(myRole) && ROLE_RANK[target.role] < ROLE_RANK[myRole];
}

export function isRoleKey(v: unknown): v is RoleKey {
  return v === 'owner' || v === 'admin' || v === 'member' || v === 'viewer';
}

/** Droits d'écran (miroir de public.role_permissions). */
export const can = {
  writeInventory: (role?: RoleKey) => role === 'owner' || role === 'admin' || role === 'member',
  deleteInventory: (role?: RoleKey) => role === 'owner' || role === 'admin',
  writeShopping: (role?: RoleKey) => role === 'owner' || role === 'admin' || role === 'member',
  manageInventorySessions: (role?: RoleKey) => role === 'owner' || role === 'admin',
};
