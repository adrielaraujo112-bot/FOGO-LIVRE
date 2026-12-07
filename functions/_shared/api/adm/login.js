import { configOk, json, readJson, clientIp, lockedMinutes, recordFail, clearFails, verifyPassword, makeToken, setCookie } from '../../_shared/adm.js';

export async function onRequestPost({ request, env }) {
  if (!configOk(env)) return json({ error: 'config' }, 500);
  const key = 'rl:login:' + clientIp(request);
  const wait = await lockedMinutes(env, key);
  if (wait) return json({ error: 'locked', minutes: wait }, 429);

  const body = await readJson(request);
  const password = body && typeof body.password === 'string' ? body.password.slice(0, 200) : '';
  const stored = (await env.ADM_KV.get('pw:adm')) || env.ADM_PASSWORD_HASH;

  if (!password || !(await verifyPassword(password, stored))) {
    await recordFail(env, key);
    return json({ error: 'wrong' }, 401);
  }
  await clearFails(env, key);
  const token = await makeToken(env, 's', 12 * 3600);
  return json({ ok: true }, 200, [setCookie('adm_s', token, 12 * 3600)]);
}
