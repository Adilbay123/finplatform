import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Lock, Mail, User, CheckCircle2, BarChart3, ShieldCheck, Smartphone, Send } from 'lucide-react';
import { RESEND_CODES } from '../../lib/authErrors';
import { AppError } from '../../repositories';
import { api } from '../../repositories';
import { useAuth } from '../../hooks/useAuth';
import { Button, Input } from '../../components/ui';
import { LANGS, tr, useLang } from '../../i18n';

const emailSchema = z.string().trim().min(1, 'Введите email').email('Некорректный email');
const passwordSchema = z.string().min(8, 'Минимум 8 символов').regex(/[A-Za-zА-Яа-я]/, 'Добавьте хотя бы одну букву').regex(/\d/, 'Добавьте хотя бы одну цифру');

function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="inline-flex rounded-md bg-subtle p-1" role="radiogroup" aria-label={tr('Язык')}>
      {LANGS.map((l) => (
        <button key={l.value} role="radio" aria-checked={lang === l.value} onClick={() => setLang(l.value)}
          className={'rounded-[7px] px-3 py-1 text-xs font-semibold transition ' + (lang === l.value ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted')}>{l.label}</button>
      ))}
    </div>
  );
}

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(480px,560px)]">
      <div className="relative hidden overflow-hidden bg-brand p-12 text-ink-on-brand lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full bg-white/[.07]" />
        <div className="absolute -bottom-32 right-20 h-[340px] w-[340px] rounded-full bg-white/[.06]" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-white text-xl font-bold text-brand">₽</div>
          <span className="text-xl font-semibold">{tr('ФинПлатформа')}</span>
        </div>
        <div className="relative max-w-lg">
          <h2 className="text-[40px] font-bold leading-[48px] tracking-tight">{tr('Все ваши деньги — в одном месте')}</h2>
          <p className="mt-4 text-lg text-white/80">{tr('Учитывайте доходы и расходы на компьютере и телефоне. Данные синхронизируются автоматически.')}</p>
          <ul className="mt-10 space-y-4 text-white/90">
            <li className="flex items-center gap-3"><BarChart3 className="h-5 w-5" />{tr('Статистика и отчёты за любой период')}</li>
            <li className="flex items-center gap-3"><Smartphone className="h-5 w-5" />{tr('Веб-версия, Android-приложение и PWA для iPhone')}</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5" />{tr('Ваши данные видите только вы')}</li>
          </ul>
        </div>
        <p className="relative text-sm text-white/60">© {new Date().getFullYear()} {tr('ФинПлатформа')}</p>
      </div>
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 flex justify-end"><LangSwitch /></div>
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-[11px] bg-brand text-lg font-bold text-ink-on-brand">₽</div>
            <span className="text-lg font-semibold">{tr('ФинПлатформа')}</span>
          </div>
          <h1 className="text-[28px] font-bold leading-9 tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-ink-muted">{footer}</div>}
          {api.mode === 'local' && <p className="mt-8 rounded-md bg-warning-subtle p-3 text-xs text-warning">{tr('Локальный режим: облачная база не подключена, аккаунт и данные сохраняются только в этом браузере. Первый зарегистрированный пользователь становится администратором.')}</p>}
        </div>
      </div>
    </div>
  );
}

function FormError({ text }: { text: string | null }) {
  if (!text) return null;
  return <div role="alert" className="mb-4 rounded-md border border-danger/30 bg-danger-subtle px-3 py-2.5 text-sm text-danger">{tr(text)}</div>;
}

function FormSuccess({ text }: { text: string }) {
  return <div role="status" className="mb-4 flex items-start gap-2 rounded-md border border-success/30 bg-success-subtle px-3 py-2.5 text-sm text-success"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />{tr(text)}</div>;
}

const errorOf = (err: unknown, fallback: string) => ({
  message: err instanceof Error ? err.message : fallback,
  code: err instanceof AppError ? err.code : undefined,
});

/** Повторная отправка письма подтверждения (с паузой 60 секунд — у Supabase есть лимит на письма) */
function ResendConfirmation({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => { setEmail((e) => e || initialEmail); }, [initialEmail]);
  useEffect(() => { if (cooldown <= 0) return; const id = setTimeout(() => setCooldown((c) => c - 1), 1000); return () => clearTimeout(id); }, [cooldown]);

  async function resend() {
    const em = emailSchema.safeParse(email);
    if (!em.success) { setError(em.error.issues[0].message); return; }
    setBusy(true); setError(null);
    try { await api.auth.resendConfirmation(email); setSentTo(email.trim()); setCooldown(60); }
    catch (e) { setError(e instanceof Error ? e.message : 'Ошибка'); }
    finally { setBusy(false); }
  }

  return (
    <div className="mb-4 rounded-lg border border-line bg-subtle p-4">
      <p className="text-sm font-medium text-ink">{tr('Не пришло письмо или ссылка устарела?')}</p>
      {!initialEmail && <Input className="mt-3" type="email" icon={Mail} placeholder="name@example.com" value={email} aria-label="Email" onChange={(e) => { setEmail(e.target.value); setError(null); }} />}
      {error && <p className="mt-2 text-xs font-medium text-danger">{tr(error)}</p>}
      {sentTo && <p className="mt-2 text-xs text-success">{tr('Письмо отправлено на {email}. Проверьте также папку «Спам».', { email: sentTo })}</p>}
      <Button type="button" variant="secondary" size="sm" icon={Send} className="mt-3" loading={busy} disabled={cooldown > 0} onClick={resend}>
        {cooldown > 0 ? tr('Отправить ещё раз через {n} с', { n: cooldown }) : tr('Отправить письмо ещё раз')}
      </Button>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const { refresh, callback, clearCallback } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  // Ошибка из ссылки письма (например, otp_expired) показывается так же, как ошибка входа
  const [error, setError] = useState<{ message: string; code?: string } | null>(
    callback?.kind === 'error' ? { message: callback.message ?? 'Ошибка', code: callback.code } : null);
  const confirmed = callback?.kind === 'confirmed';
  const [loading, setLoading] = useState(false);
  // результат ссылки может прийти, когда страница входа уже открыта
  useEffect(() => { if (callback?.kind === 'error') setError({ message: callback.message ?? 'Ошибка', code: callback.code }); }, [callback]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const em = emailSchema.safeParse(email);
    const errs = { email: em.success ? undefined : em.error.issues[0].message, password: password ? undefined : tr('Введите пароль') };
    setErrors(errs);
    if (errs.email || errs.password) return;
    setLoading(true); setError(null); clearCallback();
    try {
      await api.auth.signIn(email, password);
      await refresh();
      navigate('/', { replace: true }); // после успешного входа — Dashboard
    } catch (err) { setError(errorOf(err, 'Ошибка входа')); }
    finally { setLoading(false); }
  }

  return (
    <AuthLayout title={tr('Вход')} subtitle={tr('Войдите, чтобы продолжить работу с финансами')}
      footer={<>{tr('Нет аккаунта?')} <Link to="/register" className="font-medium text-brand-text hover:underline">{tr('Зарегистрироваться')}</Link></>}>
      {confirmed && !error && <FormSuccess text="Email подтверждён. Войдите в аккаунт." />}
      <FormError text={error?.message ?? null} />
      {api.mode === 'supabase' && error?.code && RESEND_CODES.has(error.code) && <ResendConfirmation initialEmail={email} />}
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Email" type="email" autoComplete="email" icon={Mail} placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <div>
          <Input label={tr('Пароль')} type="password" autoComplete="current-password" icon={Lock} placeholder={tr('Ваш пароль')} value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
          <div className="mt-2 text-right"><Link to="/forgot-password" className="text-sm font-medium text-brand-text hover:underline">{tr('Забыли пароль?')}</Link></div>
        </div>
        <Button type="submit" full size="lg" loading={loading}>{tr('Войти')}</Button>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string | undefined> = {};
    if (form.fullName.trim().length < 2) errs.fullName = tr('Введите имя (минимум 2 символа)');
    const em = emailSchema.safeParse(form.email); if (!em.success) errs.email = em.error.issues[0].message;
    const pw = passwordSchema.safeParse(form.password); if (!pw.success) errs.password = pw.error.issues[0].message;
    if (form.confirm !== form.password) errs.confirm = tr('Пароли не совпадают');
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setLoading(true); setError(null);
    try {
      const { needsConfirm } = await api.auth.signUp(form.email, form.password, form.fullName);
      if (needsConfirm) { setSent(true); return; }
      if (api.mode === 'local') { await api.auth.signIn(form.email, form.password); await refresh(); navigate('/'); return; }
      await refresh(); navigate('/');
    } catch (err) { setError(err instanceof Error ? err.message : tr('Ошибка регистрации')); }
    finally { setLoading(false); }
  }

  if (sent) return (
    <AuthLayout title={tr('Проверьте почту')} subtitle={tr('Мы отправили письмо на {email}. Перейдите по ссылке, чтобы подтвердить email.', { email: form.email })}>
      <div className="mb-4 flex flex-col items-center gap-4 rounded-lg bg-success-subtle p-6 text-center text-success"><CheckCircle2 className="h-10 w-10" />{tr('Аккаунт создан')}</div>
      <ResendConfirmation initialEmail={form.email} />
      <Button full size="lg" className="mt-2" onClick={() => navigate('/login')}>{tr('Перейти ко входу')}</Button>
    </AuthLayout>
  );

  return (
    <AuthLayout title={tr('Регистрация')} subtitle={tr('Создайте аккаунт за минуту — это бесплатно')}
      footer={<>{tr('Уже есть аккаунт?')} <Link to="/login" className="font-medium text-brand-text hover:underline">{tr('Войти')}</Link></>}>
      <FormError text={error} />
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label={tr('Имя')} icon={User} autoComplete="name" placeholder={tr('Как к вам обращаться')} value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
        <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="name@example.com" value={form.email} onChange={set('email')} error={errors.email} />
        <Input label={tr('Пароль')} type="password" icon={Lock} autoComplete="new-password" placeholder={tr('Минимум 8 символов, буквы и цифры')} value={form.password} onChange={set('password')} error={errors.password} />
        <Input label={tr('Повторите пароль')} type="password" icon={Lock} autoComplete="new-password" placeholder={tr('Ещё раз пароль')} value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        <Button type="submit" full size="lg" loading={loading}>{tr('Создать аккаунт')}</Button>
      </form>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [err, setErr] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const em = emailSchema.safeParse(email);
    if (!em.success) { setErr(em.error.issues[0].message); return; }
    setLoading(true); setError(null);
    try {
      const { devToken } = await api.auth.requestReset(email);
      // В локальном режиме письмо отправить нельзя — сразу открываем форму нового пароля
      if (devToken) { navigate(`/reset-password?token=${devToken}`); return; }
      setDone(true);
    } catch (e2) { setError(e2 instanceof Error ? e2.message : tr('Ошибка')); }
    finally { setLoading(false); }
  }

  return (
    <AuthLayout title={tr('Восстановление пароля')} subtitle={tr('Укажите email, и мы отправим ссылку для сброса пароля')}
      footer={<Link to="/login" className="font-medium text-brand-text hover:underline">{tr('Вернуться ко входу')}</Link>}>
      <FormError text={error} />
      {done ? (
        <div className="rounded-lg bg-success-subtle p-5 text-sm text-success">{tr('Если аккаунт с адресом {email} существует, письмо со ссылкой уже отправлено. Проверьте папку «Спам», если не видите его.', { email })}</div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Input label="Email" type="email" icon={Mail} placeholder="name@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setErr(undefined); }} error={err} />
          <Button type="submit" full size="lg" loading={loading}>{tr('Отправить ссылку')}</Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const [linkInvalid, setLinkInvalid] = useState(false);
  const { loading: authLoading } = useAuth();
  useEffect(() => {
    if (authLoading) return; // ждём, пока завершится обмен кода из письма на сессию
    if (api.mode === 'local') { if (!token) { setError('Ссылка для сброса не найдена. Запросите новую.'); setLinkInvalid(true); } return; }
    // Supabase: сессия восстановления появляется только после перехода по свежей ссылке из письма
    void api.auth.hasSession().then((ok) => { if (!ok) { setError('Ссылка для смены пароля устарела или уже использована. Запросите новую.'); setLinkInvalid(true); } });
  }, [token, authLoading]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const pw = passwordSchema.safeParse(password);
    const errs = { password: pw.success ? undefined : pw.error.issues[0].message, confirm: confirm === password ? undefined : tr('Пароли не совпадают') };
    setErrors(errs);
    if (errs.password || errs.confirm) return;
    setLoading(true); setError(null);
    try { await api.auth.resetWithToken(token, password); setDone(true); }
    catch (e2) { setError(e2 instanceof Error ? e2.message : tr('Ошибка')); }
    finally { setLoading(false); }
  }

  return (
    <AuthLayout title={tr('Новый пароль')} subtitle={tr('Придумайте новый пароль для входа')}>
      <FormError text={error} />
      {done ? (
        <>
          <div className="flex items-center gap-3 rounded-lg bg-success-subtle p-5 text-sm text-success"><CheckCircle2 className="h-5 w-5" />{tr('Пароль успешно изменён')}</div>
          <Button full size="lg" className="mt-6" onClick={() => navigate('/login')}>{tr('Войти с новым паролем')}</Button>
        </>
      ) : linkInvalid ? (
        <Button full size="lg" onClick={() => navigate('/forgot-password')}>{tr('Запросить новую ссылку')}</Button>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Input label={tr('Новый пароль')} type="password" icon={Lock} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint={tr('Минимум 8 символов, буквы и цифры')} />
          <Input label={tr('Повторите пароль')} type="password" icon={Lock} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <Button type="submit" full size="lg" loading={loading}>{tr('Сохранить пароль')}</Button>
        </form>
      )}
    </AuthLayout>
  );
}

export { passwordSchema };
