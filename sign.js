import { configOk, json, readJson, hasSession, signMessage } from '../../_shared/adm.js';

// Assina os comandos ADM (codiguins, presentes, bans). Só com sessão ADM ativa.
export async function onRequestPost({ request, env }) {
  if (!configOk(env)) return json({ error: 'config' }, 500);
  if (!(await hasSession(env, request))) return json({ error: 'session' }, 401);

  const body = await readJson(request);
  const d = body && typeof body.d === 'string' ? body.d : '';
  if (!d || d.length > 8000) return json({ error: 'invalid' }, 400);
  return json({ sg: await signMessage(env, d) });
}
