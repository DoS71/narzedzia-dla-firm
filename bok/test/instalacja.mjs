/**
 * Instalator panelu na prawdziwym MySQL/MariaDB — ta sama ścieżka co na Hostido:
 * pusty katalog danych → kod instalacji → plik instalacja.txt → formularz →
 * tabele, konta, config.php → logowanie z podłączeniem Authenticatora.
 *
 *   BOK_TEST_MYSQL=host:baza:uzytkownik:haslo node test/instalacja.mjs
 *
 * Bez BOK_TEST_MYSQL test się pomija (kod 0). Tabele w podanej bazie są usuwane.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cfg = process.env.BOK_TEST_MYSQL;
if (!cfg) { console.log('pominięty: ustaw BOK_TEST_MYSQL=host:baza:uzytkownik:haslo'); process.exit(0); }
const [host, baza, uzytkownik, haslo] = cfg.split(':');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bok-inst-'));
const DIR = path.join(TMP, '.bok-private');

let zle = 0;
const sprawdz = (opis, ok, co) => { console.log(`  ${ok ? 'ok  ' : 'ŹLE '} ${opis}`); if (!ok && co !== undefined) console.log('         ' + JSON.stringify(co).slice(0, 400)); if (!ok) zle++; };
const base32 = (s) => { const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let b = ''; for (const c of s) b += a.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(b.slice(0, b.length - (b.length % 8)).match(/.{8}/g).map((x) => parseInt(x, 2))); };
const totp = (s) => { const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = createHmac('sha1', base32(s)).update(buf).digest(); const o = h[19] & 15; return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0'); };

// Czyste tabele w bazie testowej.
execFileSync('php', ['-r', `$p=new PDO('mysql:host=${host};dbname=${baza}','${uzytkownik}','${haslo}');foreach(['uzytkownicy','rozmowy','wiadomosci','zdarzenia','zaufane_urzadzenia','proby_logowania','ustawienia'] as $t)$p->exec("DROP TABLE IF EXISTS $t");`]);

const PORT = 22000 + Math.floor(Math.random() * 2000);
// Instalator na produkcji wymaga HTTPS — wbudowany serwer go nie ma, więc test podaje nagłówek jak serwer pośredniczący.
const srv = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', path.join(ROOT, 'public')], { env: { ...process.env, BOK_PRIVATE_DIR: DIR }, stdio: ['ignore', 'ignore', 'pipe'] });
let log = ''; srv.stderr.on('data', (c) => { log += c; });
const BASE = `http://127.0.0.1:${PORT}/api/`;
const jar = {}; let csrf = '';
const api = async (action, body) => {
  const h = { 'X-Forwarded-Proto': 'https', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
  if (body) { h['Content-Type'] = 'application/json'; h['X-CSRF-Token'] = csrf; }
  const r = await fetch(`${BASE}?action=${action}`, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() ?? []) { const [kv] = c.split(';'); const [k, ...v] = kv.split('='); jar[k] = v.join('='); }
  const d = await r.json().catch(() => ({})); if (d.csrf) csrf = d.csrf; return { code: r.status, ...d };
};
try {
  fs.mkdirSync(DIR);
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '?action=status'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  let r = await api('status');
  sprawdz('świeży serwer → ekran instalacji', r.stage === 'install' && r.configured === false, r);
  r = await api('instalacja_stan');
  sprawdz('instalator pokazuje kod i sprawdza serwer', /^BOK-[0-9A-F]{12}$/.test(r.kod) && r.pdo_mysql && r.curl && r.https && r.katalog_ok, r);
  sprawdz('katalog danych dostał własne „Require all denied"', fs.readFileSync(path.join(DIR, '.htaccess'), 'utf8').includes('Require all denied'));
  const kod = r.kod;
  const formularz = { db_host: host, db_name: baza, db_user: uzytkownik, db_pass: haslo, n8n_webhook_url: 'https://n8n.twojadomena.pl/webhook/bok-panel',
    admin_login: 'dawid', admin_nazwa: 'Dawid', admin_haslo: 'haslo-admina-123', bok_login: 'bok', bok_nazwa: 'osoba z BOK', bok_haslo: 'haslo-bok-123456' };
  r = await api('instaluj', formularz);
  sprawdz('bez pliku instalacja.txt → odmowa (obcy nie zainstaluje)', r.code === 403, r);
  fs.writeFileSync(path.join(DIR, 'instalacja.txt'), 'BOK-ZLYKOD');
  r = await api('instaluj', formularz);
  sprawdz('plik z innym kodem → odmowa', r.code === 403, r);
  fs.writeFileSync(path.join(DIR, 'instalacja.txt'), kod + '\n');
  r = await api('instaluj', { ...formularz, db_pass: 'zle-haslo' });
  sprawdz('złe hasło bazy → czytelny błąd, bez konfiguracji', r.code === 400 && /bazą/.test(r.error) && !fs.existsSync(path.join(DIR, 'config.php')), r);
  r = await api('instaluj', formularz);
  sprawdz('instalacja → token n8n i sekret webhooka (pokazane raz)', r.ok && /^[0-9a-f]{48}$/.test(r.n8n_token) && /^[0-9a-f]{48}$/.test(r.n8n_webhook_secret), r);
  const token = r.n8n_token;
  sprawdz('config.php zapisany, plik instalacja.txt usunięty', fs.existsSync(path.join(DIR, 'config.php')) && !fs.existsSync(path.join(DIR, 'instalacja.txt')));
  const config = fs.readFileSync(path.join(DIR, 'config.php'), 'utf8');
  sprawdz('w config.php nie ma tokenu n8n otwartym tekstem (tylko skrót)', !config.includes(token) && config.includes('n8n_token_hash'));
  r = await api('instaluj', formularz);
  sprawdz('drugi raz instalator nie działa', r.code !== 200 || !r.ok, r);
  r = await api('status');
  sprawdz('po instalacji → ekran logowania', r.stage === 'login' && r.configured === true, r);
  r = await api('login', { login: 'bok', password: 'haslo-bok-123456' });
  sprawdz('osoba z BOK: pierwsze logowanie → kod QR', r.stage === 'enroll' && !!r.secret, r);
  r = await api('verify', { code: totp(r.secret) });
  sprawdz('osoba z BOK zalogowana jako BOK', r.stage === 'ok' && r.user?.rola === 'bok', r);
  const n = await fetch(`${BASE}?action=n8n_ingest`, { method: 'POST', headers: { 'X-Forwarded-Proto': 'https', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ sprawa_id: 'allegro|thread|x', msg_id: 'x1', kolejka: 'wysylka', kanal: 'allegro', konto: 'allegro@twojafirma.pl', kanal_odpowiedzi: 'mail', do_kogo: 'a@example.com', temat: 'Zażółć gęślą jaźń 📦', tresc: 'Treść z polskimi znakami: ąęśćżźół' }) }).then((x) => x.json());
  sprawdz('token z instalatora działa dla n8n', n.ok && n.status === 'do_odpisania', n);
  r = await api('rozmowy');
  sprawdz('polskie znaki i emoji zapisane w MySQL bez zmian (utf8mb4)', r.rozmowy?.[0]?.temat === 'Zażółć gęślą jaźń 📦', r.rozmowy?.[0]);
} finally {
  srv.kill();
  fs.rmSync(TMP, { recursive: true, force: true });
}
// Liczą się tylko komunikaty z NASZEGO kodu — nie ostrzeżenia samego PHP na serwerze CI (np. JIT/xdebug).
const naszeBledy = log.split('\n').filter((l) => /Fatal|Warning|Notice|Deprecated/.test(l) && /\/bok\/|_lib|index\.php|lokalnie\.php/.test(l));
if (naszeBledy.length) { console.log(naszeBledy.join('\n')); zle++; }
console.log(zle ? `\n${zle} niezgodności` : '\nwszystko zgodne');
process.exit(zle ? 1 : 0);
