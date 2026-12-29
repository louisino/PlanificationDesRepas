import type { Access, CollectionConfig, Field, PayloadRequest } from 'payload'
import { kinds, slots, nutrients, recipeTypes, recipeAudiences, recipeVisible, profiles, isProfile, removedRecipeSlots, plannedTypeError, plannedProfileError, goalInput, validGoal, goalValueError, weightLimits, weekKey, parisDay, type Profile } from '../lib/meals'

const owner = (req: PayloadRequest) => typeof req.context?.mealOwner === 'string' ? req.context.mealOwner : ''
const chosenProfile = (req: PayloadRequest) => isProfile(req.context?.mealProfile) ? req.context.mealProfile : undefined
// Louis retains the original partition so existing records and unique indexes stay intact.
const partition = (household:string, profile:Profile) => profile === 'louis' ? household : `${household}:lucia`
const read: Access = ({ req }) => owner(req) ? { owner: { equals: owner(req) } } : req.user?.collection === 'admins'
const create: Access = ({ req }) => Boolean(owner(req))
const profileQuery: Access = ({req}) => {
  const household = owner(req), profile = chosenProfile(req)
  if (!household) return req.user?.collection === 'admins'
  return {owner:profile ? {equals:partition(household,profile)} : {in:profiles.map(([key]) => partition(household,key))}}
}
const profileWrite: Access = ({req}) => {
  const household = owner(req), profile = chosenProfile(req)
  return household && profile ? {owner:{equals:partition(household,profile)}} : !household && req.user?.collection === 'admins'
}
const base = (slug: string, title: string, fields: Field[], scoped = false): CollectionConfig => ({
  slug,
  admin: { useAsTitle: title, group: 'Carnet de repas' },
  access: scoped ? {read:profileQuery, create:({req}) => Boolean(owner(req) && chosenProfile(req)), update:profileWrite, delete:profileWrite} : { read, create, update: read, delete: read },
  fields: [{ name: 'owner', type: 'text', required: true, index: true, admin: { hidden: true },
    access: { read: () => false, create: () => false, update: () => false },
  }, ...fields],
  hooks: { beforeValidate: [({data, req, operation}) => {
    if (operation === 'create' && data && owner(req)) data.owner = scoped ? partition(owner(req),chosenProfile(req) ?? 'louis') : owner(req)
    return data
  }], beforeChange: [({data, req, operation}) => {
    if (operation === 'create' && owner(req)) data.owner = scoped ? partition(owner(req),chosenProfile(req) ?? 'louis') : owner(req)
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
  { name: 'audience', label: 'Visible pour', type: 'select', options: recipeAudiences.map(([value,label]) => ({value,label})) },
  { name: 'batchCooking', label: 'Batch cooking', type: 'checkbox', defaultValue: false },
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
    const audience = data.audience === undefined ? originalDoc.audience : data.audience
    const revoked = profiles.filter(([key]) => recipeVisible(originalDoc.audience,key) && !recipeVisible(audience,key))
    if (revoked.length) {
      const household = owner(req) || originalDoc.owner
      if (!household) throw new Error(plannedProfileError)
      const result = await req.payload.find({collection:'meal-plans',where:{recipe:{equals:originalDoc.id},owner:{in:revoked.map(([key]) => partition(household,key))}},limit:1,depth:0,overrideAccess:false,req})
      if (result.docs.length) throw new Error(plannedProfileError)
    }
  }
  return data
})
export const MealPlans = base('meal-plans', 'day', [
  { name: 'day', type: 'text', required: true, index: true, maxLength: 10 },
  { name: 'slot', type: 'select', required: true, options: slots.map(([value, label]) => ({value, label})) },
  { name: 'recipe', type: 'relationship', relationTo: 'meal-recipes', required: true },
], true)
MealPlans.indexes = [{ fields: ['owner', 'day', 'slot'], unique: true }]
MealPlans.hooks?.beforeChange?.push(async ({data, originalDoc, req}) => {
  const slot = slots.find(([key]) => key === (data.slot ?? originalDoc?.slot))
  const recipe = await req.payload.findByID({ collection: 'meal-recipes', id: data.recipe ?? originalDoc?.recipe, depth: 0, overrideAccess: false, req })
  if (!slot || !recipeTypes(recipe).includes(slot[2])) throw new Error('Cette recette ne correspond pas à ce repas.')
  const profile = chosenProfile(req) ?? (String(originalDoc?.owner ?? data.owner ?? '').endsWith(':lucia') ? 'lucia' : 'louis')
  if (!recipeVisible(recipe.audience,profile)) throw new Error('Cette recette ne figure pas dans les recettes de ce profil.')
  return data
})
export const MealChecks = base('meal-checks', 'key', [
  { name: 'key', type: 'text', required: true, maxLength: 180 },
], true)
MealChecks.indexes = [{ fields: ['owner', 'key'], unique: true }]

const ownPersonalRecord: Access = ({req}) => owner(req) ? {owner:{equals:owner(req)}} : false
function personalRecords(slug: string, title: string, fields: Field[], scoped = false): CollectionConfig {
  const config = base(slug, title, fields, scoped)
  const readProfile:Access = args => owner(args.req) && chosenProfile(args.req) ? profileQuery(args) : false
  return {
    ...config,
    admin: {...config.admin, hidden:true},
    access: scoped ? {...config.access, read:readProfile, update:readProfile, delete:() => false} : {read:ownPersonalRecord, create, update:ownPersonalRecord, delete:() => false},
  }
}

export const MealGoals = personalRecords('meal-goals', 'kcal', nutrients.map(([name,label,unit]): Field => ({
  name, label:`${label} (${unit})`, type:'number', required:true, min:goalInput(name).min, max:goalInput(name).max,
  validate: (value: unknown) => validGoal(name,value) ? true : goalValueError(name),
})), true)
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
