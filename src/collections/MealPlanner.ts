import type { Access, CollectionConfig, Field, PayloadRequest } from 'payload'
import { kinds, slots, nutrients, recipeTypes, removedRecipeSlots, plannedTypeError, goalLimits, weightLimits, weekKey, parisDay } from '../lib/meals'

const owner = (req: PayloadRequest) => typeof req.context?.mealOwner === 'string' ? req.context.mealOwner : ''
const read: Access = ({ req }) => owner(req) ? { owner: { equals: owner(req) } } : req.user?.collection === 'admins'
const create: Access = ({ req }) => Boolean(owner(req))
const base = (slug: string, title: string, fields: Field[]): CollectionConfig => ({
  slug,
  admin: { useAsTitle: title, group: 'Carnet de repas' },
  access: { read, create, update: read, delete: read },
  fields: [{ name: 'owner', type: 'text', required: true, index: true, admin: { hidden: true },
    access: { read: () => false, create: () => false, update: () => false },
  }, ...fields],
  hooks: { beforeValidate: [({data, req, operation}) => {
    if (operation === 'create' && data && owner(req)) data.owner = owner(req)
    return data
  }], beforeChange: [({data, req, operation}) => {
    if (operation === 'create' && owner(req)) data.owner = owner(req)
    return data
  }] },
})
export const MealCategories = base('meal-categories', 'name', [
  { name: 'name', type: 'text', required: true, maxLength: 80 },
])
export const MealIngredients = base('meal-ingredients', 'name', [
  { name: 'name', type: 'text', required: true, maxLength: 120 },
  { name: 'category', type: 'relationship', relationTo: 'meal-categories' },
  { name: 'raw', type: 'number', required: true, min: .01, max: 100000 },
  { name: 'cooked', type: 'number', required: true, min: .01, max: 100000 },
  { name: 'basis', type: 'select', options: ['raw', 'cooked'], required: true },
  ...nutrients.map(([name, label]): Field => ({ name, label, type: 'number', min: 0, max: name === 'kcal' ? 1000 : 100, required: true })),
])
MealIngredients.hooks?.beforeChange?.push(async ({data,req}) => {
  if (owner(req) && data.category) await req.payload.findByID({collection:'meal-categories',id:data.category,depth:0,overrideAccess:false,req})
  return data
})
export const MealRecipes = base('meal-recipes', 'title', [
  { name: 'title', type: 'text', maxLength: 120, required: true },
  { name: 'kind', type: 'select', required: true, options: kinds.map(([value, label]) => ({value, label})) },
  { name: 'extraKinds', label: 'Types supplémentaires', type: 'select', hasMany: true, options: kinds.map(([value, label]) => ({value, label})) },
  { name: 'photo', type: 'upload', relationTo: 'media' },
  { name: 'lines', type: 'array', maxRows: 60, fields: [
    { name: 'ingredient', type: 'relationship', relationTo: 'meal-ingredients', required: true },
    { name: 'grams', type: 'number', min: .01, max: 100000, required: true },
    { name: 'state', type: 'select', required: true, options: ['raw', 'cooked'] },
  ] },
  { name: 'steps', type: 'array', maxRows: 60, fields: [{ name: 'instruction', type: 'textarea', maxLength: 1000, required: true }] },
  { name: 'fridge', type: 'text', maxLength: 120 },
  { name: 'freezer', type: 'text', maxLength: 120 },
])
MealRecipes.hooks?.beforeChange?.push(async ({data,originalDoc,req}) => {
  if (owner(req) && Array.isArray(data.lines)) {
    const ids = new Set<string>(data.lines.map(line => line.ingredient))
    await Promise.all([...ids].map(id => req.payload.findByID({collection:'meal-ingredients', id,depth:0,overrideAccess:false,req})))
  }
  const kind = data.kind ?? originalDoc?.kind
  if (kind && data.extraKinds != null) {
    data.extraKinds = [...new Set(data.extraKinds)].filter(type => type !== kind)
  }
  if (originalDoc && kind) {
    const extraKinds = data.extraKinds === undefined ? originalDoc.extraKinds : data.extraKinds
    const removed = removedRecipeSlots(recipeTypes(originalDoc), recipeTypes({kind, extraKinds}))
    if (removed.length) {
      const result = await req.payload.find({collection:'meal-plans',where:{recipe:{equals:originalDoc.id},slot:{in:removed}},limit:1,depth:0,overrideAccess:false,req})
      if (result.docs.length) throw new Error(plannedTypeError)
    }
  }
  return data
})
export const MealPlans = base('meal-plans', 'day', [
  { name: 'day', type: 'text', required: true, index: true, maxLength: 10 },
  { name: 'slot', type: 'select', required: true, options: slots.map(([value, label]) => ({value, label})) },
  { name: 'recipe', type: 'relationship', relationTo: 'meal-recipes', required: true },
])
MealPlans.indexes = [{ fields: ['owner', 'day', 'slot'], unique: true }]
MealPlans.hooks?.beforeChange?.push(async ({data, originalDoc, req}) => {
  const slot = slots.find(([key]) => key === (data.slot ?? originalDoc?.slot))
  const recipe = await req.payload.findByID({ collection: 'meal-recipes', id: data.recipe ?? originalDoc?.recipe, depth: 0, overrideAccess: false, req })
  if (!slot || !recipeTypes(recipe).includes(slot[2])) throw new Error('Cette recette ne correspond pas à ce repas.')
  return data
})
export const MealChecks = base('meal-checks', 'key', [
  { name: 'key', type: 'text', required: true, maxLength: 180 },
])
MealChecks.indexes = [{ fields: ['owner', 'key'], unique: true }]

const ownPersonalRecord: Access = ({req}) => owner(req) ? {owner:{equals:owner(req)}} : false
function personalRecords(slug: string, title: string, fields: Field[]): CollectionConfig {
  const config = base(slug, title, fields)
  return {
    ...config,
    admin: {...config.admin, hidden:true},
    access: {read:ownPersonalRecord, create, update:ownPersonalRecord, delete:() => false},
  }
}

export const MealGoals = personalRecords('meal-goals', 'kcal', nutrients.map(([name,label,unit]): Field => ({
  name, label:`${label} (${unit})`, type:'number', required:true, ...goalLimits,
  validate: (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= goalLimits.min && value <= goalLimits.max
    ? true : 'Saisis un objectif entier compris entre 1 et 20 000.',
})))
MealGoals.indexes = [{fields:['owner'], unique:true}]

export const MealWeighIns = personalRecords('meal-weigh-ins', 'week', [
  {name:'week', type:'text', required:true, maxLength:10, access:{update:() => false},
    validate: (value: unknown) => typeof value === 'string' && weekKey(value) === value && value <= parisDay(new Date())
      ? true : 'Choisis un lundi qui n’est pas dans le futur.'},
  {name:'kg', label:'Poids (kg)', type:'number', required:true, ...weightLimits,
    validate: (value: unknown) => typeof value === 'number' && Number.isInteger(value * 10) && value >= weightLimits.min && value <= weightLimits.max
      ? true : 'Saisis un poids entre 1 et 700 kg, avec une décimale au maximum.'},
])
MealWeighIns.indexes = [{fields:['owner','week'], unique:true}]
