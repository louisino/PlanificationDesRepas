'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { CardArt, HeroArt, Icon, sections, type Section } from './meal-art'
import { saveMeal } from './meal-actions'
import { dailyReferences, dateKey, dateLabel, firstWeighInDay, fmt, fmtGrams, goalLimits, kinds, monday, nutrients, parisDay, plusDays, slots, totals, weekKey, weight, weightLimits, type Data, type Ingredient, type Kind, type Line, type Nutrition, type Recipe, type Slot, type WeighIn } from '@/lib/meals'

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
  const [editor,setEditor] = useState<Editor | null>(null)
  const [kind,setKind] = useState<Kind>('breakfast')
  const [category,setCategory] = useState('')
  const [query,setQuery] = useState('')
  const [error,setError] = useState('')
  const [pending,start] = useTransition()
  const goals = data.goals ?? dailyReferences
  const [today,setToday] = useState(() => fromKey(parisDay(new Date(timestamp))))
  const [week,setWeek] = useState(() => monday(today))
  useEffect(() => {
    const now = new Date()
    setToday(now)
    setWeek(monday(now))
  },[])
  const mondayNext = plusDays(monday(today),7)
  const sundayNext = plusDays(mondayNext,6)
  const monthStart = new Date(today.getFullYear(),today.getMonth()+1,1,12)
  const monthEnd = new Date(today.getFullYear(),today.getMonth()+2,0,12)
  const current = sections.find(section => section.id === view)
  const visibleIngredients = data.ingredients.filter(item => (!category || String(item.category ?? '') === category) && item.name.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
  const visibleRecipes = data.recipes.filter(item => item.types.includes(kind))
  const weeklyMeals = data.plans.filter(plan => plan.slot !== 'breakfast' && plan.day >= dateKey(mondayNext) && plan.day <= dateKey(sundayNext))
  const monthlyMeals = data.plans.filter(plan => plan.slot === 'breakfast' && plan.day >= dateKey(monthStart) && plan.day <= dateKey(monthEnd))
  const currentTitle = current?.title ?? 'Vue d’ensemble'
  const go = (next:View) => {
    setView(next)
    setError('')
    window.scrollTo(0,0)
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
  const toggle = (key:string, checked:boolean) => save(opFields('check',{key,checked:String(checked)}),false)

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
          <div><p className="mb-2 text-sm font-bold tracking-[.14em] text-leaf uppercase">{current?.tag}</p><h1 className="font-display text-4xl font-semibold sm:text-5xl">{currentTitle}</h1><p className="mt-2 text-sm text-soft">{current?.description}</p></div>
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
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button className={`${secondary} !px-3`} aria-label="Semaine précédente" onClick={() => setWeek(plusDays(week,-7))}><Icon name="left"/></button>
              <h2 className="px-1 font-display text-xl">{range(week,plusDays(week,6))} {plusDays(week,6).getFullYear()}</h2>
              <button className={`${secondary} !px-3`} aria-label="Semaine suivante" onClick={() => setWeek(plusDays(week,7))}><Icon name="right"/></button>
            </div>
            <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => setWeek(monday(today))}>Cette semaine</button><input className={`${control} !w-auto`} aria-label="Aller à la semaine d’une date" type="date" value={dateKey(week)} onChange={e => {if(e.target.value) setWeek(monday(fromKey(e.target.value)))}}/></div>
          </div>
          <div className={`${surface} mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3`}>
            <div><h3 className="font-semibold text-leaf">Objectifs journaliers</h3><p className="mt-1 text-sm text-soft">{nutrients.map(([key,label,unit]) => `${label} : ${fmt(goals[key])} ${unit}`).join(' · ')}</p></div>
            <button type="button" className={secondary} onClick={() => go('myself')}>Modifier dans Myself <Icon name="arrow" className="size-4"/></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">{Array.from({length:7},(_, index) => {
            const date = plusDays(week,index), day = dateKey(date)
            const scheduled = slots.map(([slot,label]) => {
                const plan = data.plans.find(p => p.day === day && p.slot === slot)
                const recipe = data.recipes.find(r => r.id === plan?.recipe)
                return {slot,label,recipe}
            })
            const daily = totals(scheduled.flatMap(({recipe}) => recipe?.lines ?? []),data.ingredients)
            return <article className={`${surface} flex min-w-0 flex-col p-2.5`} key={day}><h3 className={`mb-3 border-b border-line px-1 pb-2 text-sm font-bold capitalize ${day === dateKey(today) ? 'text-leaf' : ''}`}>{dateLabel(date,{weekday:'long',day:'numeric'})}</h3>
              <div className="grid gap-2">{scheduled.map(({slot,label,recipe}) => {
                return <button key={slot} onClick={() => open({type:'plan',day,slot})} className="flex min-h-[58px] w-full min-w-0 flex-col justify-center rounded-md border border-[#484c3d] bg-[#282b22] px-2 py-1.5 text-left text-sm leading-snug hover:border-leaf" aria-label={`${label}, ${dateLabel(date)} : ${recipe?.title ?? 'Ajouter une recette'}`}><span className="font-medium text-soft">{label}</span><span className="wrap-anywhere text-leaf">{recipe?.title ?? <span className="flex items-center gap-1"><Icon name="plus" className="size-3.5"/> Ajouter</span>}</span></button>
              })}</div>
              <DailyNutrition daily={daily} goals={goals} dayLabel={dateLabel(date,{weekday:'long',day:'numeric',month:'long'})}/>
            </article>
          })}</div>
        </>}
        {view === 'shopping' && <div className="grid gap-4 lg:grid-cols-2">
          <Shopping data={data} plans={weeklyMeals} title="Repas de la semaine prochaine" detail={`${range(mondayNext,sundayNext)} · hors petits déjeuners`} prefix={`week:${dateKey(mondayNext)}`} pending={pending} toggle={toggle}/>
          <Shopping data={data} plans={monthlyMeals} title="Petits déjeuners du mois prochain" detail={dateLabel(monthStart,{month:'long',year:'numeric'})} prefix={`month:${dateKey(monthStart)}`} pending={pending} toggle={toggle}/>
        </div>}
        {view === 'prep' && <Preparation data={data} plans={weeklyMeals} sunday={plusDays(mondayNext,-1)} next={mondayNext} end={sundayNext} pending={pending} toggle={toggle}/>}
        {view === 'myself' && <Myself data={data} today={parisDay(new Date(timestamp))} />}
      </>}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-sm text-soft"><span className="flex items-center gap-2"><Icon name="ingredients" className="size-4 text-leaf"/> Mon carnet de repas</span><span className="flex items-center gap-2"><Icon name="lock" className="size-4"/> Carnet associé à ce navigateur</span></footer>
    </main>
    {editor && <EditorDialog editor={editor} data={data} kind={kind} error={error} pending={pending} close={close} save={save}/>}
  </div>
}

function Myself({data,today}:{data:Data;today:string}) {
  const router = useRouter()
  const goals = data.goals ?? dailyReferences
  const [day,setDay] = useState(today)
  const [pending,start] = useTransition()
  const [status,setStatus] = useState<{error:boolean; text:string; op:'goals'|'weigh-in'} | null>(null)
  const week = weekKey(day)
  const entry = data.weighIns.find(item => item.week === week)
  const submit = (op:'goals'|'weigh-in') => (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    fields.set('op',op)
    setStatus(null)
    start(async () => {
      try {
        const result = await saveMeal(fields)
        if (result.error) {setStatus({error:true,text:result.error,op});return}
        setStatus({error:false,text:op === 'goals' ? 'Objectifs enregistrés et appliqués au planning.' : 'Relevé enregistré.',op})
        router.refresh()
      } catch {
        setStatus({error:true,text:'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',op})
      }
    })
  }
  const feedback = (op:'goals'|'weigh-in') => status?.op === op && <p role={status.error ? 'alert' : 'status'} className={`mt-3 rounded-lg px-3 py-2 text-sm ${status.error ? 'bg-[#49312b] text-paper' : 'bg-[#323a2b] text-leaf'}`}>{status.text}</p>
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
    <div className="grid gap-4">
      <section className={`${surface} p-4 sm:p-5`} aria-labelledby="my-goals">
        <h2 id="my-goals" className="flex items-center gap-2 font-display text-2xl"><Icon name="spark" className="text-leaf"/> Objectifs journaliers</h2>
        <p className="mt-2 text-sm text-soft">{data.goals ? 'Tes objectifs s’appliquent à chaque jour du planning.' : 'Ces valeurs par défaut sont indicatives. Personnalise-les pour ton planning.'}</p>
        <form className="mt-4" onSubmit={submit('goals')}>
          <fieldset disabled={pending} aria-label="Valeurs des objectifs" className="grid grid-cols-2 gap-3">
            {nutrients.map(([key,label,unit]) => <FieldLabel key={key} label={`${label} (${unit})`}><input className={control} name={key} type="number" {...goalLimits} step="1" defaultValue={goals[key]} required/></FieldLabel>)}
          </fieldset>
          <button className={`${primary} mt-4`} type="submit" disabled={pending}>Enregistrer les objectifs</button>
          {feedback('goals')}
        </form>
      </section>
      <section className={`${surface} p-4 sm:p-5`} aria-labelledby="my-weigh-in">
        <h2 id="my-weigh-in" className="flex items-center gap-2 font-display text-2xl"><Icon name="planning" className="text-leaf"/> Pesée hebdomadaire</h2>
        <p className="mt-2 text-sm text-soft">Choisis la date de ta pesée. Une nouvelle saisie pour la même semaine remplace le relevé précédent.</p>
        <form className="mt-4" onSubmit={submit('weigh-in')}>
          <fieldset disabled={pending} aria-label="Date et poids" className="grid gap-3 min-[440px]:grid-cols-2">
            <FieldLabel label="Date de pesée"><input className={control} type="date" name="day" min={firstWeighInDay} max={today} required value={day} onChange={event => {setDay(event.target.value);setStatus(null)}}/></FieldLabel>
            <FieldLabel label="Poids (kg)"><input key={week} className={control} type="number" inputMode="decimal" name="kg" {...weightLimits} step="0.1" placeholder="Ex. 72,5" defaultValue={entry?.kg} required/></FieldLabel>
          </fieldset>
          {week && <p className="mt-3 text-sm text-soft">Semaine du {range(fromKey(week),plusDays(fromKey(week),6))}{entry ? ` · ${fmt(entry.kg)} kg enregistré` : ''}</p>}
          <button className={`${primary} mt-4`} type="submit" disabled={pending}>{entry ? 'Mettre à jour le poids' : 'Enregistrer le poids'}</button>
          {feedback('weigh-in')}
        </form>
      </section>
    </div>
    <WeightHistory entries={data.weighIns}/>
  </div>
}

function WeightHistory({entries}:{entries:WeighIn[]}) {
  const first = entries[0]
  const latest = entries.at(-1)
  const change = first && latest ? Math.round((latest.kg-first.kg)*10)/10 : 0
  return <section className={`${surface} min-w-0 p-4 sm:p-5`} aria-labelledby="my-weight-history">
    <h2 id="my-weight-history" className="flex items-center gap-2 font-display text-2xl"><Icon name="myself" className="text-leaf"/> Évolution du poids</h2>
    <p className="mt-2 text-sm text-soft">Tes relevés par semaine, en kilogrammes.</p>
    {first && latest ? <>
      <dl className="my-5 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-line bg-ink p-3"><dt className="text-sm text-soft">Dernier relevé</dt><dd className="mt-1 font-display text-2xl text-leaf">{fmt(latest.kg)} kg</dd></div>
        <div className="rounded-lg border border-line bg-ink p-3"><dt className="text-sm text-soft">Depuis le premier relevé</dt><dd className="mt-1 font-display text-2xl text-paper">{entries.length > 1 ? `${change > 0 ? '+' : ''}${fmt(change)} kg` : '—'}</dd></div>
      </dl>
      <WeightChart entries={entries} first={first} latest={latest}/>
      <details className="mt-4 border-t border-line">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-leaf">Historique des relevés ({entries.length})</summary>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-line text-soft"><th scope="col" className="py-2">Semaine du</th><th scope="col" className="py-2 text-right">Poids (kg)</th></tr></thead>
          <tbody>{entries.slice().reverse().map(({week,kg}) => <tr key={week} className="border-b border-line last:border-0"><th scope="row" className="py-2 font-medium">{dateLabel(fromKey(week),{day:'numeric',month:'long',year:'numeric'})}</th><td className="py-2 text-right tabular-nums">{fmt(kg)}</td></tr>)}</tbody>
        </table>
      </details>
    </> : <div className="mt-5 grid min-h-56 place-content-center justify-items-center rounded-xl border border-dashed border-line bg-ink px-4 py-8 text-center">
      <span className="mb-3 grid size-11 place-items-center rounded-lg bg-[#323a2b] text-leaf"><Icon name="myself"/></span>
      <p className="font-semibold">Aucun relevé pour l’instant</p>
      <p className="mt-1 max-w-64 text-sm text-soft">Ajoute ton premier poids pour commencer le suivi. La courbe se dessine à partir de deux semaines renseignées.</p>
    </div>}
  </section>
}

function WeightChart({entries,first,latest}:{entries:WeighIn[];first:WeighIn;latest:WeighIn}) {
  const values = entries.map(entry => entry.kg)
  const min = Math.min(...values), max = Math.max(...values)
  const rawStep = Math.max(.5,(max-min)/3)
  const factor = 10 ** Math.floor(Math.log10(rawStep))
  const step = ([1,2,5,10].find(n => n * factor >= rawStep) ?? 10) * factor
  const low = Math.max(0, Math.floor((min-step/2)/step)*step)
  const ticks = [low+4*step,low+3*step,low+2*step,low+step,low]
  const stamp = (key:string) => Date.parse(`${key}T00:00:00Z`)
  const start = stamp(first.week), span = stamp(latest.week)-start
  const points = entries.map(({week,kg}) => [span ? 3+94*(stamp(week)-start)/span : 50, 100-100*(kg-low)/(4*step)])
  const line = points.map(point => point.join(',')).join(' ')
  const label = (week:string) => dateLabel(fromKey(week),{day:'numeric',month:'short',year:'2-digit'})
  return <figure className="rounded-xl border border-line bg-ink px-3 py-4 sm:px-4">
    <div aria-hidden="true" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
      <div className="flex flex-col justify-between text-right text-xs text-soft tabular-nums">{ticks.map(tick => <span key={tick}>{fmt(tick)}</span>)}</div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="my-2 block h-40 w-full overflow-visible">
        {[0,25,50,75,100].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} className="stroke-line" vectorEffect="non-scaling-stroke"/>)}
        {span > 0 && <><polygon points={`3,100 ${line} 97,100`} fill="#323a2b"/><polyline points={line} fill="none" className="stroke-leaf" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/></>}
        {points.map(([x,y],index) => <line key={entries[index].week} x1={x} x2={x} y1={y} y2={y+.01} strokeLinecap="round" strokeWidth="6" className="stroke-leaf" vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <div className={`col-start-2 flex text-xs text-soft ${span ? 'justify-between' : 'justify-center'}`}><span>{label(first.week)}</span>{span > 0 && <span>{label(latest.week)}</span>}</div>
    </div>
    <figcaption className="mt-3 text-sm text-soft">{span ? 'Poids (kg) par semaine. Les valeurs exactes figurent dans l’historique.' : 'Premier relevé ajouté. Une deuxième semaine renseignée fera apparaître la courbe.'}</figcaption>
  </figure>
}

function DailyNutrition({daily,goals,dayLabel}:{daily:Nutrition;goals:Nutrition;dayLabel:string}) {
  return <section aria-label={`Apports prévus, ${dayLabel}`} className="mt-auto px-0.5 pt-4">
    <h4 className="mb-2.5 border-t border-line pt-3 text-sm font-bold text-leaf">Apports du jour</h4>
    <div className="grid gap-2.5">
      {nutrients.map(([key,label,unit]) => {
        const amount = daily[key], goal = goals[key]
        const percent = Math.round(amount / goal * 100)
        return <div key={key} className="grid gap-1 text-sm leading-snug">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="font-semibold">{label}</span>
            <span className="text-soft tabular-nums">{fmt(percent)} %</span>
          </div>
          <progress aria-label={`${label}, ${dayLabel}`} aria-valuetext={`${fmt(amount)} ${unit} prévus sur ${fmt(goal)} ${unit}, ${fmt(percent)} %`} value={Math.min(amount,goal)} max={goal} className={`block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-[#424637] [&::-webkit-progress-bar]:bg-[#424637] [&::-webkit-progress-value]:rounded-full [&::-moz-progress-bar]:rounded-full ${barColors[key]}`}/>
          <p className="text-soft tabular-nums">{fmt(amount)} / {fmt(goal)} {unit}</p>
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
function EditorDialog({editor,data,kind,pending,error,close,save}:{editor:Editor;data:Data;kind:Kind;pending:boolean;error:string;close:()=>void;save:(form:FormData)=>void}) {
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
    if ('item' in editor && editor.item) form.set('id',String(editor.item.id))
    save(form)
  }
  const item = editor.type === 'ingredient' ? editor.item : undefined
  const slotInfo = editor.type === 'plan' ? slots.find(([key]) => key === editor.slot) : undefined
  const eligibleRecipes = slotInfo ? data.recipes.filter(recipe => recipe.types.includes(slotInfo[2])) : []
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
        {editor.type === 'recipe' && <RecipeFields recipe={editor.item} kind={kind} ingredients={data.ingredients}/>}
        {editor.type === 'plan' && <>
          <input type="hidden" name="day" value={editor.day}/><input type="hidden" name="slot" value={editor.slot}/>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-semibold">Recette</legend>
            {[{id:'',title:'Aucun repas prévu'}, ...eligibleRecipes].map(option => <label key={option.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-ink px-3 text-sm has-checked:border-leaf"><input type="radio" name="recipe" value={option.id} defaultChecked={(data.plans.find(p => p.slot === editor.slot && p.day === editor.day)?.recipe ?? '') === option.id} className="size-4 accent-leaf"/>{option.title}</label>)}
          </fieldset>
          {!eligibleRecipes.length && <p className="text-sm text-soft">Crée une fiche dans le type de recette correspondant pour pouvoir la sélectionner.</p>}
        </>}
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-[#49312b] p-3 text-sm">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className={secondary} disabled={pending} onClick={close}>Annuler</button><button type="submit" className={primary} disabled={pending}>{pending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
    </form>
  </dialog>
}

function RecipeFields({recipe,kind,ingredients}:{recipe?:Recipe;kind:Kind;ingredients:Ingredient[]}) {
  const row = useRef(1000)
  const [lines,setLines] = useState(() => (recipe?.lines ?? []).map((line,index) => ({...line,key:index})))
  const [steps,setSteps] = useState(() => (recipe?.steps.length ? recipe.steps : ['']).map((value,index) => ({value,key:index})))
  const sum = totals(lines,ingredients)
  const change = (index:number,part:Partial<Line>) => setLines(lines.map((line,i) => i === index ? {...line,...part} : line))
  return <>
    <FieldLabel label="Titre"><input autoFocus name="title" defaultValue={recipe?.title} className={control} maxLength={120} required placeholder="Ex. Pâtes aux légumes"/></FieldLabel>
    <fieldset aria-describedby="recipe-type-help">
      <legend className="text-sm font-semibold">Types de recette</legend>
      <p id="recipe-type-help" className="mt-1 mb-2 text-sm text-soft">Coche un ou plusieurs types. La fiche apparaîtra dans chaque onglet sélectionné.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {kinds.map(([key,label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-ink px-2.5 py-2 text-sm has-checked:border-leaf has-checked:bg-[#323a2b] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf sm:px-3">
          <input type="checkbox" name="recipeType" value={key} defaultChecked={(recipe?.types ?? [kind]).includes(key)} className="size-4 shrink-0 accent-leaf"/>{label}
        </label>)}
      </div>
    </fieldset>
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

type CheckProps = {data:Data;plans:Data['plans']; pending:boolean;toggle:(key:string,checked:boolean)=>void}
function Shopping({data,plans,title,detail,prefix,pending,toggle}:CheckProps & {title:string;detail:string;prefix:string}) {
  const quantities = new Map<Ingredient,number>()
  for (const plan of plans) {
    for (const line of data.recipes.find(recipe => recipe.id === plan.recipe)?.lines ?? []) {
      const item = data.ingredients.find(i => i.id === line.ingredient)
      if(item) quantities.set(item,(quantities.get(item) ?? 0)+weight(line,item,'raw'))
    }
  }
  const categories = [...data.categories,{name:'Sans catégorie',id:null}]
  const done = [...quantities.keys()].filter(item => data.checks.includes(`${prefix}:${item.id}`)).length
  return <section className={`${surface} p-4 sm:p-5`}><h2 className="font-display text-xl sm:text-2xl">{title}</h2><p className="mt-1 text-sm text-soft first-letter:uppercase">{detail}</p><p className="mt-2 text-sm font-semibold text-leaf">{done} / {quantities.size} article(s) coché(s)</p>
    <p className="mt-1 text-sm text-soft">Toutes les quantités à acheter sont exprimées en poids cru, même si la recette indique un poids cuit.</p>
    {quantities.size ? <div className="mt-4 grid gap-3">{categories.map(category => {
      const rows = [...quantities.entries()].filter(([item]) => (data.categories.some(c => c.id === item.category) ? item.category : null) === category.id).sort(([a],[b]) => a.name.localeCompare(b.name,'fr'))
      if (!rows.length) return null
      return <div key={category.id ?? 'none'}><h3 className="rounded-md bg-[#303428] px-3 py-2 text-sm font-bold text-leaf">{category.name}</h3>{rows.map(([item,grams]) => {
        const key = `${prefix}:${item.id}`, checked = data.checks.includes(key)
        return <label key={item.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line px-2 text-sm"><input type="checkbox" checked={checked} disabled={pending} onChange={e => toggle(key,e.target.checked)} className="size-4 shrink-0 accent-leaf"/><span className={`min-w-0 grow wrap-anywhere ${checked ? 'text-soft line-through' : ''}`}>{item.name}</span><span className="shrink-0 text-soft tabular-nums">{fmtGrams(grams)} cru</span></label>
      })}</div>
    })}</div> : <p className="mt-4 border-t border-line pt-4 text-sm text-soft">Aucun ingrédient à acheter pour cette période. Ajoute au planning des recettes contenant des ingrédients.</p>}
  </section>
}

function Preparation({data,plans,sunday,next,end,pending,toggle}:CheckProps & {sunday:Date;next:Date;end:Date}) {
  const batches = data.recipes.flatMap(recipe => {
    const uses = plans.filter(plan => plan.recipe === recipe.id)
    return uses.length ? [{recipe,uses}] : []
  }).sort((a,b) => a.uses[0].day.localeCompare(b.uses[0].day))
  return <section className={`${surface} p-4 sm:p-5`}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-display text-2xl">Dimanche {dateLabel(sunday)}, après-midi</h2><p className="mt-1 text-sm text-soft">Pour les repas du {range(next,end)}, hors petits déjeuners.</p></div><span className="rounded-full border border-line px-3 py-1 text-sm text-leaf">{batches.length} recette(s) · {plans.length} repas</span></div>
    {batches.length ? <><p className="mb-3 text-sm text-soft">Les recettes identiques sont regroupées. Chaque repas prévu compte une recette entière.</p><div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[#303428] text-leaf"><tr>{['Fait','Recette','Étape','Repas prévus / conservation'].map(label => <th scope="col" key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody>
    {batches.flatMap(({recipe,uses}) => {
      const steps = recipe.steps.length ? recipe.steps : ['Aucune étape renseignée dans la fiche.']
      return steps.map((step,index) => {
        const key = `prep:${dateKey(next)}:${recipe.id}:${index}`
        return <tr key={key} className="border-t border-line align-top"><td className="px-2"><label className="flex min-h-11 items-center justify-center"><input aria-label={`${recipe.title}, étape ${index+1}`} type="checkbox" checked={data.checks.includes(key)} disabled={pending || !recipe.steps.length} onChange={e => toggle(key,e.target.checked)} className="size-4 accent-leaf"/></label></td><th scope="row" className="px-3 py-3 font-semibold">{recipe.title} <span className="block text-soft">× {uses.length}</span>{index === 0 && recipe.lines.map((line,i) => {
          const item = data.ingredients.find(ingredient => ingredient.id === line.ingredient)
          return item && <span key={i} className="block font-normal text-soft">{fmt(line.grams * uses.length)} g {line.state === 'raw' ? 'cru' : 'cuit'} · {item.name}</span>
        })}</th><td className="max-w-[440px] px-3 py-3">{index+1}. {step}</td><td className="px-3 py-3 text-soft">{index === 0 && <>{uses.map(use => dateLabel(fromKey(use.day),{weekday:'short',day:'numeric'})).join(' · ')}<span className="mt-1 block">Frigo : {recipe.fridge || '—'}<br/>Congélateur : {recipe.freezer || '—'}</span></>}</td></tr>
      })
    })}</tbody></table></div></> : <p className="border-t border-line pt-4 text-sm text-soft">Aucun repas à préparer pour le moment. Planifie tes déjeuners, dîners et collations de la semaine prochaine.</p>}
  </section>
}
