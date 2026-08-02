import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Save, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { PageHeader, Button } from '@/components/Layout';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import type {
  ModulePermissions,
  PermissionAction,
  PermissionModule,
  RolePermissionRow,
} from '@/types';

// Editable roles and the modules they cover. Inventory is view-only (no create/update/delete).
const EDITABLE_ROLES = ['OPERATOR', 'VIEWER'] as const;
type EditableRole = (typeof EDITABLE_ROLES)[number];

const MODULES: { module: PermissionModule; viewOnly?: boolean }[] = [
  { module: 'customers' },
  { module: 'purchases' },
  { module: 'buyers' },
  { module: 'sales' },
  { module: 'directSales' },
  { module: 'accounts' },
  { module: 'crops' },
  { module: 'inventory', viewOnly: true },
  { module: 'reports', viewOnly: true },
];

const ACTIONS: { action: PermissionAction; flag: keyof ModulePermissions }[] = [
  { action: 'view', flag: 'canView' },
  { action: 'create', flag: 'canCreate' },
  { action: 'update', flag: 'canUpdate' },
  { action: 'delete', flag: 'canDelete' },
];

const NONE: ModulePermissions = { canView: false, canCreate: false, canUpdate: false, canDelete: false };

type Matrix = Record<EditableRole, Record<string, ModulePermissions>>;

function buildMatrix(rows: RolePermissionRow[]): Matrix {
  const m: Matrix = { OPERATOR: {}, VIEWER: {} };
  for (const role of EDITABLE_ROLES) {
    for (const { module } of MODULES) m[role][module] = { ...NONE };
  }
  for (const row of rows) {
    if (row.role in m) {
      m[row.role as EditableRole][row.module] = {
        canView: row.canView,
        canCreate: row.canCreate,
        canUpdate: row.canUpdate,
        canDelete: row.canDelete,
      };
    }
  }
  return m;
}

function RoleMatrix({
  role,
  matrix,
  onToggle,
}: {
  role: EditableRole;
  matrix: Matrix;
  onToggle: (role: EditableRole, module: PermissionModule, flag: keyof ModulePermissions, value: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mb-6 overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="border-b border-gray-100 bg-gray-50 px-4 py-2 text-sm font-semibold text-gray-700">
        {t(`users.role${role.charAt(0) + role.slice(1).toLowerCase()}`)}
      </div>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-xs uppercase text-gray-500">
          <tr>
            <th className="px-4 py-2 text-start">{t('permissions.module')}</th>
            {ACTIONS.map((a) => (
              <th key={a.action} className="px-4 py-2 text-center">
                {t(`permissions.${a.action}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {MODULES.map(({ module, viewOnly }) => (
            <tr key={module}>
              <td className="px-4 py-2 font-medium">{t(`nav.${module}`)}</td>
              {ACTIONS.map((a) => {
                const disabled = viewOnly && a.action !== 'view';
                return (
                  <td key={a.action} className="px-4 py-2 text-center">
                    {disabled ? (
                      <span className="text-gray-300">—</span>
                    ) : (
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={matrix[role][module][a.flag]}
                        onChange={(e) => onToggle(role, module, a.flag, e.target.checked)}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Permissions() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();

  const { data: rows, isLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: async () => (await api.get<RolePermissionRow[]>('/users/permissions')).data,
  });

  const [matrix, setMatrix] = useState<Matrix | null>(null);
  useEffect(() => {
    if (rows) setMatrix(buildMatrix(rows));
  }, [rows]);

  const onToggle = (
    role: EditableRole,
    module: PermissionModule,
    flag: keyof ModulePermissions,
    value: boolean,
  ) => {
    setMatrix((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [role]: {
          ...prev[role],
          [module]: { ...prev[role][module], [flag]: value },
        },
      };
    });
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!matrix) return;
      const permissions: RolePermissionRow[] = [];
      for (const role of EDITABLE_ROLES) {
        for (const { module } of MODULES) {
          permissions.push({ role, module, ...matrix[role][module] });
        }
      }
      return api.put('/users/permissions', { permissions });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['permissions'] });
      qc.invalidateQueries({ queryKey: ['me'] });
      toast.success(t('permissions.saved'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading || !matrix) return <PageLoader />;

  return (
    <div>
      <PageHeader title={t('permissions.title')}>
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <Spinner /> : <Save size={16} />} {t('permissions.save')}
        </Button>
      </PageHeader>

      <div className="mb-4 flex items-center gap-2 rounded-md border border-brand-200 bg-brand-50 px-4 py-2 text-sm text-brand-800">
        <ShieldCheck size={16} /> {t('permissions.adminNote')}
      </div>

      {EDITABLE_ROLES.map((role) => (
        <RoleMatrix key={role} role={role} matrix={matrix} onToggle={onToggle} />
      ))}
    </div>
  );
}
