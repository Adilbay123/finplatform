import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, Mic, FileText, LayoutDashboard, LogOut, Moon, Plus, ReceiptText, Settings, Shield, Sun, User, Users, ScrollText, KeyRound, SlidersHorizontal, Info,
  type LucideIcon,
} from 'lucide-react';
import type { Transaction } from '../models/types';
import { api } from '../repositories';
import { useAuth } from '../hooks/useAuth';
import { FinanceProvider, useFinance } from '../hooks/useFinance';
import { useToast } from '../hooks/useToast';
import { TransactionForm } from './TransactionForm';
import { useLang } from '../i18n';
import { voiceSupported } from '../lib/voice';
import { Button, IconButton, cx } from './ui';
import { tr } from '../i18n';

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }
const mainNav: NavItem[] = [
  { to: '/', label: 'Главная', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Операции', icon: ReceiptText },
  { to: '/statistics', label: 'Статистика', icon: BarChart3 },
  { to: '/reports', label: 'Отчёты', icon: FileText },
  { to: '/notifications', label: 'Уведомления', icon: Bell },
];
const accountNav: NavItem[] = [
  { to: '/profile', label: 'Профиль', icon: User },
  { to: '/settings', label: 'Настройки', icon: Settings },
];
const adminNav: NavItem[] = [
  { to: '/admin', label: 'Обзор', icon: Shield, end: true },
  { to: '/admin/users', label: 'Пользователи', icon: Users },
  { to: '/admin/roles', label: 'Роли и права', icon: KeyRound },
  { to: '/admin/settings', label: 'Настройки системы', icon: SlidersHorizontal },
  { to: '/admin/logs', label: 'Журнал действий', icon: ScrollText },
];

function Logo({ compact, responsive }: { compact?: boolean; responsive?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-brand text-lg font-bold text-ink-on-brand">₽</div>
      {!compact && <span className={cx('text-[17px] font-semibold tracking-tight', responsive && 'hidden min-[420px]:inline')}>ФинПлатформа</span>}
    </div>
  );
}

function SideLink({ item, unread, compact }: { item: NavItem; unread?: number; compact?: boolean }) {
  return (
    <NavLink to={item.to} end={item.end} title={compact ? tr(item.label) : undefined}
      className={({ isActive }) => cx('group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition', compact && 'justify-center px-0',
        isActive ? 'bg-brand-subtle text-brand-text' : 'text-ink-muted hover:bg-subtle hover:text-ink')}>
      <span className="relative">
        <item.icon className="h-5 w-5" />
        {!!unread && compact && <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-danger" />}
      </span>
      {!compact && <span className="flex-1">{tr(item.label)}</span>}
      {!!unread && !compact && <span className="rounded-full bg-danger px-1.5 text-[11px] font-semibold text-white">{unread}</span>}
    </NavLink>
  );
}

function Shell({ unread }: { unread: number }) {
  const { profile, setProfile } = useAuth();
  const { openAdd } = useFinance();
  const { lang, setLang } = useLang();
  const navigate = useNavigate();
  const toast = useToast();
  const location = useLocation();
  const isAdmin = profile?.role === 'admin';
  const dark = profile?.theme === 'dark';

  async function toggleTheme() {
    try { setProfile(await api.profile.update({ theme: dark ? 'light' : 'dark' })); } catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
  }
  async function logout() {
    await api.auth.signOut();
    setProfile(null);
    navigate('/login');
  }

  const sidebar = (compact: boolean) => (
    <div className={cx('flex h-full flex-col gap-1 p-3', compact ? 'items-stretch' : '')}>
      <div className={cx('mb-4 px-2 pt-2', compact && 'flex justify-center px-0')}><Logo compact={compact} /></div>
      {!compact && <Button icon={Plus} full className="mb-3" onClick={() => openAdd()}>{tr('Добавить операцию')}</Button>}
      {compact && <IconButton icon={Plus} label={tr('Добавить операцию')} onClick={() => openAdd()} className="mx-auto mb-3 bg-brand text-ink-on-brand hover:bg-brand/90 hover:text-ink-on-brand" />}
      {mainNav.map((i) => <SideLink key={i.to} item={i} compact={compact} unread={i.to === '/notifications' ? unread : 0} />)}
      <div className={cx('mt-4 mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted', compact && 'hidden')}>{tr('Аккаунт')}</div>
      {compact && <div className="my-2 border-t border-line" />}
      {accountNav.map((i) => <SideLink key={i.to} item={i} compact={compact} />)}
      {isAdmin && <>
        <div className={cx('mt-4 mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted', compact && 'hidden')}>{tr('Администрирование')}</div>
        {compact && <div className="my-2 border-t border-line" />}
        {adminNav.map((i) => <SideLink key={i.to} item={i} compact={compact} />)}
      </>}
      <div className="mt-auto pt-4">
        <button onClick={logout} title={tr('Выйти')} className={cx('flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-ink-muted hover:bg-subtle hover:text-ink', compact && 'justify-center px-0')}>
          <LogOut className="h-5 w-5" />{!compact && tr('Выйти')}
        </button>
      </div>
    </div>
  );

  const mobileTabs: NavItem[] = [mainNav[0], mainNav[1], mainNav[2], { to: '/profile', label: 'Профиль', icon: User }];

  return (
    <div className="min-h-screen">
      {/* Desktop ≥1280: полный сайдбар; Tablet 768–1279: свёрнутый; Mobile: нижняя навигация */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-line bg-surface xl:block">{sidebar(false)}</aside>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[76px] overflow-y-auto border-r border-line bg-surface md:block xl:hidden">{sidebar(true)}</aside>

      <div className="md:pl-[76px] xl:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-line bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="md:hidden"><Logo responsive /></div>
          <div className="hidden text-sm text-ink-muted md:block">
            {profile && <>{tr('Здравствуйте,')} <span className="font-medium text-ink">{profile.fullName || profile.email}</span></>}
          </div>
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button onClick={() => setLang(lang === 'ru' ? 'ky' : 'ru')} aria-label={tr('Язык')} title={tr('Язык')} className="h-9 rounded-md border border-line px-2.5 text-xs font-semibold text-ink-muted hover:bg-subtle hover:text-ink">{lang === 'ru' ? 'RU' : 'KG'}</button>
            {voiceSupported() && <IconButton icon={Mic} label={tr('Добавить голосом')} onClick={() => openAdd(null, true)} />}
            <IconButton icon={dark ? Sun : Moon} label={dark ? tr('Светлая тема') : tr('Тёмная тема')} onClick={toggleTheme} className="hidden sm:inline-flex" />
            <div className="relative">
              <IconButton icon={Bell} label={tr('Уведомления')} onClick={() => navigate('/notifications')} />
              {unread > 0 && <span className="pointer-events-none absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">{unread}</span>}
            </div>
            {isAdmin && <IconButton icon={Shield} label={tr('Администрирование')} onClick={() => navigate('/admin')} className="md:hidden" />}
            <button onClick={() => navigate('/profile')} aria-label={tr('Профиль')} className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand-subtle text-sm font-semibold text-brand-text">
              {(profile?.fullName || profile?.email || '?').slice(0, 1).toUpperCase()}
            </button>
          </div>
        </header>
        {api.mode === 'local' && (
          <div className="flex items-start gap-2 border-b border-warning/30 bg-warning-subtle px-4 py-2 text-xs text-warning sm:px-6 lg:px-8">
            <Info className="mt-px h-4 w-4 shrink-0" />
            <span>{tr('Локальный режим: данные хранятся только в этом браузере. Чтобы включить облачную базу и синхронизацию между устройствами, укажите ключи Supabase в файле .env.')}</span>
          </div>
        )}
        <main key={location.pathname} className="fade-in mx-auto max-w-[1200px] px-4 pb-28 pt-6 sm:px-6 md:pb-10 lg:px-8 lg:pt-8"><Outlet /></main>
      </div>

      {/* Нижняя навигация для телефона */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:hidden" aria-label={tr('Основная навигация')}>
        <div className="relative grid h-16 grid-cols-5">
          {mobileTabs.slice(0, 2).map((i) => <MobileTab key={i.to} item={i} />)}
          <div className="flex items-start justify-center">
            <button onClick={() => openAdd()} aria-label={tr('Добавить операцию')} className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-ink-on-brand shadow-modal ring-4 ring-surface transition active:scale-95">
              <Plus className="h-6 w-6" />
            </button>
          </div>
          {mobileTabs.slice(2).map((i) => <MobileTab key={i.to} item={i} />)}
        </div>
      </nav>
    </div>
  );
}

function MobileTab({ item }: { item: NavItem }) {
  return (
    <NavLink to={item.to} end={item.end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-brand-text' : 'text-ink-muted')}>
      <item.icon className="h-5 w-5" />{tr(item.label)}
    </NavLink>
  );
}

function TxModalHost({ state, onClose }: { state: { open: boolean; edit: Transaction | null; voice: boolean }; onClose: () => void }) {
  const { categories, reload } = useFinance();
  return <TransactionForm open={state.open} initial={state.edit} autoVoice={state.voice} categories={categories} onClose={onClose} onSaved={() => void reload()} onCategoryCreated={() => void reload()} />;
}

export function Layout() {
  const [modal, setModal] = useState<{ open: boolean; edit: Transaction | null; voice: boolean }>({ open: false, edit: null, voice: false });
  const [unread, setUnread] = useState(0);
  const location = useLocation();

  const openAdd = useCallback((edit?: Transaction | null, voice?: boolean) => setModal({ open: true, edit: edit ?? null, voice: !!voice }), []);
  useEffect(() => {
    api.notifications.list().then((n) => setUnread(n.filter((x) => !x.isRead).length)).catch(() => {});
  }, [location.pathname]);
  useEffect(() => {
    const h = () => api.notifications.list().then((n) => setUnread(n.filter((x) => !x.isRead).length)).catch(() => {});
    window.addEventListener('notifications-changed', h);
    return () => window.removeEventListener('notifications-changed', h);
  }, []);

  return (
    <FinanceProvider onOpenAdd={openAdd}>
      <Shell unread={unread} />
      <TxModalHost state={modal} onClose={() => setModal((m) => ({ ...m, open: false }))} />
    </FinanceProvider>
  );
}
