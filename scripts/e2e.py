import re, sys
from playwright.sync_api import sync_playwright, expect
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
results = []
def check(name, fn):
    try: fn(); results.append((name, 'PASS', ''))
    except Exception as e: results.append((name, 'FAIL', ' | '.join(str(e).splitlines()[:8])[:600]))

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    ctx.add_init_script("""
      window.SpeechRecognition = class {
        start() { setTimeout(() => { this.onresult && this.onresult({ results: [[{ transcript: window.__phrase || 'Потратил 450 на такси' }]] }); this.onend && this.onend(); }, 300); }
        stop() {}
      };""")
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE)
    page.wait_for_url(re.compile('#/login'))
    page.screenshot(path='/tmp/shots/01-login-desktop.png')

    def reg(name, email, pw):
        page.goto(BASE + '#/register')
        page.get_by_label('Имя').fill(name)
        page.get_by_label('Email').fill(email)
        page.get_by_label('Пароль', exact=True).fill(pw)
        page.get_by_label('Повторите пароль').fill(pw)
        page.get_by_role('button', name='Создать аккаунт').click()
    # TC02 validation
    def tc02():
        reg('Аня', 'anya@test.kg', '123')
        expect(page.get_by_text('Минимум 8 символов')).to_be_visible()
    check('TC02 валидация регистрации', tc02)
    def tc01():
        reg('Айбек Админов', 'admin@test.kg', 'Admin12345')
        expect(page.get_by_role('heading', name='Главная')).to_be_visible(timeout=5000)
        expect(page.get_by_text('Пока нет операций')).to_be_visible()
    check('TC01 регистрация + вход', tc01)
    page.screenshot(path='/tmp/shots/02-dashboard-empty.png')

    def open_form():
        page.get_by_role('button', name='Добавить операцию').first.click()
        expect(page.get_by_role('dialog')).to_be_visible()
    def tc07():
        open_form()
        page.get_by_role('dialog').get_by_role('button', name='Сохранить').click()
        expect(page.get_by_text('Введите сумму')).to_be_visible()
        expect(page.get_by_text('Выберите категорию').last).to_be_visible()
        page.screenshot(path='/tmp/shots/03-form-errors.png')
        page.get_by_role('dialog').get_by_role('button', name='Закрыть').click()
    check('TC07 валидация формы', tc07)

    def add(kind, amount, cat, comment):
        open_form()
        d = page.get_by_role('dialog')
        d.get_by_role('radio', name=kind).click()
        d.get_by_label('Сумма').fill(amount)
        d.get_by_label('Категория').select_option(label=cat)
        d.get_by_label('Комментарий').fill(comment)
        d.get_by_role('button', name='Сохранить').click()
        expect(page.get_by_role('dialog')).to_be_hidden()
    def tc06():
        add('Доход', '85000', 'Зарплата', 'Декабрь')
        add('Расход', '1250', 'Продукты', 'Супермаркет')
        add('Расход', '450', 'Транспорт', 'Такси домой')
        add('Расход', '3200', 'Кафе и рестораны', 'Ужин')
        expect(page.get_by_text('80 100 сом').first).to_be_visible()
    check('TC06 добавление операций, баланс', tc06)
    page.wait_for_timeout(1200)
    page.screenshot(path='/tmp/shots/04-dashboard-desktop.png', full_page=True)

    def tc10():
        page.goto(BASE + '#/transactions')
        page.get_by_label('Поиск').fill('такси')
        expect(page.get_by_text('Найдено:')).to_contain_text('1')
        page.get_by_label('Поиск').fill('')
        page.get_by_label('Тип').select_option('expense')
        expect(page.get_by_text('Найдено:')).to_contain_text('3')
        page.get_by_label('Сортировка').select_option('amount-desc')
        first = page.locator('table tbody tr').first
        expect(first).to_contain_text('3 200')
        page.screenshot(path='/tmp/shots/05-transactions-desktop.png')
        page.get_by_role('button', name='Сбросить фильтры').first.click()
    check('TC10 поиск, фильтр, сортировка', tc10)

    def tc08():
        page.locator('table tbody tr', has_text='Супермаркет').get_by_role('button', name='Редактировать').click()
        d = page.get_by_role('dialog')
        d.get_by_label('Сумма').fill('1500')
        d.get_by_role('button', name='Сохранить изменения').click()
        expect(page.locator('table tbody tr', has_text='Супермаркет')).to_contain_text('1 500')
        page.reload()
        expect(page.locator('table tbody tr', has_text='Супермаркет')).to_contain_text('1 500')
    check('TC08 редактирование (сохраняется после перезагрузки)', tc08)

    def tc09():
        page.locator('table tbody tr', has_text='Ужин').get_by_role('button', name='Удалить').click()
        page.get_by_role('dialog').get_by_role('button', name='Удалить').click()
        expect(page.locator('table tbody tr', has_text='Ужин')).to_have_count(0)
    check('TC09 удаление с подтверждением', tc09)

    def tc05nav():
        page.locator('table tbody tr', has_text='Такси').get_by_role('link').click()
        expect(page.get_by_text('Такси домой')).to_be_visible()
        expect(page).to_have_url(re.compile('#/transactions/'))
    check('TC05 переход к подробностям', tc05nav)

    def stats():
        page.goto(BASE + '#/statistics')
        expect(page.get_by_role('heading', name='Статистика')).to_be_visible()
        expect(page.get_by_text('Расходы по категориям')).to_be_visible()
        page.wait_for_timeout(1200)
        page.screenshot(path='/tmp/shots/06-statistics.png', full_page=True)
    check('Статистика', stats)

    def reports():
        page.goto(BASE + '#/reports')
        with page.expect_download() as dl:
            page.get_by_role('button', name='Скачать CSV').click()
        path = dl.value.path()
        txt = open(path, encoding='utf-8-sig').read()
        assert 'Такси домой' in txt and 'Итого расходы' in txt, txt[:200]
        page.screenshot(path='/tmp/shots/07-reports.png', full_page=True)
    check('Отчёт CSV', reports)

    def theme():
        page.goto(BASE + '#/settings')
        page.get_by_role('button', name='Тёмная', exact=True).click()
        expect(page.locator('html')).to_have_class(re.compile('dark'))
        page.goto(BASE + '#/')
        page.wait_for_timeout(1200)
        page.screenshot(path='/tmp/shots/08-dashboard-dark.png', full_page=True)
        page.goto(BASE + '#/settings')
        page.get_by_role('button', name='Светлая', exact=True).click()
    check('Переключение темы', theme)

    def admin_pages():
        for path, h in [('admin', 'Администрирование'), ('admin/users', 'Пользователи'), ('admin/roles', 'Роли и права'), ('admin/settings', 'Настройки системы'), ('admin/logs', 'Журнал действий')]:
            page.goto(BASE + '#/' + path)
            expect(page.get_by_role('heading', name=h, exact=True)).to_be_visible()
        expect(page.get_by_text('Добавлена операция').first).to_be_visible()
    check('Админ-панель доступна администратору', admin_pages)

    def logout():
        page.goto(BASE + '#/')
        page.get_by_role('button', name='Выйти').first.click()
        page.wait_for_url(re.compile('#/login'))
    check('Выход', logout)

    def tc04():
        page.get_by_label('Email').fill('admin@test.kg'); page.get_by_label('Пароль').fill('wrongpass1')
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_text('Неверный email или пароль')).to_be_visible()
    check('TC04 неверный пароль', tc04)

    def tc11_12():
        reg('Бермет', 'bermet@test.kg', 'User12345')
        expect(page.get_by_text('Пока нет операций')).to_be_visible(timeout=5000)
        page.goto(BASE + '#/transactions')
        expect(page.get_by_text('Операций пока нет')).to_be_visible()
        page.goto(BASE + '#/admin')
        expect(page).to_have_url(re.compile('#/$'))
    check('TC11/TC12 изоляция данных и запрет /admin для user', tc11_12)

    # mobile
    def mobile():
        page.set_viewport_size({'width': 390, 'height': 844})
        page.goto(BASE + '#/')
        expect(page.get_by_role('navigation', name='Основная навигация')).to_be_visible()
        page.wait_for_timeout(4000)
        page.screenshot(path='/tmp/shots/09-mobile-dashboard.png', full_page=True)
        sw = page.evaluate('document.documentElement.scrollWidth')
        assert sw <= 390, f'horizontal overflow {sw}'
        page.get_by_role('button', name='Добавить операцию').last.click()
        page.wait_for_timeout(300)
        page.screenshot(path='/tmp/shots/10-mobile-form.png')
        page.get_by_role('dialog').get_by_role('button', name='Закрыть').click()
    check('TC14 мобильная версия 390 px', mobile)

    def tc_block():
        page.set_viewport_size({'width': 1440, 'height': 900})
        page.goto(BASE + '#/profile'); page.get_by_role('button', name='Выйти').first.click()
        page.wait_for_url(re.compile('#/login'))
        page.get_by_label('Email').fill('admin@test.kg'); page.get_by_label('Пароль').fill('Admin12345')
        page.get_by_role('button', name='Войти').click()
        page.wait_for_url(re.compile('#/$'))
        page.goto(BASE + '#/admin/users')
        page.locator('table tbody tr', has_text='bermet@test.kg').get_by_role('link', name='Открыть').click()
        page.get_by_role('button', name='Заблокировать').click()
        page.get_by_role('dialog').get_by_role('button', name='Заблокировать').click()
        expect(page.get_by_text('Заблокирован', exact=True)).to_be_visible()
        page.screenshot(path='/tmp/shots/11-admin-user.png')
        page.get_by_role('button', name='Выйти').first.click()
        page.get_by_label('Email').fill('bermet@test.kg'); page.get_by_label('Пароль').fill('User12345')
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_text('Аккаунт заблокирован администратором.')).to_be_visible()
    check('Блокировка пользователя администратором', tc_block)

    def tc_reset():
        page.goto(BASE + '#/forgot-password')
        page.get_by_label('Email').fill('admin@test.kg')
        page.get_by_role('button', name='Отправить ссылку').click()
        page.get_by_label('Новый пароль').fill('NewPass123')
        page.get_by_label('Повторите пароль').fill('NewPass123')
        page.get_by_role('button', name='Сохранить пароль').click()
        expect(page.get_by_text('Пароль успешно изменён')).to_be_visible()
        page.goto(BASE + '#/login')
        page.get_by_label('Email').fill('admin@test.kg'); page.get_by_label('Пароль').fill('NewPass123')
        page.get_by_role('button', name='Войти').click()
        page.wait_for_url(re.compile('#/$'))
    check('TC05 восстановление пароля (локальный режим)', tc_reset)

    def voice_ru():
        page.set_viewport_size({'width': 1440, 'height': 900})
        page.goto(BASE + '#/')
        page.get_by_role('button', name='Добавить голосом').click()
        d = page.get_by_role('dialog')
        expect(d.get_by_label('Сумма')).to_have_value('450')
        expect(d.get_by_label('Категория').locator('option:checked')).to_have_text('Транспорт')
        expect(d.locator('p', has_text='«Потратил 450 на такси»')).to_be_visible()
        page.screenshot(path='/tmp/shots/13-voice-ru.png')
        d.get_by_role('button', name='Сохранить').click()
        expect(page.get_by_role('dialog')).to_be_hidden()
        page.goto(BASE + '#/transactions')
        expect(page.locator('table tbody tr', has_text='Потратил 450 на такси')).to_have_count(1)
    check('Голосовой ввод (русский)', voice_ru)

    def lock_card():
        page.goto(BASE + '#/settings')
        expect(page.get_by_text('Вход по блокировке телефона').first).to_be_visible()
        expect(page.get_by_text('Доступно в Android-приложении')).to_be_visible()
    check('Настройка входа по блокировке телефона (веб: подсказка)', lock_card)

    def kyrgyz():
        page.get_by_role('radio', name='Кыргызча').click()
        expect(page.get_by_role('heading', name='Жөндөөлөр')).to_be_visible()
        page.goto(BASE + '#/')
        expect(page.get_by_role('heading', name='Башкы бет')).to_be_visible()
        page.evaluate("window.__phrase = 'Таксиге 300 сом коротттум'")
        page.get_by_role('button', name='Үн менен кошуу').click()
        d = page.get_by_role('dialog')
        expect(d.get_by_label('Сумма')).to_have_value('300')
        expect(d.get_by_label('Категория').locator('option:checked')).to_have_text('Транспорт')
        page.screenshot(path='/tmp/shots/14-voice-ky.png')
        d.get_by_role('button', name='Сактоо').click()
        page.wait_for_timeout(1500)
        page.screenshot(path='/tmp/shots/15-dashboard-ky.png', full_page=True)
        page.set_viewport_size({'width': 390, 'height': 844})
        page.goto(BASE + '#/transactions'); page.wait_for_timeout(1500)
        page.screenshot(path='/tmp/shots/16-mobile-ky.png', full_page=True)
        sw = page.evaluate('document.documentElement.scrollWidth'); assert sw <= 390, f'overflow {sw}'
        page.set_viewport_size({'width': 1440, 'height': 900})
        page.get_by_role('button', name='Тил').click()
        expect(page.get_by_role('heading', name='Операции')).to_be_visible()
    check('Кыргызский язык + голос на кыргызском', kyrgyz)

    def login_ky():
        page.goto(BASE + '#/'); page.get_by_role('button', name='Выйти').first.click()
        page.wait_for_url(re.compile('#/login'))
        page.get_by_role('radio', name='Кыргызча').click()
        expect(page.get_by_role('heading', name='Кирүү')).to_be_visible()
        page.screenshot(path='/tmp/shots/17-login-ky.png')
        page.get_by_role('radio', name='Русский').click()
        expect(page.get_by_role('heading', name='Вход')).to_be_visible()
    check('Выбор языка на экране входа', login_ky)

    def tablet():
        page.set_viewport_size({'width': 768, 'height': 1024})
        page.goto(BASE + '#/transactions'); page.wait_for_timeout(1000)
        page.screenshot(path='/tmp/shots/12-tablet-transactions.png', full_page=True)
        sw = page.evaluate('document.documentElement.scrollWidth'); assert sw <= 768, f'overflow {sw}'
    check('Планшет 768 px', tablet)
    b.close()

for r in results: print(f'{r[1]:4}  {r[0]}  {r[2]}')
print('console errors:', errors[:10])
