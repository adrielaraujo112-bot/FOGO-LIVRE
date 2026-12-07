// Helpers do painel ADM (Cloudflare Pages Functions). Nada aqui vai para o navegador.
const enc = new TextEncoder();
const dec = new TextDecoder();
const PBKDF2_ITER = 100000; // limite do WebCrypto no Cloudflare Workers
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

export function json(data, status = 200, cookies = []) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(data), { status, headers });
}

export function configOk(env) {
  return !!(env && env.SESSION_SECRET && env.ADM_KV && env.ADM_PASSWORD_HASH
    && env.GPT_PASSWORD_HASH && env.ADM_SIGNING_KEY);
}

export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

export async function readJson(request) {
  try { return await request.json(); } catch (e) { return null; }
}

// ---- base64 ----
function toB64(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function toB64Url(bytes) {
  return toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64Url(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return fromB64(s);
}

// ---- senhas (PBKDF2-SHA256) ----
async function derive(password, salt, iterations, length) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, length * 8);
  return new Uint8Array(bits);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await derive(password, salt, PBKDF2_ITER, 32);
  return `pbkdf2$${PBKDF2_ITER}$${toB64(salt)}$${toB64(bits)}`;
}

export async function verifyPassword(password, stored) {
  try {
    if (typeof password !== 'string' || typeof stored !== 'string') return false;
    const parts = stored.split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const iterations = parseInt(parts[1], 10);
    if (!iterations || iterations > 1000000) return false;
    const salt = fromB64(parts[2]);
    const expected = fromB64(parts[3]);
    const actual = await derive(password, salt, iterations, expected.length);
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= actual[i] ^ expected[i];
    return diff === 0;
  } catch (e) {
    return false;
  }
}

// ---- tokens de sessão (HMAC-SHA256, assinados com SESSION_SECRET) ----
async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function currentVersion(env) {
  return Number((await env.ADM_KV.get('pw:ver')) || 0);
}

export async function makeToken(env, kind, ttlSeconds) {
  const payload = toB64Url(enc.encode(JSON.stringify({
    k: kind,
    v: await currentVersion(env),
    exp: Date.now() + ttlSeconds * 1000,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET), enc.encode(payload));
  return `${payload}.${toB64Url(sig)}`;
}

export async function checkToken(env, token, kind) {
  try {
    if (!token || typeof token !== 'string') return false;
    const dot = token.indexOf('.');
    if (dot < 1) return false;
    const payload = token.slice(0, dot);
    const sig = fromB64Url(token.slice(dot + 1));
    const valid = await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET), sig, enc.encode(payload));
    if (!valid) return false;
    const data = JSON.parse(dec.decode(fromB64Url(payload)));
    return data.k === kind && data.exp > Date.now() && data.v === await currentVersion(env);
  } catch (e) {
    return false;
  }
}

// ---- cookies ----
export function getCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function setCookie(name, value, maxAgeSeconds) {
  return `${name}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearCookie(name) {
  return setCookie(name, '', 0);
}

export async function hasSession(env, request) {
  return checkToken(env, getCookie(request, 'adm_s'), 's');
}

// ---- limite de tentativas (por IP, guardado no KV) ----
export async function lockedMinutes(env, key) {
  const raw = await env.ADM_KV.get(key);
  if (!raw) return 0;
  const o = JSON.parse(raw);
  if (o.until && o.until > Date.now()) return Math.ceil((o.until - Date.now()) / 60000);
  return 0;
}

export async function recordFail(env, key) {
  const raw = await env.ADM_KV.get(key);
  let o = raw ? JSON.parse(raw) : { n: 0 };
  o.n = (o.n || 0) + 1;
  if (o.n >= MAX_FAILS) o = { n: 0, until: Date.now() + LOCK_MS };
  await env.ADM_KV.put(key, JSON.stringify(o), { expirationTtl: 3600 });
}

export async function clearFails(env, key) {
  await env.ADM_KV.delete(key);
}

// ---- assinatura dos comandos ADM (mesmo formato que o jogo já verifica) ----
export async function signMessage(env, text) {
  const key = await crypto.subtle.importKey(
    'jwk', JSON.parse(env.ADM_SIGNING_KEY), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(text));
  return toB64(sig);
}

export function publicJwk(env) {
  const j = JSON.parse(env.ADM_SIGNING_KEY);
  return { kty: 'EC', crv: 'P-256', x: j.x, y: j.y };
                                             }
    
