import { json, clearCookie } from '../../_shared/adm.js';

export async function onRequestPost() {
  return json({ ok: true }, 200, [clearCookie('adm_s'), clearCookie('adm_g')]);
}
