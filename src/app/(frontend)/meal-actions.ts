'use server'

import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { empty, kinds, slots, dateKey, recipeTypes, recipeAudiences, recipeVisible, isProfile, removedRecipeSlots, plannedTypeError, plannedProfileError, goalValueError, kcalFromMacros, parseGoal, type Data, type Profile, type ProfileData } from '@/lib/meals'
import type { MealIngredient, MealRecipe } from '@/payload-types'

const cookieName = 'carnet-repas'
const validOwner = (value?: string) => value && /^[a-f0-9-]{36}$/.test(value) ? value : ''
const rel = <T extends {id: string}>(value: string | T) => typeof value === 'string' ? value : value.id
const access = (mealOwner: string, mealProfile?:Profile) => ({ overrideAccess: false as const, context: { mealOwner, mealProfile } })
export async function loadMeals(): Promise<{data: Data; error?: string}> {
  const token = validOwner((await cookies()).get(cookieName)?.value)
  if (!token) return {data: empty}
  try {
    const payload = await getPayload({config})
    const opts = {...access(token), pagination: false as const, depth: 0}
    const loadProfile = async (profile:Profile):Promise<ProfileData> => {
      const scoped = {...opts,...access(token,profile)}
      const [plans,checks,goals] = await Promise.all([
        payload.find({...scoped, collection:'meal-plans', sort:'day'}),
        payload.find({...scoped, collection:'meal-checks'}),
        payload.find({...access(token,profile), depth:0, limit:1, collection:'meal-goals'}),
      ])
      const goal = goals.docs[0]
      return {
        plans:plans.docs.flatMap(({id,day,slot,recipe}) => recipe ? [{id,day,slot,recipe:rel(recipe)}] : []),
        checks:checks.docs.map(({key}) => key),
        goals:goal ? {kcal:goal.kcal, protein:goal.protein, carbs:goal.carbs, fat:goal.fat} : null,
      }
    }
    const [categories, ingredients, recipes, louis, lucia] = await Promise.all([
      payload.find({...opts, collection: 'meal-categories', sort: 'name'}),
      payload.find({...opts, collection: 'meal-ingredients', sort: 'name'}),
      payload.find({...opts, collection: 'meal-recipes', depth: 1, sort: 'title'}),
      loadProfile('louis'),
      loadProfile('lucia'),
    ])
    return {data: {
      categories: categories.docs.map(({id,name}) => ({id,name})),
      ingredients: ingredients.docs.map(({id,name,category,raw,cooked,basis,kcal,protein,carbs,fat}) => ({id,name,category: category ? rel(category) : null,raw,cooked,basis,kcal,protein,carbs,fat})),
      recipes: recipes.docs.map(({id,title,kind,extraKinds,audience,batchCooking,photo,lines,steps,fridge,freezer}) => ({
        id,title,types:recipeTypes({kind,extraKinds}),audience:audience ?? 'louis',batchCooking:batchCooking === true,photo: typeof photo === 'object' ? photo?.url : null,fridge,freezer,
        lines: (lines ?? []).flatMap(line => line.ingredient ? [{ingredient:rel(line.ingredient), grams:line.grams, state:line.state}] : []),
        steps: (steps ?? []).map(step => step.instruction),
      })),
      profiles:{louis,lucia},
    }}
  } catch {
    return {data: empty, error: 'Le carnet est momentanément indisponible. Réessaie dans un instant.'}
  }
}

function text(value: unknown, max: number, required = true): string {
  if (typeof value !== 'string') throw new Error('Champ invalide.')
  const clean = value.trim()
  if ((required && !clean) || clean.length > max) throw new Error('Vérifie les champs obligatoires et leur longueur.')
  return clean
}
function num(value: unknown, min: number, max: number) {
  const n = Number(text(value, 24))
  if (!Number.isFinite(n) || n < min || n > max) throw new Error('Une quantité ou une valeur nutritionnelle est hors limites.')
  return n
}
function state(value: unknown): 'raw' | 'cooked' {
  if (value === 'raw' || value === 'cooked') return value
  throw new Error('Choisis cru ou cuit.')
}
function validDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const date = new Date(`${day}T12:00`)
  return !Number.isNaN(date.valueOf()) && dateKey(date) === day
}
export async function saveMeal(form: FormData): Promise<{error?: string}> {
  const jar = await cookies()
  const token = validOwner(jar.get(cookieName)?.value) || randomUUID()
  if (!jar.get(cookieName) || jar.get(cookieName)?.value !== token) {
    jar.set(cookieName, token, {httpOnly:true, sameSite:'lax', secure:process.env.NODE_ENV === 'production', path:'/', maxAge:60*60*24*365})
  }
  const op = form.get('op')
  const profile = form.get('profile')
  if ((op === 'plan' || op === 'goals' || op === 'check') && !isProfile(profile)) return {error:'Choisis Louis ou Lucia.'}
  try {
    const payload = await getPayload({config})
    const opts = access(token)
    const scoped = access(token,isProfile(profile) ? profile : undefined)
    const get = (key: string, max = 120) => text(form.get(key) ?? '', max, false)
    const id = get('id')
    if (op === 'category') {
      const name = text(form.get('name'), 80)
      const exists = await payload.find({...opts, collection:'meal-categories', where:{name:{equals:name}}, limit:1})
      if (exists.docs.length) return {error:'Cette catégorie existe déjà.'}
      await payload.create({...opts, collection:'meal-categories', data:{name,owner:token}})
    } else if (op === 'ingredient') {
      const category = get('category')
      if (category) await payload.findByID({...opts, collection:'meal-categories', id:category, depth:0})
      const data = {
        name:text(form.get('name'),120), category:category || null, raw:num(form.get('raw'),.01,100000),
        cooked:num(form.get('cooked'),.01,100000), basis:state(form.get('basis')),
        kcal:num(form.get('kcal'),0,1000), protein:num(form.get('protein'),0,100),
        carbs:num(form.get('carbs'),0,100), fat:num(form.get('fat'),0,100),
      } satisfies Partial<MealIngredient>
      if (id) await payload.update({...opts, collection:'meal-ingredients', id, data})
      else await payload.create({...opts, collection:'meal-ingredients', data:{...data,owner:token}})
    } else if (op === 'recipe') {
      const audience = recipeAudiences.find(([key]) => key === form.get('audience'))?.[0]
      if (!audience) return {error:'Choisis qui peut voir cette recette.'}
      const batchCooking = form.getAll('batchCooking')
      if (batchCooking.length > 1 || (batchCooking.length && batchCooking[0] !== 'on')) return {error:'La case Batch cooking est invalide.'}
      const submitted = form.getAll('recipeType')
      const selected = kinds.map(([key]) => key).filter(key => submitted.includes(key))
      if (!selected.length || selected.length !== submitted.length) return {error:'Choisis au moins un type de recette valide.'}
      let kind = selected[0]
      const ingredientIDs = form.getAll('ingredient')
      const amounts = form.getAll('grams')
      const states = form.getAll('state')
      const steps = form.getAll('step').map(value => text(value,1000,false)).filter(Boolean).map(instruction => ({instruction}))
      if (ingredientIDs.length > 60 || steps.length > 60 || amounts.length !== ingredientIDs.length || states.length !== ingredientIDs.length) return {error:'La fiche contient trop de lignes ou des lignes incomplètes.'}
      const lines = ingredientIDs.map((value,i) => ({ingredient:text(value,120), grams:num(amounts[i],.01,100000), state:state(states[i])}))
      await Promise.all([...new Set(lines.map(l => l.ingredient))].map(ingredient => payload.findByID({...opts, collection:'meal-ingredients', id:ingredient, depth:0})))
      if (id) {
        const previous = await payload.findByID({...opts, collection:'meal-recipes', id, depth:0})
        if (selected.includes(previous.kind)) kind = previous.kind
        const removed = removedRecipeSlots(recipeTypes(previous), selected)
        if (removed.length && (await payload.find({...opts, collection:'meal-plans', where:{recipe:{equals:id},slot:{in:removed}}, limit:1})).docs.length) return {error:plannedTypeError}
        if (audience !== 'both') {
          const excluded = audience === 'louis' ? 'lucia' : 'louis'
          if (recipeVisible(previous.audience,excluded) && (await payload.find({...access(token,excluded), collection:'meal-plans', where:{recipe:{equals:id}}, limit:1})).docs.length) return {error:plannedProfileError}
        }
      }
      const data = { title:text(form.get('title'),120), kind, extraKinds:selected.filter(key => key !== kind), audience, batchCooking:batchCooking.length === 1, lines, steps, fridge:get('fridge'), freezer:get('freezer') } satisfies Partial<MealRecipe>
      const image = form.get('photo')
      let photo: string | null | undefined = form.get('removePhoto') === 'on' ? null : undefined
      if (image instanceof File && image.size) {
        if (image.size > 5_000_000) return {error:'La photo doit faire moins de 5 Mo.'}
        const bytes = Buffer.from(await image.arrayBuffer())
        const ext = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? 'jpeg'
          : bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'png'
          : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP' ? 'webp' : null
        if (!ext) return {error:'Choisis une photo JPEG, PNG ou WebP.'}
        const media = await payload.create({...opts, collection:'media', data:{alt:data.title}, file:{data:bytes,mimetype:`image/${ext}`,name:`recette-${randomUUID()}.${ext}`,size:bytes.length}})
        photo = media.id
      }
      const update = photo === undefined ? data : {...data,photo}
      if (id) await payload.update({...opts, collection:'meal-recipes', id, data:update})
      else await payload.create({...opts, collection:'meal-recipes', data:{...update,owner:token}})
    } else if (op === 'plan') {
      const day = get('day',10)
      const slot = slots.find(([key]) => key === form.get('slot'))
      const recipe = get('recipe')
      if (!validDay(day) || !slot || !isProfile(profile)) return {error:'Choisis un profil, une date et un repas valides.'}
      const [previous] = (await payload.find({...scoped, collection:'meal-plans', where:{and:[{day:{equals:day}},{slot:{equals:slot[0]}}]}, limit:1})).docs
      if (!recipe) {
        if (previous) await payload.delete({...scoped, collection:'meal-plans', id:previous.id})
      } else {
        const doc = await payload.findByID({...opts, collection:'meal-recipes', id:recipe, depth:0})
        if (!recipeTypes(doc).includes(slot[2])) return {error:'Cette recette ne correspond pas à ce repas.'}
        if (!recipeVisible(doc.audience,profile)) return {error:'Cette recette ne figure pas dans les recettes de ce profil.'}
        if (previous) await payload.update({...scoped, collection:'meal-plans', id:previous.id, data:{day,slot:slot[0],recipe}})
        else await payload.create({...scoped, collection:'meal-plans', data:{day,slot:slot[0],recipe,owner:token}})
      }
    } else if (op === 'goals') {
      const kcal = parseGoal('kcal',form.get('kcal')), protein = parseGoal('protein',form.get('protein'))
      const carbs = parseGoal('carbs',form.get('carbs')), fat = parseGoal('fat',form.get('fat'))
      if (carbs === null) return {error:goalValueError('carbs')}
      if (kcal === null || protein === null || fat === null) return {error:goalValueError('kcal')}
      const data = {kcal,protein,carbs,fat}
      if (kcalFromMacros(data) !== kcal) return {error:'Le total des macros ne correspond pas aux calories. Modifie un champ pour le recalculer.'}
      const [previous] = (await payload.find({...scoped, collection:'meal-goals', depth:0, limit:1})).docs
      if (previous) await payload.update({...scoped, collection:'meal-goals', id:previous.id, data})
      else await payload.create({...scoped, collection:'meal-goals', data:{...data,owner:token}})
    } else if (op === 'check') {
      const key = text(form.get('key'),180)
      if (!/^(week|month|prep):\d{4}-\d{2}-\d{2}:[a-zA-Z0-9:_-]+$/.test(key)) return {error:'Case non valide.'}
      const [previous] = (await payload.find({...scoped, collection:'meal-checks', where:{key:{equals:key}}, limit:1})).docs
      if (form.get('checked') === 'true') {
        if (!previous) await payload.create({...scoped, collection:'meal-checks', data:{key,owner:token}})
      } else if (previous) await payload.delete({...scoped, collection:'meal-checks', id:previous.id})
    } else return {error:'Action inconnue.'}
    return {}
  } catch (error) {
    if (error instanceof Error && ['Champ invalide.', 'Vérifie les champs obligatoires et leur longueur.', 'Une quantité ou une valeur nutritionnelle est hors limites.', 'Choisis cru ou cuit.', plannedTypeError, plannedProfileError].includes(error.message)) return {error:error.message}
    return {error:"Impossible d’enregistrer pour le moment. Vérifie tes données et réessaie."}
  }
}
