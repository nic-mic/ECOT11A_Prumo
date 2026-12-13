# Prumo

Sistema web de administração de obras civis: cadastro de obras e etapas, acompanhamento do progresso e controle de estoque de materiais, com acesso por perfil (Administrador, Almoxarife e Trabalhador de Campo).

Projeto da disciplina ECOT11A, Laboratório de Engenharia de Software I (UNIFEI), Prof. Edvard.
Autora: Nicole Micheletti.

**Aplicação online:** https://prumo-7hxv.onrender.com

No plano gratuito do Render o serviço hiberna sem uso, então o primeiro acesso pode levar até um minuto. Contas de demonstração: `carla@prumo.local` (Almoxarife) e `joao@prumo.local` (Trabalhador de Campo), senha `prumo2026`.

## Funcionalidades

- Login com bloqueio de 15 minutos após 5 tentativas incorretas seguidas, avisado na tela
- Cadastro público (sempre como Trabalhador) e criação de usuários pelo administrador, com ativação por link (o administrador pode gerar um novo se o primeiro se perder ou expirar)
- Obras com etapas, peso de cada etapa no progresso e status calculado automaticamente
- Almoxarifado com entradas e saídas de material, saída sempre vinculada a uma obra e alerta de estoque baixo
- Painel com resumo das obras, gráfico por status e alertas de estoque
- Perfil do usuário com troca de dados, senha, foto e tema claro/escuro

| Funcionalidade | Administrador | Almoxarife | Trabalhador |
|---|:---:|:---:|:---:|
| Painel | sim | sim | sim |
| Consultar obras e etapas | sim | sim | sim |
| Gerenciar obras e etapas | sim | não | não |
| Atualizar status das etapas | sim | não | sim |
| Almoxarifado | sim | sim | não |
| Gerenciar usuários | sim | não | não |
| Editar o próprio perfil | sim | sim | sim |

## Regras de negócio

**Obras e etapas**
- Toda obra começa como "Planejada", e o prazo final não pode ser anterior ao início.
- A soma dos pesos das etapas de uma obra não passa de 100%. No progresso, etapa concluída conta o peso inteiro e etapa em andamento conta metade.
- O status da obra acompanha o das etapas. "Atrasada" é marcada pelo administrador e se mantém até todas as etapas terminarem ou ele trocar o status.
- Uma obra só pode ser concluída sem etapas pendentes e, depois de concluída, não recebe novas etapas.
- Obra com saída de material registrada não pode ser excluída.

**Estoque**
- A quantidade só muda por entrada ou saída, e o estoque nunca fica negativo, mesmo com saídas simultâneas.
- O código do material é único, sem diferenciar maiúsculas de minúsculas.
- O material fica em alerta quando a quantidade está abaixo do mínimo ou zerada.

**Usuários e acesso**
- O administrador não define a senha de ninguém: cada pessoa cria a sua por um link válido por 48 horas.
- O administrador não pode alterar o próprio perfil nem desativar a própria conta.
- Conta desativada perde o acesso imediatamente, mesmo com a sessão aberta.

## Tecnologias

Node.js 20, Express, EJS (renderização no servidor), PostgreSQL 16 com `pg` (SQL puro), `express-session`, `bcryptjs`, `multer`, Jest, Supertest e Docker Compose. Publicado no Render.

## Como executar

Requisitos: Docker com Docker Compose. Para rodar os testes fora do contêiner, também Node.js 20.

```bash
git clone https://github.com/nic-mic/ECOT11A_Prumo.git
cd ECOT11A_Prumo
cp .env.example .env

docker compose up -d --build              # sobe a aplicação e o banco
docker compose exec app npm run seed      # cria o administrador
docker compose exec app npm run seed:demo # opcional: dados de demonstração
```

Acesse http://localhost:3000 e entre com `admin@prumo.local` / `admin123`.

Para parar: `docker compose down`. Para apagar também o banco (necessário ao alterar `src/db/schema.sql`): `docker compose down -v`.

## Testes

```bash
npm install
npm test                    # unidade, não precisa de banco
docker compose up -d db
npm run test:integracao     # integração, contra um banco prumo_test
npm run test:cobertura      # todos, com relatório em coverage/
```

São 388 testes (175 de unidade e 213 de integração), com cobertura de 97% das linhas e 91% dos ramos. O comando de cobertura falha abaixo de 90% das linhas ou 80% dos ramos.

## Deploy

O arquivo `render.yaml` descreve o serviço web e o banco no Render (New > Blueprint). A cada inicialização, o schema é aplicado, o administrador é garantido e os dados de demonstração são carregados se o banco estiver vazio.

Em produção, a senha do administrador e os demais segredos são configurados no painel do Render e não ficam no repositório. As configurações aceitas estão em `.env.example`.

## Estrutura de pastas

```
src/
  app.js, server.js   configuração do Express e inicialização
  routes/             rotas por área
  controllers/        tratamento das requisições
  services/           regras de negócio
  repositories/       acesso ao banco (SQL)
  middlewares/        autenticação, permissão, upload e erros
  utils/              cálculos e formatações
  views/              telas EJS e partials
  db/                 schema, conexão e scripts de seed
public/               CSS, JavaScript do navegador e marca
tests/
  unit/               testes de unidade
  integration/        testes de integração
```
