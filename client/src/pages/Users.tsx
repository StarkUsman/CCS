import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { PageHeader, Button } from '@/components/Layout';
import { Modal } from '@/components/ui/Modal';
import { Field, Input, Select } from '@/components/ui/Input';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useAuth } from '@/auth';
import type { Role, User } from '@/types';

const ROLES: Role[] = ['ADMIN', 'OPERATOR', 'VIEWER'];

function roleLabel(t: (k: string) => string, role: Role) {
  return t(`users.role${role.charAt(0) + role.slice(1).toLowerCase()}`); // roleAdmin / roleOperator / roleViewer
}

export function Users() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const { user: me } = useAuth();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<{
    username: string;
    name: string;
    role: Role;
    pin: string;
    active: boolean;
  }>({ username: '', name: '', role: 'VIEWER', pin: '', active: true });

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get<User[]>('/users')).data,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (editing) {
        const body: Record<string, unknown> = {
          name: form.name,
          role: form.role,
          active: form.active,
        };
        if (form.pin) body.newPin = form.pin;
        return api.put(`/users/${editing.id}`, body);
      }
      return api.post('/users', {
        username: form.username,
        name: form.name,
        role: form.role,
        pin: form.pin,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('common.save'));
      setOpen(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('common.delete'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const openNew = () => {
    setEditing(null);
    setForm({ username: '', name: '', role: 'VIEWER', pin: '', active: true });
    setOpen(true);
  };
  const openEdit = (u: User) => {
    setEditing(u);
    setForm({ username: u.username, name: u.name ?? '', role: u.role, pin: '', active: u.active });
    setOpen(true);
  };
  const onDelete = async (u: User) => {
    if (await confirm(t('users.deleteConfirm', { name: u.username }))) del.mutate(u.id);
  };

  return (
    <div>
      <PageHeader title={t('users.title')}>
        <Button onClick={openNew}>
          <Plus size={16} /> {t('users.add')}
        </Button>
      </PageHeader>

      {isLoading ? (
        <PageLoader />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-2 text-start">{t('users.username')}</th>
                <th className="px-4 py-2 text-start">{t('users.name')}</th>
                <th className="px-4 py-2 text-start">{t('users.role')}</th>
                <th className="px-4 py-2 text-start">{t('users.active')}</th>
                <th className="px-4 py-2 text-end">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users?.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                    {t('common.noData')}
                  </td>
                </tr>
              )}
              {users?.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2 font-medium">
                    {u.username}
                    {me?.id === u.id && <span className="ml-1 text-xs text-gray-400">({t('users.you')})</span>}
                  </td>
                  <td className="px-4 py-2">{u.name || '—'}</td>
                  <td className="px-4 py-2">{roleLabel(t, u.role)}</td>
                  <td className="px-4 py-2">
                    {u.active ? (
                      <span className="text-brand-700">{t('users.activeYes')}</span>
                    ) : (
                      <span className="text-gray-400">{t('users.activeNo')}</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(u)}>
                        <Pencil size={15} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(u)}
                        disabled={me?.id === u.id}
                      >
                        <Trash2 size={15} className="text-red-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? t('users.edit') : t('users.add')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-4"
        >
          <Field label={t('users.username')}>
            <Input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              autoFocus={!editing}
              disabled={!!editing}
              autoCapitalize="none"
              required
            />
          </Field>
          <Field label={t('users.name')}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label={t('users.role')}>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel(t, r)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={editing ? t('users.resetPin') : t('users.pin')}>
            <Input
              type="password"
              inputMode="numeric"
              value={form.pin}
              onChange={(e) => setForm({ ...form, pin: e.target.value })}
              placeholder={editing ? t('users.resetPinHint') : undefined}
              required={!editing}
            />
          </Field>
          {editing && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                disabled={me?.id === editing.id}
              />
              {t('users.activeAccount')}
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={save.isPending || !form.username || (!editing && !form.pin)}
            >
              {save.isPending ? <Spinner /> : t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
