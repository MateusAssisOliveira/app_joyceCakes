# Arquitetura Oficial — Doce Caixa

Documento de referência da arquitetura funcional, regras de negócio e roadmap de evolução do **Doce Caixa** (gestão para confeitarias iniciantes em casa e operações profissionais, multi-tenant).

---

## 1. Conceito Central e Cadeia de Valor

O Doce Caixa atende **dois perfis em progressão natural** dentro da mesma interface:

- **Confeiteira iniciante (produção em casa / sob encomenda):** cadastra produtos com preço direto, não precisa controlar estoque de bolo pronto (`track_stock = false`) e pode registrar encomendas mesmo com o caixa fechado (`payment_status = 'pending'`).
- **Confeitaria profissional (pronta-entrega / equipe):** controla estoque de insumos e embalagens via ledger, monta fichas técnicas base com rendimento estruturado, ativa controle de estoque por produto (`track_stock = true`), opera com caixa aberto e permissões reais por papel (`owner` / `admin` / `staff`).

Toda a operação segue **6 elos**:

```text
1. INSUMOS (Estoque)        → Compra de ingredientes e embalagens (define custo unitário real)
        ↓
2. RECEITAS (Fichas Base)   → Combina ingredientes + fator de perda + rendimento (calcula custo/g, /ml, /un)
        ↓
3. PRODUTOS (Catálogo)      → Monta o item vendável (receitas + embalagens + mão de obra + custos fixos + preço/margem)
        ↓
4. PRODUÇÃO (Opcional/Lote) → Converte insumos em estoque de produto pronto (baixa insumos, sobe produto)
        ↓
5. VENDAS / PDV (Pedidos)   → Vende produtos ao cliente (baixa estoque se track_stock = true, lança entrada no caixa se aberto)
        ↓
6. FINANCEIRO & DASHBOARD   → Caixa real (dinheiro que entrou/saiu) + DRE (faturamento - CMV = lucro bruto)
```

> **Princípio arquitetural:** cada dado nasce em **um único lugar** (Single Source of Truth) e cada tela tem **uma única responsabilidade**.

---

## 2. Remapeamento Alvo de Páginas (de 14 rotas para 7 módulos)

| Rota | Módulo | Status / Destino |
|---|---|---|
| `/` | Login / Acesso | Ativa (Entrar, Criar conta, Recuperar senha) |
| `/admin/dashboard` | **Dashboard** | KPIs do dia, alertas de estoque baixo, fila de pedidos e atalhos |
| `/admin/inventory` | **Estoque de Insumos** | Unificar futuramente com `/admin/supplies/report` (Itens, Ledger, Relatório/CSV) |
| `/admin/recipes` | **Receitas / Fichas Base** | Estruturar `yield_quantity` + `yield_unit` e custo unitário automático |
| `/admin/products` | **Produtos & Precificação** | Unificar futuramente com `/admin/products/margin-analysis` e `/admin/calculator` |
| `/admin/orders` | **Vendas / PDV** | Pedidos em tempo real, encomendas com caixa fechado, recebimento posterior e estorno no cancelamento |
| `/admin/cash-flow` | **Financeiro** | Separação clara entre **Caixa Real** (entradas/saídas) e **DRE** (faturamento − CMV − despesas) |
| `/admin/settings` | **Empresa & Equipe** | Evolução de `/admin/tenants` (unidades, papéis e membros) |

---

## 3. Conceito e Campos Obrigatórios por Página

### 3.1 Login (`/`)
- **Obrigatórios:** `email`, `password` (mín. 6 caracteres no cadastro).
- **Fluxo inicial:** `ensure_profile_and_tenant()` cria `profile`, `tenant` e vínculo `owner` no primeiro login.

### 3.2 Dashboard (`/admin/dashboard`)
- **Somente leitura + atalhos.**
- **Blocos:** Faturamento do dia, Lucro Bruto estimado (`vendas - CMV`), Pedidos em aberto, Status do Caixa, Lista de compras urgente (`stock <= minStock`) e Fila ativa de pedidos.

### 3.3 Estoque de Insumos (`/admin/inventory`)
- **Regra:** saldo só muda por movimentação auditável (`PURCHASE`, `ADJUSTMENT`, `PRODUCTION_CONSUME`).
- **Nova Ficha:**
  - *Obrigatórios:* `name`, `type` (`ingredient` | `packaging`), `unit` (`g` | `ml` | `un`).
  - *Opcionais:* `brand`, `category`, `minStock`, `sku`, `supplier`.
- **Entrada / Compra (`PURCHASE`):**
  - *Obrigatórios:* `quantity > 0`, `cost` ≥ 0 (opcionalmente lança despesa no caixa aberto).
  - *Opcionais:* `supplier`, `expirationDate`, `note`, `paymentMethod` (obrigatório se lançar no caixa).
- **Edição avançada / Ajuste (`ADJUSTMENT`):** restrito a `owner` / `admin` via `tenant_members.role` (sem senha exposta em env pública). Exige `newStock >= 0` e `note` (motivo).

### 3.4 Receitas / Fichas Técnicas Base (`/admin/recipes`)
- **Obrigatórios:** `name`, `components` (≥ 1 ingrediente com `quantity > 0`), `yieldQuantity > 0`, `yieldUnit` (`g` | `ml` | `un`).
- **Opcionais:** `description`, `steps`, `lossFactor` (0–99%).
- **Calculados:** `totalCost` e `unitCost`.

### 3.5 Produtos & Precificação (`/admin/products`)
- **Obrigatórios:** `name`, `price > 0`, `unit_type` (`un` | `g` | `ml`).
- **Controle de estoque híbrido:** `track_stock` (`false` por padrão para encomendas; `true` para pronta-entrega com validação e baixa automática na venda).
- **Opcionais:** `category`, `description`, `components` (receitas + insumos + embalagens), `preparationTime`, `laborCost`, `fixedCost`, `stock_quantity`, `display_unit`.

### 3.6 Vendas / PDV (`/admin/orders`)
- **Obrigatórios:** `items` (≥ 1 produto ativo com `quantity > 0`), `customerName` (atalho `"Cliente Balcão"`), `paymentMethod`.
- **Opcionais:** `notes` (observações/entrega).
- **Regras de pagamento e caixa:**
  - **Caixa aberto:** pedido entra como `payment_status = 'paid'`, grava **apenas `income`** (`Venda de Produto`) no caixa (**nunca** lança CMV como despesa de caixa).
  - **Caixa fechado:** não bloqueia! Grava como `payment_status = 'pending'` (`cashRegisterId = null`). Quando o caixa for aberto, o botão **"Receber no caixa"** chama `settle_order_payment_atomic`.
- **Cancelamento (`Cancelado`):** chama `cancel_order_atomic`, devolve estoque dos itens com `track_stock = true` e, se já estava `paid`, lança estorno (`Estorno de Venda`) no caixa e marca `payment_status = 'refunded'`.

### 3.7 Financeiro (`/admin/cash-flow`)
- **Abrir caixa:** `initialBalance >= 0`.
- **Movimentação manual:** `type` (`income` | `expense`), `amount > 0`, `category`, `description`, `paymentMethod`.
  - *Nota:* CMV (`Custo de Produto Vendido`) **não** é lançado como saída de caixa; pertence ao cálculo de lucro bruto / DRE.
- **Fechar caixa:** `countedBalance` (exibe diferença automática `contado - calculado`).

### 3.8 Empresa & Equipe (`/admin/tenants` → `/admin/settings`)
- **Criar empresa:** `name`.
- **Adicionar membro:** `userId` (ou e-mail futuramente) + `role` (`admin` | `staff`).

---

## 4. Arquitetura Técnica

- **Frontend:** Next.js 15 (App Router) + React 18 + Tailwind + shadcn/ui.
- **Dados e Realtime:** Supabase (Postgres 17 + RLS + Realtime) acessado via `@/supabase` (`useCurrentUser`, `useSupabaseCollection`, `useSupabaseDocument`) e `src/services/`.
- **Integridade transacional (RPCs atômicas no Postgres):**
  - `public.create_order_atomic(...)`
  - `public.update_order_items_atomic(...)`
  - `public.cancel_order_atomic(...)`
  - `public.settle_order_payment_atomic(...)`
  - `public.apply_supply_inventory_movement(...)`
  - `public.ensure_profile_and_tenant()`
- **Autorização:** baseada exclusivamente em `tenant_members.role` (`owner`, `admin`, `staff`) via funções `SECURITY DEFINER` em schema `private` (`private.is_tenant_member`, `private.is_tenant_admin`).

---

## 5. Roadmap de Execução

| Fase | Foco | Status |
|---|---|---|
| **Fase 1 — Integridade Crítica** | RPCs atômicas de pedidos, estoque híbrido `track_stock`, vendas com caixa aberto ou fechado (`pending`/`paid`/`refunded`), remoção de CMV do caixa, realtime no PDV, permissões reais por `role` | **Concluída** |
| **Fase 2 — Reestruturação de Páginas** | Dashboard real, unificação de Relatório em `/admin/inventory`, unificação de Margens/Simulador em `/admin/products`, remoção de `/admin/operations` e `/admin/calculator`, rename `/admin/tenants` → `/admin/settings` | **Concluída** |
| **Fase 3 — Domínio & Custos Precisos** | `yield_quantity` + `yield_unit` estruturados em receitas, recálculo automático de custos, ação **Registrar Produção** e configurações **Iniciante × Profissional** (`tenants.settings`) | **Concluída** |
| **Fase 4 — Qualidade & Validação** | Schemas Zod centralizados, separação visual Caixa Real × DRE no Financeiro | **Concluída** |
| **Fase 5 — Encomendas, Agenda & PDV** | `delivery_date`, pagamento parcial/sinal (`paid_amount` + `partial`), resumo WhatsApp, busca e filtros no PDV, hardening de `rls_auto_enable` e índice FK | **Concluída** |
| **Fase 6 — PWA (App Mobile & PC), Responsividade & Modo POS** | Manifest + ícones instaláveis (Android/iOS/Desktop), Service Worker + página offline, botão Instalar App, polimento mobile e **Modo POS Rápido** touch-first | **Concluída** |
| **Fase 7 — Identidade Visual Atelier Patisserie** | Redesign inicial de tokens e tipografia | **Concluída** |
| **Fase 8 — Redesign Completo Doce Caixa (Prompt Mestre)** | Paleta oficial (`#211B1C` Charcoal, `#D6A46C` Champagne, `#C83E60` Primary, `#FFF5EF` Cream, `#FFFCFA` Surface, `#F8DDE0` Blush), **Playfair Display + Inter**, kit próprio de assets (`/public/assets/` com 11 fotos de estúdio + SVGs de marca/estados vazios/decorações), `KpiCard`, `EmptyState`, sidebar Charcoal com flourish champagne e Dashboard fiel às referências | **Concluída** |
