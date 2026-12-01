-- Prumo - esquema inicial do banco de dados

CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    -- NULL = conta criada pelo administrador, ainda sem senha definida pelo
    -- próprio usuário (ver token_definicao_senha). Login fica bloqueado até lá.
    senha_hash VARCHAR(255),
    perfil VARCHAR(20) NOT NULL CHECK (perfil IN ('administrador', 'almoxarife', 'trabalhador')),
    tentativas_falhas INTEGER NOT NULL DEFAULT 0,
    bloqueado_until TIMESTAMPTZ,
    ativo BOOLEAN NOT NULL DEFAULT true,
    ultimo_login TIMESTAMPTZ,
    foto_url VARCHAR(255),
    data_admissao DATE,
    token_definicao_senha VARCHAR(64) UNIQUE,
    token_definicao_senha_expira TIMESTAMPTZ,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS obras (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(160) NOT NULL,
    endereco VARCHAR(255),
    cidade VARCHAR(100),
    estado CHAR(2),
    anotacoes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'planejada' CHECK (status IN ('planejada', 'andamento', 'atrasada', 'concluida')),
    data_inicio DATE,
    data_fim DATE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS etapas (
    id SERIAL PRIMARY KEY,
    obra_id INTEGER NOT NULL REFERENCES obras(id) ON DELETE CASCADE,
    nome VARCHAR(160) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'andamento', 'concluida')),
    -- Peso da etapa no progresso total da obra (ver utils/obraStatus.js).
    percentual INTEGER NOT NULL DEFAULT 0 CHECK (percentual BETWEEN 0 AND 100),
    responsavel_id INTEGER REFERENCES usuarios(id),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS materiais (
    id SERIAL PRIMARY KEY,
    codigo VARCHAR(30) NOT NULL UNIQUE,
    nome VARCHAR(160) NOT NULL,
    categoria VARCHAR(60),
    unidade VARCHAR(20) NOT NULL,
    -- Última barreira contra estoque negativo (a service e a transação de
    -- movimentação já impedem; isto garante mesmo com SQL manual).
    quantidade INTEGER NOT NULL DEFAULT 0 CHECK (quantidade >= 0),
    quantidade_minima INTEGER NOT NULL DEFAULT 0,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
    id SERIAL PRIMARY KEY,
    material_id INTEGER NOT NULL REFERENCES materiais(id) ON DELETE CASCADE,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    -- NULL pra entrada (chegada genérica no almoxarifado); obrigatório pra
    -- saída, já que toda saída é consumo de uma obra específica (validado
    -- na service, não aqui, pra poder dar uma mensagem clara).
    obra_id INTEGER REFERENCES obras(id),
    tipo VARCHAR(10) NOT NULL CHECK (tipo IN ('entrada', 'saida')),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
