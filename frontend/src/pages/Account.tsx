import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Fingerprint, Languages, Smartphone, Bell, BellOff, Check, CheckCheck, ChevronRight, KeyRound, LogOut, Moon, Palette, Plus, ShieldCheck, Sun, Tags, Trash2, User } from 'lucide-react';
import type { AppNotification, TxType } from '../models/types';
import { api } from '../repositories';
import { useAuth } from '../hooks/useAuth';
import { useFinance } from '../hooks/useFinance';
import { useToast } from '../hooks/useToast';
import { CURRENCIES, dateRu, dateTimeRu } from '../lib/format';
import { passwordSchema } from './auth/AuthPages';
import { Badge, Button, Card, ConfirmDialog, EmptyState, IconButton, Input, PageHeader, Select, Spinner, Tabs, Toggle, cx } from '../components/ui';
import { LANGS, tr, useLang } from '../i18n';
import { isLockEnabled, lockAvailable, lockSupportedPlatform, setLockEnabled, verifyWithPhoneLock } from '../lib/appLock';

export function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const load = () => api.notifications.list().then(setItems).catch((e) => toast(e.message, 'error'));
  const changed = () => { void load(); window.dispatchEvent(new Event('notifications-changed')); };
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items) return <Spinner />;
  const list = filter === 'unread' ? items.filter((n) => !n.isRead) : items;
  const unread = items.filter((n) => !n.isRead).length;

  return (
    <>
      <PageHeader title={tr('Уведомления')} subtitle={unread ? tr('Непрочитанных: {n}', { n: unread }) : tr('Все уведомления прочитаны')}
        actions={<Button variant="secondary" icon={CheckCheck} disabled={!unread} onClick={async () => { await api.notifications.markAllRead(); changed(); toast('Все уведомления отмечены прочитанными'); }}>{tr('Прочитать все')}</Button>} />
      <Tabs className="mb-4" value={filter} onChange={setFilter} items={[{ value: 'all', label: tr('Все ({n})', { n: items.length }) }, { value: 'unread', label: tr('Непрочитанные ({n})', { n: unread }) }]} />
      <Card className="p-0 sm:p-0">
        {list.length === 0 ? <EmptyState icon={BellOff} title={tr('Уведомлений нет')} text={tr('Здесь появятся сообщения о безопасности, изменениях аккаунта и действиях администратора.')} /> : (
          <ul className="divide-y divide-line">
            {list.map((n) => (
              <li key={n.id} className={cx('flex gap-3 p-4 sm:px-5', !n.isRead && 'bg-brand-subtle/40')}>
                <span className={cx('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', n.isRead ? 'bg-subtle text-ink-muted' : 'bg-brand-subtle text-brand-text')}><Bell className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><p className="text-sm font-semibold text-ink">{tr(n.title)}</p>{!n.isRead && <span className="h-2 w-2 rounded-full bg-brand" />}</div>
                  <p className="mt-0.5 text-sm text-ink-muted">{tr(n.body)}</p>
                  <p className="mt-1 text-xs text-ink-muted">{dateTimeRu(n.createdAt)}</p>
                </div>
                <div className="flex shrink-0 items-start gap-1">
                  {!n.isRead && <IconButton icon={Check} label={tr('Отметить прочитанным')} className="h-8 w-8" onClick={async () => { await api.notifications.markRead(n.id); changed(); }} />}
                  <IconButton icon={Trash2} label={tr('Удалить')} className="h-8 w-8 hover:text-danger" onClick={async () => { await api.notifications.remove(n.id); changed(); }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export function ProfilePage() {
  const { profile, setProfile } = useAuth();
  const { transactions } = useFinance();
  const toast = useToast();
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [err, setErr] = useState<string>();
  const [saving, setSaving] = useState(false);
  if (!profile) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) { setErr(tr('Введите имя (минимум 2 символа)')); return; }
    setSaving(true);
    try { setProfile(await api.profile.update({ fullName })); toast('Профиль сохранён'); }
    catch (e2) { toast(e2 instanceof Error ? e2.message : tr('Ошибка'), 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr('Профиль')} subtitle={tr('Личные данные и сведения об аккаунте')} />
      <Card>
        <div className="flex flex-col items-center gap-4 border-b border-line pb-6 text-center sm:flex-row sm:text-left">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand text-3xl font-bold text-ink-on-brand">{(profile.fullName || profile.email).slice(0, 1).toUpperCase()}</div>
          <div className="flex-1">
            <h2 className="text-xl font-semibold">{profile.fullName || tr('Без имени')}</h2>
            <p className="text-sm text-ink-muted">{profile.email}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Badge tone={profile.role === 'admin' ? 'brand' : 'neutral'}>{profile.role === 'admin' ? tr('Администратор') : tr('Пользователь')}</Badge>
              <Badge>{tr('С нами с {date}', { date: dateRu(profile.createdAt, { month: 'long', year: 'numeric' }) })}</Badge>
              <Badge>{tr('Операций: {n}', { n: transactions.length })}</Badge>
            </div>
          </div>
        </div>
        <form onSubmit={save} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
          <Input label={tr('Имя')} icon={User} value={fullName} onChange={(e) => { setFullName(e.target.value); setErr(undefined); }} error={err} />
          <Input label="Email" value={profile.email} disabled hint={tr('Email используется для входа и не меняется')} />
          <div className="sm:col-span-2 flex justify-end"><Button type="submit" loading={saving}>{tr('Сохранить')}</Button></div>
        </form>
      </Card>
      <Card className="mt-4 p-2 sm:p-2">
        {[
          { to: '/settings', icon: Palette, label: tr('Настройки'), text: tr('Тема, валюта, категории') },
          { to: '/settings/security', icon: ShieldCheck, label: tr('Безопасность'), text: tr('Смена пароля') },
          { to: '/notifications', icon: Bell, label: tr('Уведомления'), text: tr('Сообщения системы') },
        ].map((i) => (
          <Link key={i.to} to={i.to} className="flex items-center gap-3 rounded-md p-3 hover:bg-subtle">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-subtle text-ink-muted"><i.icon className="h-5 w-5" /></span>
            <span className="flex-1"><span className="block text-sm font-medium">{i.label}</span><span className="block text-xs text-ink-muted">{i.text}</span></span>
            <ChevronRight className="h-4 w-4 text-ink-muted" />
          </Link>
        ))}
        <button onClick={async () => { await api.auth.signOut(); setProfile(null); }} className="flex w-full items-center gap-3 rounded-md p-3 text-left text-danger hover:bg-danger-subtle md:hidden">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-danger-subtle"><LogOut className="h-5 w-5" /></span><span className="text-sm font-medium">{tr('Выйти из аккаунта')}</span>
        </button>
      </Card>
    </div>
  );
}

function SettingsNav() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <Tabs className="mb-5" value={pathname.endsWith('security') ? 'security' : 'general'} onChange={(v) => navigate(v === 'security' ? '/settings/security' : '/settings')}
      items={[{ value: 'general', label: tr('Основные') }, { value: 'security', label: tr('Безопасность') }]} />
  );
}

export function SettingsPage() {
  const { profile, setProfile } = useAuth();
  const { categories, reload } = useFinance();
  const toast = useToast();
  const [catType, setCatType] = useState<TxType>('expense');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3D68F0');
  const [toDelete, setToDelete] = useState<string | null>(null);
  const { lang, setLang } = useLang();
  const [lockOn, setLockOn] = useState(isLockEnabled());
  const [lockCan, setLockCan] = useState<boolean | null>(null);
  useEffect(() => { void lockAvailable().then(setLockCan); }, []);
  if (!profile) return null;

  async function toggleLock(v: boolean) {
    if (v) {
      if (!(await verifyWithPhoneLock())) { toast('Подтверждение не пройдено', 'error'); return; }
      setLockEnabled(true); setLockOn(true); toast('Вход по блокировке телефона включён');
    } else { setLockEnabled(false); setLockOn(false); toast('Вход по блокировке телефона выключен'); }
  }

  async function patch(p: Parameters<typeof api.profile.update>[0], msg: string) {
    try { setProfile(await api.profile.update(p)); toast(msg); } catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
  }
  async function addCat(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { toast('Введите название категории', 'error'); return; }
    try { await api.categories.create({ name, type: catType, color }); setName(''); await reload(); toast('Категория добавлена'); }
    catch (e2) { toast(e2 instanceof Error ? e2.message : tr('Ошибка'), 'error'); }
  }
  async function removeCat() {
    if (!toDelete) return;
    try { await api.categories.remove(toDelete); await reload(); toast('Категория удалена'); }
    catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
    setToDelete(null);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr('Настройки')} subtitle={tr('Внешний вид, валюта и категории')} />
      <SettingsNav />
      <Card title={tr('Внешний вид')}>
        <div className="grid grid-cols-2 gap-3">
          {(['light', 'dark'] as const).map((t) => (
            <button key={t} onClick={() => patch({ theme: t }, t === 'dark' ? tr('Включена тёмная тема') : tr('Включена светлая тема'))}
              className={cx('rounded-lg border-2 p-3 text-left transition', profile.theme === t ? 'border-brand' : 'border-line hover:border-line-strong')}>
              <div className={cx('mb-3 h-20 rounded-md border', t === 'dark' ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-50')}>
                <div className={cx('m-2 h-3 w-1/2 rounded', t === 'dark' ? 'bg-slate-700' : 'bg-slate-200')} />
                <div className="m-2 h-6 w-2/3 rounded bg-[#059669]" />
              </div>
              <span className="flex items-center gap-2 text-sm font-medium">{t === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}{t === 'dark' ? tr('Тёмная') : tr('Светлая')}</span>
            </button>
          ))}
        </div>
      </Card>
      <Card className="mt-4" title={tr('Язык')}>
        <div className="grid grid-cols-2 gap-3 sm:max-w-md" role="radiogroup" aria-label={tr('Язык')}>
          {LANGS.map((l) => (
            <button key={l.value} role="radio" aria-checked={lang === l.value} onClick={() => setLang(l.value)}
              className={cx('flex items-center gap-2 rounded-lg border-2 px-4 py-3 text-left text-sm font-medium transition', lang === l.value ? 'border-brand bg-brand-subtle text-brand-text' : 'border-line hover:border-line-strong')}>
              <Languages className="h-4 w-4" />{l.label}
            </button>
          ))}
        </div>
      </Card>
      <Card className="mt-4" title={tr('Вход по блокировке телефона')}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-subtle text-brand-text"><Fingerprint className="h-5 w-5" /></span>
            <div>
              <p className="text-sm text-ink">{tr('При открытии приложения запрашивать отпечаток пальца, лицо или PIN-код экрана телефона')}</p>
              {!lockSupportedPlatform() && <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted"><Smartphone className="h-3.5 w-3.5" />{tr('Доступно в Android-приложении')}</p>}
              {lockSupportedPlatform() && lockCan === false && <p className="mt-1 text-xs text-warning">{tr('На телефоне не настроена блокировка экрана')}</p>}
            </div>
          </div>
          <Toggle label={tr('Вход по блокировке телефона')} checked={lockOn} onChange={(v) => { if (lockSupportedPlatform() && lockCan) void toggleLock(v); }} />
        </div>
      </Card>
      <Card className="mt-4" title={tr('Валюта')}>
        <Select aria-label={tr('Валюта')} value={profile.currency} onChange={(e) => patch({ currency: e.target.value }, tr('Валюта сохранена'))} className="sm:max-w-xs">
          {Object.entries(CURRENCIES).map(([k, v]) => <option key={k} value={k}>{k} ({v})</option>)}
        </Select>
      </Card>
      <Card className="mt-4" title={tr('Категории')} action={<Tabs value={catType} onChange={setCatType} items={[{ value: 'expense', label: tr('Расходы') }, { value: 'income', label: tr('Доходы') }]} />}>
        <ul className="mb-4 divide-y divide-line">
          {categories.filter((c) => c.type === catType).map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
              <span className="flex-1 text-sm">{tr(c.name)}</span>
              <IconButton icon={Trash2} label={tr('Удалить «{name}»', { name: tr(c.name) })} className="h-8 w-8 hover:text-danger" onClick={() => setToDelete(c.id)} />
            </li>
          ))}
          {!categories.some((c) => c.type === catType) && <li className="py-4 text-center text-sm text-ink-muted"><Tags className="mx-auto mb-2 h-5 w-5" />{tr('Категорий нет')}</li>}
        </ul>
        <form onSubmit={addCat} className="flex gap-2">
          <input type="color" aria-label={tr('Цвет')} value={color} onChange={(e) => setColor(e.target.value)} className="h-11 w-12 shrink-0 cursor-pointer rounded-md border border-line bg-surface p-1" />
          <input className="field" placeholder={tr('Новая категория')} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" icon={Plus}>{tr('Добавить')}</Button>
        </form>
      </Card>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={removeCat} title={tr('Удалить категорию?')} text={tr('Категорию можно удалить, только если в ней нет операций.')} />
    </div>
  );
}

export function SecurityPage() {
  const toast = useToast();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string | undefined> = {};
    if (!form.current) errs.current = tr('Введите текущий пароль');
    const pw = passwordSchema.safeParse(form.next); if (!pw.success) errs.next = pw.error.issues[0].message;
    if (form.next && form.next === form.current) errs.next = tr('Новый пароль совпадает с текущим');
    if (form.confirm !== form.next) errs.confirm = tr('Пароли не совпадают');
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSaving(true);
    try { await api.auth.updatePassword(form.current, form.next); setForm({ current: '', next: '', confirm: '' }); toast('Пароль изменён'); }
    catch (e2) { toast(e2 instanceof Error ? e2.message : tr('Ошибка'), 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={tr('Настройки')} subtitle={tr('Безопасность аккаунта')} />
      <SettingsNav />
      <Card title={tr('Смена пароля')}>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:max-w-md">
          <Input label={tr('Текущий пароль')} type="password" icon={KeyRound} autoComplete="current-password" value={form.current} onChange={set('current')} error={errors.current} />
          <Input label={tr('Новый пароль')} type="password" icon={KeyRound} autoComplete="new-password" value={form.next} onChange={set('next')} error={errors.next} hint={tr('Минимум 8 символов, буквы и цифры')} />
          <Input label={tr('Повторите новый пароль')} type="password" icon={KeyRound} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
          <div><Button type="submit" loading={saving}>{tr('Изменить пароль')}</Button></div>
        </form>
      </Card>
      <Card className="mt-4" title={tr('Как защищены ваши данные')}>
        <ul className="space-y-2 text-sm text-ink-muted">
          <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-success" />{tr('Пароль хранится только в виде хеша и никому не виден.')}</li>
          <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-success" />{tr('Ваши операции доступны только вам (Row Level Security в базе данных).')}</li>
          <li className="flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-success" />{tr('Важные действия записываются в журнал безопасности.')}</li>
        </ul>
      </Card>
    </div>
  );
}
