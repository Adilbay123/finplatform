"""
Проверка авторизации Supabase в собранном приложении (frontend/dist, собранном с ключами проекта).
Сервер Supabase подменяется в браузере ответами в формате Supabase Auth API / PostgREST,
поэтому тест проверяет клиентскую часть: запросы, адреса возврата (redirect_to), обработку
ошибок (otp_expired, email_not_confirmed, 42501), подтверждение email, вход/выход и
восстановление пароля. Настоящая отправка писем Supabase здесь НЕ проверяется.

Запуск: cd frontend && npm run build && npx vite preview --port 4173
        python3 scripts/e2e_supabase_auth.py http://localhost:4173/
"""
import base64, json, re, sys, time, uuid
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
SB = 'https://nohxpyfkfsqfqmnnayfp.supabase.co'
H = {'content-type': 'application/json', 'x-supabase-api-version': '2024-01-01', 'access-control-allow-origin': '*',
     'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}

state = {'users': {}, 'log': [], 'profiles_mode': 'ok'}

def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip('=')
def jwt(uid, email): return f"{b64({'alg':'HS256','typ':'JWT'})}.{b64({'sub':uid,'email':email,'role':'authenticated','aud':'authenticated','exp':int(time.time())+3600,'iat':int(time.time())})}.sig"
def user_json(u, identities=True):
    return {'id': u['id'], 'aud': 'authenticated', 'role': 'authenticated', 'email': u['email'],
            'email_confirmed_at': '2026-12-13T00:00:00Z' if u['confirmed'] else None,
            'user_metadata': {'full_name': u['name']}, 'app_metadata': {'provider': 'email'},
            'identities': [{'id': u['id'], 'provider': 'email'}] if identities else [], 'created_at': '2026-12-13T00:00:00Z'}
def session(u):
    return {'access_token': jwt(u['id'], u['email']), 'token_type': 'bearer', 'expires_in': 3600,
            'expires_at': int(time.time()) + 3600, 'refresh_token': 'rt-' + u['id'], 'user': user_json(u)}
def uid_from_auth(req):
    a = req.headers.get('authorization', '')
    try:
        payload = a.split(' ')[1].split('.')[1]; payload += '=' * (-len(payload) % 4)
        return json.loads(base64.urlsafe_b64decode(payload))['sub']
    except Exception: return None
def by_id(uid): return next((u for u in state['users'].values() if u['id'] == uid), None)

def handle(route, request):
    url = urlparse(request.url); q = parse_qs(url.query); path = url.path; m = request.method
    if m == 'OPTIONS': return route.fulfill(status=200, headers=H, body='')
    body = {}
    try: body = request.post_data_json or {}
    except Exception: pass
    state['log'].append({'method': m, 'path': path, 'query': {k: v[0] for k, v in q.items()}, 'body': body})
    def ok(data, status=200): return route.fulfill(status=status, headers=H, body=json.dumps(data))
    def err(status, code, msg): return route.fulfill(status=status, headers=H, body=json.dumps({'code': code, 'error_code': code, 'msg': msg, 'message': msg}))
    if path == '/auth/v1/signup':
        e = body['email'].lower()
        if e in state['users'] and state['users'][e]['confirmed']:
            return ok(user_json(state['users'][e], identities=False))  # защита от перебора email
        u = state['users'].setdefault(e, {'id': str(uuid.uuid4()), 'email': e, 'password': body['password'], 'confirmed': False, 'name': body.get('data', {}).get('full_name', ''), 'profile': True})
        return ok(user_json(u))
    if path == '/auth/v1/token' and q.get('grant_type') == ['password']:
        u = state['users'].get(body['email'].lower())
        if not u or u['password'] != body['password']: return err(400, 'invalid_credentials', 'Invalid login credentials')
        if not u['confirmed']: return err(400, 'email_not_confirmed', 'Email not confirmed')
        return ok(session(u))
    if path == '/auth/v1/token' and q.get('grant_type') == ['pkce']:
        if not body.get('code_verifier'): return err(400, 'bad_code_verifier', 'code verifier missing')
        code = body.get('auth_code', '')
        u = next((x for x in state['users'].values() if code in (f"confirm-{x['id']}", f"recovery-{x['id']}")), None)
        if not u: return err(404, 'flow_state_not_found', 'invalid flow state, no valid flow state found')
        if code.startswith('confirm-'): u['confirmed'] = True
        return ok(session(u))
    if path in ('/auth/v1/resend', '/auth/v1/recover'): return ok({})
    if path == '/auth/v1/logout': return route.fulfill(status=204, headers=H, body='')
    if path == '/auth/v1/user':
        u = by_id(uid_from_auth(request))
        if not u: return err(401, 'session_not_found', 'Session not found')
        if m == 'PUT' and body.get('password'): u['password'] = body['password']
        return ok(user_json(u))
    if path.startswith('/rest/v1/'):
        table = path.split('/')[-1]; u = by_id(uid_from_auth(request))
        single = 'vnd.pgrst.object' in request.headers.get('accept', '')
        if table == 'profiles':
            if state['profiles_mode'] == '42501':
                return route.fulfill(status=401, headers=H, body=json.dumps({'code': '42501', 'details': None, 'hint': None, 'message': 'permission denied for table profiles'}))
            if not u or not u['profile']:
                return route.fulfill(status=406, headers=H, body=json.dumps({'code': 'PGRST116', 'message': 'JSON object requested, multiple (or no) rows returned', 'details': 'The result contains 0 rows'})) if single else ok([])
            row = {'id': u['id'], 'email': u['email'], 'full_name': u['name'], 'role': 'admin', 'currency': 'KGS', 'theme': 'light', 'is_blocked': False, 'created_at': '2026-12-13T00:00:00Z'}
            return ok(row if single else [row])
        if table == 'settings': return ok({'value': {'registrationOpen': True, 'defaultCurrency': 'KGS', 'maintenanceMessage': ''}} if single else [])
        if m == 'POST': return route.fulfill(status=201, headers=H, body='')
        return ok([] if not single else None)
    return ok({})

results = []
def check(name, fn):
    try: fn(); results.append(('PASS', name, ''))
    except Exception as e:
        try: shown = ' / '.join(page.locator('[role=alert], [role=status], h1').all_inner_texts())[:400] + ' @ ' + page.url
        except Exception: shown = ''
        results.append(('FAIL', name, str(e).splitlines()[0][:150] + ' || ЭКРАН: ' + shown))
def last(path): return [x for x in state['log'] if x['path'] == path][-1]

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 860})
    ctx.route(SB + '/**', handle)
    ctx.route('wss://**', lambda r: r.abort())
    page = ctx.new_page()
    E = 'aibek@test.kg'; PW = 'Start12345'; flow = {}

    def register():
        page.goto(BASE + '#/register')
        page.get_by_label('Имя').fill('Айбек')
        page.get_by_label('Email').fill(E)
        page.get_by_label('Пароль', exact=True).fill(PW)
        page.get_by_label('Повторите пароль').fill(PW)
        page.get_by_role('button', name='Создать аккаунт').click()
        expect(page.get_by_role('heading', name='Проверьте почту')).to_be_visible()
        r = last('/auth/v1/signup')['query']['redirect_to']
        assert r.startswith(BASE + '?flow=confirm'), r
        flow['confirm'] = parse_qs(urlparse(r).query).get('sb_flow_id', [None])[0]
    check('Регистрация: письмо подтверждения, redirect_to = сайт ?flow=confirm', register)

    def resend_after_register():
        page.get_by_role('button', name='Отправить письмо ещё раз').click()
        expect(page.get_by_text('Письмо отправлено на aibek@test.kg')).to_be_visible()
        r = last('/auth/v1/resend')
        assert r['body']['type'] == 'signup' and r['body']['email'] == E, r
        assert r['query']['redirect_to'].startswith(BASE + '?flow=confirm'), r
        expect(page.get_by_role('button', name=re.compile('Отправить ещё раз через'))).to_be_disabled()
    check('Повторная отправка письма + пауза 60 с', resend_after_register)

    def login_unconfirmed():
        page.goto(BASE + '#/login')
        page.locator('form').get_by_label('Email').fill(E); page.get_by_label('Пароль').fill(PW)
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_text('Email ещё не подтверждён')).to_be_visible()
        expect(page.get_by_role('button', name='Отправить письмо ещё раз')).to_be_visible()
        page.screenshot(path='/tmp/shots/auth-01-not-confirmed.png')
    check('Вход без подтверждения почты: понятное сообщение и кнопка повторной отправки', login_unconfirmed)

    def otp_expired_hash():
        page.goto(BASE + '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
        expect(page.get_by_text('Ссылка из письма устарела или уже использована')).to_be_visible()
        expect(page.get_by_role('button', name='Отправить письмо ещё раз')).to_be_visible()
        assert 'otp_expired' not in page.url and page.url.endswith('#/login'), page.url
        page.screenshot(path='/tmp/shots/auth-02-otp-expired.png')
    check('otp_expired в хеше ссылки: сообщение, кнопка, адрес очищен', otp_expired_hash)

    def otp_expired_query():
        page.goto(BASE + '?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
        expect(page.get_by_text('Ссылка из письма устарела или уже использована')).to_be_visible()
        page.get_by_label('Email', exact=True).first.fill(E)
        page.get_by_role('button', name='Отправить письмо ещё раз').click()
        expect(page.get_by_text('Письмо отправлено на aibek@test.kg')).to_be_visible()
    check('otp_expired в параметрах ссылки + повторная отправка с введённым email', otp_expired_query)

    def confirm_link():
        uid = state['users'][E]['id']
        page.goto(f"{BASE}?flow=confirm&code=confirm-{uid}" + (f"&sb_flow_id={flow['confirm']}" if flow['confirm'] else ''))
        expect(page.get_by_role('heading', name='Главная')).to_be_visible(timeout=8000)
        r = last('/auth/v1/token')
        assert r['query']['grant_type'] == 'pkce' and r['body']['code_verifier'], r
        assert state['users'][E]['confirmed']
        assert 'code=' not in page.url, page.url
    check('Подтверждение email по ссылке (PKCE) → сразу Dashboard', confirm_link)

    def logout():
        page.get_by_role('button', name='Выйти').first.click()
        expect(page.get_by_role('heading', name='Вход')).to_be_visible()
        assert any(x['path'] == '/auth/v1/logout' for x in state['log'])
        page.goto(BASE + '#/transactions')
        expect(page.get_by_role('heading', name='Вход')).to_be_visible()
    check('Выход: сессия завершена, закрытые страницы недоступны', logout)

    def wrong_password():
        page.locator('form').get_by_label('Email').fill(E); page.get_by_label('Пароль').fill('Wrong12345')
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_text('Неверный email или пароль')).to_be_visible()
        expect(page.get_by_role('button', name='Отправить письмо ещё раз')).to_have_count(0)
    check('Неверный пароль: понятное сообщение без кнопки повторной отправки', wrong_password)

    def login_ok():
        page.get_by_label('Пароль').fill(PW)
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_role('heading', name='Главная')).to_be_visible()
        assert page.url.endswith('#/'), page.url
    check('Успешный вход → Dashboard', login_ok)

    def forgot():
        page.get_by_role('button', name='Выйти').first.click()
        expect(page.get_by_role('heading', name='Вход')).to_be_visible()
        page.goto(BASE + '#/forgot-password')
        page.get_by_label('Email').fill(E)
        page.get_by_role('button', name='Отправить ссылку').click()
        expect(page.get_by_text('письмо со ссылкой уже отправлено')).to_be_visible()
        r = last('/auth/v1/recover')
        assert r['query']['redirect_to'].startswith(BASE + '?flow=recovery'), r
        flow['recovery'] = parse_qs(urlparse(r['query']['redirect_to']).query).get('sb_flow_id', [None])[0]
    check('Восстановление пароля: письмо, redirect_to = сайт ?flow=recovery', forgot)

    def reset():
        uid = state['users'][E]['id']
        page.goto(f"{BASE}?flow=recovery&code=recovery-{uid}" + (f"&sb_flow_id={flow['recovery']}" if flow['recovery'] else ''))
        expect(page.get_by_role('heading', name='Новый пароль')).to_be_visible(timeout=8000)
        page.get_by_label('Новый пароль').fill('NewPass123'); page.get_by_label('Повторите пароль').fill('NewPass123')
        page.get_by_role('button', name='Сохранить пароль').click()
        expect(page.get_by_text('Пароль успешно изменён')).to_be_visible()
        assert state['users'][E]['password'] == 'NewPass123'
        page.get_by_role('button', name='Войти с новым паролем').click()
        page.locator('form').get_by_label('Email').fill(E); page.get_by_label('Пароль').fill('NewPass123')
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_role('heading', name='Главная')).to_be_visible()
    check('Ссылка восстановления → новый пароль → вход с ним → Dashboard', reset)

    def reset_expired():
        page.get_by_role('button', name='Выйти').first.click()
        expect(page.get_by_role('heading', name='Вход')).to_be_visible()
        page.goto(BASE + '#/reset-password')
        expect(page.get_by_text('Ссылка для смены пароля устарела')).to_be_visible()
        expect(page.get_by_role('button', name='Запросить новую ссылку')).to_be_visible()
    check('Страница нового пароля без действующей ссылки: понятное сообщение', reset_expired)

    def duplicate_signup():
        page.goto(BASE + '#/register')
        page.get_by_label('Имя').fill('Айбек'); page.get_by_label('Email').fill(E)
        page.get_by_label('Пароль', exact=True).fill(PW); page.get_by_label('Повторите пароль').fill(PW)
        page.get_by_role('button', name='Создать аккаунт').click()
        expect(page.get_by_text('Если этот email уже зарегистрирован')).to_be_visible()
    check('Повторная регистрация на тот же email: нейтральное сообщение', duplicate_signup)

    def no_grants():
        state['profiles_mode'] = '42501'
        page.goto(BASE + '#/login')
        page.locator('form').get_by_label('Email').fill(E); page.get_by_label('Пароль').fill('NewPass123')
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_text('Нет прав доступа к данным')).to_be_visible()
        state['profiles_mode'] = 'ok'
        page.screenshot(path='/tmp/shots/auth-03-no-grants.png')
    check('Нет GRANT на таблицы (42501): понятная причина вместо «Недостаточно прав»', no_grants)

    def missing_profile():
        state['users']['noprof@test.kg'] = {'id': str(uuid.uuid4()), 'email': 'noprof@test.kg', 'password': PW, 'confirmed': True, 'name': 'X', 'profile': False}
        page.locator('form').get_by_label('Email').fill('noprof@test.kg'); page.get_by_label('Пароль').fill(PW)
        page.get_by_role('button', name='Войти').click()
        expect(page.get_by_text('Профиль пользователя не найден')).to_be_visible()
    check('Нет профиля у пользователя: понятное сообщение вместо молчаливого возврата', missing_profile)

    def other_device():
        ctx2 = b.new_context(); ctx2.route(SB + '/**', handle); ctx2.route('wss://**', lambda r: r.abort())
        p2 = ctx2.new_page()
        uid = state['users'][E]['id']
        p2.goto(f"{BASE}?flow=confirm&code=confirm-{uid}")
        expect(p2.get_by_text('Ссылку нужно открыть на том же устройстве')).to_be_visible()
        ctx2.close()
    check('Ссылка открыта на другом устройстве: объяснение, что делать', other_device)

    def kyrgyz_error():
        page.goto(BASE + '#/login')
        page.get_by_role('radio', name='Кыргызча').click()
        page.goto(BASE + '#error=access_denied&error_code=otp_expired&error_description=x')
        expect(page.get_by_text('Каттагы шилтеме эскирген')).to_be_visible()
        expect(page.get_by_role('button', name='Катты кайра жөнөтүү')).to_be_visible()
        page.get_by_role('radio', name='Русский').click()
    check('Сообщение otp_expired на кыргызском', kyrgyz_error)
    b.close()

for s, n, d in results: print(f'{s:4}  {n}  {d}')
print('redirect_to:', sorted({x['query'].get('redirect_to', '').split('&sb_flow_id')[0] for x in state['log'] if x['query'].get('redirect_to')}))
