export const kinds = [
  ['breakfast', 'Petit déjeuner'], ['lunch', 'Déjeuner'], ['dinner', 'Dîner'],
  ['snack', 'Collation'], ['drink', 'Boisson'], ['dessert', 'Desserts'],
] as const
export const slots = [
  ['breakfast', 'Petit déjeuner', 'breakfast'], ['lunch', 'Déjeuner', 'lunch'],
  ['snack1', 'Collation 1', 'snack'], ['dinner', 'Dîner', 'dinner'], ['snack2', 'Collation 2', 'snack'],
] as const
export const nutrients = [
  ['kcal', 'Calories', 'kcal'], ['protein', 'Protéines', 'g'],
  ['carbs', 'Glucides', 'g'], ['fat', 'Lipides', 'g'],
] as const
export type Kind = typeof kinds[number][0]
export type Slot = typeof slots[number][0]
export type ID = string | number
export type Ingredient = { id: ID; name: string; category?: ID | null; raw: number; cooked: number; basis: 'raw' | 'cooked'; kcal: number; protein: number; carbs: number; fat: number }
export type Line = { ingredient: ID; grams: number; state: 'raw' | 'cooked' }
export type Recipe = { id: ID; title: string; types: Kind[]; photo?: string | null; lines: Line[]; steps: string[]; fridge?: string | null; freezer?: string | null }
export type Data = { categories: {id: ID; name: string}[]; ingredients: Ingredient[]; recipes: Recipe[]; plans: {id: ID; day: string; slot: Slot; recipe: ID}[]; checks: string[] }
export const empty: Data = { categories: [], ingredients: [], recipes: [], plans: [], checks: [] }
export const recipeTypes = (recipe: {kind: Kind; extraKinds?: Kind[] | null}): Kind[] => [...new Set([recipe.kind, ...(recipe.extraKinds ?? [])])]
export const removedRecipeSlots = (previous: Kind[], next: Kind[]): Slot[] =>
  slots.filter(([, , type]) => previous.includes(type) && !next.includes(type)).map(([slot]) => slot)
export const plannedTypeError = 'Ce type est utilisé dans le planning. Retire ou remplace les repas concernés avant de le décocher.'
export const plusDays = (date: Date, amount: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount, 12)
export const monday = (date: Date) => plusDays(date, -((date.getDay() + 6) % 7))
export const dateKey = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
export const dateLabel = (date: Date, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) => date.toLocaleDateString('fr-FR', options)
export const fmt = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
export const fmtGrams = (value: number) =>
  value > 0 && value < .01 ? '< 0,01 g' : `${value.toLocaleString('fr-FR', {maximumFractionDigits: 2})} g`
export function weight(line: Line, item: Ingredient, target: 'raw' | 'cooked') {
  return line.state === target ? line.grams : line.grams * item[target] / item[line.state]
}
export function totals(lines: Line[], ingredients: Ingredient[]) {
  const total = { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  for (const line of lines) {
    const item = ingredients.find(i => i.id === line.ingredient)
    if (item) for (const [key] of nutrients) total[key] += weight(line, item, item.basis) / 100 * item[key]
  }
  return total
}
