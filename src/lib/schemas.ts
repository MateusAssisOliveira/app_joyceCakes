import { z } from "zod";

export function getZodErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message || "Verifique os campos preenchidos.";
}

export const openCashRegisterSchema = z.object({
  initialBalance: z
    .number({ invalid_type_error: "Informe um valor inicial válido." })
    .finite("Informe um valor inicial válido.")
    .min(0, "O valor inicial não pode ser negativo."),
});

export const financialMovementSchema = z.object({
  type: z.enum(["income", "expense"], {
    errorMap: () => ({ message: "Selecione o tipo de movimentação." }),
  }),
  amount: z
    .number({ invalid_type_error: "Informe um valor válido." })
    .finite("Informe um valor válido.")
    .positive("O valor deve ser maior que zero."),
  description: z.string().trim().min(1, "Informe uma descrição para a movimentação."),
  category: z.string().trim().min(1, "Selecione uma categoria."),
  paymentMethod: z.string().trim().min(1, "Selecione a forma de pagamento."),
});

export const supplySchema = z.object({
  name: z.string().trim().min(1, "O nome do insumo é obrigatório."),
  brand: z.string().trim().optional().default(""),
  category: z.string().trim().optional().default("Geral"),
  type: z.enum(["ingredient", "packaging"], {
    errorMap: () => ({ message: "Selecione o tipo do insumo." }),
  }),
  unit: z.enum(["g", "ml", "un"], {
    errorMap: () => ({ message: "Selecione uma unidade base válida (g, ml ou un)." }),
  }),
  minStock: z
    .number({ invalid_type_error: "Informe um estoque mínimo válido." })
    .finite("Informe um estoque mínimo válido.")
    .min(0, "O estoque mínimo não pode ser negativo."),
});

export const recipeComponentSchema = z.object({
  componentId: z.string().min(1, "Componente inválido."),
  componentName: z.string().min(1, "Nome do componente inválido."),
  componentType: z.enum(["supply", "sheet", "packaging"]),
  quantity: z
    .number({ invalid_type_error: "Informe uma quantidade válida." })
    .finite("Informe uma quantidade válida.")
    .positive("Todos os ingredientes devem ter quantidade maior que zero."),
  unit: z.string().min(1, "Unidade inválida."),
});

export const recipeSchema = z.object({
  name: z.string().trim().min(1, "O nome da receita é obrigatório."),
  description: z.string().optional().default(""),
  steps: z.string().optional().default(""),
  components: z
    .array(recipeComponentSchema)
    .min(1, "Adicione pelo menos um ingrediente à receita."),
  yield_quantity: z
    .number({ invalid_type_error: "Informe um rendimento numérico válido." })
    .finite("Informe um rendimento numérico válido.")
    .positive("O rendimento deve ser maior que zero."),
  yield_unit: z.enum(["g", "ml", "un"], {
    errorMap: () => ({ message: "Selecione uma unidade de rendimento válida (g, ml ou un)." }),
  }),
  lossFactor: z
    .number({ invalid_type_error: "Informe um fator de perda válido." })
    .finite("Informe um fator de perda válido.")
    .min(0, "O fator de perda não pode ser negativo.")
    .max(99, "O fator de perda deve ser menor que 100%.")
    .optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "O nome do produto é obrigatório."),
  description: z.string().optional().default(""),
  category: z.string().optional().default(""),
  price: z
    .number({ invalid_type_error: "Informe um preço de venda válido." })
    .finite("Informe um preço de venda válido.")
    .min(0, "O preço de venda não pode ser negativo."),
  costPrice: z
    .number({ invalid_type_error: "Informe um custo válido." })
    .finite("Informe um custo válido.")
    .min(0, "O custo não pode ser negativo.")
    .optional()
    .default(0),
  stock_quantity: z
    .number({ invalid_type_error: "Informe uma quantidade de estoque válida." })
    .int("A quantidade de estoque deve ser um número inteiro na unidade base.")
    .min(0, "A quantidade de estoque não pode ser negativa."),
  unit_type: z.enum(["g", "ml", "un"], {
    errorMap: () => ({ message: "Selecione uma unidade base válida (g, ml ou un)." }),
  }),
  track_stock: z.boolean(),
  preparationTime: z
    .number()
    .finite("Informe um tempo de preparo válido.")
    .min(0, "O tempo de preparo não pode ser negativo.")
    .optional()
    .default(0),
  laborCost: z
    .number()
    .finite("Informe um custo de mão de obra válido.")
    .min(0, "O custo de mão de obra não pode ser negativo.")
    .optional()
    .default(0),
  fixedCost: z
    .number()
    .finite("Informe um custo fixo válido.")
    .min(0, "O custo fixo não pode ser negativo.")
    .optional()
    .default(0),
});

export const orderItemSchema = z.object({
  productId: z.string().min(1, "Produto inválido."),
  productName: z.string().min(1, "Nome do produto inválido."),
  quantity: z
    .number({ invalid_type_error: "Quantidade inválida." })
    .int("A quantidade de cada item deve ser um número inteiro.")
    .positive("A quantidade de cada item deve ser maior que zero."),
  price: z.number().finite().min(0, "O preço do item não pode ser negativo."),
  costPrice: z.number().finite().min(0).optional(),
});

export const orderSchema = z.object({
  customerName: z.string().trim().min(1, "Informe o nome do cliente."),
  paymentMethod: z.string().trim().min(1, "Selecione a forma de pagamento."),
  notes: z.string().max(500, "As observações devem ter no máximo 500 caracteres.").optional().default(""),
  deliveryDate: z.string().optional().default(""),
  initialPayment: z
    .number({ invalid_type_error: "Informe um valor válido para o sinal." })
    .finite("Informe um valor válido para o sinal.")
    .min(0, "O valor recebido agora não pode ser negativo.")
    .optional(),
  items: z.array(orderItemSchema).min(1, "Adicione pelo menos um produto ao pedido."),
});

export const receivePaymentSchema = z.object({
  amount: z
    .number({ invalid_type_error: "Informe um valor válido." })
    .finite("Informe um valor válido.")
    .positive("Informe um valor maior que zero."),
  paymentMethod: z.string().trim().min(1, "Selecione a forma de pagamento."),
});

export const productionSchema = z.object({
  quantity: z
    .number({ invalid_type_error: "Informe uma quantidade válida." })
    .int("Informe uma quantidade inteira produzida.")
    .min(1, "A quantidade produzida deve ser pelo menos 1."),
  note: z.string().max(300, "A observação deve ter no máximo 300 caracteres.").optional().default(""),
  deductSupplies: z.boolean(),
});
