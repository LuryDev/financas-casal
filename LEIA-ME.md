# Contas a Dois

Sistema web de finanças só para o casal (Luiz e Manuela), feito para o celular primeiro e que também funciona bem no computador.

## O que tem

- **Início**: saldo do casal, resumo do mês, gastos por categoria com limite, pendências e metas.
- **Lançamentos**: despesas e receitas com categoria, conta, quem pagou e como dividir (meio a meio, só de quem pagou, só da outra pessoa ou outra %).
- **Acerto**: quem deve a quem pela divisão, com registro de acertos. Também as **retiradas do caixa do casal**: o que foi retirado, para quê, quanto precisa voltar e as devoluções (total ou parcial) que abatem o valor.
- **Metas**: metas em conjunto com progresso e aportes.
- **Mais**: contas e cartões, categorias com limite mensal, trocar senha e sair.

Não tem gestão individual: tudo é do casal. Acertos e devoluções são só registro (sem cobrança nem PIX).

## Como funciona por dentro

- Site estático (HTML, CSS e JavaScript puro), sem etapa de build. Roda direto na Vercel.
- Banco, login e permissões no **Supabase**. A segurança está na RLS (`supabase/schema.sql`): cada pessoa só enxerga os dados do próprio casal.
- Login por nome (Luiz ou Manuela) e senha. Por trás o app usa os e-mails internos `luiz@casal.app` e `manuela@casal.app` (sem envio de e-mail).

## Estado atual

- Banco: projeto Supabase `financeiro-casal` (tabelas, RLS e as duas contas já criadas). A URL e a chave anon já estão em `js/config.js`.
- Falta publicar: enviar para o GitHub (`LuryDev/financas-casal`) e ligar na Vercel.

## Colocar no ar (passo a passo manual)

1. Crie um projeto no [Supabase](https://supabase.com).
2. No **SQL Editor**, rode `supabase/schema.sql`.
3. Abra `supabase/seed.template.sql`, troque `__SENHA_LUIZ__` e `__SENHA_MANUELA__` pelas senhas reais e rode no SQL Editor. **Não salve as senhas no arquivo nem envie para o Git.**
4. Em **Project Settings → API**, copie a *Project URL* e a chave *anon public* para `js/config.js` (`SUPABASE_URL` e `SUPABASE_ANON_KEY`). A chave anon pode ficar no código; nunca use a `service_role` aqui.
5. Em **Authentication → Sign In / Providers**, desligue *Allow new users to sign up* (só os dois entram).
6. Envie o projeto para o GitHub e importe na [Vercel](https://vercel.com) (Framework: *Other*, sem comando de build).

## Segurança: faça logo no primeiro acesso

- Troque as senhas em **Mais → Trocar senha**. Senhas curtas e óbvias são fáceis de adivinhar e o site é público na internet. Use pelo menos 8 caracteres com letras e números.
- Deixe desligado o cadastro de novos usuários (passo 5).

## Testes

```bash
node tests/logic.test.mjs      # regras de divisão, devolução, saldo, metas
python3 tests/ui_smoke.py      # percorre o app num Chrome sem tela, com banco falso
```

## Rendimento do cofrinho (PagBank)

O PagBank não tem uma forma oficial e gratuita de o sistema ler a conta sozinho, então o app funciona assim:

- **Leitura real:** de vez em quando, abra o objetivo do cofrinho no app do PagBank e registre no sistema dois números: o dinheiro guardado e o "rendeu até o momento" (Início → quadro "Cofrinho" no saldo do casal → Registrar leitura).
- **Estimativa automática:** entre uma leitura e outra, o sistema rende o saldo dia a dia com 130% do CDI (ajustável em Ajustes). O CDI diário vem do Banco Central pelo serviço `api/cdi.js` (função da Vercel).
- **O saldo vem do próprio sistema:** tudo que entra e sai das contas do cofrinho depois da última leitura (receitas, despesas, retiradas e devoluções) é somado sozinho, então você não precisa corrigir nada a cada depósito ou retirada. Por padrão só a "Conta conjunta" conta; cartão de crédito e dinheiro ficam de fora. Em Ajustes dá para escolher quais contas ficam no cofrinho.
- Ao registrar uma leitura nova, o campo "guardado" já vem preenchido com o saldo do sistema; ajuste só se o PagBank mostrar outro valor.
- A estimativa é aproximada: feriados e imposto não entram. O número certo é sempre o da leitura, então registre uma de vez em quando só para conferir.
- Se o Banco Central não responder, dá para informar o CDI anual em Ajustes e a estimativa continua.
- Tabelas no banco: `rendimentos` (leituras) e `cofrinho_config` (% do CDI, CDI anual e contas do cofrinho). Já estão em `supabase/schema.sql`.

## Metas

- **Dinheiro exclusivo:** cada real guardado pertence a uma meta só. O sistema compara o saldo das contas do cofrinho com o que já foi guardado em todas as metas e só deixa guardar o que está "livre" (e no máximo o que falta para a meta). A tela Metas mostra "nas metas" e "livre".
- **Meta batida:** fica verde, não abre mais e comemora com uma animação de parabéns. A comemoração aparece uma vez para cada pessoa do casal: no primeiro acesso depois da conquista, ou na hora, se o app já estiver aberto. Quem já viu fica registrado em `metas.vistas_por`.

## Visual

Roxo-noite e amarelo, com morcegos e raposas desenhados à mão em SVG (`js/bichos.js`, nada de pacote de ilustrações).
Luiz é o morcego (roxo `#6B3FD0`) e Manuela é a raposa (laranja `#E0782A`): aparecem nos avatares, no saldo e nos acertos.
Para mudar cores, edite as variáveis no começo de `css/estilo.css`; as cores das pessoas ficam em `js/config.js` e na tabela `membros`.

## Estrutura

```
index.html            página única
css/estilo.css        visual (paleta nas variáveis do topo)
js/bichos.js          morcegos e raposas em SVG
js/cofrinho.js        rendimento do cofrinho (leituras e estimativa)
js/conquista.js       animação de parabéns de meta batida
js/cdi.js             busca o CDI diário em /api/cdi
api/cdi.js            função da Vercel que lê o CDI no Banco Central
js/logic.js           regras (tudo em centavos)
js/db.js              Supabase
js/estado.js          dados em memória + gravação
js/folhas.js          formulários
js/views/             telas
supabase/schema.sql   tabelas e segurança
supabase/seed.template.sql  casal, contas de login e dados iniciais (modelo)
vercel.json           cabeçalhos de segurança
```
