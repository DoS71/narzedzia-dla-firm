/**
 * Test API panelu BOK — prawdziwy PHP (wbudowany serwer) na SQLite
 * i udawany webhook n8n. Czysty Node, bez zależności.
 *
 *   node test/api.mjs
 *
 * Sprawdza: logowanie hasło + TOTP (także pierwsze podłączenie aplikacji),
 * blokadę prób, CSRF, przyjmowanie wiadomości z n8n (token, duplikaty,
 * historia), statusy rozmów, wysyłkę przez webhook (sukces, błąd, brak
 * odpowiedzi, podwójne kliknięcie), odpowiedź z panelu platformy i konta.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bok-test-'));
const TOKEN = 'lokalny-token-n8n-0123456789abcdef';
const TOTP_DAWID = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

let zle = 0;
const sprawdz = (opis, ok, co) => {
  console.log(`  ${ok ? 'ok  ' : 'ŹLE '} ${opis}`);
  if (!ok && co !== undefined) console.log('         ' + JSON.stringify(co).slice(0, 400));
  if (!ok) zle++;
};

// ── TOTP jak w aplikacji Authenticator ──────────────────────────────────
const base32 = (s) => {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
  for (const c of s.toUpperCase()) bits += a.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from(bits.slice(0, bits.length - (bits.length % 8)).match(/.{8}/g).map((b) => parseInt(b, 2)));
};
const totp = (secret, t = Date.now()) => {
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(Math.floor(t / 30000)));
  const h = createHmac('sha1', base32(secret)).update(buf).digest();
  const o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
};

// ── udawany n8n ─────────────────────────────────────────────────────────
// Walidację robi PRAWDZIWY kod węzła „Sprawdź żądanie" z n8n/BOK-panel-wysylka.json —
// to sprawdza kontrakt panel → n8n (nazwy pól, klucz, lista skrzynek).
const PRZEPLYW = path.join(ROOT, '../n8n/BOK-panel-wysylka.json');
const sprawdzZadanie = fs.existsSync(PRZEPLYW)
  ? new Function('$json', JSON.parse(fs.readFileSync(PRZEPLYW, 'utf8')).nodes.find((n) => n.name === 'Sprawdź żądanie').parameters.jsCode)
  : null;
const n8n = { tryb: 'ok', zadania: [], odrzucone: [] };
const webhook = createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const body = JSON.parse(raw || '{}');
    n8n.zadania.push({ headers: req.headers, body });
    const odpisz = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.headers['x-bok-panel-secret'] !== 'lokalny-sekret-webhooka') return odpisz(403, { ok: false, blad: 'zły sekret' });
    if (sprawdzZadanie) {
      const [{ json: z }] = sprawdzZadanie({ body });
      if (z.trasa === 'odrzuc') { n8n.odrzucone.push(z.blad); return odpisz(400, { ok: false, blad: z.blad }); }
    }
    if (n8n.tryb === 'wolno') return setTimeout(() => odpisz(200, { ok: true }), 4000);
    if (n8n.tryb === 'blad') return odpisz(200, { ok: false, blad: 'SMTP odrzucił adres' });
    odpisz(200, { ok: true, msg_id: '<test-' + n8n.zadania.length + '@firma.pl>' });
  });
});
await new Promise((r) => webhook.listen(0, '127.0.0.1', r));
const WEBHOOK = `http://127.0.0.1:${webhook.address().port}/webhook/bok-panel`;

// ── panel ───────────────────────────────────────────────────────────────
execFileSync('php', [path.join(ROOT, 'scripts/lokalnie.php'), TMP, `--webhook=${WEBHOOK}`, '--timeout=2'], { stdio: 'pipe' });
const PORT = 18000 + Math.floor(Math.random() * 2000);
const env = { ...process.env, BOK_PRIVATE_DIR: TMP, BOK_AUTHENTICATOR: '1', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' };
delete env.HTTPS_PROXY; delete env.HTTP_PROXY; delete env.https_proxy; delete env.http_proxy;
const php = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', path.join(ROOT, 'public')], { env, stdio: ['ignore', 'ignore', 'pipe'] });
let phpLog = '';
php.stderr.on('data', (c) => { phpLog += c; });
const BASE = `http://127.0.0.1:${PORT}/api/`;
for (let i = 0; i < 50; i++) {
  try { await fetch(BASE + '?action=status'); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
}

class Klient {
  constructor() { this.cookies = {}; this.csrf = ''; }
  async api(action, { method = 'GET', body, query = '', csrf = true, headers = {} } = {}) {
    const h = { ...headers };
    const ck = Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ');
    if (ck) h.Cookie = ck;
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (method !== 'GET' && csrf) h['X-CSRF-Token'] = this.csrf;
    const res = await fetch(`${BASE}?action=${action}${query}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [kv] = c.split(';'); const [k, ...v] = kv.split('=');
      if (/expires=Thu, 01 Jan 1970|Max-Age=0/i.test(c) || v.join('=') === '' || v.join('=') === 'deleted') delete this.cookies[k]; else this.cookies[k] = v.join('=');
    }
    const data = await res.json().catch(() => ({}));
    if (data.csrf) this.csrf = data.csrf;
    return { code: res.status, ...data };
  }
}
const n8nIngest = (body, token = TOKEN) => fetch(BASE + '?action=n8n_ingest', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body),
}).then(async (r) => ({ code: r.status, ...(await r.json()) }));

const wiadomosc = (o = {}) => ({
  sprawa_id: 'allegro|thread|t-1', msg_id: 'm-' + randomUUID(), kolejka: 'wysylka', kanal: 'allegro', konto: 'allegro@twojafirma.pl',
  kanal_odpowiedzi: 'mail', do_kogo: 'kupujacy@example.com', klient: 'allegro:kupujacy', temat: 'Pytanie o wysyłkę',
  tresc: 'Kiedy wyślecie?', otrzymano: new Date().toISOString(), sugestia_ai: 'Dzień dobry, wysyłamy dziś.',
  instrukcja: 'Sprawdź szkic AI.', powody: '—', order_id: '777', zamowienie: { id: '777', status_zamowienia: 'Do spakowania' },
  ai_intencja: 'status_wysylki', ai_pewnosc: 0.9, ...o,
});

try {
  console.log('logowanie');
  const d = new Klient();
  let r = await d.api('status');
  sprawdz('niezalogowany widzi ekran logowania', r.stage === 'login' && r.configured === true, r);
  r = await d.api('login', { method: 'POST', body: { login: 'dawid', password: 'lokalne-haslo-1' }, csrf: false });
  sprawdz('logowanie bez tokenu CSRF odrzucone', r.code === 403, r);
  r = await d.api('login', { method: 'POST', body: { login: 'dawid', password: 'zle' } });
  sprawdz('złe hasło → 401', r.code === 401, r);
  r = await d.api('login', { method: 'POST', body: { login: 'dawid', password: 'lokalne-haslo-1' } });
  sprawdz('dobre hasło → prośba o kod', r.stage === 'totp', r);
  r = await d.api('rozmowy');
  sprawdz('przed kodem nie ma dostępu do rozmów', r.code === 401, r);
  r = await d.api('verify', { method: 'POST', body: { code: '000000' } });
  sprawdz('zły kod → 401', r.code === 401, r);
  r = await d.api('verify', { method: 'POST', body: { code: totp(TOTP_DAWID), remember: true } });
  sprawdz('dobry kod → zalogowany', r.stage === 'ok' && r.user?.rola === 'admin', r);
  sprawdz('zaufane urządzenie dostało ciasteczko', !!d.cookies.BOK_TRUST, d.cookies);

  console.log('zaufane urządzenie');
  const zaufany = new Klient();
  zaufany.cookies.BOK_TRUST = d.cookies.BOK_TRUST;
  r = await zaufany.api('status');
  sprawdz('nowa sesja z ciasteczkiem zaufania loguje bez hasła', r.stage === 'ok' && r.user?.login === 'dawid', r);

  console.log('n8n → panel');
  r = await n8nIngest(wiadomosc(), 'zly-token');
  sprawdz('zły token n8n → 401', r.code === 401, r);
  const pierwsza = wiadomosc({ historia_watku: [
    { direction: 'in', created_at: '2026-10-01T08:00:00Z', subject: 'Pytanie', body: 'Wcześniejsze pytanie klienta' },
    { direction: 'out', created_at: '2026-10-01T09:00:00Z', subject: 'Re: Pytanie', body: 'Nasza wcześniejsza odpowiedź' },
  ] });
  r = await n8nIngest(pierwsza);
  sprawdz('nowa sprawa → do odpisania', r.ok && r.nowa && r.status === 'do_odpisania', r);
  const rid = r.rozmowa_id;
  r = await n8nIngest(pierwsza);
  sprawdz('ta sama wiadomość drugi raz → duplikat, bez nowego wpisu', r.ok && r.duplikat === true, r);
  r = await d.api('rozmowa', { query: `&id=${rid}` });
  sprawdz('historia wątku zaimportowana (2 + 1 wiadomości)', r.wiadomosci?.length === 3, r.wiadomosci);
  sprawdz('szkic AI i zamówienie w rozmowie', r.rozmowa?.szkic_ai.includes('wysyłamy') && r.rozmowa?.zamowienie?.id === '777', r.rozmowa);
  r = await d.api('rozmowy', { query: '&status=do_odpisania' });
  sprawdz('lista „do odpisania" ma 1 rozmowę, licznik zgodny', r.rozmowy?.length === 1 && r.liczniki?.do_odpisania === 1, r);
  r = await d.api('rozmowy', { query: '&status=do_odpisania&q=wysy' });
  sprawdz('wyszukiwarka znajduje po treści', r.rozmowy?.length === 1, r);

  console.log('wysyłka przez n8n');
  r = await d.api('wyslij', { method: 'POST', body: { id: rid, tresc: 'Dzień dobry, wysyłamy dziś.', klucz: 'k' } });
  sprawdz('bez klucza wysyłki → 400', r.code === 400, r);
  const klucz = randomUUID();
  r = await d.api('wyslij', { method: 'POST', body: { id: rid, tresc: 'Dzień dobry, wysyłamy dziś.', klucz } });
  sprawdz('wysłane → rozmowa w trakcie', r.rozmowa?.status === 'w_trakcie', r);
  const z = n8n.zadania.at(-1);
  sprawdz('n8n dostał sekret, skrzynkę, adresata i tekst', z.headers['x-bok-panel-secret'] === 'lokalny-sekret-webhooka'
    && z.body.akcja === 'wyslij' && z.body.konto === 'allegro@twojafirma.pl' && z.body.do_kogo === 'kupujacy@example.com'
    && z.body.tekst === 'Dzień dobry, wysyłamy dziś.' && z.body.temat === 'Re: Pytanie o wysyłkę', z.body);
  sprawdz('wiadomość zapisana jako wysłana', r.wiadomosci?.at(-1)?.status === 'wyslane', r.wiadomosci?.at(-1));
  const ile = n8n.zadania.length;
  r = await d.api('wyslij', { method: 'POST', body: { id: rid, tresc: 'Dzień dobry, wysyłamy dziś.', klucz } });
  sprawdz('podwójne kliknięcie (ten sam klucz) nie wysyła drugi raz', n8n.zadania.length === ile, n8n.zadania.length);

  console.log('statusy');
  r = await n8nIngest(wiadomosc({ tresc: 'A numer przesyłki?' }));
  sprawdz('klient odpisał → znowu do odpisania', r.status === 'do_odpisania' && r.rozmowa_id === rid, r);
  n8n.tryb = 'blad';
  r = await d.api('wyslij', { method: 'POST', body: { id: rid, tresc: 'Numer: 123', klucz: randomUUID() } });
  sprawdz('n8n zgłasza błąd → 502, mail NIE wyszedł', r.code === 502 && /NIE wyszedł/.test(r.error), r);
  r = await d.api('rozmowa', { query: `&id=${rid}` });
  sprawdz('po błędzie rozmowa dalej do odpisania', r.rozmowa?.status === 'do_odpisania', r.rozmowa);
  n8n.tryb = 'wolno';
  r = await d.api('wyslij', { method: 'POST', body: { id: rid, tresc: 'Numer: 123', klucz: randomUUID() } });
  sprawdz('n8n nie odpowiada → 504 „nie wiadomo, czy wyszedł"', r.code === 504 && r.wiadomosc_id > 0, r);
  const wid = r.wiadomosc_id;
  n8n.tryb = 'ok';
  r = await d.api('oznacz_wysylke', { method: 'POST', body: { wiadomosc_id: wid, wyslana: true } });
  sprawdz('po sprawdzeniu „Wysłanych" oznaczona jako wysłana → w trakcie', r.rozmowa?.status === 'w_trakcie', r.rozmowa);
  r = await n8nIngest(wiadomosc({ kolejka: 'zamkniete', tresc: 'Dziękuję!' }));
  sprawdz('podziękowanie po naszej odpowiedzi zamyka rozmowę', r.status === 'zamknieta', r);
  r = await n8nIngest(wiadomosc({ tresc: 'Jednak jeszcze pytanie' }));
  sprawdz('wiadomość w zamkniętej rozmowie otwiera ją ponownie', r.status === 'do_odpisania', r);
  r = await n8nIngest(wiadomosc({ kolejka: 'zamkniete', tresc: 'Dzięki' }));
  sprawdz('podziękowanie, gdy klient czeka na odpowiedź, NIE zamyka', r.status === 'do_odpisania', r);
  r = await d.api('zmien_status', { method: 'POST', body: { id: rid, status: 'zamknieta', notatka: 'załatwione telefonicznie' } });
  sprawdz('„Zamknij rozmowę" → zamknięta, z wpisem w historii', r.rozmowa?.status === 'zamknieta' && r.zdarzenia?.[0]?.opis.includes('telefonicznie'), r.zdarzenia?.[0]);
  r = await d.api('zmien_status', { method: 'POST', body: { id: rid, status: 'cos' } });
  sprawdz('nieznany status → 400', r.code === 400, r);
  r = await n8nIngest(wiadomosc({ sprawa_id: 'erli|x|nowa', kolejka: 'zamkniete', tresc: 'Dziękuję' }));
  sprawdz('nowa sprawa z samym podziękowaniem → od razu zamknięta', r.status === 'zamknieta' && r.nowa, r);

  console.log('odpowiedź w panelu platformy');
  r = await n8nIngest(wiadomosc({ sprawa_id: 'allegro|thread|dyskusja', kanal_odpowiedzi: 'panel', do_kogo: 'https://allegro.pl/dyskusja/1', link_panel: 'https://allegro.pl/dyskusja/1', kolejka: 'zwroty', rodzaj: 'reklamacja' }));
  const dysk = r.rozmowa_id;
  r = await d.api('wyslij', { method: 'POST', body: { id: dysk, tresc: 'x', klucz: randomUUID() } });
  sprawdz('dyskusji Allegro nie da się wysłać mailem → 400', r.code === 400, r);
  r = await d.api('zapisz_reczna', { method: 'POST', body: { id: dysk, tresc: 'Odpisałam w Allegro: wysyłamy nowe kartony.', klucz: randomUUID(), zamknij: true } });
  sprawdz('zapis odpowiedzi z panelu → zamknięta, n8n dostał „zapisz"', r.rozmowa?.status === 'zamknieta' && n8n.zadania.at(-1).body.akcja === 'zapisz', r.rozmowa);

  console.log('linki z maili');
  r = await n8nIngest(wiadomosc({ sprawa_id: 'zly|link', link_panel: 'javascript:alert(1)', zamowienie: { id: '1', link_sledzenia: 'javascript:alert(2)' } }));
  r = await d.api('rozmowa', { query: `&id=${r.rozmowa_id}` });
  sprawdz('link „javascript:" z maila odrzucony (panel i śledzenie)', r.rozmowa?.link_panel === '' && r.rozmowa?.zamowienie?.link_sledzenia === null, r.rozmowa);

  console.log('bezpieczeństwo wysyłki');
  r = await n8nIngest(wiadomosc({ sprawa_id: 'obca|1', konto: 'obca@example.com' }));
  const obca = r.rozmowa_id;
  r = await d.api('wyslij', { method: 'POST', body: { id: obca, tresc: 'x', klucz: randomUUID() } });
  sprawdz('skrzynka spoza listy nadawczej → 400', r.code === 400 && /nie jest na liście/.test(r.error), r);
  r = await d.api('notatka', { method: 'POST', body: { id: rid, tresc: 'Klient dzwonił' } });
  sprawdz('notatka wewnętrzna zapisana', r.zdarzenia?.[0]?.typ === 'notatka', r.zdarzenia?.[0]);
  r = await d.api('przypisz', { method: 'POST', body: { id: obca, user_id: 2 } });
  sprawdz('przypisanie do osoby z BOK', r.rozmowa?.przypisana_do === 2, r.rozmowa);

  console.log('osoba z BOK — pierwsze logowanie');
  const k = new Klient();
  await k.api('status');
  r = await k.api('login', { method: 'POST', body: { login: 'bok', password: 'lokalne-haslo-2' } });
  sprawdz('bez podłączonej aplikacji → ekran z kodem QR i kluczem', r.stage === 'enroll' && /^otpauth:\/\/totp\//.test(r.uri), r);
  r = await k.api('verify', { method: 'POST', body: { code: totp(r.secret) } });
  sprawdz('pierwszy kod podłącza aplikację i loguje', r.stage === 'ok' && r.user?.rola === 'bok', r);
  r = await k.api('rozmowy', { query: '&status=moje' });
  sprawdz('„Moje" pokazuje przypisaną rozmowę', r.rozmowy?.length === 1 && r.liczniki?.moje === 1, r);
  r = await k.api('uzytkownicy');
  sprawdz('konto BOK nie widzi ustawień kont → 403', r.code === 403, r);

  console.log('konta (admin)');
  r = await d.api('uzytkownik_zapisz', { method: 'POST', body: { login: 'nowa.osoba', nazwa: 'Nowa', rola: 'bok', haslo: 'krotkie' } });
  sprawdz('za krótkie hasło → 400', r.code === 400, r);
  r = await d.api('uzytkownik_zapisz', { method: 'POST', body: { login: 'nowa.osoba', nazwa: 'Nowa', rola: 'bok', haslo: 'dlugie-haslo-123' } });
  sprawdz('nowe konto na liście', r.uzytkownicy?.some((u) => u.login === 'nowa.osoba' && !u.authenticator), r);
  r = await d.api('uzytkownik_zapisz', { method: 'POST', body: { id: 2, login: 'bok.bok', nazwa: 'osoba z BOK', rola: 'bok', haslo: 'osiem888' } });
  sprawdz('admin zmienia login i hasło (8 znaków wystarczy)', r.uzytkownicy?.some((u) => u.id === 2 && u.login === 'bok.bok'), r);
  r = await d.api('uzytkownik_zapisz', { method: 'POST', body: { id: 2, login: 'nowa.osoba', nazwa: 'osoba z BOK', rola: 'bok' } });
  sprawdz('zajęty login → 400', r.code === 400, r);
  r = await d.api('uzytkownik_zapisz', { method: 'POST', body: { id: 1, nazwa: 'Dawid', rola: 'bok' } });
  sprawdz('admin nie odbierze sobie uprawnień', r.code === 400, r);
  r = await d.api('uzytkownik_reset_2fa', { method: 'POST', body: { id: 2 } });
  sprawdz('reset aplikacji osoby z BOK', r.uzytkownicy?.find((u) => u.id === 2)?.authenticator === false, r);
  r = await k.api('rozmowy');
  r = await d.api('n8n_test', { method: 'POST', body: {} });
  sprawdz('test połączenia z n8n', r.ok === true && n8n.zadania.at(-1).body.akcja === 'test', r);
  r = await d.api('polaczenia');
  sprawdz('stan połączeń pokazuje ostatni ingest', !!r.ostatni_ingest && r.n8n_token === true, r);

  console.log('import testowy');
  r = await k.api('import_testowy', { method: 'POST', body: { wiadomosci: [wiadomosc()] } });
  sprawdz('konto BOK nie może importować → 403', r.code === 403, r);
  r = await d.api('import_testowy', { method: 'POST', body: { wiadomosci: [
    wiadomosc({ sprawa_id: 'import|1', msg_id: 'imp-1', temat: 'Stara sprawa z arkusza', historia_watku: [{ direction: 'in', created_at: '2026-10-01T08:00:00Z', subject: 'x', body: 'Wcześniejsza' }] }),
    wiadomosc({ sprawa_id: 'import|1', msg_id: 'imp-2', tresc: 'Druga wiadomość' }),
    wiadomosc({ sprawa_id: 'allegro|thread|t-1', msg_id: 'imp-3' }),
  ] } });
  sprawdz('import: 1 nowa rozmowa, 1 dopisana, prawdziwa sprawa z n8n nietknięta', r.wyniki?.nowe === 1 && r.wyniki?.dopisane === 1 && r.wyniki?.duplikaty === 1 && r.rozmowy === 1, r);
  r = await d.api('rozmowy', { query: '&status=do_odpisania&q=Druga wiadomość' });
  const imp = r.rozmowy?.[0];
  sprawdz('rozmowa z importu ma znacznik TEST', imp?.test === true, imp);
  r = await d.api('wyslij', { method: 'POST', body: { id: imp.id, tresc: 'x', klucz: randomUUID() } });
  sprawdz('wysyłka ze sprawy testowej zablokowana na serwerze', r.code === 400 && /importu testowego/.test(r.error), r);
  r = await d.api('zapisz_reczna', { method: 'POST', body: { id: imp.id, tresc: 'x', klucz: randomUUID() } });
  sprawdz('zapis odpowiedzi ze sprawy testowej też zablokowany', r.code === 400, r);
  r = await d.api('zmien_status', { method: 'POST', body: { id: imp.id, status: 'zamknieta' } });
  sprawdz('sprawę testową da się zamknąć', r.rozmowa?.status === 'zamknieta', r.rozmowa);
  r = await d.api('import_usun', { method: 'POST', body: {} });
  sprawdz('„Usuń import testowy" kasuje tylko import', r.usuniete === 1, r);
  r = await d.api('rozmowa', { query: `&id=${rid}` });
  sprawdz('prawdziwa rozmowa po usunięciu importu zostaje', r.rozmowa?.id === rid, r);

  console.log('lista: sortowanie, Amazon reklamacje, zamykanie zbiorcze');
  const stara = await n8nIngest(wiadomosc({ sprawa_id: 'amazon|a|1', kanal: 'amazon', rodzaj: 'reklamacja', temat: 'Reklamacja A', otrzymano: '2026-01-01T10:00:00Z' }));
  const nowa = await n8nIngest(wiadomosc({ sprawa_id: 'amazon|a|2', kanal: 'amazon', temat: 'Pytanie B', otrzymano: '2026-01-02T10:00:00Z' }));
  r = await d.api('rozmowy', { query: '&status=do_odpisania&kanal=amazon&sort=desc' });
  sprawdz('sort=desc → najnowsze na górze', r.rozmowy?.[0]?.id === nowa.rozmowa_id, r.rozmowy?.map((x) => x.id));
  r = await d.api('rozmowy', { query: '&status=do_odpisania&kanal=amazon&sort=asc' });
  sprawdz('sort=asc → najstarsze na górze', r.rozmowy?.[0]?.id === stara.rozmowa_id, r.rozmowy?.map((x) => x.id));
  r = await d.api('rozmowy', { query: '&status=amazon_reklamacje' });
  sprawdz('„Amazon reklamacje" pokazuje tylko reklamację z Amazona', r.rozmowy?.length === 1 && r.rozmowy[0].id === stara.rozmowa_id && r.liczniki?.amazon_reklamacje === 1, r.rozmowy?.map((x) => x.temat));
  r = await d.api('zamknij_wiele', { method: 'POST', body: { ids: [stara.rozmowa_id, nowa.rozmowa_id] } });
  sprawdz('zamknięcie zbiorcze zamyka obie', r.ok === true && r.zamkniete === 2 && r.liczniki?.amazon_reklamacje === 0, r);
  r = await d.api('zamknij_wiele', { method: 'POST', body: { ids: [stara.rozmowa_id] } });
  sprawdz('ponowne zamknięcie zamkniętej nic nie zmienia', r.zamkniete === 0, r);
  r = await d.api('zamknij_wiele', { method: 'POST', body: { ids: [] } });
  sprawdz('zamknięcie zbiorcze bez rozmów → 400', r.code === 400, r);
  r = await d.api('zamknij_wiele', { method: 'POST', body: { ids: [nowa.rozmowa_id] }, csrf: false });
  sprawdz('zamknięcie zbiorcze bez CSRF odrzucone', r.code === 403, r);

  console.log('blokada prób');
  const zly = new Klient();
  await zly.api('status');
  for (let i = 0; i < 5; i++) await zly.api('login', { method: 'POST', body: { login: 'nowa.osoba', password: 'zle-' + i } });
  r = await zly.api('login', { method: 'POST', body: { login: 'nowa.osoba', password: 'dlugie-haslo-123' } });
  sprawdz('po 5 złych hasłach blokada nawet przy dobrym → 429', r.code === 429, r);

  console.log('reset hasła plikiem .bok-private/reset-hasla.txt');
  const plikResetu = path.join(TMP, 'reset-hasla.txt');
  fs.writeFileSync(plikResetu, 'admin admin\n');
  const rk = new Klient();
  await rk.api('status');
  r = await rk.api('login', { method: 'POST', body: { login: 'admin', password: 'zle' } });
  sprawdz('złe hasło przy pliku resetu → odmowa, plik zostaje', (r.code === 401 || r.code === 429) && fs.existsSync(plikResetu), r);
  r = await rk.api('login', { method: 'POST', body: { login: 'admin', password: 'admin' } });
  sprawdz('login i hasło z pliku → dalej kod z Authenticatora', r.stage === 'totp', r);
  sprawdz('plik resetu skasowany po użyciu', !fs.existsSync(plikResetu));
  r = await rk.api('login', { method: 'POST', body: { login: 'dawid', password: 'lokalne-haslo-1' } });
  sprawdz('konto admina przemianowane (dawid → admin), stare hasło nie działa', r.code === 401 || r.code === 429, r);
  r = await zly.api('login', { method: 'POST', body: { login: 'nowa.osoba', password: 'dlugie-haslo-123' } });
  sprawdz('reset zdjął blokadę prób', r.stage === 'totp' || r.stage === 'enroll', r);
  fs.writeFileSync(plikResetu, 'admin inne');
  fs.utimesSync(plikResetu, new Date(Date.now() - 2 * 86400000), new Date(Date.now() - 2 * 86400000));
  r = await rk.api('login', { method: 'POST', body: { login: 'admin', password: 'inne' } });
  sprawdz('plik starszy niż 24 h nie działa i jest kasowany', (r.code === 401 || r.code === 429) && !fs.existsSync(plikResetu), r);

  console.log('wylogowanie');
  r = await d.api('logout', { method: 'POST', body: {} });
  r = await d.api('rozmowy');
  sprawdz('po wylogowaniu brak dostępu', r.code === 401, r);
  const poWyl = new Klient();
  poWyl.cookies.BOK_TRUST = zaufany.cookies.BOK_TRUST;
  r = await poWyl.api('status');
  sprawdz('ciasteczko zaufania unieważnione po wylogowaniu', r.stage === 'login', r);
  sprawdz('n8n nie odrzucił żadnego żądania panelu (kontrakt pól)', n8n.odrzucone.length === 0, n8n.odrzucone);
} finally {
  php.kill();
  webhook.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}
// Liczą się tylko komunikaty z NASZEGO kodu — nie ostrzeżenia samego PHP na serwerze CI (np. JIT/xdebug).
const naszeBledy = phpLog.split('\n').filter((l) => /Fatal|Warning|Notice|Deprecated/.test(l) && /\/bok\/|_lib|index\.php|lokalnie\.php/.test(l));
if (naszeBledy.length) { console.log(naszeBledy.join('\n')); zle++; }
console.log(zle ? `\n${zle} niezgodności` : '\nwszystko zgodne');
process.exit(zle ? 1 : 0);
