---
name: html-structure-best-practices
description: "Use when: criar ou revisar templates HTML com foco em semantica, acessibilidade, SEO estrutural, performance e manutencao."
---

# HTML Structure Best Practices Skill

## Purpose

Padronizar templates HTML para qualidade tecnica consistente, com enfase em semantica, acessibilidade e estrutura leve.

## Use When

- Criar paginas, layouts ou componentes de interface.
- Revisar markup para acessibilidade e SEO.
- Corrigir estrutura de headings, labels, formularios e elementos interativos.

## Required Context

Ler antes de atuar:

1. .github/instructions/ — project-specific instructions (if any)
2. Arquivo de template alvo
3. Estilo e comportamento existente da feature

## Markup Rules

- Usar estrutura semantica com header, nav, main, section, article, aside e footer quando aplicavel.
- Manter hierarquia de titulos coerente e com apenas um h1 por pagina.
- Garantir labels para campos de formulario.
- Garantir alt descritivo para imagens relevantes.
- Evitar wrappers e profundidade de DOM desnecessarios.

## Accessibility and SEO

- Garantir navegacao por teclado em elementos interativos.
- Usar links com texto descritivo.
- Evitar comportamento acoplado em markup inline.

## Delivery Workflow

1. Identificar problemas de semantica e acessibilidade.
2. Corrigir estrutura mantendo o comportamento atual.
3. Validar impacto visual e funcional.
4. Reportar melhorias e riscos restantes.

## Quality Checklist

- Semantica correta aplicada.
- Acessibilidade minima atendida.
- Estrutura de SEO preservada.
- Markup limpo e manutencao facilitada.

## Do Not

- Nao usar elementos nao semanticos para acao quando houver elemento nativo adequado.
- Nao quebrar estrutura visual sem validar com o contexto da feature.
