---
name: angular-enterprise-architecture
description: "Use when: definir ou revisar arquitetura Angular enterprise com feature-first, separacao de camadas, standalone components, state management e padroes de data access."
---

# Angular Enterprise Architecture Skill

## Purpose

Aplicar padroes arquiteturais Angular de nivel enterprise para manter escalabilidade, modularidade, baixo acoplamento e manutencao previsivel.

## Use When

- Criar ou reorganizar estrutura de pastas e camadas do frontend.
- Definir boundaries entre core, shared, features e state.
- Revisar design de componentes, facades, repositories e data access.
- Planejar evolucao de arquitetura para crescimento de equipe.

## Required Context

Ler antes de atuar:

1. .github/instructions/ — project-specific instructions (if any)
2. .github/specs/ — functional and non-functional requirements (if any)
3. Codigo atual da feature impactada

## Architecture Rules

- Organizar por dominio de negocio (feature-first).
- Separar UI, estado, dados, dominio e infraestrutura.
- Preferir componentes standalone.
- Evitar dependencias cruzadas entre features.
- UI nao acessa infraestrutura HTTP diretamente.
- Mapear DTO para model de dominio antes de uso na UI.

## Delivery Workflow

1. Diagnosticar estado atual da feature.
2. Definir arquitetura alvo minima para a sprint.
3. Implementar refatoracao sem quebrar comportamento funcional.
4. Validar acoplamento, testabilidade e padrao de nomenclatura.
5. Reportar impacto e riscos residuais.

## Quality Checklist

- Estrutura por feature mantida.
- Componentes com responsabilidade clara.
- Regras de dados e sincronizacao preservadas.
- Testes de regressao executados quando houver refatoracao.

## Do Not

- Nao mover arquivos sem motivo arquitetural claro.
- Nao introduzir dependencia circular.
- Nao colocar regra de negocio em componente de apresentacao.
