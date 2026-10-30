# Prumo

Sistema web para administração de obras civis — cadastro de obras, acompanhamento de etapas e controle de estoque de materiais, com perfis de Administrador, Almoxarife e Trabalhador de Campo.

> Em desenvolvimento.

## Como executar localmente

Requer Docker e Docker Compose.

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec app npm run seed   # cria o usuário administrador inicial
```

A aplicação fica disponível em http://localhost:3000. O login do usuário criado pelo seed é impresso no terminal (por padrão: `admin@prumo.local` / `admin123` — personalizável via `SEED_ADMIN_EMAIL` e `SEED_ADMIN_SENHA` no `.env`).

## Testes

```bash
npm install
npm test
```
