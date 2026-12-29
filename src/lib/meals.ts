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
export const profiles = [['louis','Louis'],['lucia','Lucia']] as const
export type Profile = typeof profiles[number][0]
export const profileNames = {louis:'Louis',lucia:'Lucia'} as const
export const isProfile = (value:unknown):value is Profile => value === 'louis' || value === 'lucia'
export const recipeAudiences = [...profiles,['both','Les deux']] as const
export type RecipeAudience = typeof recipeAudiences[number][0]
export const recipeVisible = (audience:RecipeAudience | null | undefined,profile:Profile) =>
  audience === 'both' || (audience ?? 'louis') === profile
export type ID = string | number
export type Ingredient = { id: ID; name: string; category?: ID | null; raw: number; cooked: number; basis: 'raw' | 'cooked'; kcal: number; protein: number; carbs: number; fat: number }
export type Line = { ingredient: ID; grams: number; state: 'raw' | 'cooked' }
export type Recipe = { id: ID; title: string; types: Kind[]; audience: RecipeAudience; batchCooking: boolean; photo?: string | null; lines: Line[]; steps: string[]; fridge?: string | null; freezer?: string | null }
export type Nutrition = Record<typeof nutrients[number][0], number>
export const dailyReferences: Nutrition = {kcal:2000, protein:100, carbs:242.5, fat:70}
export const goalLimits = {min:1, max:20000}
export const goalInput = (key: keyof Nutrition) => key === 'carbs'
  ? {min:0, max:goalLimits.max, step:.25}
  : {...goalLimits, step:1}
export function validGoal(key: keyof Nutrition, value: unknown): value is number {
  const {min,max,step} = goalInput(key)
  return typeof value === 'number' && value >= min && value <= max && Number.isInteger(value / step)
}
export const goalValueError = (key: keyof Nutrition) => key === 'carbs'
  ? 'Saisis les glucides entre 0 et 20 000 g, par pas de 0,25 g.'
  : 'Saisis un objectif entier compris entre 1 et 20 000.'
export const parseGoal = (key: keyof Nutrition, raw: unknown) => {
  if (typeof raw !== 'string' || !/^(?:\d{1,5}(?:\.\d{1,2})?|\.\d{1,2})$/.test(raw)) return null
  const value = Number(raw)
  return validGoal(key,value) ? value : null
}
export const macroEnergy = {protein:4, carbs:4, fat:9} as const
export const kcalFromMacros = ({protein,carbs,fat}:Omit<Nutrition,'kcal'>) =>
  protein * macroEnergy.protein + carbs * macroEnergy.carbs + fat * macroEnergy.fat
export const carbsFromCalories = (kcal:number, protein:number, fat:number) =>
  (kcal - kcalFromMacros({protein,carbs:0,fat})) / macroEnergy.carbs
export const fmtGoal = (value:number) => value.toLocaleString('fr-FR',{maximumFractionDigits:2})
export const weightLimits = {min:1, max:700}
export const firstWeighInDay = '1900-01-01'
export type ProfileData = {plans: {id: ID; day: string; slot: Slot; recipe: ID}[]; checks:string[]; goals:Nutrition | null}
const emptyProfile: ProfileData = {plans:[],checks:[],goals:null}
export type Data = { categories: {id: ID; name: string}[]; ingredients: Ingredient[]; recipes: Recipe[]; profiles:Record<Profile,ProfileData> }
export const empty: Data = { categories: [], ingredients: [], recipes: [], profiles:{louis:emptyProfile,lucia:emptyProfile} }
export const recipeTypes = (recipe: {kind: Kind; extraKinds?: Kind[] | null}): Kind[] => [...new Set([recipe.kind, ...(recipe.extraKinds ?? [])])]
export const removedRecipeSlots = (previous: Kind[], next: Kind[]): Slot[] =>
  slots.filter(([, , type]) => previous.includes(type) && !next.includes(type)).map(([slot]) => slot)
export const plannedTypeError = 'Ce type est utilisé dans le planning. Retire ou remplace les repas concernés avant de le décocher.'
export const plannedProfileError = 'Cette recette est déjà utilisée dans le planning de ce profil. Retire ou remplace les repas concernés avant de modifier sa visibilité.'
export const plusDays = (date: Date, amount: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount, 12)
export const monday = (date: Date) => plusDays(date, -((date.getDay() + 6) % 7))
export const dateKey = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
export const parisDay = (date: Date) => new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)
export function weekKey(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < firstWeighInDay) return null
  const date = new Date(`${day}T00:00:00Z`)
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10) !== day) return null
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7)
  return date.toISOString().slice(0,10)
}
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
