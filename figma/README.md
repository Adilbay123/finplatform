# Figma ↔ код

Файл: [ФинПлатформа — Design System & UI](https://www.figma.com/design/21lh0e5uadpl1252cCYKH2)

Тариф Figma Starter ограничивает файл тремя страницами и одним режимом переменных, поэтому:
- страницы: `01 · Cover & Design System`, `02 · Components`, `03 · Screens & Prototype`;
- светлая и тёмная темы — две коллекции (`Theme · Light`, `Theme · Dark`) с одинаковыми именами токенов.

## Токены

| Figma | CSS-переменная | Tailwind |
| --- | --- | --- |
| `bg/app` | `--color-bg-app` | `bg-app` |
| `bg/surface` | `--color-bg-surface` | `bg-surface` |
| `bg/subtle` | `--color-bg-subtle` | `bg-subtle` |
| `bg/brand` | `--color-bg-brand` | `bg-brand` |
| `text/primary` | `--color-text-primary` | `text-ink` |
| `text/secondary` | `--color-text-secondary` | `text-ink-muted` |
| `status/success`, `status/danger`, `status/warning` | `--color-status-*` | `text-success`, `text-danger`, `text-warning` |
| `border/default`, `border/focus` | `--color-border-*` | `border-line`, `border-line-focus` |
| `chart/1…4` | `--color-chart-1…4` | `chart-1…4` |
| `radius/sm, md, lg, xl` | — | `rounded-sm, md, lg, xl` (6, 10, 14, 20 px) |
| Текстовые стили Inter | — | шрифт Inter, размеры как в Figma |

Тема зелёно-белая: в Figma добавлены примитивы `emerald/*`, `mint/*`, `pine/*`, на них ссылаются `bg/brand`, `bg/app`, `border/*`, `chart/1` в обеих темах.

Значения — в `frontend/src/styles/tokens.css`. При изменении цвета в Figma меняется одна строка в этом файле.

## Состояние макетов

| Раздел | Статус |
| --- | --- |
| Обложка, дизайн-система (цвета, типографика, отступы, радиусы, сетка) | готово |
| Компоненты | в работе |
| Экраны Desktop / Tablet / Mobile / Admin и прототип | в работе |
