import { json, publicJwk } from '../../_shared/adm.js';

// Chave PÚBLICA para o jogo verificar as assinaturas. Não contém segredo.
export async function onRequestGet({ env }) {
  if (!env || !env.ADM_SIGNING_KEY) return json({ error: 'config' }, 500);
  return json(publicJwk(env));
}
