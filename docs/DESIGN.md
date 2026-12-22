# Design System Oficial — Doce Caixa

Sistema visual oficial baseado nas referências do **Doce Caixa**: sofisticado, delicado, acolhedor, organizado e comercialmente confiável.

## 1. Paleta Oficial

| Token | HEX | Aplicação |
|---|---|---|
| Charcoal | `#211B1C` | Sidebar e avatar principal |
| Champagne | `#D6A46C` | Logotipo, ícones da sidebar e detalhes premium |
| Primary | `#C83E60` | Ações principais e item ativo |
| Cream | `#FFF5EF` | Fundo geral |
| Surface | `#FFFCFA` | Cards, inputs e superfícies |
| Blush | `#F8DDE0` | Destaques suaves, ondas orgânicas e badges |
| Text | `#302020` | Textos principais |
| Success | `#D5EBDD` | Indicadores positivos (fundo pastel) |
| Warning | `#FFE2C2` | Atenção (fundo pastel) |
| Danger | `#D83F4D` | Situações críticas |
| Muted | `#887A78` | Textos secundários |

## 2. Tipografia

- **Playfair Display** (`font-headline`): títulos principais, seções, `Resumo do Dia`, wordmark `Doce Caixa`.
- **Inter** (`font-sans`): navegação, textos, formulários, botões, tabelas e valores financeiros (`tabular-nums`).

## 3. Assets Próprios (`/public/assets/`)

- `/brand/`: `doce-caixa-symbol.svg`, `doce-caixa-symbol-dark.svg`, `doce-caixa-logo.svg`, `doce-caixa-logo-dark.svg`
- `/hero/`: `cupcake-hero.jpg`
- `/ingredients/`: `granulado.jpg`, `chocolate-po.jpg`, `leite-condensado.jpg`, `creme-leite.jpg`, `morangos.jpg`, `chocolate.jpg`, `farinha.jpg`, `acucar.jpg`, `confeitos.jpg`, `embalagem.jpg`
- `/decorations/`: `sidebar-flourish.svg`, `hero-flourish.svg`, `card-wave-blush.svg`
- `/illustrations/`: `empty-orders.svg`, `empty-products.svg`, `empty-stock.svg`, `empty-finance.svg`, `empty-recipes.svg`

## 4. Componentes Reutilizáveis

- **`KpiCard`** (`src/components/design-system/kpi-card.tsx`): badge circular pastel, valor `tabular-nums`, ícone auxiliar opcional e onda sparkline decorativa (`rose`, `success`, `warning`, `lilac`).
- **`EmptyState`** (`src/components/design-system/empty-state.tsx`): ilustrações próprias em traço fino rosa/champagne dentro de moldura pontilhada blush.
- **`getIngredientImage`** (`src/lib/ingredient-assets.ts`): vincula automaticamente nomes reais de insumos às fotografias de estúdio em `/assets/ingredients/`.
