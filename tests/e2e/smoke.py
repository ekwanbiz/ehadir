# Ujian asap UI E-hadir: Chrome headless + Supabase tiruan. Simpan tangkapan skrin ke tests/e2e/out/.
import http.server, threading, os, sys, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../web'))
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
MOCK = open(os.path.join(os.path.dirname(__file__), 'mock-supabase.js')).read()
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    def page_for(w, h):
        ctx = b.new_context(viewport={'width': w, 'height': h}, service_workers='block')
        pg = ctx.new_page()
        pg.route('**/esm.sh/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=MOCK))
        pg.route('**/fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
        pg.on('pageerror', lambda e: errors.append(f'{w}px pageerror: {e}'))
        pg.on('console', lambda m: m.type == 'error' and errors.append(f'{w}px console: {m.text}'))
        return pg
    pg = page_for(390, 844)
    pg.goto('http://127.0.0.1:8765/'); pg.wait_for_selector('form')
    pg.fill('input[name=sid]', 'sekolah'); pg.fill('input[name=pw]', 'salah'); pg.click('button[type=submit]')
    pg.wait_for_selector('.error:not([hidden])'); assert 'salah' in pg.inner_text('.error'), pg.inner_text('.error')
    pg.screenshot(path=f'{OUT}/01-login-error.png')
    pg.fill('input[name=pw]', 'betul123'); pg.click('button[type=submit]')
    pg.wait_for_selector('.class-card'); pg.screenshot(path=f'{OUT}/02-home.png')
    pg.click('.class-card >> nth=1'); pg.wait_for_selector('.student')
    pg.click('.student >> nth=5'); pg.wait_for_selector('.popover'); pg.screenshot(path=f'{OUT}/03-popover.png')
    pg.click('.popover [data-reason="Sakit"]'); assert 'Sakit' in pg.inner_text('.student >> nth=5')
    pg.click('.student >> nth=4'); pg.click('.popover [data-hadir]'); assert 'Hadir' in pg.inner_text('.student >> nth=4')
    assert '1 tidak hadir' in pg.inner_text('.counts'), pg.inner_text('.counts')
    pg.click('[data-all]'); assert '0 tidak hadir' in pg.inner_text('.counts')
    pg.click('.student >> nth=5'); pg.click('.popover [data-reason="Lain-lain"]')
    pg.screenshot(path=f'{OUT}/04-mark.png')
    pg.click('[data-send]'); pg.wait_for_selector('.done-page'); pg.screenshot(path=f'{OUT}/05-done.png')
    calls = pg.evaluate('window.__calls.filter(c => c[0]=="submit_class_day")')
    assert calls and calls[-1][1]['p_absences'] == [{'student_id': '00000000-0000-4000-8000-000000000005', 'reason': 'Lain-lain'}], calls
    pg.goto('http://127.0.0.1:8765/#/analisis/kehadiran'); pg.wait_for_selector('.bar'); pg.screenshot(path=f'{OUT}/06-analisis.png')
    w = pg.eval_on_selector('.bar .fill', 'e => e.getBoundingClientRect().width'); assert w > 20, f'bar kosong: lebar isian {w}'
    pg.click('[data-kind=pilih]'); pg.wait_for_selector('[data-from]')
    pg.goto('http://127.0.0.1:8765/#/analisis/murid'); pg.wait_for_selector('table.t tfoot'); pg.screenshot(path=f'{OUT}/07-murid.png')
    pg.goto('http://127.0.0.1:8765/#/admin'); pg.wait_for_selector('.pinpad')
    for d in '123456': pg.click(f'[data-d="{d}"]')
    pg.click('[data-ok]'); pg.wait_for_selector('.kpi'); pg.screenshot(path=f'{OUT}/08-admin-today.png')
    for path, sel in [('admin/analisis', '.bar'), ('admin/perhatian', 'table'), ('admin/murid', 'table'), ('admin/cuti', 'form'), ('admin/log', 'table'),
                      ('admin/konflik', 'table'), ('admin/tetapan', '[data-form=pin]'), ('admin/isi-lepas', '[data-date]'), ('admin/murid/00000000-0000-4000-8000-000000000005', '.kpi')]:
        pg.goto(f'http://127.0.0.1:8765/#/{path}'); pg.wait_for_selector(sel, timeout=5000)
    pg.screenshot(path=f'{OUT}/09-admin-settings-phone.png')
    # Semakan akhir: PIN lalai → semua laluan admin dihantar ke Tukar PIN sahaja
    pg.evaluate("sessionStorage.setItem('ehadir_force_pin','1')")
    pg.goto('http://127.0.0.1:8765/#/admin/analisis'); pg.wait_for_selector('[data-form=pin]')
    assert pg.query_selector('[data-form=pw]') is None and '#/admin/tetapan' in pg.url, pg.url
    pg.evaluate("sessionStorage.removeItem('ehadir_force_pin')")
    # Semakan akhir: pautan berniat jahat tidak menjalankan skrip
    pg.goto('http://127.0.0.1:8765/#/kelas/%3Cimg%20src%3Dx%20onerror%3Dwindow.__x%3D1%3E'); pg.wait_for_selector('.class-card')
    assert pg.evaluate('window.__x') is None
    # Semakan akhir: guru boleh pilih tarikh lepas (7 hari sekolah)
    chips = pg.query_selector_all('[data-day]'); assert len(chips) >= 7, len(chips)
    chips[2].click(); pg.wait_for_selector('.class-card')
    assert '/kelas/' in pg.get_attribute('.class-card', 'href') and pg.get_attribute('.class-card', 'href').count('/') == 3, pg.get_attribute('.class-card', 'href')
    # komputer
    d = page_for(1440, 900)
    d.goto('http://127.0.0.1:8765/'); d.wait_for_selector('form')
    d.fill('input[name=sid]', 'sekolah'); d.fill('input[name=pw]', 'betul123'); d.click('button[type=submit]'); d.wait_for_selector('.class-card')
    d.screenshot(path=f'{OUT}/10-home-desktop.png')
    d.goto('http://127.0.0.1:8765/#/admin'); d.wait_for_selector('.pinpad')
    for k in '123456': d.keyboard.press(k)
    d.keyboard.press('Enter'); d.wait_for_selector('.kpi'); d.screenshot(path=f'{OUT}/11-admin-desktop.png')
    d.goto('http://127.0.0.1:8765/#/admin/analisis'); d.wait_for_selector('.bar'); d.screenshot(path=f'{OUT}/12-admin-analisis-desktop.png')
    b.close()
srv.shutdown()
errs = [e for e in errors if 'favicon' not in e]
print('ERRORS:', *errs, sep='\n') if errs else print('SMOKE OK')
sys.exit(1 if errs else 0)
