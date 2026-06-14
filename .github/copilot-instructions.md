# Copilot Global Instructions

Este arquivo reforça o carregamento automático de contexto para qualquer tarefa de implementação no repositório.

## Ordem obrigatória de leitura

Antes de implementar qualquer mudança, ler nesta ordem:

1. `.github/instructions/` — diretivas específicas do projeto (se existirem)
2. `.github/specs/` — especificações de requisitos funcionais e não-funcionais (se existirem)
3. `.github/agents/` — agentes customizados para o projeto (se existirem)
4. Skill aplicável em `.github/skills/*/SKILL.md`

## Regras de execução

- Toda tarefa deve mapear RF (requisitos funcionais) e RNF (requisitos não-funcionais) impactados no início.
- Implementar em fatias pequenas, verificáveis e com risco controlado.
- Seguir as convenções e padrões definidos no projeto (quando aplicáveis).
- Não expor dados sensíveis em logs, payloads ou UI.
- Manter separação clara entre camadas e responsabilidades.

## Formato mínimo de resposta em entregas

A resposta final da implementação deve conter:

1. RF/RNF cobertos
2. Arquivos alterados
3. Status dos critérios de aceite (OK/NÃO)
4. Testes/validações executadas
5. Riscos residuais e próximo passo

## Skills consolidadas disponíveis

- `.github/skills/angular-enterprise-architecture/SKILL.md` — padrões arquiteturais feature-first
- `.github/skills/html-structure-best-practices/SKILL.md` — HTML semântico e acessibilidade
- `.github/skills/css-responsive-design-standards/SKILL.md` — design responsivo e arquitetura de estilos
- `.github/skills/sprint-delivery/SKILL.md` — padrão de execução de sprints (reutilizável)
- `.github/skills/spec-sprints-ia/SKILL.md` — fatiamento de requisitos guiado por SPEC (reutilizável)

## Diretriz de prioridade

Em caso de conflito, priorizar:

1. Segurança e conformidade legal
2. Integridade funcional de RF/RNF
3. Estabilidade e resiliência do sistema
4. Consistência arquitetural
