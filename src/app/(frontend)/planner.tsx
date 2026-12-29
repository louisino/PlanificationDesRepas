'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { CardArt, HeroArt, Icon, sections, type Section } from './meal-art'
import { saveMeal } from './meal-actions'
import { carbsFromCalories, dailyReferences, dateKey, dateLabel, fmt, fmtGoal, fmtGrams, goalInput, isProfile, kcalFromMacros, kinds, macroEnergy, monday, nutrients, parisDay, parseGoal, plusDays, profileNames, profiles, recipeAudiences, recipeVisible, slots, totals, weight, type Data, type Ingredient, type Kind, type Line, type Nutrition, type Profile, type ProfileData, type Recipe, type Slot } from '@/lib/meals'

type View = 'home' | Section
type Editor = {type:'category'} | {type:'ingredient'; item?:Ingredient} | {type:'recipe'; item?:Recipe} | {type:'plan'; day:string; slot:Slot}
const barColors = {
  kcal: '[&::-webkit-progress-value]:bg-leaf [&::-moz-progress-bar]:bg-leaf',
  protein: '[&::-webkit-progress-value]:bg-[#e6b3a7] [&::-moz-progress-bar]:bg-[#e6b3a7]',
  carbs: '[&::-webkit-progress-value]:bg-[#f0d08a] [&::-moz-progress-bar]:bg-[#f0d08a]',
  fat: '[&::-webkit-progress-value]:bg-[#c6b4e7] [&::-moz-progress-bar]:bg-[#c6b4e7]',
}
const baseButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50'
const primary = `${baseButton} bg-leaf text-[#222a1a] hover:bg-[#e2ebc1]`
const secondary = `${baseButton} border border-line bg-panel text-paper hover:bg-[#303229]`
const control = 'min-h-11 w-full min-w-0 rounded-lg border border-line bg-ink px-3 py-2 text-sm text-paper placeholder:text-soft'
const surface = 'rounded-xl border border-line bg-panel'
const opFields = (op:string, fields: Record<string,string> = {}) => {
  const data = new FormData()
  data.set('op',op)
  Object.entries(fields).forEach(([key,value]) => data.set(key,value))
  return data
}
const fromKey = (key:string) => new Date(`${key}T12:00`)
const range = (start:Date,end:Date) => `${dateLabel(start)} – ${dateLabel(end)}`

export default function Planner({data,loadError,timestamp}:{data:Data;loadError?:string;timestamp:number}) {
  const router = useRouter()
  const [view,setView] = useState<View>('home')
  const [profile,setProfile] = useState<Profile>('louis')
  const [viewingOther,setViewingOther] = useState(false)
  const [editor,setEditor] = useState<Editor | null>(null)
  const [kind,setKind] = useState<Kind>('breakfast')
  const [category,setCategory] = useState('')
  const [query,setQuery] = useState('')
  const [error,setError] = useState('')
  const [pending,start] = useTransition()
  const other = profile === 'louis' ? 'lucia' : 'louis'
  const planningProfile = viewingOther ? other : profile
  const planData = data.profiles[planningProfile]
  const goals = planData.goals ?? dailyReferences
  const [today,setToday] = useState(() => fromKey(parisDay(new Date(timestamp))))
  const [week,setWeek] = useState(() => monday(today))
  useEffect(() => {
    const now = new Date()
    setToday(now)
    setWeek(monday(now))
    try {
      const saved = sessionStorage.getItem('carnet-profil')
      if (isProfile(saved)) setProfile(saved)
    } catch { /* The profile selector still works in this tab without storage. */ }
    const updateToday = () => {
      const currentDay = new Date()
      setToday(previous => dateKey(previous) === dateKey(currentDay) ? previous : currentDay)
    }
    const timer = window.setInterval(updateToday,30_000)
    window.addEventListener('focus',updateToday)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus',updateToday)
    }
  },[])
  const mondayNext = plusDays(monday(today),7)
  const sundayNext = plusDays(mondayNext,6)
  const current = sections.find(section => section.id === view)
  const visibleIngredients = data.ingredients.filter(item => (!category || String(item.category ?? '') === category) && item.name.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
  const visibleRecipes = data.recipes.filter(item => item.types.includes(kind) && recipeVisible(item.audience,profile))
  const weeklyMeals = (key:Profile) => data.profiles[key].plans.filter(plan => plan.day >= dateKey(mondayNext) && plan.day <= dateKey(sundayNext))
  const currentTitle = current?.title ?? 'Vue d’ensemble'
  const go = (next:View) => {
    setView(next)
    setViewingOther(false)
    setError('')
    window.scrollTo(0,0)
  }
  const switchProfile = (next:Profile) => {
    setProfile(next)
    setViewingOther(false)
    setError('')
    try { sessionStorage.setItem('carnet-profil',next) } catch { /* Keep the in-memory selection. */ }
  }
  const open = (next:Editor) => {setError(''); setEditor(next)}
  const close = () => {setError(''); setEditor(null)}
  const save = (fields:FormData, closeOnSuccess = true) => {
    setError('')
    start(async () => {
      try {
        const result = await saveMeal(fields)
        if (result.error) {setError(result.error);return}
        if (closeOnSuccess) {
          if (fields.get('op') === 'recipe' && !fields.getAll('recipeType').includes(kind)) {
            const nextKind = kinds.find(([key]) => fields.getAll('recipeType').includes(key))?.[0]
            if (nextKind) setKind(nextKind)
          }
          close()
        }
        router.refresh()
      } catch {
        setError("L’enregistrement a échoué. Réessaie dans un instant.")
      }
    })
  }
  const toggle = (target:Profile) => (key:string, checked:boolean) => save(opFields('check',{profile:target,key,checked:String(checked)}),false)

  return <div className="min-h-screen bg-ink font-sans text-paper [color-scheme:dark]">
    <header className="border-b border-line bg-[#1d1e1b]">
      <div className="mx-auto flex min-h-[68px] max-w-[1336px] flex-wrap items-center justify-between gap-x-5 gap-y-1 px-4 py-2 sm:px-8">
        <button type="button" onClick={() => go('home')} className="flex min-h-11 items-center gap-3 text-left">
          <span className="grid size-9 place-items-center rounded-lg border border-[#535d40] bg-[#333d2b] text-leaf"><Icon name="ingredients" /></span>
          <span className="text-[15px] font-bold tracking-tight">Mon carnet de repas</span>
        </button>
        <nav aria-label="Espace cuisine" className="flex max-w-full flex-wrap items-center gap-1">
          <button onClick={() => go('home')} aria-current={view === 'home' ? 'page' : undefined} className={`grid min-h-11 min-w-11 place-items-center rounded-lg ${view === 'home' ? 'bg-[#33372a] text-leaf' : 'text-soft hover:bg-panel'}`} aria-label="Vue d’ensemble"><Icon name="home" /></button>
          {sections.map(({id,title}) => <button key={id} onClick={() => go(id)} aria-current={view === id ? 'page' : undefined} className={`min-h-11 rounded-lg px-2.5 text-sm font-medium sm:px-3 ${view === id ? 'bg-[#33372a] text-leaf' : 'text-soft hover:bg-panel hover:text-paper'}`}>{title}</button>)}
        </nav>
        <div role="group" aria-label="Profil actif" className="inline-flex rounded-xl border border-line bg-ink p-0.5">
          {profiles.map(([key,label]) => <button key={key} type="button" aria-pressed={profile === key} onClick={() => switchProfile(key)} className={`min-h-11 rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${profile === key ? 'bg-leaf text-[#222a1a]' : 'text-soft hover:bg-panel hover:text-paper'}`}>{label}</button>)}
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-[1200px] px-4 pt-6 pb-8 sm:px-8 sm:pt-8">
      <div className="mb-5 flex items-center gap-2 text-sm text-soft">
        <span className="inline-flex items-center gap-2"><Icon name="grid" className="size-4" /> Espace cuisine</span><Icon name="right" className="size-3" /><span className="text-paper">{currentTitle}</span>
      </div>
      {loadError && <p role="alert" className="mb-4 rounded-lg border border-[#865c51] bg-[#49312b] p-3 text-sm">{loadError}</p>}
      {error && !editor && <p role="alert" className="mb-4 rounded-lg border border-[#865c51] bg-[#49312b] p-3 text-sm">{error}</p>}
      {view === 'home' ? <>
        <section className="relative isolate overflow-hidden rounded-2xl border border-[#474d38] bg-[linear-gradient(105deg,#282e22_0%,#30382a_70%,#343d2b_100%)] px-5 py-7 sm:px-9 sm:py-8 md:min-h-[265px]">
          <HeroArt />
          <div className="relative z-10 md:max-w-[52%]">
            <p className="mb-3 flex items-center gap-2 text-sm font-bold tracking-[.15em] text-leaf uppercase"><Icon name="spark" className="size-4" /> Mon espace cuisine</p>
            <h1 className="font-display text-[2.45rem] leading-[1.12] font-semibold tracking-[-.045em] text-[#fbf6e9] sm:text-[3.4rem] lg:text-[3.85rem]">Mon carnet de repas</h1>
            <p className="mt-3.5 max-w-[450px] text-[16px] leading-relaxed text-[#d8dbca]">Des idées dans l’assiette, de l’ordre dans la semaine.<br className="hidden lg:block" /> Ingrédients, recettes et menus au même endroit.</p>
            <button onClick={() => go('planning')} className={`${primary} mt-5`}><Icon name="planning" /> Ouvrir mon planning <Icon name="arrow" className="size-4" /></button>
          </div>
        </section>
        <div className="mt-8 mb-4 flex flex-wrap items-end justify-between gap-2">
          <div><h2 className="font-display text-[28px] font-semibold tracking-[-.02em]">Mes espaces</h2><p className="mt-1 text-sm text-soft">Tout ce qu’il faut pour organiser tes repas.</p></div>
          <span className="rounded-full border border-line px-3 py-1 text-sm text-soft">{sections.length} espaces</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((section,index) => <button key={section.id} onClick={() => go(section.id)} className={`${surface} group min-w-0 overflow-hidden text-left transition-colors hover:border-[#859261] hover:bg-[#292b24]`}>
            <div className={`relative grid h-[112px] place-items-center overflow-hidden ${section.tone} bg-[radial-gradient(ellipse_at_center,#ffffff50,transparent_75%)]`}>
              <span className="absolute top-3 left-3 rounded-full border border-current px-2 py-1 text-xs font-bold tracking-[.11em]">{String(index+1).padStart(2,'0')}</span>
              <CardArt section={section.id}/>
            </div>
            <div className="flex min-h-[92px] items-center gap-3 px-4 py-3">
              <div className="min-w-0 grow"><h3 className="mb-1 flex items-center gap-2 text-[17px] font-bold"><Icon name={section.id} className="size-4 text-leaf"/>{section.title}</h3><p className="text-sm leading-snug text-soft">{section.description}</p></div>
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-leaf group-hover:bg-[#363c2e]"><Icon name="arrow" className="size-4"/></span>
            </div>
          </button>)}
          <aside className="relative flex min-h-[204px] flex-col justify-center overflow-hidden rounded-xl border border-dashed border-[#525842] bg-[#23271f] p-5 sm:p-6">
            <Icon name="spark" className="absolute -top-4 -right-3 size-24 text-[#343d2b]"/>
            <p className="relative flex items-center gap-2 text-sm font-bold text-leaf"><Icon name="clock" className="size-4"/> LE RITUEL DU DIMANCHE</p>
            <p className="relative mt-2 font-display text-xl">Un après-midi en cuisine,<br/>une semaine plus légère.</p>
            <p className="relative mt-2 text-sm text-soft">Prochaine semaine : {range(mondayNext,sundayNext)}.</p>
          </aside>
        </div>
      </> : <>
        <section className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div><p className="mb-2 text-sm font-bold tracking-[.14em] text-leaf uppercase">{current?.tag}{(view === 'recipes' || view === 'prep' || view === 'myself') && ` · ${profileNames[profile]}`}</p><h1 className="font-display text-4xl font-semibold sm:text-5xl">{currentTitle}</h1><p className="mt-2 text-sm text-soft">{current?.description}</p></div>
          {view === 'ingredients' && <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => open({type:'category'})}><Icon name="plus"/> Catégorie</button><button className={primary} onClick={() => open({type:'ingredient'})}><Icon name="plus"/> Ingrédient</button></div>}
          {view === 'recipes' && <button className={primary} onClick={() => open({type:'recipe'})}><Icon name="plus"/> Nouvelle fiche</button>}
        </section>
        {view === 'ingredients' && <>
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_245px]">
            <input type="search" aria-label="Rechercher un ingrédient" placeholder="Rechercher un ingrédient…" className={control} value={query} onChange={e => setQuery(e.target.value)} />
            <select aria-label="Filtrer par catégorie" className={control} value={category} onChange={e => setCategory(e.target.value)}><option value="">Toutes les catégories</option>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </div>
          <p className="mb-3 text-sm text-soft">{visibleIngredients.length} ingrédient(s) · {data.categories.length} catégorie(s)</p>
          {visibleIngredients.length ? <div className={`${surface} overflow-x-auto`}><table className="w-full text-left text-sm"><thead className="bg-[#2c2e25] text-leaf"><tr>{['Ingrédient','Catégorie','Cru → cuit','Base / 100 g','Calories','Protéines','Glucides','Lipides'].map(label => <th key={label} scope="col" className="px-3 py-3 whitespace-nowrap">{label}</th>)}</tr></thead><tbody>
            {visibleIngredients.map(item => <tr key={item.id} className="border-t border-line"><th scope="row" className="px-3"><button className="min-h-11 text-left font-semibold underline-offset-4 hover:underline" onClick={() => open({type:'ingredient',item})}>{item.name}</button></th><td className="px-3">{data.categories.find(c => c.id === item.category)?.name ?? 'Sans catégorie'}</td><td className="px-3 whitespace-nowrap">{fmt(item.raw)} g → {fmt(item.cooked)} g</td><td className="px-3">{item.basis === 'raw' ? 'Cru' : 'Cuit'}</td>{nutrients.map(([key,,unit]) => <td className="px-3 whitespace-nowrap" key={key}>{fmt(item[key])} {unit}</td>)}</tr>)}
          </tbody></table></div> : <Empty icon="ingredients" title={data.ingredients.length ? 'Aucun résultat' : 'Ton garde-manger est prêt'} text={data.ingredients.length ? 'Essaie un autre nom ou une autre catégorie.' : 'Ajoute tes aliments et leurs valeurs pour les réutiliser dans tes recettes.'}/>}
        </>}
        {view === 'recipes' && <>
          <div className="mb-5 flex flex-wrap gap-2" aria-label="Types de recettes">{kinds.map(([key,label]) => <button className={key === kind ? primary : secondary} key={key} aria-pressed={key === kind} onClick={() => setKind(key)}>{label}</button>)}</div>
          {visibleRecipes.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visibleRecipes.map(item => <button key={item.id} className={`${surface} overflow-hidden text-left hover:border-leaf`} onClick={() => open({type:'recipe',item})}><RecipePhoto key={item.photo ?? 'empty'} recipe={item}/><div className="p-4"><h2 className="font-display text-xl">{item.title}</h2><p className="mt-2 text-sm text-soft">{fmt(totals(item.lines,data.ingredients).kcal)} kcal · {item.lines.length} ingrédient(s) · {item.steps.length} étape(s)</p></div></button>)}</div> : <Empty icon="recipes" title="Aucune fiche dans cet onglet" text="Crée une fiche pour relier tes ingrédients, calculer les apports et noter les étapes de préparation."/>}
        </>}
        {view === 'planning' && <>
          <div className={`${surface} mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
            <div aria-live="polite"><p className="font-semibold text-paper">Planning de {profileNames[planningProfile]}</p><p className="mt-1 text-sm text-soft">{viewingOther ? 'Consultation uniquement' : 'Ton planning est modifiable.'}</p></div>
            <button type="button" className={secondary} onClick={() => setViewingOther(value => !value)}>{viewingOther ? 'Revenir à mon planning' : `Voir le planning de ${profileNames[other]}`}</button>
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button className={`${secondary} !px-3`} aria-label="Semaine précédente" onClick={() => setWeek(plusDays(week,-7))}><Icon name="left"/></button>
              <h2 className="px-1 font-display text-xl">{range(week,plusDays(week,6))} {plusDays(week,6).getFullYear()}</h2>
              <button className={`${secondary} !px-3`} aria-label="Semaine suivante" onClick={() => setWeek(plusDays(week,7))}><Icon name="right"/></button>
            </div>
            <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => setWeek(monday(today))}>Cette semaine</button><input className={`${control} !w-auto`} aria-label="Aller à la semaine d’une date" type="date" value={dateKey(week)} onChange={e => {if(e.target.value) setWeek(monday(fromKey(e.target.value)))}}/></div>
          </div>
          <div className={`${surface} mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3`}>
            <div><h3 className="font-semibold text-leaf">Objectifs journaliers</h3><p className="mt-1 text-sm text-soft">{nutrients.map(([key,label,unit]) => `${label} : ${fmtGoal(goals[key])} ${unit}`).join(' · ')}</p></div>
            {!viewingOther && <button type="button" className={secondary} onClick={() => go('myself')}>Modifier dans Myself <Icon name="arrow" className="size-4"/></button>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">{Array.from({length:7},(_, index) => {
            const date = plusDays(week,index), day = dateKey(date)
            const scheduled = slots.map(([slot,label]) => {
                const plan = planData.plans.find(p => p.day === day && p.slot === slot)
                const recipe = data.recipes.find(r => r.id === plan?.recipe)
                return {slot,label,recipe}
            })
            const daily = totals(scheduled.flatMap(({recipe}) => recipe?.lines ?? []),data.ingredients)
            return <article className={`${surface} flex min-w-0 flex-col p-2.5`} key={day}><h3 className={`mb-3 border-b border-line px-1 pb-2 text-sm font-bold capitalize ${day === dateKey(today) ? 'text-leaf' : ''}`}>{dateLabel(date,{weekday:'long',day:'numeric'})}</h3>
              <div className="grid gap-2">{scheduled.map(({slot,label,recipe}) => {
                if (viewingOther) return <div key={slot} className="flex min-h-[58px] min-w-0 flex-col justify-center rounded-md border border-line bg-ink px-2 py-1.5 text-sm leading-snug"><span className="font-medium text-soft">{label}</span><span className="wrap-anywhere text-paper">{recipe?.title ?? 'Aucun repas'}</span></div>
                return <button key={slot} onClick={() => open({type:'plan',day,slot})} className="flex min-h-[58px] w-full min-w-0 flex-col justify-center rounded-md border border-[#484c3d] bg-[#282b22] px-2 py-1.5 text-left text-sm leading-snug hover:border-leaf" aria-label={`${label}, ${dateLabel(date)} : ${recipe?.title ?? 'Ajouter une recette'}`}><span className="font-medium text-soft">{label}</span><span className="wrap-anywhere text-leaf">{recipe?.title ?? <span className="flex items-center gap-1"><Icon name="plus" className="size-3.5"/> Ajouter</span>}</span></button>
              })}</div>
              <DailyNutrition daily={daily} goals={goals} dayLabel={dateLabel(date,{weekday:'long',day:'numeric',month:'long'})}/>
            </article>
          })}</div>
        </>}
        {view === 'shopping' && <div className="grid gap-4 lg:grid-cols-2">
          {profiles.map(([key,label]) => <section key={key} aria-labelledby={`courses-${key}`} className="grid min-w-0 content-start gap-3">
            <h2 id={`courses-${key}`} className="font-display text-2xl">À acheter par {label}</h2>
            <Shopping data={data} checks={data.profiles[key].checks} plans={weeklyMeals(key)} title="Repas de la semaine prochaine" detail={`${range(mondayNext,sundayNext)} · petits déjeuners inclus`} prefix={`week:${dateKey(mondayNext)}`} pending={pending} toggle={toggle(key)}/>
          </section>)}
        </div>}
        {view === 'prep' && <Preparation data={data} checks={data.profiles[profile].checks} plans={weeklyMeals(profile)} todaysPlans={data.profiles[profile].plans.filter(plan => plan.day === dateKey(today))} today={today} sunday={plusDays(mondayNext,-1)} next={mondayNext} end={sundayNext} pending={pending} toggle={toggle(profile)}/>}
        {view === 'myself' && <NutritionGoals key={profile} profile={profile} savedGoals={data.profiles[profile].goals} />}
      </>}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-sm text-soft"><span className="flex items-center gap-2"><Icon name="ingredients" className="size-4 text-leaf"/> Mon carnet de repas</span><span className="flex items-center gap-2"><Icon name="lock" className="size-4"/> Carnet associé à ce navigateur</span></footer>
    </main>
    {editor && <EditorDialog editor={editor} data={data} profile={profile} kind={kind} error={error} pending={pending} close={close} save={save}/>}
  </div>
}

function NutritionGoals({savedGoals,profile}:{savedGoals:ProfileData['goals'];profile:Profile}) {
  const router = useRouter()
  const [draft,setDraft] = useState(() => {
    const {kcal,protein,carbs,fat} = savedGoals ?? dailyReferences
    return {kcal:String(kcal),protein:String(protein),carbs:String(carbs),fat:String(fat)}
  })
  const [pending,start] = useTransition()
  const [status,setStatus] = useState<{error:boolean; text:string} | null>(null)
  const kcal = parseGoal('kcal',draft.kcal), protein = parseGoal('protein',draft.protein)
  const carbs = parseGoal('carbs',draft.carbs), fat = parseGoal('fat',draft.fat)
  const macroKcal = protein !== null && carbs !== null && fat !== null ? kcalFromMacros({protein,carbs,fat}) : null
  const minimumKcal = protein !== null && fat !== null ? kcalFromMacros({protein,carbs:0,fat}) : null
  const note = kcal !== null && minimumKcal !== null && kcal < minimumKcal
    ? `Tes protéines et lipides représentent déjà ${fmtGoal(minimumKcal)} kcal. Augmente les calories ou réduis ces quantités.`
    : macroKcal !== null && macroKcal !== kcal && kcal !== null
      ? 'Ces valeurs ne correspondent pas encore. Modifie les calories ou un des macros pour les recalculer.'
      : null
  function changeGoal(key:keyof Nutrition, value:string) {
    setStatus(null)
    setDraft(previous => {
      const next = {...previous,[key]:value}
      const protein = parseGoal('protein',next.protein), fat = parseGoal('fat',next.fat)
      if (key === 'kcal') {
        const kcal = parseGoal('kcal',value)
        const carbs = kcal !== null && protein !== null && fat !== null ? carbsFromCalories(kcal,protein,fat) : null
        next.carbs = carbs !== null && carbs >= 0 ? String(carbs) : ''
      } else {
        const carbs = parseGoal('carbs',next.carbs)
        next.kcal = protein !== null && carbs !== null && fat !== null ? String(kcalFromMacros({protein,carbs,fat})) : ''
      }
      return next
    })
  }
  const submit = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    fields.set('op','goals')
    fields.set('profile',profile)
    setStatus(null)
    start(async () => {
      try {
        const result = await saveMeal(fields)
        if (result.error) {setStatus({error:true,text:result.error});return}
        setStatus({error:false,text:'Objectifs enregistrés et appliqués au planning.'})
        router.refresh()
      } catch {
        setStatus({error:true,text:'Impossible d’enregistrer pour le moment. Réessaie dans un instant.'})
      }
    })
  }
  return <section className={`${surface} max-w-3xl p-4 sm:p-5`} aria-labelledby="my-goals">
    <h2 id="my-goals" className="font-display text-2xl">Objectifs journaliers</h2>
    <p id="goal-calculation" className="mt-2 text-sm text-soft">Modifier un macro recalcule les calories. Modifier les calories ajuste seulement les glucides.</p>
    <form className="mt-4" onSubmit={submit}>
      <fieldset disabled={pending} aria-label="Valeurs des objectifs" aria-describedby="goal-calculation" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {nutrients.map(([key,label,unit]) => <FieldLabel key={key} label={`${label} (${unit})`}><input className={control} name={key} type="number" inputMode={key === 'carbs' ? 'decimal' : 'numeric'} {...goalInput(key)} value={draft[key]} onChange={e => changeGoal(key,e.target.value)} required/>{key !== 'kcal' && <span className="font-normal text-soft">{macroEnergy[key]} kcal/g</span>}</FieldLabel>)}
      </fieldset>
      <div aria-live="polite">{note && <p className="mt-3 text-sm text-soft">{note}</p>}</div>
      <button className={`${primary} mt-4`} type="submit" disabled={pending || Boolean(note)}>{pending ? 'Enregistrement…' : 'Enregistrer les objectifs'}</button>
      {status && <p role={status.error ? 'alert' : 'status'} className={`mt-3 rounded-lg px-3 py-2 text-sm ${status.error ? 'bg-[#49312b] text-paper' : 'bg-[#323a2b] text-leaf'}`}>{status.text}</p>}
    </form>
  </section>
}

function DailyNutrition({daily,goals,dayLabel}:{daily:Nutrition;goals:Nutrition;dayLabel:string}) {
  return <section aria-label={`Apports prévus, ${dayLabel}`} className="mt-auto px-0.5 pt-4">
    <h4 className="mb-2.5 border-t border-line pt-3 text-sm font-bold text-leaf">Apports du jour</h4>
    <div className="grid gap-2.5">
      {nutrients.map(([key,label,unit]) => {
        const amount = daily[key], goal = goals[key]
        const percent = goal > 0 ? Math.round(amount / goal * 100) : null
        return <div key={key} className="grid gap-1 text-sm leading-snug">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="font-semibold">{label}</span>
            {percent !== null && <span className="text-soft tabular-nums">{fmt(percent)} %</span>}
          </div>
          {percent !== null && <progress aria-label={`${label}, ${dayLabel}`} aria-valuetext={`${fmt(amount)} ${unit} prévus sur ${fmtGoal(goal)} ${unit}, ${fmt(percent)} %`} value={Math.min(amount,goal)} max={goal} className={`block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-[#424637] [&::-webkit-progress-bar]:bg-[#424637] [&::-webkit-progress-value]:rounded-full [&::-moz-progress-bar]:rounded-full ${barColors[key]}`}/>}
          <p className="text-soft tabular-nums">{fmt(amount)} / {fmtGoal(goal)} {unit}</p>
        </div>
      })}
    </div>
  </section>
}

function Empty({icon,title,text}:{icon:Section;title:string;text:string}) {
  return <div className={`${surface} grid justify-items-center p-8 text-center`}><span className="mb-3 grid size-12 place-items-center rounded-xl bg-[#323a2b] text-leaf"><Icon name={icon}/></span><h3 className="font-display text-xl">{title}</h3><p className="mt-2 max-w-md text-sm text-soft">{text}</p></div>
}
function RecipePhoto({recipe}:{recipe:Recipe}) {
  const [failed,setFailed] = useState(false)
  return <div className="relative grid h-36 place-items-center overflow-hidden bg-[#39312d] text-[#e6cbc1]">
    {recipe.photo && !failed ? <Image src={recipe.photo} alt={`Photo : ${recipe.title}`} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" onError={() => setFailed(true)}/> : <CardArt section="recipes"/>}
  </div>
}
function FieldLabel({label,children}:{label:string;children:ReactNode}) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-semibold">{label}{children}</label>
}
function EditorDialog({editor,data,profile,kind,pending,error,close,save}:{editor:Editor;data:Data;profile:Profile;kind:Kind;pending:boolean;error:string;close:()=>void;save:(form:FormData)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = dialog.current
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    node?.showModal()
    return () => {node?.close(); trigger?.focus({preventScroll:true})}
  },[])
  const title = editor.type === 'category' ? 'Nouvelle catégorie' : editor.type === 'ingredient' ? (editor.item ? 'Modifier l’ingrédient' : 'Nouvel ingrédient') : editor.type === 'recipe' ? (editor.item ? 'Modifier la recette' : 'Nouvelle fiche recette') : `${slots.find(([key]) => key === editor.slot)?.[1]} · ${dateLabel(fromKey(editor.day))}`
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    form.set('op',editor.type)
    if (editor.type === 'plan') form.set('profile',profile)
    if ('item' in editor && editor.item) form.set('id',String(editor.item.id))
    save(form)
  }
  const item = editor.type === 'ingredient' ? editor.item : undefined
  const slotInfo = editor.type === 'plan' ? slots.find(([key]) => key === editor.slot) : undefined
  const eligibleRecipes = slotInfo ? data.recipes.filter(recipe => recipe.types.includes(slotInfo[2]) && recipeVisible(recipe.audience,profile)) : []
  return <dialog ref={dialog} aria-labelledby="editor-title" onCancel={event => {event.preventDefault(); if(!pending)close()}} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,680px)] overflow-y-auto rounded-2xl border border-line bg-panel p-0 text-paper shadow-2xl backdrop:bg-black/65 [color-scheme:dark]">
    <form onSubmit={submit} className="p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-2xl" id="editor-title">{title}</h2><button type="button" aria-label="Fermer" onClick={close} disabled={pending} className={`${secondary} !px-3`}><Icon name="close"/></button></div>
      <div className="grid gap-4">
        {editor.type === 'category' && <FieldLabel label="Nom de la catégorie"><input autoFocus name="name" maxLength={80} required className={control} placeholder="Ex. Épicerie"/></FieldLabel>}
        {editor.type === 'ingredient' && <>
          <FieldLabel label="Nom de l’ingrédient"><input autoFocus name="name" maxLength={120} required className={control} defaultValue={item?.name} placeholder="Ex. Pâtes"/></FieldLabel>
          <FieldLabel label="Catégorie"><select name="category" className={control} defaultValue={item?.category ?? ''}><option value="">Sans catégorie</option>{data.categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></FieldLabel>
          <div className="grid gap-3 sm:grid-cols-2">{(['raw','cooked'] as const).map((key,index) => <FieldLabel label={`Poids ${index ? 'cuit' : 'cru'} (g)`} key={key}><input name={key} className={control} type="number" min=".01" max="100000" step="any" defaultValue={item?.[key] ?? 100} required/></FieldLabel>)}</div>
          <FieldLabel label="Valeurs pour 100 g de produit"><select className={control} name="basis" defaultValue={item?.basis ?? 'raw'}><option value="raw">Cru</option><option value="cooked">Cuit</option></select></FieldLabel>
          <div className="grid grid-cols-2 gap-3">{nutrients.map(([key,label,unit]) => <FieldLabel key={key} label={`${label} (${unit}/100 g)`}><input name={key} className={control} defaultValue={item?.[key] ?? 0} type="number" step="any" min="0" max={key === 'kcal' ? 1000 : 100} required/></FieldLabel>)}</div>
        </>}
        {editor.type === 'recipe' && <RecipeFields recipe={editor.item} profile={profile} kind={kind} ingredients={data.ingredients}/>}
        {editor.type === 'plan' && <>
          <input type="hidden" name="day" value={editor.day}/><input type="hidden" name="slot" value={editor.slot}/>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">Recette</legend>
            {[{id:'',title:'Aucun repas prévu'}, ...eligibleRecipes].map(option => <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-ink px-3 text-sm has-checked:border-leaf"><input type="radio" name="recipe" value={option.id} defaultChecked={(data.profiles[profile].plans.find(p => p.slot === editor.slot && p.day === editor.day)?.recipe ?? '') === option.id} className="size-4 accent-leaf"/>{option.title}</label>)}
          </fieldset>
          {!eligibleRecipes.length && <p className="text-sm text-soft">Crée une fiche dans le type de recette correspondant pour pouvoir la sélectionner.</p>}
        </>}
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-[#49312b] p-3 text-sm">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className={secondary} disabled={pending} onClick={close}>Annuler</button><button type="submit" className={primary} disabled={pending}>{pending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
    </form>
  </dialog>
}

function RecipeFields({recipe,profile,kind,ingredients}:{recipe?:Recipe;profile:Profile;kind:Kind;ingredients:Ingredient[]}) {
  const row = useRef(1000)
  const [lines,setLines] = useState(() => (recipe?.lines ?? []).map((line,index) => ({...line,key:index})))
  const [steps,setSteps] = useState(() => (recipe?.steps.length ? recipe.steps : ['']).map((value,index) => ({value,key:index})))
  const sum = totals(lines,ingredients)
  const change = (index:number,part:Partial<Line>) => setLines(lines.map((line,i) => i === index ? {...line,...part} : line))
  return <>
    <FieldLabel label="Titre"><input autoFocus name="title" defaultValue={recipe?.title} className={control} maxLength={120} required placeholder="Ex. Pâtes aux légumes"/></FieldLabel>
    <FieldLabel label="Visible pour"><select name="audience" className={control} defaultValue={recipe?.audience ?? profile} required>
      {recipeAudiences.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
    </select></FieldLabel>
    <fieldset aria-describedby="recipe-type-help">
      <legend className="text-sm font-semibold">Types de recette</legend>
      <p id="recipe-type-help" className="mt-1 mb-2 text-sm text-soft">Coche un ou plusieurs types. La fiche apparaîtra dans chaque onglet sélectionné.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {kinds.map(([key,label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-ink px-2.5 py-2 text-sm has-checked:border-leaf has-checked:bg-[#323a2b] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf sm:px-3">
          <input type="checkbox" name="recipeType" value={key} defaultChecked={(recipe?.types ?? [kind]).includes(key)} className="size-4 shrink-0 accent-leaf"/>{label}
        </label>)}
      </div>
    </fieldset>
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-ink px-3 py-2 text-sm has-checked:border-leaf has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf">
      <input type="checkbox" name="batchCooking" defaultChecked={recipe?.batchCooking ?? false} aria-labelledby="batch-cooking-label" aria-describedby="batch-cooking-help" className="size-4 shrink-0 accent-leaf"/>
      <span><span id="batch-cooking-label" className="block font-semibold">Batch cooking</span><span id="batch-cooking-help" className="text-soft">Coche pour préparer cette recette le dimanche. Sinon, elle est à préparer le jour prévu.</span></span>
    </label>
    {recipe?.photo && <RecipePhoto recipe={recipe}/>}
    <FieldLabel label="Photo (facultative, 5 Mo maximum)"><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className={control}/></FieldLabel>
    <p className="-mt-2 text-sm text-soft">Ajoute une photo de ton plat : le lien du fichier est public.</p>
    {recipe?.photo && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="removePhoto" className="size-4 accent-leaf"/> Retirer la photo de la fiche</label>}
    <fieldset className="grid gap-2" aria-describedby="recipe-weight-help">
      <legend className="mb-2 font-semibold">Ingrédients</legend>
      <p id="recipe-weight-help" className="text-sm text-soft">Saisis la quantité en cru ou en cuit. Les deux poids s’affichent selon l’équivalence définie dans l’onglet Ingrédients.</p>
      {!ingredients.length && <p className="text-sm text-soft">Ajoute d’abord des aliments dans l’onglet Ingrédients.</p>}
      {lines.map((line,index) => {
        const item = ingredients.find(ingredient => ingredient.id === line.ingredient)
        const showWeights = item && Number.isFinite(line.grams) && line.grams > 0
        return <div key={line.key} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-xl border border-line bg-[#282b22] p-3 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <div className="col-span-3 sm:col-span-1"><FieldLabel label="Ingrédient"><select name="ingredient" className={control} value={line.ingredient} required onChange={e => change(index,{ingredient:e.target.value})}><option value="">Choisir…</option>{ingredients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></FieldLabel></div>
        <FieldLabel label="Quantité (g)"><input name="grams" type="number" step="any" min=".01" max="100000" required className={control} value={line.grams || ''} onChange={e => change(index,{grams:Number(e.target.value)})}/></FieldLabel>
        <FieldLabel label="État"><select name="state" className={control} value={line.state} onChange={e => change(index,{state:e.target.value as Line['state']})}><option value="raw">Cru</option><option value="cooked">Cuit</option></select></FieldLabel>
        <button type="button" className={`${secondary} !px-3`} aria-label={`Retirer l’ingrédient ${index+1}`} onClick={() => setLines(lines.filter((_,i) => i !== index))}><Icon name="close"/></button>
        {showWeights && <dl className="col-span-full grid grid-cols-2 gap-2 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-md bg-ink px-2.5 py-2">
            <dt className="text-soft">Poids cru</dt><dd className="font-semibold text-leaf tabular-nums">{fmtGrams(weight(line,item,'raw'))}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-md bg-ink px-2.5 py-2">
            <dt className="text-soft">Poids cuit</dt><dd className="font-semibold text-leaf tabular-nums">{fmtGrams(weight(line,item,'cooked'))}</dd>
          </div>
        </dl>}
      </div>})}
      <button type="button" disabled={!ingredients.length || lines.length >= 60} className={`${secondary} justify-self-start`} onClick={() => setLines([...lines,{key:row.current++,ingredient:ingredients.length === 1 ? ingredients[0].id : '',grams:100,state:'raw'}])}><Icon name="plus"/> Ajouter un ingrédient</button>
    </fieldset>
    <table className="w-full rounded-lg border border-line text-sm"><caption className="pb-2 text-left font-semibold">Valeurs pour la recette entière</caption><thead className="bg-[#2e3427] text-leaf"><tr>{nutrients.map(([key,label]) => <th key={key} scope="col" className="px-1 py-2 font-semibold">{label}</th>)}</tr></thead><tbody><tr>{nutrients.map(([key,,unit]) => <td key={key} className="px-1 py-2 text-center">{fmt(sum[key])} {unit}</td>)}</tr></tbody></table>
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-semibold">Préparation étape par étape</legend>
      {steps.map((step,index) => <div className="flex items-end gap-2" key={step.key}><div className="grow"><FieldLabel label={`Étape ${index+1}`}><textarea name="step" className={control} rows={2} maxLength={1000} value={step.value} onChange={e => setSteps(steps.map((s,i) => i === index ? {...s,value:e.target.value} : s))}/></FieldLabel></div><button type="button" aria-label={`Retirer l’étape ${index+1}`} className={`${secondary} !px-3`} onClick={() => setSteps(steps.filter((_,i) => i !== index))}><Icon name="close"/></button></div>)}
      <button type="button" disabled={steps.length >= 60} className={`${secondary} justify-self-start`} onClick={() => setSteps([...steps,{key:row.current++,value:''}])}><Icon name="plus"/> Ajouter une étape</button>
    </fieldset>
    <div className="grid gap-3 sm:grid-cols-2"><FieldLabel label="Conservation au frigo"><input name="fridge" className={control} defaultValue={recipe?.fridge ?? ''} maxLength={120} placeholder="Ex. 2 jours"/></FieldLabel><FieldLabel label="Conservation au congélateur"><input name="freezer" className={control} defaultValue={recipe?.freezer ?? ''} maxLength={120} placeholder="Ex. 1 mois"/></FieldLabel></div>
  </>
}

type CheckProps = {data:Data;plans:ProfileData['plans'];checks:string[];pending:boolean;toggle:(key:string,checked:boolean)=>void}
function Shopping({data,plans,checks,title,detail,prefix,pending,toggle}:CheckProps & {title:string;detail:string;prefix:string}) {
  const quantities = new Map<Ingredient,number>()
  for (const plan of plans) {
    for (const line of data.recipes.find(recipe => recipe.id === plan.recipe)?.lines ?? []) {
      const item = data.ingredients.find(i => i.id === line.ingredient)
      if(item) quantities.set(item,(quantities.get(item) ?? 0)+weight(line,item,'raw'))
    }
  }
  const categories = [...data.categories,{name:'Sans catégorie',id:null}]
  const done = [...quantities.keys()].filter(item => checks.includes(`${prefix}:${item.id}`)).length
  return <section className={`${surface} p-4 sm:p-5`}><h3 className="font-display text-xl">{title}</h3><p className="mt-1 text-sm text-soft first-letter:uppercase">{detail}</p><p className="mt-2 text-sm font-semibold text-leaf">{done} / {quantities.size} article(s) coché(s)</p>
    <p className="mt-1 text-sm text-soft">Toutes les quantités à acheter sont exprimées en poids cru, même si la recette indique un poids cuit.</p>
    {quantities.size ? <div className="mt-4 grid gap-3">{categories.map(category => {
      const rows = [...quantities.entries()].filter(([item]) => (data.categories.some(c => c.id === item.category) ? item.category : null) === category.id).sort(([a],[b]) => a.name.localeCompare(b.name,'fr'))
      if (!rows.length) return null
      return <div key={category.id ?? 'none'}><h4 className="rounded-md bg-[#303428] px-3 py-2 text-sm font-bold text-leaf">{category.name}</h4>{rows.map(([item,grams]) => {
        const key = `${prefix}:${item.id}`, checked = checks.includes(key)
        return <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line px-2 text-sm"><input type="checkbox" checked={checked} disabled={pending} onChange={e => toggle(key,e.target.checked)} className="size-4 shrink-0 accent-leaf"/><span className={`min-w-0 grow wrap-anywhere ${checked ? 'text-soft line-through' : ''}`}>{item.name}</span><span className="shrink-0 text-soft tabular-nums">{fmtGrams(grams)} cru</span></label>
      })}</div>
    })}</div> : <p className="mt-4 border-t border-line pt-4 text-sm text-soft">Aucun ingrédient à acheter pour cette période. Ajoute au planning des recettes contenant des ingrédients.</p>}
  </section>
}

type PrepGroup = {day:string; title?:string; entries:{recipe:Recipe; uses:CheckProps['plans']}[]}
const slotOrder = (slot:Slot) => slots.findIndex(([key]) => key === slot)

function Preparation({data,plans,todaysPlans,today,sunday,next,end,...tracking}:CheckProps & {todaysPlans:CheckProps['plans'];today:Date;sunday:Date;next:Date;end:Date}) {
  const sundayGroup:PrepGroup = {day:dateKey(next),entries:[]}
  const dailyGroup:PrepGroup = {day:dateKey(today),title:dateLabel(today,{weekday:'long',day:'numeric',month:'long'}),entries:[]}
  const recipes = new Map(data.recipes.map(recipe => [recipe.id,recipe]))
  function fill(group:PrepGroup, selectedPlans:CheckProps['plans'], batchCooking:boolean) {
    for (const plan of [...selectedPlans].sort((a,b) => a.day.localeCompare(b.day) || slotOrder(a.slot) - slotOrder(b.slot))) {
      const recipe = recipes.get(plan.recipe)
      if (!recipe || recipe.batchCooking !== batchCooking) continue
      const entry = group.entries.find(entry => entry.recipe.id === recipe.id)
      if (entry) entry.uses.push(plan)
      else group.entries.push({recipe,uses:[plan]})
    }
  }
  fill(sundayGroup,plans,true)
  fill(dailyGroup,todaysPlans,false)
  return <div className="grid min-w-0 gap-4">
    <section aria-labelledby="batch-prep-title" className={`${surface} min-w-0 p-4 sm:p-5`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 id="batch-prep-title" className="font-display text-2xl">Batch cooking du dimanche</h2><p className="mt-1 text-sm text-soft">Dimanche {dateLabel(sunday)}, après-midi · Pour les repas du {range(next,end)}.</p></div><span className="rounded-full border border-line px-3 py-1 text-sm text-leaf">{sundayGroup.entries.length} recette(s) · {sundayGroup.entries.reduce((count,entry) => count + entry.uses.length,0)} repas</span></div>
      {sundayGroup.entries.length ? <><p className="mb-3 text-sm text-soft">Les recettes identiques sont regroupées pour toute la semaine. Chaque repas prévu compte une recette entière.</p><PreparationTable groups={[sundayGroup]} ingredients={data.ingredients} labelId="batch-prep-title" {...tracking}/></> : <p className="border-t border-line pt-4 text-sm text-soft">Aucune recette du planning n’est marquée « Batch cooking ».</p>}
    </section>
    <section aria-labelledby="daily-prep-title" className={`${surface} min-w-0 p-4 sm:p-5`}>
      <h2 id="daily-prep-title" className="font-display text-2xl">Préparation journalière</h2>
      <p className="mt-1 mb-4 text-sm text-soft">Aujourd’hui, {dailyGroup.title} · Recettes hors batch cooking.</p>
      {dailyGroup.entries.length ? <PreparationTable groups={[dailyGroup]} ingredients={data.ingredients} labelId="daily-prep-title" {...tracking}/> : <p className="border-t border-line pt-4 text-sm text-soft">Aucune recette à préparer aujourd’hui.</p>}
    </section>
  </div>
}

function PreparationTable({groups,ingredients,labelId,checks,pending,toggle}:Pick<CheckProps,'checks'|'pending'|'toggle'> & {groups:PrepGroup[];ingredients:Ingredient[];labelId:string}) {
  return <div className="overflow-x-auto rounded-lg border border-line focus-visible:outline-2 focus-visible:outline-leaf" role="region" aria-labelledby={labelId} tabIndex={0}><table aria-labelledby={labelId} className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[#303428] text-leaf"><tr>{['Fait','Recette','Étape','Repas prévus / conservation'].map(label => <th scope="col" key={label} className="px-3 py-3">{label}</th>)}</tr></thead>
    {groups.map(({day,title,entries}) => <tbody key={day}>
    {title && <tr className="border-t border-line bg-[#282b22]"><th scope="rowgroup" colSpan={4} className="px-3 py-2 capitalize text-leaf">{title}</th></tr>}
    {entries.flatMap(({recipe,uses}) => {
      const steps = recipe.steps.length ? recipe.steps : ['Aucune étape renseignée dans la fiche.']
      return steps.map((step,index) => {
        const key = `prep:${day}:${title ? 'daily:' : ''}${recipe.id}:${index}`
        return <tr key={key} className="border-t border-line align-top"><td className="px-2"><label className="flex min-h-11 min-w-11 items-center justify-center"><input aria-label={`${recipe.title}, étape ${index+1}${title ? `, ${title}` : ''}`} type="checkbox" checked={checks.includes(key)} disabled={pending || !recipe.steps.length} onChange={e => toggle(key,e.target.checked)} className="size-4 accent-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"/></label></td><th scope="row" className="px-3 py-3 font-semibold">{recipe.title} <span className="block text-soft">× {uses.length}</span>{index === 0 && recipe.lines.map((line,i) => {
          const item = ingredients.find(ingredient => ingredient.id === line.ingredient)
          return item && <span key={i} className="block font-normal text-soft">{fmt(line.grams * uses.length)} g {line.state === 'raw' ? 'cru' : 'cuit'} · {item.name}</span>
        })}</th><td className="max-w-[440px] px-3 py-3">{index+1}. {step}</td><td className="px-3 py-3 text-soft">{index === 0 && <>{uses.map(use => {
          const meal = slots.find(([slot]) => slot === use.slot)?.[1]
          return title ? meal : `${dateLabel(fromKey(use.day),{weekday:'short',day:'numeric'})} (${meal?.toLocaleLowerCase('fr')})`
        }).join(' · ')}<span className="mt-1 block">Frigo : {recipe.fridge || '—'}<br/>Congélateur : {recipe.freezer || '—'}</span></>}</td></tr>
      })
    })}</tbody>)}
  </table></div>
}
