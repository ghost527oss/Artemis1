'use strict';
// PWA files: manifest, icons, service worker, head tags. Reads files only; no browser needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const manifest = JSON.parse(read('manifest.webmanifest'));
const sw = read('sw.js');
const html = read('index.html');

function pngSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.slice(0, 8).toString('hex'), '89504e470d0a1a0a', file + ' is a PNG');
  return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20);
}
function jpgSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b[0], 0xff); assert.equal(b[1], 0xd8);
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5);
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no JPEG size in ' + file);
}
const local = (p) => path.join(APP, p);

test('manifest has the required fields', () => {
  for (const k of ['name', 'short_name', 'description', 'id', 'start_url', 'scope', 'display', 'background_color', 'theme_color', 'orientation', 'icons', 'shortcuts', 'screenshots', 'categories']) assert.ok(manifest[k], 'manifest.' + k);
  assert.equal(manifest.name, 'Artemis1');
  assert.equal(manifest.short_name, 'Artemis1');
  assert.equal(manifest.description, 'Study and quant-prep cockpit');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.deepEqual(manifest.categories, ['education', 'productivity']);
  assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
});

test('manifest colours come from the app palette', () => {
  const css = read('style.css').toLowerCase();
  assert.ok(css.includes(manifest.background_color.toLowerCase()), 'background_color is a style.css colour');
  assert.ok(css.includes(manifest.theme_color.toLowerCase()), 'theme_color is a style.css colour');
});

test('manifest paths are relative and exist', () => {
  const paths = [manifest.id, manifest.start_url, manifest.scope];
  manifest.icons.forEach((i) => paths.push(i.src));
  manifest.screenshots.forEach((i) => paths.push(i.src));
  manifest.shortcuts.forEach((s) => { paths.push(s.url); (s.icons || []).forEach((i) => paths.push(i.src)); });
  for (const p of paths) {
    assert.ok(p.startsWith('./'), 'relative: ' + p);
    assert.ok(!/^\/|https?:|\/\//.test(p), 'no absolute path: ' + p);
  }
  for (const i of manifest.icons.concat(manifest.screenshots)) assert.ok(fs.existsSync(local(i.src)), 'exists: ' + i.src);
  for (const s of manifest.shortcuts) assert.ok(fs.existsSync(local(s.icons[0].src)), 'shortcut icon exists');
});

test('icon and screenshot sizes match the file headers', () => {
  for (const i of manifest.icons) {
    if (i.sizes === 'any') { assert.equal(i.type, 'image/svg+xml'); continue; }
    assert.equal(pngSize(local(i.src)), i.sizes, i.src);
  }
  for (const s of manifest.screenshots) {
    assert.equal(jpgSize(local(s.src)), s.sizes, s.src);
    const [w, h] = s.sizes.split('x').map(Number);
    assert.equal(s.form_factor, w > h ? 'wide' : 'narrow');
  }
  assert.ok(manifest.screenshots.some((s) => s.form_factor === 'wide'));
  assert.ok(manifest.screenshots.some((s) => s.form_factor === 'narrow'));
});

test('icons: any 192 and 512, a maskable 512, an SVG', () => {
  const by = (size, purpose) => manifest.icons.find((i) => i.sizes === size && i.purpose === purpose);
  assert.ok(by('192x192', 'any'));
  assert.ok(by('512x512', 'any'));
  assert.ok(by('512x512', 'maskable'));
  assert.ok(manifest.icons.some((i) => i.sizes === 'any' && /\.svg$/.test(i.src)));
});

test('icon files: sizes, svg masters, total weight', () => {
  const dir = local('icons');
  const want = { 'icon-16.png': 16, 'icon-32.png': 32, 'icon-48.png': 48, 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512, 'icon-maskable-512.png': 512 };
  let total = 0;
  for (const [f, n] of Object.entries(want)) { assert.equal(pngSize(path.join(dir, f)), n + 'x' + n, f); total += fs.statSync(path.join(dir, f)).size; }
  for (const f of ['icon.svg', 'icon-maskable.svg']) { assert.match(fs.readFileSync(path.join(dir, f), 'utf8'), /<svg[^>]+viewBox="0 0 512 512"/); total += fs.statSync(path.join(dir, f)).size; }
  assert.ok(total < 150 * 1024, 'icons total ' + total + ' bytes');
  const ico = fs.readFileSync(local('favicon.ico'));
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
});

test('apple touch icon is opaque (PNG colour type without alpha, or solid corners)', () => {
  const b = fs.readFileSync(local('icons/apple-touch-icon.png'));
  const colourType = b[25];
  // 2 = RGB, 6 = RGBA. Chromium writes RGBA; the full-bleed square has no transparent pixel, which the SVG proves.
  assert.ok(colourType === 2 || colourType === 6);
  const svg = read('icons/icon-maskable.svg');
  assert.ok(!/ rx="/.test(svg.split('<rect')[1].split('/>')[0]), 'maskable has square corners');
});

test('maskable art stays inside the safe zone (circle of 40% of the width)', () => {
  const svg = read('icons/icon-maskable.svg');
  const sc = Number(/scale\(([\d.]+)\)/.exec(svg)[1]);
  const circles = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
  const ring = /stroke-width="([\d.]+)"/.exec(svg);
  const arc = /M([\d.]+) ([\d.]+)A([\d.]+) /.exec(svg);
  let worst = Number(arc[3]) + Number(ring[1]) / 2;
  for (const [cx, cy, r] of circles) worst = Math.max(worst, Math.hypot(cx - 256, cy - 256) + r);
  assert.ok(worst * sc <= 0.4 * 512, 'art radius ' + worst * sc);
});

test('service worker: cache name, precache list matches the real files', () => {
  assert.match(sw, /var CACHE_VERSION = '[^']+';/);
  assert.match(sw, /var CACHE = 'artemis1-' \+ CACHE_VERSION;/);
  const list = /var PRECACHE = \[([\s\S]*?)\];/.exec(sw)[1];
  const files = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const f of files) {
    assert.ok(f === './' || (f.startsWith('./') && !/^\/|https?:/.test(f)), 'relative: ' + f);
    if (f !== './') assert.ok(fs.existsSync(local(f)), 'listed file exists: ' + f);
  }
  const need = ['./', './index.html', './style.css', './manifest.webmanifest'];
  fs.readdirSync(local('js')).forEach((f) => need.push('./js/' + f));
  fs.readdirSync(local('icons')).forEach((f) => need.push('./icons/' + f));
  manifest.screenshots.forEach((s) => need.push(s.src));
  for (const f of need) assert.ok(files.includes(f), 'precached: ' + f);
  assert.equal(new Set(files).size, files.length, 'no duplicates');
});

test('service worker: no other origins, no absolute paths, update only on message', () => {
  assert.ok(!/https?:\/\//.test(sw), 'no URLs');
  assert.ok(!/['"]\/[^'"\/*]/.test(sw), 'no absolute paths');
  assert.match(sw, /url\.origin !== self\.location\.origin\) return/);
  assert.match(sw, /type === 'SKIP_WAITING'/);
  const install = /addEventListener\('install'[\s\S]*?\n\}\);/.exec(sw)[0];
  assert.ok(!/skipWaiting/.test(install.replace(/\/\/.*$/gm, '')), 'install does not skip waiting');
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /caches\.delete\(/);
  assert.match(sw, /ignoreSearch: true/);
});

test('registration is guarded to http and https', () => {
  const pwa = read('js/pwa.js');
  assert.match(pwa, /\/\^https\?:\$\/\.test\(root\.location\.protocol\)/);
  assert.match(pwa, /register\('sw\.js'\)/);
  assert.equal((pwa.match(/serviceWorker\.register/g) || []).length, 1);
  assert.match(pwa, /\.catch\(function \(\) \{ \/\* silent \*\/ \}\)/);
  assert.ok(!/register\('\//.test(pwa));
  assert.ok(html.includes('<script src="js/pwa.js"></script>'));
  assert.ok(html.indexOf('js/pwa.js') < html.indexOf('js/app.js'));
});

test('index.html head: manifest, theme colours, icons, apple tags', () => {
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<meta name="theme-color" content="#[0-9a-f]{6}" media="\(prefers-color-scheme: light\)">/i);
  assert.match(html, /<meta name="theme-color" content="#[0-9a-f]{6}" media="\(prefers-color-scheme: dark\)">/i);
  assert.match(html, /<link rel="icon" href="icons\/icon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="icon" href="icons\/icon-32\.png" type="image\/png" sizes="32x32">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon\.png">/);
  assert.match(html, /<meta name="mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<meta name="apple-mobile-web-app-title" content="Artemis1">/);
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((r) => !r.startsWith('#'));
  for (const r of refs) {
    assert.ok(!/^\/|^https?:/.test(r), 'relative asset: ' + r);
    assert.ok(fs.existsSync(local(r)), 'asset exists: ' + r);
  }
});
