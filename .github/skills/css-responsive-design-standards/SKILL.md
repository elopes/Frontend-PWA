---
name: css-responsive-design-standards
description: "Use when: estilizar telas Angular com SCSS, definir arquitetura de estilos, design responsivo mobile-first, design tokens, layout com Grid/Flexbox e performance de template (OnPush, trackBy, lazy, control flow)."
---

# CSS & Responsive Design Standards Skill

## Purpose

Padronizar a camada de estilo e responsividade do frontend Angular: SCSS
organizado, design mobile-first, tokens centralizados e templates performaticos.
Complementa `html-structure-best-practices` (semantica/markup) e
`angular-enterprise-architecture` (camadas/pastas) — esta skill cuida do CSS,
do layout responsivo e da performance de renderizacao.

## Use When

- Escrever ou revisar SCSS de componentes, layouts ou estilos globais.
- Implementar responsividade (mobile, tablet, desktop, ultrawide).
- Definir/usar design tokens, variaveis, mixins e breakpoints.
- Otimizar templates Angular (change detection, listas, lazy loading).
- Revisar uso de control flow moderno (`@if`/`@for`) e Angular Material.

## Required Context

Ler antes de atuar:

1. .github/instructions/ — project-specific instructions (if any)
2. Project design system/brand guidelines and tokens (if any) in `src/styles/*`.
3. Template e SCSS atuais da feature impactada.

## SCSS Architecture

Organizar estilos por responsabilidade (7-1 simplificado):

```text
styles/
├── abstracts/   # variables.scss, mixins.scss (sem CSS emitido)
├── base/        # reset.scss, typography.scss
├── layout/      # grid.scss, header.scss
├── components/  # button.scss, card.scss
└── themes/
```

- Preferir SCSS a CSS puro. Centralizar valores em variaveis/tokens.
- Estilo de componente fica no `.scss` do componente; global so o que e global.
- Mixins para padroes repetidos (ex.: `@mixin flex-center`).

## Design Tokens

Centralizar cor, tipografia e espacamento — nunca valores magicos espalhados.

```scss
$color-primary: #007bff;   // example primary color (customize per project)
$spacing-xs: 4px; $spacing-sm: 8px; $spacing-md: 16px; $spacing-lg: 24px;
$font-size-sm: .875rem; $font-size-md: 1rem; $font-size-lg: 1.25rem;
```

## BEM Naming

Convencao `block`, `block__element`, `block--modifier`.

```html
<div class="user-card">
  <img class="user-card__avatar" />
  <h3 class="user-card__name"></h3>
  <button class="button button--primary"></button>
</div>
```

## Responsive — Mobile First

Comecar pelo menor breakpoint e crescer com `min-width`. Evitar desktop-first
(`max-width`).

```scss
$mobile: 576px; $tablet: 768px; $laptop: 1024px; $desktop: 1280px; $wide: 1440px;

.card {
  width: 100%;                       // base mobile
  @media (min-width: $tablet) { width: 50%; }
}
```

- Evitar dimensoes fixas: usar `max-width` + `width: 100%`.
- Imagens responsivas: `img { max-width: 100%; height: auto; }`.
- Container: `width: 100%; max-width: 1280px; margin: 0 auto; padding: 0 16px;`.

## Layout — Grid e Flexbox

- **Grid** para estruturas de pagina (reduz media queries):
  ```scss
  .dashboard {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1rem;
  }
  ```
- **Flexbox** para alinhamento interno de componentes:
  ```scss
  .card-header { display: flex; justify-content: space-between; align-items: center; }
  ```

## Angular Template Performance

- `changeDetection: ChangeDetectionStrategy.OnPush` por padrao em componentes.
- Sempre usar `track` em listas:
  ```html
  @for (user of users; track user.id) { ... }
  ```
- Lazy loading de rotas: `loadChildren: () => import('./feature/routes')`.
- Control flow moderno (`@if`, `@for`, `@switch`) ao inves de `*ngIf`/`*ngFor`.

## Angular Material

Quando usar Material, reaproveitar componentes nativos (`mat-card`,
`mat-form-field`, `mat-table`) em vez de recriar primitivos ja existentes.

## Accessibility (estilo)

- Contraste minimo WCAG AA: **4.5:1** para texto normal.
- Nao remover outline de foco sem alternativa visivel de foco.
- Foco e alvos de toque adequados em mobile.

## Delivery Workflow

1. Identificar tokens/breakpoints existentes antes de criar novos.
2. Implementar mobile-first, reutilizando variaveis/mixins.
3. Validar em mobile, tablet, desktop e ultrawide.
4. Conferir change detection, `track` e lazy loading.
5. Reportar metricas (Lighthouse/Core Web Vitals) e riscos residuais.

## Quality Checklist

- SCSS sem valores magicos (tokens/variaveis em uso).
- Mobile-first com `min-width`; sem dimensoes fixas que quebrem responsividade.
- Grid para layout, Flexbox para componentes.
- OnPush habilitado; `track` em listas; lazy loading aplicado.
- Control flow `@if`/`@for` em telas novas.
- Contraste AA e foco por teclado preservados.
- Responsivo validado em mobile/tablet/desktop/ultrawide.
- Lighthouse > 90 e Core Web Vitals aprovados (quando mensuravel).

## Do Not

- Nao usar desktop-first (`max-width`) como estrategia primaria.
- Nao espalhar cores/espacamentos hardcoded fora dos tokens.
- Nao usar dimensoes fixas (`width: 1200px`) onde cabe `max-width` + fluido.
- Nao recriar componentes basicos ja oferecidos pelo Angular Material.
- Nao desabilitar change detection/track de forma que degrade performance.
