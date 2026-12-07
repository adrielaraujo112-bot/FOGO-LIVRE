import { configOk, json, readJson, clientIp, lockedMinutes, recordFail, clearFails, verifyPassword, makeToken, setCookie, hasSession } from '../../_shared/adm.js';

// Senha GPT: autoriza somente a troca da senha ADM. Exige sessão ADM ativa.
export async function onRequestPost({ request, env }) {
  if (!configOk(env)) return json({ error: 'config' }, 500);
  if (!(await hasSession(env, request))) return json({ error: 'session' }, 403);

  const key = 'rl:gpt:' + clientIp(request);
  const wait = await lockedMinutes(env, key);
  if (wait) return json({ error: 'locked', minutes: wait }, 429);

  const body = await readJson(request);
  const password = body && typeof body.password === 'string' ? body.password.slice(0, 200) : '';
  if (!password || !(await verifyPassword(password, env.GPT_PASSWORD_HASH))) {
    await recordFail(env, key);
    return json({ error: 'wrong' }, 401);
  }
  await clearFails(env, key);
  const token = await makeToken(env, 'g', 300);
  return json({ ok: true }, 200, [setCookie('adm_g', token, 300)]);
}
