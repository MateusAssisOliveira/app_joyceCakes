# Design System — Doce Caixa (Atelier Patisserie)

Direção visual oficial do **Doce Caixa**: confeitaria artesanal contemporânea com clareza operacional para uso diário no celular (PWA) e no computador.

## 1. Paleta Base

| Token | Hex | HSL | Uso |
|---|---|---|---|
| **Porcelana Quente** (`--background`) | `#F8F5F0` | `38 33% 96%` | Fundo geral das páginas (luminoso, descansa a visão) |
| **Branco Creme** (`--card` / `--popover`) | `#FFFFFF` | `0 0% 100%` | Superfície de cards, tabelas e modais |
| **Aveia Suave** (`--muted`) | `#F1ECE4` | `37 29% 92%` | Cabeçalhos discretos, fundos de abas inativas |
| **Espresso** (`--foreground`) | `#1F1815` | `18 19% 10%` | Texto principal (contraste > 14:1) |
| **Cacau Suave** (`--muted-foreground`) | `#6B5D54` | `23 12% 37%` | Legendas, rótulos e textos secundários (> 5.8:1) |
| **Framboesa Velvet** (`--primary`) | `#B83B5E` | `343 52% 48%` | Ação principal, destaques da marca, botão ativo |
| **Blush Suave** (`--secondary`) | `#F7E8EC` | `344 48% 94%` | Pills, destaques leves, fundo suave da marca |
| **Borda Fina** (`--border`) | `#E5DDD2` | `35 24% 86%` | Linhas divisórias sutis de 1px |
| **Sidebar Cacau Escuro** (`--sidebar-background`) | `#211916` | `16 19% 11%` | Navegação lateral no desktop |

### Semânticos de Negócio
- **Sucesso / Lucro / Pago (`--success`):** `#16794B` (`152 69% 28%`)
- **Atenção / Pendente (`--warning`):** `#B45309` (`32 95% 37%`)
- **Info / Sinal (`--info`):** `#1D5F8A` (`204 65% 33%`)
- **Destrutivo / Cancelado (`--destructive`):** `#B42318` (`4 76% 40%`)

## 2. Tipografia
- **Display (`font-headline`):** **Fraunces** (serifa óptica suave — personalidade artesanal para marca `Doce Caixa` e títulos principais).
- **UI & Dados (`font-sans`):** **Plus Jakarta Sans** (legível em telas pequenas e com `tabular-nums` em todos os valores monetários e quantidades).

## 3. Elevação, Raios & Regras
- **Declare elevação uma vez:** cards usam `border border-border` + sombra mínima (`shadow-xs`), sem sombras pesadas ou borda colorida em um único lado.
- **Raios:** `12px` (`rounded-xl`) em cards e seções, `10px` (`rounded-lg`) em inputs e botões, `rounded-full` em badges e filtros.
- **Hover seguro (`--accent`):** `--accent` é um tom creme/aveia suave (`#F4EDE4`) com texto Espresso, evitando flashes laranja/rosa em menus e botões `outline`/`ghost`.
- **Acessibilidade e Toque:** contraste mínimo WCAG AA (4.5:1), alvos de toque mínimos de `44px` (`.tap-target`), respeito a `prefers-reduced-motion`, foco visível com `--ring`.
