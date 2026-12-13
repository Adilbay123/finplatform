import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Check, ChevronRight, KeyRound, Lock, ScrollText, Search, ShieldCheck, Unlock, UserCheck, Users, UserX, X, Activity } from 'lucide-react';
import type { AuditLog, Profile, Role, SystemSettings, UserStats } from '../../models/types';
import { api } from '../../repositories';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { CURRENCIES, dateRu, dateTimeRu, money } from '../../lib/format';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorBanner, Input, KpiCard, PageHeader, Select, Spinner, Toggle, cx } from '../../components/ui';
import { tr } from '../../i18n';

type UserRow = Profile & UserStats;

function useUsers() {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => api.admin.listUsers().then((u) => { setUsers(u); setError(null); }).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  return { users, error, load };
}

const RoleBadge = ({ role }: { role: Role }) => role === 'admin' ? <Badge tone="brand">{tr('Администратор')}</Badge> : <Badge>{tr('Пользователь')}</Badge>;
const StatusBadge = ({ blocked }: { blocked: boolean }) => blocked ? <Badge tone="danger">{tr('Заблокирован')}</Badge> : <Badge tone="success">{tr('Активен')}</Badge>;

export function AdminDashboard() {
  const { users, error, load } = useUsers();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  useEffect(() => { api.admin.listLogs().then(setLogs).catch(() => {}); }, []);
  if (error) return <ErrorBanner text={error} onRetry={load} />;
  if (!users) return <Spinner />;
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString();
  return (
    <>
      <PageHeader title={tr('Администрирование')} subtitle={tr('Состояние платформы и последние действия')} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard label={tr('Пользователи')} value={String(users.length)} icon={Users} tone="brand" note={tr('+{n} за 30 дней', { n: users.filter((u) => u.createdAt > monthAgo).length })} />
        <KpiCard label={tr('Администраторы')} value={String(users.filter((u) => u.role === 'admin').length)} icon={ShieldCheck} tone="success" />
        <KpiCard label={tr('Заблокированы')} value={String(users.filter((u) => u.isBlocked).length)} icon={UserX} tone="danger" />
        <KpiCard label={tr('Операций всего')} value={String(users.reduce((s, u) => s + u.txCount, 0))} icon={Activity} tone="warning" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={tr('Новые пользователи')} action={<Link to="/admin/users" className="text-sm font-medium text-brand-text hover:underline">{tr('Все')}</Link>}>
          <ul className="divide-y divide-line">
            {users.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map((u) => (
              <li key={u.id}><Link to={`/admin/users/${u.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-subtle">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-subtle text-sm font-semibold text-brand-text">{(u.fullName || u.email)[0].toUpperCase()}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.fullName || '—'}</span><span className="block truncate text-xs text-ink-muted">{u.email}</span></span>
                <RoleBadge role={u.role} />
              </Link></li>
            ))}
          </ul>
        </Card>
        <Card title={tr('Последние действия')} action={<Link to="/admin/logs" className="text-sm font-medium text-brand-text hover:underline">{tr('Журнал')}</Link>}>
          {logs.length === 0 ? <p className="py-8 text-center text-sm text-ink-muted">{tr('Записей пока нет')}</p> : (
            <ul className="divide-y divide-line">
              {logs.slice(0, 6).map((l) => (
                <li key={l.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0"><span className="block font-medium">{tr(l.action)}</span><span className="block truncate text-xs text-ink-muted">{l.actorEmail}{l.details && ` · ${l.details}`}</span></span>
                  <span className="whitespace-nowrap text-xs text-ink-muted">{dateTimeRu(l.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export function UsersPage() {
  const { users, error, load } = useUsers();
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'all' | Role>('all');
  const [status, setStatus] = useState<'all' | 'active' | 'blocked'>('all');
  const list = useMemo(() => (users ?? []).filter((u) =>
    (role === 'all' || u.role === role) && (status === 'all' || (status === 'blocked') === u.isBlocked) &&
    `${u.fullName} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase())), [users, q, role, status]);

  if (error) return <ErrorBanner text={error} onRetry={load} />;
  if (!users) return <Spinner />;
  return (
    <>
      <PageHeader title={tr('Пользователи')} subtitle={tr('Всего: {n}', { n: users.length })} />
      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Input icon={Search} placeholder={tr('Поиск по имени или email')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr('Поиск')} />
          <Select aria-label={tr('Роль')} value={role} onChange={(e) => setRole(e.target.value as typeof role)}><option value="all">{tr('Все роли')}</option><option value="user">{tr('Пользователи')}</option><option value="admin">{tr('Администраторы')}</option></Select>
          <Select aria-label={tr('Статус')} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="all">{tr('Любой статус')}</option><option value="active">{tr('Активные')}</option><option value="blocked">{tr('Заблокированные')}</option></Select>
        </div>
      </Card>
      <Card className="p-0 sm:p-0">
        {list.length === 0 ? <EmptyState icon={Users} title={tr('Никого не найдено')} text={tr('Измените условия поиска.')} /> : (
          <>
            <ul className="divide-y divide-line md:hidden">
              {list.map((u) => (
                <li key={u.id}><Link to={`/admin/users/${u.id}`} className="flex items-center gap-3 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-subtle font-semibold text-brand-text">{(u.fullName || u.email)[0].toUpperCase()}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.fullName || '—'}</span><span className="block truncate text-xs text-ink-muted">{u.email}</span>
                    <span className="mt-1 flex gap-1.5"><RoleBadge role={u.role} /><StatusBadge blocked={u.isBlocked} /></span></span>
                  <ChevronRight className="h-4 w-4 text-ink-muted" />
                </Link></li>
              ))}
            </ul>
            <table className="hidden w-full text-sm md:table">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-5 py-3 font-medium">{tr('Пользователь')}</th><th className="px-3 py-3 font-medium">{tr('Роль')}</th><th className="px-3 py-3 font-medium">{tr('Статус')}</th>
                <th className="px-3 py-3 text-right font-medium">{tr('Операций')}</th><th className="px-3 py-3 font-medium">{tr('Регистрация')}</th><th className="px-5 py-3" /></tr></thead>
              <tbody className="divide-y divide-line">
                {list.map((u) => (
                  <tr key={u.id} className="hover:bg-subtle/60">
                    <td className="px-5 py-3"><div className="font-medium">{u.fullName || '—'}</div><div className="text-xs text-ink-muted">{u.email}</div></td>
                    <td className="px-3 py-3"><RoleBadge role={u.role} /></td>
                    <td className="px-3 py-3"><StatusBadge blocked={u.isBlocked} /></td>
                    <td className="num px-3 py-3 text-right">{u.txCount}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-ink-muted">{dateRu(u.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-5 py-3 text-right"><Link to={`/admin/users/${u.id}`} className="font-medium text-brand-text hover:underline">{tr('Открыть')}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Card>
    </>
  );
}

export function UserDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { profile: me } = useAuth();
  const [user, setUser] = useState<UserRow | null | undefined>(undefined);
  const [confirm, setConfirm] = useState<null | 'block' | 'unblock' | 'role'>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.admin.getUser(id!).then(setUser).catch((e) => { toast(e.message, 'error'); setUser(null); }), [id, toast]);
  useEffect(() => { void load(); }, [load]);

  if (user === undefined) return <Spinner />;
  if (!user) return <Card><EmptyState icon={Users} title={tr('Пользователь не найден')} text={tr('Возможно, аккаунт был удалён.')} action={<Button variant="secondary" onClick={() => navigate('/admin/users')}>{tr('К списку')}</Button>} /></Card>;
  const self = user.id === me?.id;

  async function run() {
    setBusy(true);
    try {
      if (confirm === 'role') { await api.admin.setRole(user!.id, user!.role === 'admin' ? 'user' : 'admin'); toast('Роль изменена'); }
      else { await api.admin.setBlocked(user!.id, confirm === 'block'); toast(confirm === 'block' ? tr('Пользователь заблокирован') : tr('Пользователь разблокирован')); }
      await load();
    } catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
    setBusy(false); setConfirm(null);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => navigate('/admin/users')} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" />{tr('Пользователи')}</button>
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-2xl font-bold text-ink-on-brand">{(user.fullName || user.email)[0].toUpperCase()}</span>
          <div className="flex-1">
            <h1 className="text-xl font-semibold">{user.fullName || tr('Без имени')} {self && <span className="text-sm font-normal text-ink-muted">{tr('(это вы)')}</span>}</h1>
            <p className="text-sm text-ink-muted">{user.email}</p>
            <div className="mt-2 flex gap-2"><RoleBadge role={user.role} /><StatusBadge blocked={user.isBlocked} /></div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[[tr('Операций'), String(user.txCount)], [tr('Доходы'), money(user.income, user.currency)], [tr('Расходы'), money(user.expense, user.currency)]].map(([k, v]) => (
            <div key={k} className="rounded-md bg-subtle p-3"><div className="text-xs text-ink-muted">{k}</div><div className="num mt-1 truncate text-sm font-semibold sm:text-base">{v}</div></div>
          ))}
        </div>
        <dl className="mt-4 divide-y divide-line text-sm">
          <div className="flex justify-between py-3"><dt className="text-ink-muted">{tr('Дата регистрации')}</dt><dd className="font-medium">{dateRu(user.createdAt)}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-ink-muted">{tr('Валюта')}</dt><dd className="font-medium">{user.currency}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-ink-muted">ID</dt><dd className="truncate pl-4 font-mono text-xs">{user.id}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-ink-muted">{tr('Администратор видит только сводные цифры — отдельные операции пользователя не показываются.')}</p>
      </Card>
      <Card className="mt-4" title={tr('Управление доступом')}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" icon={KeyRound} disabled={self} onClick={() => setConfirm('role')}>{user.role === 'admin' ? tr('Сделать пользователем') : tr('Сделать администратором')}</Button>
          {user.isBlocked
            ? <Button variant="secondary" icon={Unlock} disabled={self} onClick={() => setConfirm('unblock')}>{tr('Разблокировать')}</Button>
            : <Button variant="danger" icon={Ban} disabled={self} onClick={() => setConfirm('block')}>{tr('Заблокировать')}</Button>}
        </div>
        {self && <p className="mt-3 text-xs text-ink-muted">{tr('Изменить роль или заблокировать собственный аккаунт нельзя.')}</p>}
      </Card>
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={run} loading={busy}
        confirmText={confirm === 'block' ? tr('Заблокировать') : tr('Подтвердить')}
        title={confirm === 'role' ? tr('Изменить роль?') : confirm === 'block' ? tr('Заблокировать пользователя?') : tr('Разблокировать пользователя?')}
        text={confirm === 'role' ? tr('Новая роль: {role}.', { role: user.role === 'admin' ? tr('Пользователь') : tr('Администратор') }) : confirm === 'block' ? tr('Пользователь не сможет войти и изменять данные, пока вы его не разблокируете.') : tr('Пользователь снова сможет войти в систему.')} />
    </div>
  );
}

const PERMISSIONS: { key: string; label: string; user: boolean; admin: boolean }[] = [
  { key: 'own', label: 'Свои операции: просмотр, добавление, изменение, удаление', user: true, admin: true },
  { key: 'stats', label: 'Статистика и отчёты по своим данным', user: true, admin: true },
  { key: 'profile', label: 'Профиль, настройки, смена пароля', user: true, admin: true },
  { key: 'users', label: 'Список пользователей и сводные цифры', user: false, admin: true },
  { key: 'roles', label: 'Назначение ролей', user: false, admin: true },
  { key: 'block', label: 'Блокировка и разблокировка пользователей', user: false, admin: true },
  { key: 'settings', label: 'Настройки системы', user: false, admin: true },
  { key: 'logs', label: 'Журнал действий', user: false, admin: true },
  { key: 'others', label: 'Отдельные операции других пользователей', user: false, admin: false },
];

export function RolesPage() {
  const { users } = useUsers();
  const count = (r: Role) => users?.filter((u) => u.role === r).length ?? '—';
  return (
    <>
      <PageHeader title={tr('Роли и права')} subtitle={tr('Права проверяются в интерфейсе, в API и политиками Row Level Security в базе')} />
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Card><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-md bg-subtle"><UserCheck className="h-5 w-5 text-ink-muted" /></span><div><div className="font-semibold">{tr('Пользователь')}</div><div className="text-sm text-ink-muted">{tr('Аккаунтов:')} {count('user')}</div></div></div></Card>
        <Card><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-subtle"><ShieldCheck className="h-5 w-5 text-brand-text" /></span><div><div className="font-semibold">{tr('Администратор')}</div><div className="text-sm text-ink-muted">{tr('Аккаунтов:')} {count('admin')}</div></div></div></Card>
      </div>
      <Card className="overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[520px] text-sm">
          <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted"><th className="px-5 py-3 font-medium">{tr('Право')}</th><th className="px-3 py-3 text-center font-medium">{tr('Пользователь')}</th><th className="px-5 py-3 text-center font-medium">{tr('Администратор')}</th></tr></thead>
          <tbody className="divide-y divide-line">
            {PERMISSIONS.map((p) => (
              <tr key={p.key}>
                <td className="px-5 py-3">{tr(p.label)}</td>
                {[p.user, p.admin].map((v, i) => (
                  <td key={i} className="px-3 py-3 text-center">{v ? <Check className="mx-auto h-5 w-5 text-success" aria-label={tr('Есть')} /> : <X className="mx-auto h-5 w-5 text-ink-muted/60" aria-label={tr('Нет')} />}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 text-sm text-ink-muted">{tr('Назначить роль можно на странице пользователя:')} <Link to="/admin/users" className="font-medium text-brand-text hover:underline">{tr('Пользователи')}</Link>.</p>
    </>
  );
}

export function SystemSettingsPage() {
  const toast = useToast();
  const [s, setS] = useState<SystemSettings | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { api.admin.getSettings().then(setS).catch((e) => toast(e.message, 'error')); }, [toast]);
  if (!s) return <Spinner />;
  async function save() {
    setSaving(true);
    try { await api.admin.saveSettings(s!); toast('Настройки системы сохранены'); } catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
    setSaving(false);
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr('Настройки системы')} subtitle={tr('Параметры, общие для всех пользователей')} />
      <Card>
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div><div className="font-medium">{tr('Открытая регистрация')}</div><div className="text-sm text-ink-muted">{tr('Если выключить, новые пользователи не смогут создать аккаунт')}</div></div>
          <Toggle label={tr('Открытая регистрация')} checked={s.registrationOpen} onChange={(v) => setS({ ...s, registrationOpen: v })} />
        </div>
        <div className="grid gap-4 pt-4">
          <Select label={tr('Валюта по умолчанию для новых аккаунтов')} value={s.defaultCurrency} onChange={(e) => setS({ ...s, defaultCurrency: e.target.value })} className="sm:max-w-xs">
            {Object.entries(CURRENCIES).map(([k, v]) => <option key={k} value={k}>{k} ({v})</option>)}
          </Select>
          <Input label={tr('Объявление для пользователей')} placeholder={tr('Например: плановые работы 20 декабря с 02:00 до 03:00')} value={s.maintenanceMessage} maxLength={200}
            onChange={(e) => setS({ ...s, maintenanceMessage: e.target.value })} hint={tr('Показывается на главной у всех пользователей. Оставьте пустым, чтобы скрыть.')} />
          <div className="flex justify-end"><Button onClick={save} loading={saving}>{tr('Сохранить')}</Button></div>
        </div>
      </Card>
    </div>
  );
}

export function ActivityLogsPage() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [entity, setEntity] = useState('all');
  const load = useCallback(() => api.admin.listLogs().then((l) => { setLogs(l); setError(null); }).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  if (error) return <ErrorBanner text={error} onRetry={load} />;
  if (!logs) return <Spinner />;
  const entities = [...new Set(logs.map((l) => l.entity))];
  const list = logs.filter((l) => (entity === 'all' || l.entity === entity) && `${l.action} ${l.actorEmail} ${l.details}`.toLowerCase().includes(q.trim().toLowerCase()));
  const labels: Record<string, string> = { auth: tr('Вход и доступ'), transactions: tr('Операции'), profiles: tr('Профили'), settings: tr('Настройки') };
  return (
    <>
      <PageHeader title={tr('Журнал действий')} subtitle={tr('Последние 500 записей о важных действиях')} />
      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <Input icon={Search} placeholder={tr('Поиск по действию, email, деталям')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={tr('Поиск')} />
          <Select aria-label={tr('Раздел')} value={entity} onChange={(e) => setEntity(e.target.value)}><option value="all">{tr('Все разделы')}</option>{entities.map((e) => <option key={e} value={e}>{tr(labels[e] ?? e)}</option>)}</Select>
        </div>
      </Card>
      <Card className="p-0 sm:p-0">
        {list.length === 0 ? <EmptyState icon={ScrollText} title={tr('Записей нет')} text={tr('Действия пользователей появятся здесь.')} /> : (
          <ul className="divide-y divide-line">
            {list.map((l) => (
              <li key={l.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                <span className="w-36 shrink-0 text-xs text-ink-muted">{dateTimeRu(l.createdAt)}</span>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-md', l.entity === 'auth' ? 'bg-brand-subtle text-brand-text' : l.entity === 'profiles' || l.entity === 'settings' ? 'bg-warning-subtle text-warning' : 'bg-subtle text-ink-muted')}>
                    {l.entity === 'auth' ? <Lock className="h-3.5 w-3.5" /> : <Activity className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0"><span className="text-sm font-medium">{tr(l.action)}</span>{l.details && <span className="text-sm text-ink-muted"> · {l.details}</span>}</span>
                </span>
                <span className="truncate text-xs text-ink-muted sm:w-56 sm:text-right">{l.actorEmail}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
