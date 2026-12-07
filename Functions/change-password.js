import { configOk, json, readJson, hasSession, checkToken, getCookie, hashPassword, clearCookie } from '../../_shared/adm.js';

// Troca a senha ADM. Exige sessão ADM + autorização GPT recente (cookie adm_g).
export async function onRequestPost({ request, env }) {
  if (!configOk(env)) return json({ error: 'config' }, 500);
  if (!(await hasSession(env, request))) return json({ error: 'session' }, 403);
  if (!(await checkToken(env, getCookie(request, 'adm_g'), 'g'))) return json({ error: 'auth' }, 401);

  const body = await readJson(request);
  const a = body && typeof body.newPassword === 'string' ? body.newPassword : '';
  const b = body && typeof body.confirm === 'string' ? body.confirm : '';
  if (a.length < 6 || a.length > 200 || a !== b) return json({ error: 'invalid' }, 400);

  await env.ADM_KV.put('pw:adm', await hashPassword(a));
  const ver = Number((await env.ADM_KV.get('pw:ver')) || 0) + 1;
  await env.ADM_KV.put('pw:ver', String(ver)); // invalida todas as sessões antigas

  return json({ ok: true }, 200, [clearCookie('adm_s'), clearCookie('adm_g')]);
}
