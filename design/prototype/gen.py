import json, os, datetime
ICONS = json.load(open('/tmp/icons.json'))
ICONS.update(Chevron=ICONS['ChevronRight'], Up=ICONS['ArrowUpRight'], Down=ICONS['ArrowDownLeft'], Cart=ICONS['ShoppingCart'], Calendar=ICONS['CalendarDays'])
OUT = '/home/claude/tyiyn-design/project'
C = dict(app='#F4F9F6', surface='#FFFFFF', subtle='#EFF6F2', brand='#059669', brandS='#ECFDF5', succS='#ECFDF3', dangS='#FEF2F2',
         ink='#0F172A', muted='#64748B', brandText='#047857', succ='#16A34A', dang='#DC2626', border='#DFEAE4',
         c1='#10B981', c2='#0EA5A4', c3='#7C5CFC', c4='#D97706')

def ic(name, size=20, color=C['ink'], sw=2):
    body = ICONS[name].replace('currentColor', color)
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink: 0">{body}</svg>')

LOGO = ('<svg width="{s}" height="{s}" viewBox="0 0 64 64" role="img" aria-label="Тыйын" style="flex-shrink: 0"><rect width="64" height="64" rx="16" fill="#059669"></rect>'
        '<rect x="17" y="11" width="30" height="14" rx="3.5" fill="#A7F3D0" transform="rotate(-8 32 18)"></rect><rect x="9" y="20" width="46" height="33" rx="8" fill="#FFFFFF"></rect>'
        '<path d="M41 29h14v15H41a7.5 7.5 0 0 1 0-15z" fill="#D1FAE5"></path><circle cx="42.5" cy="36.5" r="2.6" fill="#059669"></circle>'
        '<path d="M29.4 29.2A7.2 7.2 0 1 0 29.4 39.8" fill="none" stroke="#059669" stroke-width="3.6" stroke-linecap="round"></path>'
        '<path d="M16.5 46h13" stroke="#059669" stroke-width="3.4" stroke-linecap="round"></path></svg>')
def logo(s=40): return LOGO.format(s=s)

def page(title, body, js='return {};', props=None, w=390, h=844, extra_style=''):
    p = {"$preview": {"width": w, "height": h}}
    if props: p.update(props)
    return f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<style>
body{{margin:0;font-family:Inter,system-ui,sans-serif;color:{C['ink']}}}
a{{color:{C['brandText']};text-decoration:none}}a:hover{{color:#065F46}}
button{{font-family:inherit;cursor:pointer}}
{extra_style}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{json.dumps(p, ensure_ascii=False)}'>
class Component extends DCLogic {{
  renderVals() {{
    {js}
  }}
}}
</script>
</body>
</html>
'''

PHONE = f'width: 390px; height: 844px; box-sizing: border-box; position: relative; overflow: hidden; background: {C["app"]}; display: flex; flex-direction: column'
SCROLL = 'flex: 1; overflow-y: auto; box-sizing: border-box; padding: 4px 16px 112px; display: flex; flex-direction: column; gap: 16px'
CARD = f'background: {C["surface"]}; border: 1px solid {C["border"]}; border-radius: 16px; box-shadow: 0 1px 2px rgba(15,23,42,0.05)'
BTN = f'display: flex; align-items: center; justify-content: center; gap: 8px; height: 48px; border-radius: 12px; background: {C["brand"]}; color: #FFFFFF; font-size: 15px; font-weight: 600; text-decoration: none'

def topbar(): return '<dc-import name="TopBar" hint-size="390px,60px"></dc-import>'
def tabbar(active, ky=False): return f'<div style="position: absolute; left: 0; bottom: 0; width: 390px"><dc-import name="TabBar" active="{active}" lang="{"ky" if ky else "ru"}" hint-size="390px,84px"></dc-import></div>'

def tx_row(icon_name, title, meta, amount, income):
    bg, fg = (C['succS'], C['succ']) if income else (C['dangS'], C['dang'])
    return (f'<div style="display: flex; align-items: center; gap: 12px; padding: 12px 16px">'
            f'<div style="width: 40px; height: 40px; border-radius: 999px; background: {bg}; display: flex; align-items: center; justify-content: center">{ic(icon_name,20,fg)}</div>'
            f'<div style="flex: 1; min-width: 0"><div style="font-size: 15px; font-weight: 600">{title}</div><div style="font-size: 13px; color: {C["muted"]}; margin-top: 2px">{meta}</div></div>'
            f'<div style="font-size: 15px; font-weight: 600; color: {fg}; white-space: nowrap">{amount}</div></div>')

def bars(data, h=150):
    mx = max(max(a,b) for _,a,b in data)
    cols = ''
    for m,a,b in data:
        cols += (f'<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px">'
                 f'<div style="height: {h}px; display: flex; align-items: flex-end; gap: 4px">'
                 f'<div style="width: 14px; height: {round(h*a/mx)}px; background: {C["brand"]}; border-radius: 4px 4px 0 0"></div>'
                 f'<div style="width: 14px; height: {round(h*b/mx)}px; background: {C["dang"]}; opacity: 0.85; border-radius: 4px 4px 0 0"></div></div>'
                 f'<div style="font-size: 12px; color: {C["muted"]}">{m}</div></div>')
    legend = (f'<div style="display: flex; gap: 16px; font-size: 13px; color: {C["muted"]}">'
              f'<span style="display: flex; align-items: center; gap: 6px"><span style="width: 10px; height: 10px; border-radius: 3px; background: {C["brand"]}"></span>Доходы</span>'
              f'<span style="display: flex; align-items: center; gap: 6px"><span style="width: 10px; height: 10px; border-radius: 3px; background: {C["dang"]}"></span>Расходы</span></div>')
    return f'<div style="display: flex; align-items: flex-end">{cols}</div>{legend}'
MONTHS = [('Июл',62,40),('Авг',70,52),('Сен',66,38),('Окт',80,47),('Ноя',78,38),('Дек',85,36)]

files = {}

# ---------- components
files['TopBar.dc.html'] = page('Верхняя панель', f'''<div style="width: 390px; height: 60px; box-sizing: border-box; padding: 10px 16px; display: flex; align-items: center; gap: 8px; background: {C['app']}">
<a href="Home.dc.html" style="display: flex; align-items: center; gap: 10px; color: {C['ink']}">{logo(36)}<span style="font-size: 18px; font-weight: 700; color: {C['ink']}">Тыйын</span></a>
<div style="flex: 1"></div>
<a href="Add.dc.html" aria-label="Добавить голосом" style="width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center">{ic('Mic',20,C['muted'])}</a>
<a href="Operations.dc.html" aria-label="Уведомления" style="width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center">{ic('Bell',20,C['muted'])}</a>
<a href="Profile.dc.html" aria-label="Профиль" style="width: 36px; height: 36px; border-radius: 999px; background: {C['brandS']}; color: {C['brandText']}; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 15px">А</a>
</div>''', props=None, w=390, h=60).replace('"$preview": {"width": 390, "height": 60}', '"$preview": {"width": 390, "height": 60}')

tabs_js = r'''const ky = this.props.lang === 'ky';
    const a = this.props.active ?? 'home';
    const mk = (id, ru, kyl, href) => ({ href, label: ky ? kyl : ru, on: a === id, color: a === id ? '#047857' : '#64748B', weight: a === id ? '600' : '500' });
    const home = mk('home', 'Главная', 'Башкы', ky ? 'HomeKY.dc.html' : 'Home.dc.html');
    return { t1: home, t2: mk('ops','Операции','Операциялар','Operations.dc.html'), t3: mk('stats','Статистика','Статистика','Stats.dc.html'), t4: mk('profile','Профиль','Профиль','Profile.dc.html') };'''
def tab(key, icon_name):
    return (f'<a href="{{{{{key}.href}}}}" style="width: 72px; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 12px; color: {{{{{key}.color}}}}; font-weight: {{{{{key}.weight}}}}">'
            f'<sc-if value="{{{{{key}.on}}}}" hint-placeholder-val="{{{{ false }}}}">{ic(icon_name,22,C["brandText"])}</sc-if>'
            f'<sc-if value="{{{{{key}.off}}}}" hint-placeholder-val="{{{{ true }}}}">{ic(icon_name,22,C["muted"])}</sc-if>'
            f'<span>{{{{{key}.label}}}}</span></a>')
tabs_js = tabs_js.replace("weight: a === id ? '600' : '500' })", "weight: a === id ? '600' : '500', off: a !== id })")
files['TabBar.dc.html'] = page('Нижняя навигация', f'''<nav aria-label="Основная навигация" style="width: 390px; box-sizing: border-box; padding: 6px 8px 18px; display: flex; align-items: center; justify-content: space-between; background: {C['surface']}; border-top: 1px solid {C['border']}">
{tab('t1','LayoutDashboard')}
{tab('t2','ReceiptText')}
<a href="Add.dc.html" aria-label="Добавить операцию" style="width: 56px; height: 56px; margin-top: -24px; border-radius: 999px; background: {C['brand']}; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 20px rgba(5,150,105,0.35); border: 4px solid {C['surface']}">{ic('Plus',26,'#FFFFFF')}</a>
{tab('t3','BarChart3')}
{tab('t4','User')}
</nav>''', js=tabs_js, props={"active": {"editor": "enum", "options": ["home","ops","stats","profile"], "default": "home"}, "lang": {"editor": "enum", "options": ["ru","ky"], "default": "ru"}}, w=390, h=84)

# ---------- Login (Main)
def field(label, icon_name, placeholder, typ='text', fid='f'):
    return (f'<label for="{fid}" style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600">{label}'
            f'<span style="display: flex; align-items: center; gap: 10px; height: 48px; box-sizing: border-box; padding: 0 14px; background: {C["surface"]}; border: 1px solid {C["border"]}; border-radius: 12px">'
            f'{ic(icon_name,18,C["muted"])}<input id="{fid}" type="{typ}" placeholder="{placeholder}" style="flex: 1; min-width: 0; border: 0; outline: none; font: inherit; font-weight: 400; font-size: 15px; color: {C["ink"]}; background: transparent"></span></label>')

lang_js = r'''const ky = this.state.ky === true;
    const L = ky ? { title: 'Кирүү', sub: 'Каржыңыз менен иштөө үчүн кириңиз', pass: 'Сырсөз', passPh: 'Сырсөзүңүз', forgot: 'Сырсөздү унуттуңузбу?', go: 'Кирүү', noacc: 'Аккаунтуңуз жокпу?', reg: 'Катталуу' }
                 : { title: 'Вход', sub: 'Войдите, чтобы продолжить работу с финансами', pass: 'Пароль', passPh: 'Ваш пароль', forgot: 'Забыли пароль?', go: 'Войти', noacc: 'Нет аккаунта?', reg: 'Зарегистрироваться' };
    const on = 'padding: 7px 14px; border: 0; border-radius: 8px; font-size: 13px; font-weight: 600; background: #FFFFFF; color: #0F172A; box-shadow: 0 1px 2px rgba(15,23,42,0.08)';
    const off = 'padding: 7px 14px; border: 0; border-radius: 8px; font-size: 13px; font-weight: 600; background: transparent; color: #64748B';
    return { L, home: ky ? 'HomeKY.dc.html' : 'Home.dc.html', ruStyle: ky ? off : on, kyStyle: ky ? on : off, setRu: () => this.setState({ ky: false }), setKy: () => this.setState({ ky: true }) };'''
langsw = f'''<div style="display: flex; gap: 2px; padding: 3px; background: {C['subtle']}; border-radius: 11px">
<button onClick="{{{{setRu}}}}" style="{{{{ruStyle}}}}">Русский</button>
<button onClick="{{{{setKy}}}}" style="{{{{kyStyle}}}}">Кыргызча</button>
</div>'''
files['Main.dc.html'] = page('Тыйын — вход', f'''<div style="{PHONE}">
<div style="flex: 1; box-sizing: border-box; padding: 24px; display: flex; flex-direction: column; gap: 20px">
<div style="display: flex; justify-content: flex-end">{langsw}</div>
<div style="display: flex; align-items: center; gap: 12px; margin-top: 24px">{logo(48)}<span style="font-size: 24px; font-weight: 700">Тыйын</span></div>
<div><h1 style="margin: 0; font-size: 32px; font-weight: 700; letter-spacing: -0.5px">{{{{L.title}}}}</h1><p style="margin: 8px 0 0; font-size: 15px; color: {C['muted']}">{{{{L.sub}}}}</p></div>
{field('Email','Mail','name@example.com','email','email')}
<label for="pw" style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600">{{{{L.pass}}}}<span style="display: flex; align-items: center; gap: 10px; height: 48px; box-sizing: border-box; padding: 0 14px; background: {C['surface']}; border: 1px solid {C['border']}; border-radius: 12px">{ic('Lock',18,C['muted'])}<input id="pw" type="password" placeholder="{{{{L.passPh}}}}" style="flex: 1; min-width: 0; border: 0; outline: none; font: inherit; font-weight: 400; font-size: 15px; background: transparent"></span></label>
<div style="display: flex; justify-content: flex-end; margin-top: -8px"><a href="Register.dc.html" style="font-size: 14px; font-weight: 600">{{{{L.forgot}}}}</a></div>
<a href="{{{{home}}}}" style="{BTN}">{{{{L.go}}}}</a>
<div style="display: flex; justify-content: center; gap: 6px; font-size: 14px; color: {C['muted']}">{{{{L.noacc}}}}<a href="Register.dc.html" style="font-weight: 600">{{{{L.reg}}}}</a></div>
<div style="flex: 1"></div>
<a href="Lock.dc.html" style="display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 600">{ic('Fingerprint',18,C['brandText'])}Войти по отпечатку</a>
</div>
</div>''', js=lang_js)

# ---------- Register (with confirm state)
reg_js = r'''const sent = this.state.sent === true;
    const left = this.state.left ?? 0;
    return { form: !sent, sent, send: () => this.setState({ sent: true, left: 60 }),
      resendLabel: left > 0 ? 'Отправить повторно через ' + left + ' с' : 'Отправить письмо ещё раз',
      resend: () => this.setState({ left: 60, again: true }), again: this.state.again === true };'''
files['Register.dc.html'] = page('Тыйын — регистрация', f'''<div style="{PHONE}">
<div style="flex: 1; box-sizing: border-box; padding: 24px; display: flex; flex-direction: column; gap: 18px">
<a href="Main.dc.html" style="display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: {C['muted']}"><span style="display: inline-flex; transform: rotate(180deg)">{ic('Chevron',18,C['muted'])}</span>Ко входу</a>
<div style="display: flex; align-items: center; gap: 12px">{logo(44)}<span style="font-size: 22px; font-weight: 700">Тыйын</span></div>
<sc-if value="{{{{form}}}}" hint-placeholder-val="{{{{ true }}}}">
<div style="display: flex; flex-direction: column; gap: 18px">
<div><h1 style="margin: 0; font-size: 30px; font-weight: 700">Регистрация</h1><p style="margin: 8px 0 0; font-size: 15px; color: {C['muted']}">Создайте аккаунт — данные будут доступны на телефоне и компьютере</p></div>
{field('Имя','User','Как к вам обращаться','text','name')}
{field('Email','Mail','name@example.com','email','remail')}
{field('Пароль','Lock','Минимум 8 символов, буквы и цифры','password','rpw')}
<button onClick="{{{{send}}}}" style="{BTN}; border: 0; width: 100%">Создать аккаунт</button>
</div>
</sc-if>
<sc-if value="{{{{sent}}}}" hint-placeholder-val="{{{{ false }}}}">
<div style="{CARD}; padding: 24px; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center">
<div style="width: 64px; height: 64px; border-radius: 999px; background: {C['brandS']}; display: flex; align-items: center; justify-content: center">{ic('Mail',30,C['brandText'])}</div>
<h2 style="margin: 0; font-size: 22px; font-weight: 700">Подтвердите email</h2>
<p style="margin: 0; font-size: 15px; color: {C['muted']}; line-height: 1.5">Мы отправили письмо со ссылкой на name@example.com. Перейдите по ней, чтобы войти.</p>
<sc-if value="{{{{again}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="font-size: 14px; color: {C['succ']}; font-weight: 600">Письмо отправлено повторно</div></sc-if>
<button onClick="{{{{resend}}}}" style="height: 44px; width: 100%; border-radius: 12px; border: 1px solid {C['border']}; background: {C['surface']}; font-size: 15px; font-weight: 600; color: {C['ink']}">{{{{resendLabel}}}}</button>
<a href="Main.dc.html" style="font-size: 14px; font-weight: 600">Я подтвердил — войти</a>
</div>
</sc-if>
</div>
</div>''', js=reg_js)

# ---------- Lock
files['Lock.dc.html'] = page('Тыйын — блокировка', f'''<div style="{PHONE}; align-items: center; justify-content: center; padding: 32px; gap: 24px; text-align: center">
{logo(72)}
<div><h1 style="margin: 0; font-size: 26px; font-weight: 700">Тыйын заблокирован</h1><p style="margin: 10px auto 0; max-width: 300px; font-size: 15px; color: {C['muted']}; line-height: 1.5">Подтвердите вход отпечатком пальца, лицом или PIN-кодом телефона</p></div>
<a href="Home.dc.html" aria-label="Разблокировать отпечатком" style="width: 112px; height: 112px; border-radius: 999px; background: {C['brandS']}; display: flex; align-items: center; justify-content: center">{ic('Fingerprint',56,C['brandText'],1.6)}</a>
<a href="Home.dc.html" style="{BTN}; width: 100%">Разблокировать</a>
<a href="Main.dc.html" style="font-size: 15px; font-weight: 600">Выйти из аккаунта</a>
</div>''')

# ---------- Home (RU + KY)
def home(ky):
    t = (lambda ru, k: k if ky else ru)
    rows = [('Cart',t('Продукты','Азык-түлүк'),t('Сегодня · Наличные','Бүгүн · Накталай'),'− 1 250 сом',False),
            ('Briefcase',t('Зарплата','Айлык'),t('1 дек · Карта','1-дек · Карта'),'+ 45 000 сом',True),
            ('Bus','Транспорт',t('30 ноя · Карта','30-ноя · Карта'),'− 300 сом',False)]
    rows_html = f'<div style="height: 1px; background: {C["border"]}; margin: 0 16px"></div>'.join(tx_row(*r) for r in rows)
    def kpi(label, value, hint, icon_name, hintc):
        return (f'<div style="{CARD}; flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 8px">'
                f'<div style="display: flex; align-items: center; gap: 8px"><div style="width: 32px; height: 32px; border-radius: 8px; background: {C["brandS"]}; display: flex; align-items: center; justify-content: center">{ic(icon_name,18,C["brandText"])}</div><span style="font-size: 13px; color: {C["muted"]}">{label}</span></div>'
                f'<div style="font-size: 24px; font-weight: 700">{value}</div><div style="font-size: 12px; color: {hintc}">{hint}</div></div>')
    sw = (f'<a href="{"Home.dc.html" if ky else "HomeKY.dc.html"}" style="padding: 6px 12px; border-radius: 999px; background: {C["surface"]}; border: 1px solid {C["border"]}; font-size: 13px; font-weight: 600; color: {C["ink"]}">'
          f'{"RU" if ky else "KG"}</a>')
    return page(t('Тыйын — главная','Тыйын — башкы бет'), f'''<div style="{PHONE}">
{topbar()}
<div style="{SCROLL}">
<div style="display: flex; align-items: flex-end; justify-content: space-between"><div><h1 style="margin: 0; font-size: 22px; font-weight: 700">{t('Добрый вечер, Адилбай','Кутман кеч, Адилбай')}</h1><div style="font-size: 14px; color: {C['muted']}; margin-top: 4px">Декабрь 2026</div></div>{sw}</div>
<div style="background: {C['brand']}; border-radius: 20px; padding: 20px; color: #FFFFFF; box-shadow: 0 12px 28px rgba(5,150,105,0.28)">
<div style="font-size: 14px; opacity: 0.85">Баланс</div>
<div style="font-size: 34px; font-weight: 700; letter-spacing: -0.5px; margin-top: 4px">48 250 сом</div>
<div style="font-size: 12px; opacity: 0.8; margin-top: 4px">{t('Все счета · обновлено сейчас','Бардык эсептер · азыр жаңыланды')}</div>
</div>
<div style="display: flex; gap: 12px">{kpi(t('Доходы','Кирешелер'),'85 000',t('+8% к ноябрю','+8% ноябрга карата'),'Up',C['succ'])}{kpi(t('Расходы','Чыгашалар'),'36 750',t('−4% к ноябрю','−4% ноябрга карата'),'Down',C['succ'])}</div>
<div style="{CARD}; padding: 16px; display: flex; flex-direction: column; gap: 12px"><div style="font-size: 15px; font-weight: 600">{t('Доходы и расходы за 6 месяцев','6 айдагы кирешелер жана чыгашалар')}</div>{bars(MONTHS,120).replace('Доходы</span>', t('Доходы','Кирешелер')+'</span>').replace('Расходы</span>', t('Расходы','Чыгашалар')+'</span>')}</div>
<div style="display: flex; align-items: center; justify-content: space-between"><h2 style="margin: 0; font-size: 18px; font-weight: 700">{t('Последние операции','Акыркы операциялар')}</h2><a href="Operations.dc.html" style="font-size: 14px; font-weight: 600">{t('Все операции','Баары')}</a></div>
<div style="{CARD}; overflow: hidden">{rows_html}</div>
</div>
{tabbar('home', ky)}
</div>''')
files['Home.dc.html'] = home(False)
files['HomeKY.dc.html'] = home(True)

# ---------- Operations (filter state)
ops_js = r'''const f = this.state.f ?? 'all';
    const all = [
      { g: 'Сегодня', t: 'Продукты', m: 'Наличные · «Народный»', a: '− 1 250 сом', inc: false, ic: 'cart' },
      { g: 'Сегодня', t: 'Кафе и рестораны', m: 'Карта', a: '− 680 сом', inc: false, ic: 'coffee' },
      { g: 'Вчера', t: 'Транспорт', m: 'Карта · такси', a: '− 300 сом', inc: false, ic: 'bus' },
      { g: 'Вчера', t: 'Подработка', m: 'Карта', a: '+ 7 500 сом', inc: true, ic: 'work' },
      { g: '1 декабря', t: 'Зарплата', m: 'Карта', a: '+ 45 000 сом', inc: true, ic: 'work' },
      { g: '1 декабря', t: 'Жильё и связь', m: 'Карта · интернет', a: '− 950 сом', inc: false, ic: 'home' } ];
    const list = all.filter(x => f === 'all' || (f === 'inc' ? x.inc : !x.inc)).map((x, i, arr) => ({ ...x, head: i === 0 || arr[i-1].g !== x.g, exp: !x.inc,
      cart: x.ic === 'cart', coffee: x.ic === 'coffee', bus: x.ic === 'bus', work: x.ic === 'work', home: x.ic === 'home' }));
    const chip = (id, label) => ({ label, pick: () => this.setState({ f: id }),
      style: f === id ? 'padding: 8px 16px; border-radius: 999px; border: 1px solid #059669; background: #059669; color: #FFFFFF; font-size: 14px; font-weight: 600'
                      : 'padding: 8px 16px; border-radius: 999px; border: 1px solid #DFEAE4; background: #FFFFFF; color: #0F172A; font-size: 14px; font-weight: 600' });
    const inc = all.filter(x => x.inc).length, exp = all.length - inc;
    return { list, chips: [chip('all','Все'), chip('inc','Доходы'), chip('exp','Расходы')], count: 'Найдено: ' + list.length };'''
def opsicon(key, name):
    return f'<sc-if value="{{{{x.{key}}}}}" hint-placeholder-val="{{{{ false }}}}">{{ICON_{name}}}</sc-if>'
row_tpl = (f'<sc-for list="{{{{list}}}}" as="x" hint-placeholder-count="6">'
  f'<sc-if value="{{{{x.head}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="font-size: 13px; font-weight: 600; color: {C["muted"]}; margin: 8px 0 6px">{{{{x.g}}}}</div></sc-if>'
  f'<div style="{CARD}; display: flex; align-items: center; gap: 12px; padding: 12px 16px; margin-bottom: 8px">'
  f'<sc-if value="{{{{x.inc}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="width: 40px; height: 40px; border-radius: 999px; background: {C["succS"]}; display: flex; align-items: center; justify-content: center">{ic("Briefcase",20,C["succ"])}</div></sc-if>'
  f'<sc-if value="{{{{x.exp}}}}" hint-placeholder-val="{{{{ true }}}}"><div style="width: 40px; height: 40px; border-radius: 999px; background: {C["dangS"]}; display: flex; align-items: center; justify-content: center">'
  f'<sc-if value="{{{{x.cart}}}}" hint-placeholder-val="{{{{ true }}}}">{ic("Cart",20,C["dang"])}</sc-if><sc-if value="{{{{x.coffee}}}}" hint-placeholder-val="{{{{ false }}}}">{ic("Coffee",20,C["dang"])}</sc-if>'
  f'<sc-if value="{{{{x.bus}}}}" hint-placeholder-val="{{{{ false }}}}">{ic("Bus",20,C["dang"])}</sc-if><sc-if value="{{{{x.home}}}}" hint-placeholder-val="{{{{ false }}}}">{ic("Home",20,C["dang"])}</sc-if></div></sc-if>'
  f'<div style="flex: 1; min-width: 0"><div style="font-size: 15px; font-weight: 600">{{{{x.t}}}}</div><div style="font-size: 13px; color: {C["muted"]}; margin-top: 2px">{{{{x.m}}}}</div></div>'
  f'<sc-if value="{{{{x.inc}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="font-size: 15px; font-weight: 600; color: {C["succ"]}; white-space: nowrap">{{{{x.a}}}}</div></sc-if>'
  f'<sc-if value="{{{{x.exp}}}}" hint-placeholder-val="{{{{ true }}}}"><div style="font-size: 15px; font-weight: 600; color: {C["dang"]}; white-space: nowrap">{{{{x.a}}}}</div></sc-if>'
  f'</div></sc-for>')
files['Operations.dc.html'] = page('Тыйын — операции', f'''<div style="{PHONE}">
{topbar()}
<div style="{SCROLL}; gap: 14px">
<div><h1 style="margin: 0; font-size: 26px; font-weight: 700">Операции</h1><p style="margin: 6px 0 0; font-size: 14px; color: {C['muted']}">История доходов и расходов: поиск, фильтры и сортировка</p></div>
<label for="q" style="display: flex; align-items: center; gap: 10px; height: 46px; box-sizing: border-box; padding: 0 14px; background: {C['surface']}; border: 1px solid {C['border']}; border-radius: 12px">{ic('Search',18,C['muted'])}<input id="q" placeholder="Поиск по комментарию или категории" aria-label="Поиск" style="flex: 1; min-width: 0; border: 0; outline: none; font: inherit; font-size: 15px; background: transparent"></label>
<div style="display: flex; align-items: center; gap: 8px"><sc-for list="{{{{chips}}}}" as="c" hint-placeholder-count="3"><button onClick="{{{{c.pick}}}}" style="{{{{c.style}}}}">{{{{c.label}}}}</button></sc-for><span style="margin-left: auto; font-size: 13px; color: {C['muted']}">{{{{count}}}}</span></div>
<div>{row_tpl}</div>
</div>
{tabbar('ops')}
</div>''', js=ops_js)

# ---------- Add (voice + type state)
add_js = r'''const inc = this.state.inc === true;
    const st = this.state.voice ?? 'idle';
    const seg = (on, color) => on ? 'flex: 1; height: 40px; border: 0; border-radius: 9px; background: #FFFFFF; font-size: 15px; font-weight: 600; color: ' + color + '; box-shadow: 0 1px 2px rgba(15,23,42,0.08)' : 'flex: 1; height: 40px; border: 0; border-radius: 9px; background: transparent; font-size: 15px; font-weight: 600; color: #64748B';
    const done = st === 'done';
    return { expStyle: seg(!inc, '#DC2626'), incStyle: seg(inc, '#16A34A'), setExp: () => this.setState({ inc: false }), setInc: () => this.setState({ inc: true }),
      idle: st === 'idle', listening: st === 'listening', done,
      talk: () => this.setState({ voice: st === 'listening' ? 'done' : 'listening', inc: false }),
      reset: () => this.setState({ voice: 'idle' }),
      amount: done ? '1 250' : '', cat: done ? 'Продукты' : (inc ? 'Зарплата' : ''), note: done ? 'Наличные' : '' };'''
def addfield(label, icon_name, hole, ph, fid):
    return (f'<label for="{fid}" style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600">{label}'
            f'<span style="display: flex; align-items: center; gap: 10px; height: 46px; box-sizing: border-box; padding: 0 12px; background: {C["surface"]}; border: 1px solid {C["border"]}; border-radius: 12px">'
            f'{ic(icon_name,18,C["muted"])}<input id="{fid}" value="{hole}" placeholder="{ph}" style="flex: 1; min-width: 0; border: 0; outline: none; font: inherit; font-weight: 500; font-size: 15px; background: transparent"></span></label>')
files['Add.dc.html'] = page('Тыйын — новая операция', f'''<div style="{PHONE}">
{topbar()}
<div style="flex: 1; padding: 4px 16px"><div style="background: {C['brand']}; border-radius: 20px; padding: 20px; color: #FFFFFF"><div style="font-size: 14px; opacity: 0.85">Баланс</div><div style="font-size: 34px; font-weight: 700; margin-top: 4px">48 250 сом</div></div></div>
<div aria-hidden="true" style="position: absolute; inset: 0; background: rgba(5,25,17,0.5)"></div>
<div style="position: relative; background: {C['surface']}; border-radius: 24px 24px 0 0; padding: 12px 20px 28px; display: flex; flex-direction: column; gap: 16px">
<div style="width: 40px; height: 4px; border-radius: 2px; background: {C['border']}; align-self: center"></div>
<div style="display: flex; align-items: center; justify-content: space-between"><h1 style="margin: 0; font-size: 22px; font-weight: 700">Новая операция</h1><a href="Home.dc.html" aria-label="Закрыть" style="width: 40px; height: 40px; display: flex; align-items: center; justify-content: center">{ic('X',22,C['muted'])}</a></div>
<div style="display: flex; gap: 4px; padding: 4px; background: {C['subtle']}; border-radius: 12px"><button onClick="{{{{setExp}}}}" style="{{{{expStyle}}}}">Расход</button><button onClick="{{{{setInc}}}}" style="{{{{incStyle}}}}">Доход</button></div>
<div style="background: {C['brandS']}; border-radius: 16px; padding: 14px; display: flex; align-items: center; gap: 12px">
<button onClick="{{{{talk}}}}" aria-label="Голосовой ввод" style="width: 56px; height: 56px; flex-shrink: 0; border-radius: 999px; border: 0; background: {C['brand']}; display: flex; align-items: center; justify-content: center; box-shadow: 0 6px 16px rgba(5,150,105,0.35)">{ic('Mic',26,'#FFFFFF')}</button>
<div style="flex: 1; min-width: 0; font-size: 14px; line-height: 1.45">
<sc-if value="{{{{idle}}}}" hint-placeholder-val="{{{{ true }}}}"><div style="font-weight: 600; color: {C['brandText']}">Скажите операцию голосом</div><div style="color: {C['muted']}">Например: «Продукты 1250 сом наличными»</div></sc-if>
<sc-if value="{{{{listening}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="font-weight: 600; color: {C['brandText']}">Слушаю… нажмите ещё раз, чтобы закончить</div><div style="color: {C['ink']}">«Продукты тысяча двести пятьдесят сом наличными»</div></sc-if>
<sc-if value="{{{{done}}}}" hint-placeholder-val="{{{{ false }}}}"><div style="font-weight: 600; color: {C['succ']}">Распознано и заполнено</div><div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px"><span style="padding: 3px 10px; border-radius: 999px; background: #FFFFFF; color: {C['brandText']}; font-size: 12px; font-weight: 600">Расход</span><span style="padding: 3px 10px; border-radius: 999px; background: #FFFFFF; color: {C['brandText']}; font-size: 12px; font-weight: 600">1 250 сом</span><span style="padding: 3px 10px; border-radius: 999px; background: #FFFFFF; color: {C['brandText']}; font-size: 12px; font-weight: 600">Продукты</span><button onClick="{{{{reset}}}}" style="padding: 3px 10px; border-radius: 999px; border: 0; background: transparent; color: {C['muted']}; font-size: 12px; font-weight: 600">Сбросить</button></div></sc-if>
</div></div>
{addfield('Сумма, сом','Wallet','{{amount}}','0','amt')}
<div style="display: flex; gap: 12px">{addfield('Категория','Tags','{{cat}}','Категория','cat')}{addfield('Дата','Calendar','13.12.2026','','dt')}</div>
{addfield('Комментарий','FileText','{{note}}','Необязательно','note')}
<a href="Home.dc.html" style="{BTN}">Сохранить</a>
</div>
</div>''', js=add_js)

# ---------- Stats (period state)
stats_js = r'''const p = this.state.p ?? 'month';
    const D = { week: { total: '8 420 сом', d: '−11% к прошлой неделе', v: ['3 200','1 850','1 520','1 010','840'] },
                month: { total: '36 750 сом', d: '−4% к ноябрю', v: ['13 965','8 085','6 615','4 410','3 675'] },
                year: { total: '512 300 сом', d: '+6% к 2025 году', v: ['186 400','118 000','86 300','70 100','51 500'] } };
    const cur = D[p];
    const pill = (id, l) => ({ label: l, pick: () => this.setState({ p: id }), style: p === id ? 'flex: 1; height: 36px; border: 0; border-radius: 9px; background: #FFFFFF; font-size: 14px; font-weight: 600; color: #0F172A; box-shadow: 0 1px 2px rgba(15,23,42,0.08)' : 'flex: 1; height: 36px; border: 0; border-radius: 9px; background: transparent; font-size: 14px; font-weight: 600; color: #64748B' });
    const names = ['Продукты','Жильё и связь','Транспорт','Кафе и рестораны','Другое'], pct = ['38%','22%','18%','12%','10%'], col = ['#10B981','#0EA5A4','#7C5CFC','#D97706','#94A3B8'];
    return { pills: [pill('week','Неделя'), pill('month','Месяц'), pill('year','Год')], total: cur.total, delta: cur.d,
      legend: names.map((n, i) => ({ n, v: cur.v[i], pc: pct[i], dot: 'width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; background: ' + col[i] })) };'''
donut = ('<svg width="132" height="132" viewBox="0 0 42 42" aria-hidden="true" style="flex-shrink: 0; transform: rotate(-90deg)">'
         + ''.join(f'<circle cx="21" cy="21" r="15.9" fill="none" stroke="{c}" stroke-width="6" stroke-dasharray="{v-1} {101-v}" stroke-dashoffset="{-o}"></circle>'
                   for c,v,o in [('#10B981',38,0),('#0EA5A4',22,38),('#7C5CFC',18,60),('#D97706',12,78),('#94A3B8',10,90)]) + '</svg>')
files['Stats.dc.html'] = page('Тыйын — статистика', f'''<div style="{PHONE}">
{topbar()}
<div style="{SCROLL}">
<div><h1 style="margin: 0; font-size: 26px; font-weight: 700">Статистика</h1><p style="margin: 6px 0 0; font-size: 14px; color: {C['muted']}">Динамика и структура доходов и расходов</p></div>
<div style="display: flex; gap: 4px; padding: 4px; background: {C['subtle']}; border-radius: 12px"><sc-for list="{{{{pills}}}}" as="p" hint-placeholder-count="3"><button onClick="{{{{p.pick}}}}" style="{{{{p.style}}}}">{{{{p.label}}}}</button></sc-for></div>
<div style="{CARD}; padding: 16px; display: flex; flex-direction: column; gap: 14px">
<div style="font-size: 15px; font-weight: 600">Расходы по категориям</div>
<div style="display: flex; align-items: center; gap: 18px">{donut}<div><div style="font-size: 13px; color: {C['muted']}">Итого расходы</div><div style="font-size: 24px; font-weight: 700; margin-top: 4px">{{{{total}}}}</div><div style="font-size: 13px; color: {C['succ']}; margin-top: 4px">{{{{delta}}}}</div></div></div>
<div style="display: flex; flex-direction: column; gap: 10px"><sc-for list="{{{{legend}}}}" as="l" hint-placeholder-count="5"><div style="display: flex; align-items: center; gap: 10px; font-size: 14px"><span style="{{{{l.dot}}}}"></span><span style="flex: 1">{{{{l.n}}}}</span><span style="color: {C['muted']}; font-size: 13px">{{{{l.pc}}}}</span><span style="font-weight: 600; width: 72px; text-align: right">{{{{l.v}}}}</span></div></sc-for></div>
</div>
<div style="{CARD}; padding: 16px; display: flex; flex-direction: column; gap: 12px"><div style="font-size: 15px; font-weight: 600">Доходы и расходы</div>{bars(MONTHS,110)}</div>
</div>
{tabbar('stats')}
</div>''', js=stats_js)

# ---------- Profile (toggles)
prof_js = r'''const tg = (on) => on ? 'width: 46px; height: 28px; flex-shrink: 0; border: 0; border-radius: 999px; background: #059669; padding: 3px; display: flex; justify-content: flex-end' : 'width: 46px; height: 28px; flex-shrink: 0; border: 0; border-radius: 999px; background: #C4D5CC; padding: 3px; display: flex; justify-content: flex-start';
    const dark = this.state.dark === true, lock = this.state.lock !== false;
    return { darkStyle: tg(dark), lockStyle: tg(lock), darkOn: dark ? 'true' : 'false', lockOn: lock ? 'true' : 'false',
      toggleDark: () => this.setState({ dark: !dark }), toggleLock: () => this.setState({ lock: !lock }), lockHint: lock ? 'Включено · отпечаток или PIN' : 'Выключено' };'''
def prow(icon_name, label, right, href=None, last=False):
    border = '' if last else f'; border-bottom: 1px solid {C["border"]}'
    inner = (f'<span style="width: 36px; height: 36px; border-radius: 10px; background: {C["subtle"]}; display: flex; align-items: center; justify-content: center; flex-shrink: 0">{ic(icon_name,18,C["ink"])}</span>'
             f'<span style="flex: 1; font-size: 15px; color: {C["ink"]}; font-weight: 500">{label}</span>{right}')
    if href: return f'<a href="{href}" style="display: flex; align-items: center; gap: 12px; padding: 12px 16px{border}">{inner}</a>'
    return f'<div style="display: flex; align-items: center; gap: 12px; padding: 12px 16px{border}">{inner}</div>'
chev = ic('Chevron',18,C['muted'])
knob = '<span style="width: 22px; height: 22px; border-radius: 999px; background: #FFFFFF; box-shadow: 0 1px 2px rgba(15,23,42,0.2)"></span>'
files['Profile.dc.html'] = page('Тыйын — профиль', f'''<div style="{PHONE}">
{topbar()}
<div style="{SCROLL}; gap: 12px">
<div style="{CARD}; padding: 16px; display: flex; align-items: center; gap: 14px">
<div style="width: 56px; height: 56px; border-radius: 999px; background: {C['brandS']}; color: {C['brandText']}; font-size: 22px; font-weight: 700; display: flex; align-items: center; justify-content: center">А</div>
<div style="flex: 1; min-width: 0"><div style="font-size: 17px; font-weight: 700">Адилбай</div><div style="font-size: 13px; color: {C['muted']}; margin-top: 2px">adilbay@example.com</div></div>
<span style="padding: 3px 10px; border-radius: 999px; background: {C['brandS']}; color: {C['brandText']}; font-size: 12px; font-weight: 600">Админ</span>
</div>
<div style="font-size: 13px; font-weight: 600; color: {C['muted']}; margin-top: 6px">Внешний вид, валюта и категории</div>
<div style="{CARD}; overflow: hidden">
{prow('Languages','Язык','<span style="display: flex; gap: 6px"><span style="padding: 4px 10px; border-radius: 8px; background: #ECFDF5; color: #047857; font-size: 13px; font-weight: 600">RU</span></span>'+chev,'HomeKY.dc.html')}
<div style="display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid {C['border']}"><span style="width: 36px; height: 36px; border-radius: 10px; background: {C['subtle']}; display: flex; align-items: center; justify-content: center; flex-shrink: 0">{ic('Moon',18,C['ink'])}</span><span style="flex: 1; font-size: 15px; font-weight: 500">Тёмная тема</span><button role="switch" aria-checked="{{{{darkOn}}}}" aria-label="Тёмная тема" onClick="{{{{toggleDark}}}}" style="{{{{darkStyle}}}}">{knob}</button></div>
{prow('Wallet','Валюта',f'<span style="font-size: 14px; color: {C["muted"]}">KGS · сом</span>'+chev,'Profile.dc.html')}
{prow('Tags','Категории',f'<span style="font-size: 14px; color: {C["muted"]}">10</span>'+chev,'Profile.dc.html',True)}
</div>
<div style="font-size: 13px; font-weight: 600; color: {C['muted']}; margin-top: 6px">Безопасность</div>
<div style="{CARD}; overflow: hidden">
<div style="display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-bottom: 1px solid {C['border']}"><span style="width: 36px; height: 36px; border-radius: 10px; background: {C['subtle']}; display: flex; align-items: center; justify-content: center; flex-shrink: 0">{ic('Fingerprint',18,C['ink'])}</span><span style="flex: 1; min-width: 0"><span style="display: block; font-size: 15px; font-weight: 500">Вход по блокировке телефона</span><span style="display: block; font-size: 12px; color: {C['muted']}; margin-top: 2px">{{{{lockHint}}}}</span></span><button role="switch" aria-checked="{{{{lockOn}}}}" aria-label="Вход по блокировке телефона" onClick="{{{{toggleLock}}}}" style="{{{{lockStyle}}}}">{knob}</button></div>
{prow('Lock','Проверить блокировку','' + chev,'Lock.dc.html')}
{prow('KeyRound','Изменить пароль',chev,'Profile.dc.html')}
{prow('LogOut','<span style="color: #DC2626">Выйти из аккаунта</span>','','Main.dc.html',True)}
</div>
</div>
{tabbar('profile')}
</div>''', js=prof_js)

# ---------- Desktop + Admin (pages)
def sidebar(active, admin=False):
    items = [('LayoutDashboard','Главная','Desktop.dc.html','home'),('ReceiptText','Операции','Operations.dc.html','ops'),('BarChart3','Статистика','Stats.dc.html','stats'),('FileText','Отчёты','Desktop.dc.html','rep'),('Bell','Уведомления','Desktop.dc.html','notif'),('User','Профиль','Profile.dc.html','profile')]
    adm = [('Shield','Обзор','Admin.dc.html','adm'),('Users','Пользователи','Admin.dc.html','users'),('ScrollText','Журнал действий','Admin.dc.html','logs')]
    def it(i):
        icn, l, h, k = i; on = k == active
        return (f'<a href="{h}" style="display: flex; align-items: center; gap: 12px; height: 40px; padding: 0 12px; border-radius: 10px; font-size: 14px; font-weight: {600 if on else 500}; '
                f'background: {C["brandS"] if on else "transparent"}; color: {C["brandText"] if on else C["muted"]}">{ic(icn,20,C["brandText"] if on else C["muted"])}{l}</a>')
    return (f'<aside style="flex: 1 1 232px; max-width: 260px; box-sizing: border-box; padding: 20px 14px; background: {C["surface"]}; border-right: 1px solid {C["border"]}; display: flex; flex-direction: column; gap: 4px">'
            f'<div style="display: flex; align-items: center; gap: 10px; padding: 0 8px 20px">{logo(36)}<span style="font-size: 18px; font-weight: 700">Тыйын</span></div>'
            + ''.join(it(i) for i in items) +
            f'<div style="font-size: 12px; font-weight: 600; color: {C["muted"]}; padding: 18px 12px 6px; text-transform: uppercase; letter-spacing: 0.5px">Администрирование</div>'
            + ''.join(it(i) for i in adm) +
            f'<a href="Add.dc.html" style="{BTN}; margin-top: 18px">{ic("Plus",18,"#FFFFFF")}Добавить операцию</a></aside>')
def header(title, sub):
    return (f'<header style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px"><div style="flex: 1 1 260px"><h1 style="margin: 0; font-size: 26px; font-weight: 700">{title}</h1><div style="font-size: 14px; color: {C["muted"]}; margin-top: 4px">{sub}</div></div>'
            f'<a href="HomeKY.dc.html" style="padding: 8px 12px; border-radius: 10px; border: 1px solid {C["border"]}; background: {C["surface"]}; font-size: 13px; font-weight: 600; color: {C["ink"]}">RU / KG</a>'
            f'<a href="Add.dc.html" aria-label="Добавить голосом" style="width: 40px; height: 40px; border-radius: 10px; border: 1px solid {C["border"]}; background: {C["surface"]}; display: flex; align-items: center; justify-content: center">{ic("Mic",20,C["muted"])}</a>'
            f'<a href="Profile.dc.html" aria-label="Профиль" style="width: 40px; height: 40px; border-radius: 999px; background: {C["brandS"]}; color: {C["brandText"]}; font-weight: 600; display: flex; align-items: center; justify-content: center">А</a></header>')
DESK_ROOT = f'min-height: 900px; display: flex; flex-wrap: wrap; background: {C["app"]}'
MAIN = 'flex: 999 1 560px; min-width: 0; box-sizing: border-box; padding: 28px 32px; display: flex; flex-direction: column; gap: 20px'
def dkpi(label, value, hint, icon_name, hc, brand=False):
    if brand:
        return (f'<div style="flex: 1 1 220px; background: {C["brand"]}; color: #FFFFFF; border-radius: 16px; padding: 20px; box-shadow: 0 12px 28px rgba(5,150,105,0.25)">'
                f'<div style="font-size: 14px; opacity: 0.85">{label}</div><div style="font-size: 30px; font-weight: 700; margin-top: 6px">{value}</div><div style="font-size: 13px; opacity: 0.85; margin-top: 6px">{hint}</div></div>')
    return (f'<div style="flex: 1 1 220px; {CARD}; padding: 20px"><div style="display: flex; align-items: center; gap: 10px"><span style="width: 34px; height: 34px; border-radius: 9px; background: {C["brandS"]}; display: flex; align-items: center; justify-content: center">{ic(icon_name,18,C["brandText"])}</span><span style="font-size: 14px; color: {C["muted"]}">{label}</span></div>'
            f'<div style="font-size: 28px; font-weight: 700; margin-top: 10px">{value}</div><div style="font-size: 13px; color: {hc}; margin-top: 4px">{hint}</div></div>')
rows_d = [('Cart','Продукты','Сегодня · Наличные','− 1 250 сом',False),('Coffee','Кафе и рестораны','Сегодня · Карта','− 680 сом',False),('Briefcase','Подработка','Вчера · Карта','+ 7 500 сом',True),('Bus','Транспорт','Вчера · Карта','− 300 сом',False),('Briefcase','Зарплата','1 дек · Карта','+ 45 000 сом',True)]
files['Desktop.dc.html'] = page('Тыйын — главная (компьютер)', f'''<div style="{DESK_ROOT}">
{sidebar('home')}
<main style="{MAIN}">
{header('Добрый вечер, Адилбай','Декабрь 2026 · все счета')}
<div style="display: flex; flex-wrap: wrap; gap: 16px">{dkpi('Баланс','48 250 сом','Обновлено сейчас','Wallet',C['muted'],True)}{dkpi('Доходы','85 000 сом','+8% к ноябрю','Up',C['succ'])}{dkpi('Расходы','36 750 сом','−4% к ноябрю','Down',C['succ'])}{dkpi('Операций','42','за декабрь','ReceiptText',C['muted'])}</div>
<div style="display: flex; flex-wrap: wrap; gap: 16px">
<section style="flex: 2 1 420px; {CARD}; padding: 20px; display: flex; flex-direction: column; gap: 14px"><h2 style="margin: 0; font-size: 16px; font-weight: 600">Доходы и расходы за 6 месяцев</h2>{bars(MONTHS,200).replace('width: 14px','width: 22px')}</section>
<section style="flex: 1 1 300px; {CARD}; padding: 20px; display: flex; flex-direction: column; gap: 14px"><h2 style="margin: 0; font-size: 16px; font-weight: 600">Расходы по категориям</h2><div style="display: flex; justify-content: center">{donut.replace('width="132" height="132"','width="160" height="160"')}</div>
{''.join(f'<div style="display: flex; align-items: center; gap: 10px; font-size: 14px"><span style="width: 10px; height: 10px; border-radius: 3px; background: {c}"></span><span style="flex: 1">{n}</span><span style="font-weight: 600">{v}</span></div>' for c,n,v in [('#10B981','Продукты','38%'),('#0EA5A4','Жильё и связь','22%'),('#7C5CFC','Транспорт','18%'),('#D97706','Кафе и рестораны','12%')])}</section>
</div>
<section style="{CARD}; overflow: hidden"><div style="display: flex; align-items: center; justify-content: space-between; padding: 16px 16px 4px"><h2 style="margin: 0; font-size: 16px; font-weight: 600">Последние операции</h2><a href="Operations.dc.html" style="font-size: 14px; font-weight: 600">Все операции</a></div>
{''.join(tx_row(*r) for r in rows_d)}</section>
</main>
</div>''', w=1440, h=900)

adm_js = r'''const base = [
      { n: 'Адилбай', e: 'adilbay@example.com', r: 'Администратор', d: '13.12.2026', c: 42 },
      { n: 'Айгерим', e: 'aigerim@example.com', r: 'Пользователь', d: '12.12.2026', c: 18 },
      { n: 'Бакыт', e: 'bakyt@example.com', r: 'Пользователь', d: '10.12.2026', c: 7 },
      { n: 'Нурлан', e: 'nurlan@example.com', r: 'Пользователь', d: '02.12.2026', c: 0 } ];
    const blocked = this.state.blocked ?? { 'nurlan@example.com': true };
    const users = base.map(u => { const b = blocked[u.e] === true; const me = u.r === 'Администратор';
      return { ...u, initial: u.n[0], active: !b, blocked: b, canToggle: !me, self: me,
        btn: b ? 'Разблокировать' : 'Заблокировать',
        toggle: () => this.setState({ blocked: { ...blocked, [u.e]: !b } }) }; });
    const nb = users.filter(u => u.blocked).length;
    return { users, total: String(users.length), activeN: String(users.length - nb), blockedN: String(nb) };'''
cell = 'padding: 12px 16px; font-size: 14px; border-top: 1px solid #DFEAE4; white-space: nowrap'
files['Admin.dc.html'] = page('Тыйын — админ: пользователи', f'''<div style="{DESK_ROOT}">
{sidebar('users')}
<main style="{MAIN}">
{header('Пользователи','Управление аккаунтами: роли, блокировка, статистика')}
<div style="display: flex; flex-wrap: wrap; gap: 16px">
<div style="flex: 1 1 200px; {CARD}; padding: 18px"><div style="font-size: 14px; color: {C['muted']}">Всего</div><div style="font-size: 28px; font-weight: 700; margin-top: 6px">{{{{total}}}}</div></div>
<div style="flex: 1 1 200px; {CARD}; padding: 18px"><div style="font-size: 14px; color: {C['muted']}">Активны</div><div style="font-size: 28px; font-weight: 700; margin-top: 6px; color: {C['succ']}">{{{{activeN}}}}</div></div>
<div style="flex: 1 1 200px; {CARD}; padding: 18px"><div style="font-size: 14px; color: {C['muted']}">Заблокированы</div><div style="font-size: 28px; font-weight: 700; margin-top: 6px; color: {C['dang']}">{{{{blockedN}}}}</div></div>
</div>
<section style="{CARD}; overflow-x: auto">
<table style="width: 100%; border-collapse: collapse; text-align: left">
<thead><tr style="font-size: 12px; color: {C['muted']}; text-transform: uppercase; letter-spacing: 0.4px"><th style="padding: 12px 16px; font-weight: 600">Пользователь</th><th style="padding: 12px 16px; font-weight: 600">Роль</th><th style="padding: 12px 16px; font-weight: 600">Операций</th><th style="padding: 12px 16px; font-weight: 600">Последний вход</th><th style="padding: 12px 16px; font-weight: 600">Статус</th><th style="padding: 12px 16px; font-weight: 600">Действие</th></tr></thead>
<tbody>
<sc-for list="{{{{users}}}}" as="u" hint-placeholder-count="4"><tr>
<td style="{cell}"><div style="display: flex; align-items: center; gap: 10px"><span style="width: 34px; height: 34px; border-radius: 999px; background: {C['brandS']}; color: {C['brandText']}; font-weight: 600; display: flex; align-items: center; justify-content: center">{{{{u.initial}}}}</span><span><span style="display: block; font-weight: 600">{{{{u.n}}}}</span><span style="display: block; font-size: 13px; color: {C['muted']}">{{{{u.e}}}}</span></span></div></td>
<td style="{cell}">{{{{u.r}}}}</td><td style="{cell}">{{{{u.c}}}}</td><td style="{cell}; color: {C['muted']}">{{{{u.d}}}}</td>
<td style="{cell}"><sc-if value="{{{{u.active}}}}" hint-placeholder-val="{{{{ true }}}}"><span style="padding: 3px 10px; border-radius: 999px; background: {C['succS']}; color: {C['succ']}; font-size: 12px; font-weight: 600">Активен</span></sc-if><sc-if value="{{{{u.blocked}}}}" hint-placeholder-val="{{{{ false }}}}"><span style="padding: 3px 10px; border-radius: 999px; background: {C['dangS']}; color: {C['dang']}; font-size: 12px; font-weight: 600">Заблокирован</span></sc-if></td>
<td style="{cell}"><sc-if value="{{{{u.canToggle}}}}" hint-placeholder-val="{{{{ true }}}}"><button onClick="{{{{u.toggle}}}}" style="height: 34px; padding: 0 12px; border-radius: 9px; border: 1px solid {C['border']}; background: {C['surface']}; font-size: 13px; font-weight: 600; color: {C['ink']}">{{{{u.btn}}}}</button></sc-if><sc-if value="{{{{u.self}}}}" hint-placeholder-val="{{{{ false }}}}"><span style="font-size: 13px; color: {C['muted']}">Это вы</span></sc-if></td>
</tr></sc-for>
</tbody></table></section>
</main>
</div>''', js=adm_js, w=1440, h=900)

# fix placeholders for unused opsicon
for k in files: assert '{ICON_' not in files[k], k
for name, html in files.items():
    open(os.path.join(OUT, name), 'w').write(html)

# ---------- canvas.json
mob = ['Main.dc.html','Register.dc.html','Lock.dc.html','Home.dc.html','Operations.dc.html','Add.dc.html','Stats.dc.html','Profile.dc.html','HomeKY.dc.html']
titles = {'Main.dc.html':'1 · Вход','Register.dc.html':'2 · Регистрация','Lock.dc.html':'3 · Блокировка','Home.dc.html':'4 · Главная','Operations.dc.html':'5 · Операции','Add.dc.html':'6 · Новая операция (голос)','Stats.dc.html':'7 · Статистика','Profile.dc.html':'8 · Профиль','HomeKY.dc.html':'9 · Башкы бет (KY)',
          'Desktop.dc.html':'Компьютер · Главная','Admin.dc.html':'Админ · Пользователи','TopBar.dc.html':'Компонент · Верхняя панель','TabBar.dc.html':'Компонент · Нижняя навигация'}
boards = {}
for i, f in enumerate(mob):
    boards[f] = {"x": i*470, "y": 0, "w": 390, "h": 844, "title": titles[f], "is_interactive": True}
boards['Desktop.dc.html'] = {"x": 0, "y": 1300, "w": 1440, "h": 900, "title": titles['Desktop.dc.html'], "expand": "fill", "is_interactive": True}
boards['Admin.dc.html'] = {"x": 1560, "y": 1300, "w": 1440, "h": 900, "title": titles['Admin.dc.html'], "expand": "fill", "is_interactive": True}
boards['TopBar.dc.html'] = {"x": 0, "y": 2650, "w": 390, "h": 60, "title": titles['TopBar.dc.html'], "is_interactive": True}
boards['TabBar.dc.html'] = {"x": 470, "y": 2650, "w": 390, "h": 84, "title": titles['TabBar.dc.html'], "is_interactive": True}
canvas = {"v": 3, "createdOnFiles": {"v": 1, "at": datetime.datetime.now(datetime.UTC).strftime('%Y-%m-%dT%H:%M:%SZ')}, "title": "Тыйын — кликабельный прототип",
          "launch": {"view": "canvas"}, "pages": [], "boards": boards, "order": list(boards.keys()),
          "notes": {"t1": {"x": 0, "y": -300, "text": "Телефон · Android и iPhone", "kind": "title1", "maxW": 4150},
                    "t2": {"x": 0, "y": 1000, "text": "Компьютер и админ-панель", "kind": "title1", "maxW": 3000},
                    "t3": {"x": 0, "y": 2350, "text": "Компоненты", "kind": "title1", "maxW": 1200},
                    "s1": {"x": 4300, "y": 0, "w": 300, "fill": "green", "text": "Как смотреть: выберите экран «1 · Вход» и нажмите Play. Всё кликается: Войти → Главная, нижнее меню, «+» и микрофон → новая операция, профиль → язык, блокировка, выход."}},
          "designSystems": []}
json.dump(canvas, open(os.path.join(OUT, 'canvas.json'), 'w'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in files.items()})
