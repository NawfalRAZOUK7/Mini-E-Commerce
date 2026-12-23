/** "T-shirt BDE (M)": a product name with its size or colour, if any (#118). */
export function withVariant(name: string, variantLabel?: string | null): string {
  return variantLabel ? `${name} (${variantLabel})` : name
}
