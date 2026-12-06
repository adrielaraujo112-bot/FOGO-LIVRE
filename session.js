import { configOk, json, hasSession } from '../../_shared/adm.js';

export async function onRequestGet({ request, env }) {
  if (!configOk(env)) return json({ ok: false }, 500);
  return json({ ok: await hasSession(env, request) });
}
