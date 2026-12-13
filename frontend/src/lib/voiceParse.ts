import type { Category, TxType } from '../models/types';

/**
 * Разбор голосовой фразы на русском или кыргызском:
 *   «потратил 450 на такси», «зарплата 85 тысяч», «таксиге 300 сом», «айлык 85 миң алдым».
 * Возвращает тип, сумму, категорию и комментарий. Пользователь проверяет и нажимает «Сохранить».
 */
export interface VoiceResult { type: TxType; amount: number | null; categoryId: string | null; comment: string }

const INCOME = ['зарплат', 'зп ', 'аванс', 'получил', 'получила', 'заработал', 'заработала', 'доход', 'пришл', 'поступлен', 'перевели мне', 'премия', 'стипенди',
  'айлык', 'маяна', 'киреше', 'алдым', 'түштү', 'келди', 'таптым', 'стипендия', 'сыйлык'];
const EXPENSE = ['потратил', 'потратила', 'купил', 'купила', 'заплатил', 'заплатила', 'оплатил', 'оплатила', 'расход', 'отдал',
  'коротттум', 'короттум', 'сатып алдым', 'төлөдүм', 'чыгым', 'бердим'];

// Ключевые слова для категорий по умолчанию (названия хранятся по-русски)
const KEYWORDS: Record<string, string[]> = {
  'Зарплата': ['зарплат', 'зп', 'аванс', 'премия', 'айлык', 'маяна'],
  'Подработка': ['подработ', 'фриланс', 'халтур', 'кошумча'],
  'Подарки': ['подар', 'белек', 'сыйлык'],
  'Продукты': ['продукт', 'магазин', 'супермаркет', 'хлеб', 'молок', 'мясо', 'овощ', 'фрукт', 'еда', 'азык', 'дүкөн', 'нан', 'сүт', 'базар', 'globus', 'глобус', 'народн', 'фрунзе'],
  'Транспорт': ['такси', 'автобус', 'маршрутк', 'бензин', 'проезд', 'метро', 'транспорт', 'яндекс', 'yandex', 'жол кире', 'унаа', 'бензин'],
  'Жильё и связь': ['квартир', 'аренд', 'коммунал', 'свет', 'электрич', 'газ', 'интернет', 'телефон', 'связь', 'мобильн', 'батир', 'ижара', 'байланыш', 'жарык', 'үй'],
  'Кафе и рестораны': ['кафе', 'ресторан', 'кофе', 'обед', 'ужин', 'завтрак', 'пицц', 'шаурм', 'фастфуд', 'ашкана', 'кофе', 'чайхана', 'тамактан'],
  'Здоровье': ['аптек', 'лекарств', 'врач', 'больниц', 'клиник', 'стоматолог', 'дарыкана', 'дары', 'доктур', 'оорукана', 'тиш'],
  'Развлечения': ['кино', 'игр', 'концерт', 'развлеч', 'театр', 'боулинг', 'оюн', 'көңүл', 'концерт'],
};

const WORD_NUM: Record<string, number> = {
  'один': 1, 'одна': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10,
  'двадцать': 20, 'тридцать': 30, 'сорок': 40, 'пятьдесят': 50, 'сто': 100, 'двести': 200, 'триста': 300, 'пятьсот': 500,
  'бир': 1, 'эки': 2, 'үч': 3, 'төрт': 4, 'беш': 5, 'алты': 6, 'жети': 7, 'сегиз': 8, 'тогуз': 9, 'он': 10, 'жыйырма': 20, 'отуз': 30, 'кырк': 40, 'элүү': 50, 'жүз': 100,
};
const THOUSAND = /^(тысяч[а-яё]*|тыс\.?|миң[а-яөүң]*)$/;
const MILLION = /^(миллион[а-яё]*|млн\.?)$/;

export function parseAmount(text: string): number | null {
  // «1 500», «1500,50», «1,5 тысячи», «85 тысяч», «пять тысяч», «беш миң»
  const norm = text.toLowerCase().replace(/(\d)[\s ](?=\d{3}\b)/g, '$1');
  const tokens = norm.split(/\s+/);
  const scale = (n: number, i: number) => {
    const next = (tokens[i + 1] ?? '').replace(/[^a-zа-яёөүң.]/g, '');
    if (THOUSAND.test(next)) return n * 1000;
    if (MILLION.test(next)) return n * 1_000_000;
    return n;
  };
  // 1) сначала цифры («450», «1,5 тысячи», «5к»)
  for (let i = 0; i < tokens.length; i++) {
    const m = tokens[i].replace(/[^\d.,кk]/g, '').match(/^(\d+(?:[.,]\d+)?)([кk])?$/);
    if (!m) continue;
    let n = parseFloat(m[1].replace(',', '.'));
    n = m[2] ? n * 1000 : scale(n, i);
    if (n > 0) return Math.round(n * 100) / 100;
  }
  // 2) затем слова («пять тысяч», «беш миң»), только если рядом нет цифр
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i].replace(/[^a-zа-яёөүң]/g, '');
    if (WORD_NUM[tok] !== undefined && tok !== 'он') { const n = scale(WORD_NUM[tok], i); if (n > 0) return n; }
    if (THOUSAND.test(tok) && i === 0) return 1000;
  }
  return null;
}

export function parseVoice(text: string, categories: Category[]): VoiceResult {
  const low = ` ${text.toLowerCase()} `;
  const has = (list: string[]) => list.some((w) => low.includes(w));
  let type: TxType = has(INCOME) && !has(EXPENSE) ? 'income' : 'expense';

  let categoryId: string | null = null;
  // 1) своё название категории прямо в фразе
  const direct = categories.find((c) => c.name.length > 2 && low.includes(c.name.toLowerCase()));
  if (direct) { categoryId = direct.id; type = direct.type; }
  // 2) ключевые слова
  if (!categoryId) {
    for (const [name, words] of Object.entries(KEYWORDS)) {
      const cat = categories.find((c) => c.name === name);
      if (cat && words.some((w) => low.includes(w))) { categoryId = cat.id; type = cat.type; break; }
    }
  }
  if (!categoryId) {
    const fallback = categories.find((c) => c.type === type && (c.name === 'Другое'));
    categoryId = fallback?.id ?? null;
  }
  const comment = text.trim().replace(/^./, (c) => c.toUpperCase()).slice(0, 200);
  return { type, amount: parseAmount(text), categoryId, comment };
}
