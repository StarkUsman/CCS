import { prisma } from '../db.js';

// Business modules governed by the editable permission matrix.
export const MODULES = [
  'customers',
  'purchases',
  'buyers',
  'sales',
  'directSales',
  'accounts',
  'crops',
  'inventory',
  'reports',
] as const;

export type Module = (typeof MODULES)[number];
export type Action = 'view' | 'create' | 'update' | 'delete';

export type ModulePermissions = {
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

export type PermissionMatrix = Record<string, ModulePermissions>;

const ALL: ModulePermissions = { canView: true, canCreate: true, canUpdate: true, canDelete: true };
const NONE: ModulePermissions = { canView: false, canCreate: false, canUpdate: false, canDelete: false };

// Map an HTTP verb to the permission action it requires.
export function methodToAction(method: string): Action {
  switch (method.toUpperCase()) {
    case 'GET':
    case 'HEAD':
      return 'view';
    case 'POST':
      return 'create';
    case 'PUT':
    case 'PATCH':
      return 'update';
    case 'DELETE':
      return 'delete';
    default:
      return 'view';
  }
}

const ACTION_FLAG: Record<Action, keyof ModulePermissions> = {
  view: 'canView',
  create: 'canCreate',
  update: 'canUpdate',
  delete: 'canDelete',
};

// Resolve the full permission matrix for a role. ADMIN is implicit-all.
export async function resolvePermissions(role: string): Promise<PermissionMatrix> {
  const matrix: PermissionMatrix = {};
  if (role === 'ADMIN') {
    for (const m of MODULES) matrix[m] = { ...ALL };
    return matrix;
  }
  const rows = await prisma.rolePermission.findMany({ where: { role } });
  for (const m of MODULES) matrix[m] = { ...NONE };
  for (const row of rows) {
    matrix[row.module] = {
      canView: row.canView,
      canCreate: row.canCreate,
      canUpdate: row.canUpdate,
      canDelete: row.canDelete,
    };
  }
  return matrix;
}

// Does a role permit an action on a module? ADMIN always does.
export async function roleCan(role: string, module: string, action: Action): Promise<boolean> {
  if (role === 'ADMIN') return true;
  const row = await prisma.rolePermission.findUnique({
    where: { role_module: { role, module } },
  });
  if (!row) return false;
  return row[ACTION_FLAG[action]];
}
