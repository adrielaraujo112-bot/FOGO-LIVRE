// Uso: node scripts/adm-signing-key.mjs
// Gera a chave de assinatura dos comandos ADM. Cole a linha inteira no Secret ADM_SIGNING_KEY.
const { privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
console.log(JSON.stringify(await crypto.subtle.exportKey('jwk', privateKey)));
