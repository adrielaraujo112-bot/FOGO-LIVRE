# Painel ADM — configuração

## 1. Arquivos
- `index.html` substitui o seu atual.
- Pasta `functions/` vai na RAIZ do projeto do Cloudflare Pages (a mesma pasta de deploy do site).
- Pasta `scripts/` NÃO vai para o site. Use só no seu computador.

## 2. KV (contagem de tentativas e senha trocada)
Cloudflare → Workers & Pages → KV → criar namespace (ex.: `fire-zone-adm`).
Depois, no projeto Pages: Settings → Functions → KV namespace bindings → variável **ADM_KV** apontando para esse namespace.

## 3. Gerar os valores (no seu computador, com Node 18+)
```
node scripts/adm-hash.mjs "Neymar77"        → valor de ADM_PASSWORD_HASH
node scripts/adm-hash.mjs "GPT"             → valor de GPT_PASSWORD_HASH
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   → SESSION_SECRET
node scripts/adm-signing-key.mjs            → valor de ADM_SIGNING_KEY (linha inteira)
```
Estes valores NÃO são senhas em texto: são hashes ou chaves. Não cole as senhas em nenhum arquivo.

## 4. Secrets no Cloudflare
Pages → seu projeto → Settings → Environment variables → adicionar como **Secret** (produção):
- `SESSION_SECRET`
- `ADM_PASSWORD_HASH`
- `GPT_PASSWORD_HASH`
- `ADM_SIGNING_KEY`

Depois, faça um novo deploy (os Secrets só valem no deploy seguinte).

## 5. Supabase
Nada precisa ser alterado para o painel ADM. A tabela `friend_mail` e as regras atuais continuam como estão.

## 6. Teste
1. Abrir o jogo, clicar em 🛡 ADM → aparece a tela preta com a senha.
2. Senha errada → "Senha incorreta". Cinco erros seguidos → bloqueio de 15 min.
3. Senha `Neymar77` → abre o painel idêntico ao anterior.
4. Gerar um codiguin → resgatar em outra conta → recebe a recompensa.
5. Presentear / banir → chega no destinatário.
6. 🔐 ALTERAR SENHA ADM → senha `GPT` → nova senha → confirmar → painel pede login com a nova senha.

## Observações
- Os jogadores precisam recarregar o jogo com o `index.html` novo para os presentes e codiguins validarem.
- A aba 🔥 Owner e o gerador 🔑 Códigos continuam como estavam.
- As senhas `Neymar77` e `GPT` apareceram em texto na conversa e no HTML antigo. Depois de testar, troque a senha ADM pelo próprio painel.
