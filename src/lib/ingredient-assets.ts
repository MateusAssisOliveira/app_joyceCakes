const INGREDIENT_IMAGE_RULES: { keywords: string[]; src: string }[] = [
  { keywords: ["granulado"], src: "/assets/ingredients/granulado.jpg" },
  { keywords: ["chocolate em po", "cacau", "achocolatado", "nescau", "toddy"], src: "/assets/ingredients/chocolate-po.jpg" },
  { keywords: ["leite condensado", "moca", "condensado"], src: "/assets/ingredients/leite-condensado.jpg" },
  { keywords: ["creme de leite", "chantilly", "nata", "cream cheese"], src: "/assets/ingredients/creme-leite.jpg" },
  { keywords: ["morango", "frutas vermelhas", "framboesa"], src: "/assets/ingredients/morangos.jpg" },
  { keywords: ["chocolate", "ganache", "cobertura", "barra"], src: "/assets/ingredients/chocolate.jpg" },
  { keywords: ["farinha", "trigo", "amido", "maizena"], src: "/assets/ingredients/farinha.jpg" },
  { keywords: ["acucar", "glacucar", "refinado", "cristal"], src: "/assets/ingredients/acucar.jpg" },
  { keywords: ["confeito", "perola", "miçanga", "micanga", "sprinkle"], src: "/assets/ingredients/confeitos.jpg" },
  { keywords: ["embalagem", "caixa", "fita", "saco", "pote", "tampa", "boleira"], src: "/assets/ingredients/embalagem.jpg" },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function getIngredientImage(name?: string | null, type?: string | null): string | null {
  if (name) {
    const normalized = normalizeText(name);
    for (const rule of INGREDIENT_IMAGE_RULES) {
      if (rule.keywords.some((kw) => normalized.includes(kw))) {
        return rule.src;
      }
    }
  }
  if (type === "packaging") {
    return "/assets/ingredients/embalagem.jpg";
  }
  return null;
}
