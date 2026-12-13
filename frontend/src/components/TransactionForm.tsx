import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { ArrowDownLeft, ArrowUpRight, Loader2, Mic, Plus, Square } from 'lucide-react';
import { listen, stopListening, voiceSupported } from '../lib/voice';
import { parseVoice } from '../lib/voiceParse';
import type { Category, Transaction, TransactionInput, TxType } from '../models/types';
import { api } from '../repositories';
import { todayIso } from '../lib/format';
import { useToast } from '../hooks/useToast';
import { Button, Input, Modal, Select, cx } from './ui';
import { tr } from '../i18n';

// Схема проверки формы (ЛР №4–5: валидация обязательных полей)
export const transactionSchema = z.object({
  amount: z.number({ error: 'Введите сумму' }).refine((v) => Number.isFinite(v) && v > 0, 'Введите сумму больше 0').refine((v) => v <= 1_000_000_000, 'Слишком большая сумма'),
  type: z.enum(['income', 'expense']),
  categoryId: z.string().min(1, 'Выберите категорию'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Укажите дату').refine((d) => d <= todayIso(), 'Дата не может быть в будущем'),
  comment: z.string().max(200, 'Не больше 200 символов'),
});

type Errors = Partial<Record<keyof TransactionInput, string>>;

interface Props {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  initial?: Transaction | null;
  onSaved?: (t: Transaction) => void;
  onCategoryCreated?: () => void;
  autoVoice?: boolean;
}

export function TransactionForm({ open, onClose, categories, initial, onSaved, onCategoryCreated, autoVoice }: Props) {
  const toast = useToast();
  const [type, setType] = useState<TxType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(todayIso());
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  // актуальный список категорий на момент распознавания (они могут догрузиться, пока человек говорит)
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  async function startVoice() {
    setVoiceError(null); setHeard(null); setListening(true);
    try {
      const text = await listen();
      setHeard(text);
      const r = parseVoice(text, categoriesRef.current);
      setType(r.type);
      if (r.amount) setAmount(String(r.amount));
      if (r.categoryId) setCategoryId(r.categoryId);
      setComment(r.comment);
      setErrors({});
    } catch (e) {
      setVoiceError(e instanceof Error ? e.message : 'Не удалось распознать речь');
    } finally { setListening(false); }
  }

  useEffect(() => {
    if (!open) return;
    setType(initial?.type ?? 'expense');
    setAmount(initial ? String(initial.amount) : '');
    setCategoryId(initial?.categoryId ?? '');
    setDate(initial?.date ?? todayIso());
    setComment(initial?.comment ?? '');
    setErrors({});
    setNewCat(null);
    setHeard(null);
    setVoiceError(null);
    if (!open) stopListening();
  }, [open, initial]);
  useEffect(() => { if (open && autoVoice && !initial && voiceSupported()) void startVoice(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = useMemo(() => categories.filter((c) => c.type === type), [categories, type]);
  useEffect(() => { if (categoryId && categories.length && !categories.some((c) => c.id === categoryId && c.type === type)) setCategoryId(''); }, [type, categoryId, categories]);

  async function addCategory() {
    if (!newCat?.trim()) return;
    try {
      const c = await api.categories.create({ name: newCat, type, color: type === 'income' ? '#16A34A' : '#059669' });
      onCategoryCreated?.();
      setCategoryId(c.id);
      setNewCat(null);
      toast('Категория добавлена');
    } catch (e) { toast(e instanceof Error ? e.message : tr('Ошибка'), 'error'); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = transactionSchema.safeParse({ amount: amount.trim() === '' ? undefined : Number(amount.replace(',', '.')), type, categoryId, date, comment });
    if (!parsed.success) {
      const errs: Errors = {};
      for (const issue of parsed.error.issues) { const k = issue.path[0] as keyof Errors; errs[k] ??= issue.message; }
      setErrors(errs);
      return;
    }
    setSaving(true);
    try {
      const saved = initial ? await api.transactions.update(initial.id, parsed.data) : await api.transactions.create(parsed.data);
      toast(initial ? tr('Операция обновлена') : tr('Операция добавлена'));
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : tr('Не удалось сохранить'), 'error');
    } finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={initial ? tr('Редактирование операции') : tr('Новая операция')}
      footer={<>
        <Button variant="secondary" onClick={onClose} type="button">{tr('Отмена')}</Button>
        <Button type="submit" form="tx-form" loading={saving}>{initial ? tr('Сохранить изменения') : tr('Сохранить')}</Button>
      </>}>
      <form id="tx-form" onSubmit={submit} noValidate className="space-y-4">
        {!initial && voiceSupported() && (
          <div className="rounded-lg border border-brand/25 bg-brand-subtle p-3">
            <div className="flex items-center gap-3">
              <button type="button" onClick={listening ? stopListening : startVoice} aria-label={listening ? tr('Остановить запись') : tr('Сказать голосом')}
                className={cx('relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink-on-brand transition', listening ? 'bg-danger' : 'bg-brand hover:bg-brand/90')}>
                {listening && <span className="absolute inset-0 animate-ping rounded-full bg-danger/40" />}
                {listening ? <Square className="relative h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
              <div className="min-w-0 text-sm">
                <div className="font-medium text-ink">{listening ? tr('Говорите…') : tr('Сказать голосом')}</div>
                <div className="text-xs text-ink-muted">{listening ? <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />{tr('Слушаю')}</span> : tr('Например: «Потратил 450 на такси» или «Айлык 85 миң алдым»')}</div>
              </div>
            </div>
            {heard && <p className="mt-2 rounded-md bg-surface px-3 py-2 text-sm text-ink">«{heard}» <span className="block text-xs text-ink-muted">{tr('Проверьте поля и нажмите «Сохранить»')}</span></p>}
            {voiceError && <p className="mt-2 text-xs font-medium text-danger">{tr(voiceError)}</p>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 rounded-md bg-subtle p-1" role="radiogroup" aria-label={tr('Тип операции')}>
          {(['expense', 'income'] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)}
              className={cx('flex h-10 items-center justify-center gap-2 rounded-[7px] text-sm font-medium transition', type === t ? 'bg-surface shadow-sm ' + (t === 'income' ? 'text-success' : 'text-danger') : 'text-ink-muted')}>
              {t === 'income' ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
              {t === 'income' ? tr('Доход') : tr('Расход')}
            </button>
          ))}
        </div>
        <Input label={tr('Сумма')} inputMode="decimal" placeholder="0" value={amount} autoFocus
          onChange={(e) => { setAmount(e.target.value.replace(/[^\d.,]/g, '')); setErrors((x) => ({ ...x, amount: undefined })); }} error={errors.amount} />
        <div>
          <Select label={tr('Категория')} value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setErrors((x) => ({ ...x, categoryId: undefined })); }} error={errors.categoryId}>
            <option value="">{tr('Выберите категорию')}</option>
            {options.map((c) => <option key={c.id} value={c.id}>{tr(c.name)}</option>)}
          </Select>
          {newCat === null ? (
            <button type="button" onClick={() => setNewCat('')} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-text hover:underline"><Plus className="h-4 w-4" />{tr('Новая категория')}</button>
          ) : (
            <div className="mt-2 flex gap-2">
              <input className="field h-10" placeholder={tr('Название категории')} value={newCat} onChange={(e) => setNewCat(e.target.value)} autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addCategory(); } }} />
              <Button type="button" size="sm" className="h-10" onClick={addCategory}>{tr('Добавить')}</Button>
            </div>
          )}
        </div>
        <Input label={tr('Дата')} type="date" value={date} max={todayIso()} onChange={(e) => { setDate(e.target.value); setErrors((x) => ({ ...x, date: undefined })); }} error={errors.date} />
        <Input label={tr('Комментарий')} placeholder={tr('Необязательно')} value={comment} maxLength={200} onChange={(e) => setComment(e.target.value)} error={errors.comment} />
      </form>
    </Modal>
  );
}
