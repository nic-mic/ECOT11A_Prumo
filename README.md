# Prumo

**Sistema web de administração de obras civis** — cadastro de obras e etapas, acompanhamento do progresso e controle de estoque de materiais, com acesso separado por perfil (Administrador, Almoxarife e Trabalhador de Campo).

| | |
|---|---|
| **Autora** | Nicole Micheletti |
| **Disciplina** | ECOT11A — Laboratório de Engenharia de Software I |
| **Instituição** | Universidade Federal de Itajubá (UNIFEI) |
| **Professor** | Edvard |

**🔗 Aplicação online: https://prumo-7hxv.onrender.com**
Entre com uma conta de demonstração — `carla@prumo.local` (Almoxarife) ou `joao@prumo.local` (Trabalhador de Campo), senha `prumo2026`. No plano gratuito do Render o serviço "dorme" sem uso: o primeiro acesso pode levar até um minuto.

![Painel do Prumo](docs/telas/02-painel.png)

---

## Sobre o projeto

Em obras de pequeno e médio porte, o andamento das etapas e o estoque de materiais costumam ser controlados em planilhas, cadernos e mensagens soltas. Isso gera retrabalho, compra de material em cima da hora e pouca visibilidade de quais obras estão atrasadas.

O Prumo centraliza essas informações em um só lugar:

- cada **obra** tem suas **etapas**, com peso no progresso total, responsável e status — o percentual concluído é calculado automaticamente;
- o **almoxarifado** registra entradas e saídas de material, sempre vinculando a saída à obra que consumiu, e avisa quando um item está abaixo do estoque mínimo ou zerado;
- o **painel** resume tudo: obras em execução, obras por status, materiais em alerta e equipe ativa.

O nome vem do **prumo**, ferramenta de construção formada por um peso preso a um fio, que indica a vertical perfeita e garante que paredes e estruturas fiquem alinhadas — assim como o sistema busca dar precisão e controle ao andamento da obra.

## Funcionalidades

### Por perfil

| Funcionalidade | Administrador | Almoxarife | Trabalhador |
|---|:---:|:---:|:---:|
| Painel: obras em execução e gráfico por status | ✅ | ✅ | ✅ |
| Painel: alertas de estoque | ✅ | ✅ | — |
| Painel: equipe ativa | ✅ | — | — |
| Consultar obras e etapas | ✅ | ✅ | ✅ |
| Cadastrar, editar, excluir e concluir obras; gerenciar etapas | ✅ | — | — |
| Atualizar o status das etapas | ✅ | — | ✅ |
| Almoxarifado (materiais, entradas e saídas) | ✅ | ✅ | — |
| Gestão de usuários (criar, alterar perfil, ativar/desativar) | ✅ | — | — |
| Perfil próprio (dados, senha, foto, tema claro/escuro) | ✅ | ✅ | ✅ |

### Regras de negócio

- **Bloqueio de login:** após 5 tentativas incorretas seguidas, a conta fica bloqueada por 15 minutos. A tela de login avisa a regra a cada senha errada e, durante o bloqueio, mostra a partir de que horas é possível tentar de novo.
- **Cadastro público** (`/cadastro`) sempre cria a conta como *Trabalhador* — outros perfis só são atribuídos pelo administrador.
- **Conta criada pelo administrador** não tem senha: o próprio usuário a define por um **link de ativação** válido por 48 horas, que só pode ser usado uma vez.
- O administrador **não pode alterar o próprio perfil nem desativar a própria conta** (evita ficar sem nenhum administrador).
- A **soma dos pesos das etapas** de uma obra não pode passar de 100%; o progresso conta a etapa concluída inteira e a etapa em andamento pela metade.
- O **status da obra** é sugerido automaticamente pelas etapas; uma obra **só pode ser concluída** quando todas as etapas estiverem concluídas, e obra concluída não recebe etapa nova.
- **Saída de material** exige a obra de destino e **nunca deixa o estoque negativo** — garantido também com saídas simultâneas (transação no banco).
- Obra que já **consumiu material** não pode ser excluída (preserva o histórico de estoque).

## Telas

| Login | Obras |
|---|---|
| ![Login](docs/telas/01-login.png) | ![Lista de obras](docs/telas/03-obras.png) |
| **Detalhe da obra (etapas)** | **Almoxarifado** |
| ![Detalhe da obra](docs/telas/04-obra-detalhe.png) | ![Almoxarifado](docs/telas/05-almoxarifado.png) |
| **Usuários** | **Perfil** |
| ![Usuários](docs/telas/06-usuarios.png) | ![Perfil](docs/telas/07-perfil.png) |
| **Tema escuro** | **Página de erro** |
| ![Painel no tema escuro](docs/telas/08-painel-escuro.png) | ![Página de erro](docs/telas/10-pagina-erro.png) |

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Servidor | Node.js 20 + Express 4 |
| Interface | EJS (renderização no servidor, sem etapa de build) + CSS próprio com tema claro/escuro |
| Banco de dados | PostgreSQL 16, acessado com SQL puro (`pg`), sem ORM |
| Autenticação | Sessão (`express-session`) + senhas com hash `bcryptjs` |
| Upload de foto | `multer` |
| Testes | Jest (unidade) + Supertest (integração com banco real) |
| Ambiente | Docker e Docker Compose |

## Arquitetura

Aplicação monolítica em camadas (padrão MVC com camada de serviço):

```
Navegador ──HTTP──▶ routes/ ──▶ controllers/ ──▶ services/ ──▶ repositories/ ──▶ PostgreSQL
                       │              │              (regras de      (SQL puro)
                  middlewares/     views/ (EJS)       negócio)
             (login, perfil, erros)
```

- **routes** — mapeiam URLs para os controllers e aplicam os middlewares de autenticação (`requireAuth`) e de permissão por perfil (`requireRole`).
- **controllers** — leem a requisição, chamam o serviço e escolhem a view ou o redirecionamento.
- **services** — concentram as regras de negócio; recebem o repositório por injeção de dependência, o que permite testá-los sem banco.
- **repositories** — únicas peças que falam SQL.
- **middlewares/tratarErros** — qualquer falha vira uma página de erro amigável (404/403/500), sem derrubar o servidor.

## Como executar localmente

**Requisitos:** [Docker](https://docs.docker.com/get-docker/) com Docker Compose. Para rodar os testes fora do container, também [Node.js 20+](https://nodejs.org/).

```bash
git clone https://github.com/nic-mic/ECOT11A_Prumo.git
cd ECOT11A_Prumo
cp .env.example .env

docker compose up -d --build              # sobe o app e o PostgreSQL (o schema é criado automaticamente)
docker compose exec app npm run seed      # cria o usuário administrador
docker compose exec app npm run seed:demo # (opcional) carrega dados de demonstração
```

Acesse **http://localhost:3000**.

### Contas de acesso

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | `admin@prumo.local` | `admin123` no ambiente local; na versão online, senha definida no deploy |
| Almoxarife *(demonstração)* | `carla@prumo.local` | `prumo2026` |
| Trabalhador *(demonstração)* | `joao@prumo.local` | `prumo2026` |

As contas de demonstração só existem depois do `npm run seed:demo`, que carrega 5 funcionários, 5 obras (uma em cada status, inclusive atrasada), 10 materiais (com estoque ok, baixo e zerado) e o histórico de movimentações. O script só roda em banco vazio, então nunca duplica dados.

### Comandos úteis

```bash
docker compose logs -f app   # acompanhar os logs
docker compose down          # parar
docker compose down -v       # parar e APAGAR o banco (necessário ao alterar src/db/schema.sql)
```

## Deploy (Render)

O arquivo [`render.yaml`](render.yaml) descreve a publicação no [Render](https://render.com) como *Blueprint*: um banco PostgreSQL e um serviço web Node, ambos no plano gratuito. Para publicar: **New → Blueprint**, escolher este repositório e informar a senha do administrador (`SEED_ADMIN_SENHA`) quando o painel pedir.

A cada inicialização, `npm run start:render` aplica o schema (`src/db/migrar.js`, seguro de repetir), garante o usuário administrador e carrega os dados de demonstração se o banco estiver vazio. Em produção:

- **esqueceu a senha do administrador?** Em *Environment*, defina a nova senha em `SEED_ADMIN_SENHA`, adicione `REDEFINIR_SENHA_ADMIN=true` e salve (o serviço reinicia). Depois de entrar, apague `REDEFINIR_SENHA_ADMIN`, senão a senha volta a ser sobrescrita a cada reinício;
- a senha padrão `admin123` **não é aceita** — sem `SEED_ADMIN_SENHA` o start falha, e a senha nunca vai para o log;
- o cookie de sessão é `Secure`/`HttpOnly`/`SameSite=Lax`, atrás do proxy HTTPS do Render;
- no plano gratuito o serviço "dorme" após um tempo sem acesso (o primeiro acesso depois disso demora alguns segundos) e as fotos de perfil enviadas não são permanentes, pois não há disco persistente — em um plano pago, basta montar um disco e apontar `PASTA_AVATARES` para ele.

## Testes

```bash
npm install                  # dependências no host (uma vez)

npm test                     # testes de unidade — não precisam de banco
docker compose up -d db      # os de integração precisam do PostgreSQL rodando
npm run test:integracao      # testes de integração
npm run test:cobertura       # todos + relatório de cobertura (gera coverage/index.html)
```

| Tipo | Quantidade | O que verifica |
|---|---:|---|
| Unidade | 151 | Regras de negócio dos serviços (com repositório falso em memória) e funções utilitárias |
| Integração | 126 | Fluxos completos via HTTP até o banco real: login e bloqueio, permissões por perfil (telas e operações), CRUD de obras/etapas/materiais/usuários, ativação por link, upload de foto, painel, transação de estoque e tratamento de erros |
| **Total** | **277** | Cobertura de **95%** das linhas e **83%** dos ramos de `src/` |

Os testes de integração usam um banco separado (`prumo_test`), recriado a cada execução a partir de `src/db/schema.sql`. Uma trava recusa qualquer banco cujo nome não termine em `_test`, então o banco de desenvolvimento nunca é apagado. O comando de cobertura falha se ela cair abaixo de 90% das linhas ou 80% dos ramos.

## Variáveis de ambiente

| Variável | Padrão | Para que serve |
|---|---|---|
| `DATABASE_URL` | — | Conexão com o PostgreSQL |
| `SESSION_SECRET` | valor de desenvolvimento | Assinatura do cookie de sessão — **troque em produção** |
| `PORT` | `3000` | Porta HTTP |
| `NODE_ENV` | — | `production` ativa cookie seguro e exige `SEED_ADMIN_SENHA` |
| `PASTA_AVATARES` | `public/uploads/avatars` | Onde ficam as fotos de perfil (em produção, aponte para um disco persistente) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_SENHA` / `SEED_ADMIN_NOME` | `admin@prumo.local` / `admin123` / `Administrador` | Conta criada pelo `npm run seed` (em produção a senha é obrigatória) |
| `REDEFINIR_SENHA_ADMIN` | — | Com `true`, o próximo start grava a senha de `SEED_ADMIN_SENHA` no administrador já existente e desbloqueia a conta (recuperação de acesso; remova depois de usar) |
| `SEED_DEMO_SENHA` | `prumo2026` | Senha das contas de demonstração |
| `TEST_DATABASE_URL` | `postgres://prumo:prumo@localhost:5432/prumo_test` | Banco dos testes de integração (precisa terminar em `_test`) |

## Estrutura de pastas

```
src/
├── app.js, server.js     configuração do Express e inicialização
├── routes/               rotas por área (auth, obras, almoxarifado, usuários, perfil, painel)
├── controllers/          tratamento das requisições
├── services/             regras de negócio
├── repositories/         acesso ao banco (SQL)
├── middlewares/          autenticação, permissão por perfil, upload, tratamento de erros
├── utils/                cálculos e formatações (status, progresso, datas, gráfico)
├── views/                telas EJS e partials reutilizáveis
└── db/                   schema.sql, conexão, aplicação do schema (migrar.js) e scripts de seed
public/                   CSS (tokens de tema), JavaScript do navegador e marca
tests/unit/               testes de unidade
tests/integration/        testes de integração (Supertest + PostgreSQL)
docs/telas/               capturas de tela usadas neste README
```
