// Uso: node scripts/adm-hash.mjs "sua senha"
// Gera o hash para os Secrets ADM_PASSWORD_HASH e GPT_PASSWORD_HASH. Roda só no seu computador.
const pw = process.argv[2];
if (!pw) {
  console.error('Use: node scripts/adm-hash.mjs "sua senha"');
  process.exit(1);
}
const iterations = 100000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256));
const b64 = (u) => Buffer.from(u).toString('base64');
console.log(`pbkdf2$${iterations}$${b64(salt)}$${b64(bits)}`);
