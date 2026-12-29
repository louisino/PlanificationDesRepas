import type { ReactNode } from 'react'

export const sections = [
  {id:'ingredients', title:'Ingrédients', description:'Ton garde-manger et ses valeurs nutritionnelles.', tag:'Garde-manger', tone:'bg-[#d7deb9] text-[#36432b]'},
  {id:'recipes', title:'Recettes', description:'Tes fiches, de la première étape à la dernière bouchée.', tag:'Carnet de cuisine', tone:'bg-[#e6cbc1] text-[#633e35]'},
  {id:'planning', title:'Planning', description:'Compose tes menus jour après jour.', tag:'Calendrier', tone:'bg-[#d1daeb] text-[#374962]'},
  {id:'shopping', title:'Liste de courses', description:'Retrouve les ingrédients à acheter, triés par catégorie.', tag:'Listes automatiques', tone:'bg-[#eaddb9] text-[#5d4828]'},
  {id:'prep', title:'Préparation', description:'Organise ta session cuisine du dimanche.', tag:'Batch cooking', tone:'bg-[#ddcfe5] text-[#543a60]'},
  {id:'myself', title:'Myself', description:'Règle tes objectifs de calories, protéines, glucides et lipides.', tag:'Nutrition', tone:'bg-[#c9dfd0] text-[#2e5142]'},
] as const
export type Section = typeof sections[number]['id']
type Glyph = Section | 'home' | 'arrow' | 'right' | 'left' | 'plus' | 'close' | 'grid' | 'check' | 'clock' | 'spark' | 'lock'
const shapes: Record<Glyph,string> = {
  home:'m3 10 9-7 9 7v10H3z M9 20v-6h6v6',
  ingredients:'M4 20c3-8 7-11 14-14 M6 16C1 8 7 2 21 3c0 12-5 17-15 13Z',
  recipes:'M12 6c-3-3-6-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2Zm0 0v15',
  planning:'M4 5h16a1 1 0 0 1 1 1v14H3V6a1 1 0 0 1 1-1Zm3-2v4m10-4v4M3 10h18m-13 5h1m3 0h1m3 0h1',
  shopping:'m2 10 3 10h14l3-10H2Zm4 0 4-7m8 7-4-7M9 13l1 4m5-4-1 4',
  prep:'M6 20v-7a4 4 0 1 1 1-8 5 5 0 0 1 10 0 4 4 0 1 1 1 8v7Zm0-4h12',
  myself:'M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-4 2v4',
  arrow:'M4 12h15m-6-6 6 6-6 6',right:'m9 5 7 7-7 7', left:'m15 5-7 7 7 7',
  plus:'M12 5v14M5 12h14',close:'m6 6 12 12M6 18 18 6',
  grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  check:'m5 12 4 4L19 6',clock:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  spark:'M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z',
  lock:'M6 10h12v11H6zm2 0V7a4 4 0 0 1 8 0v3m-4 5v2',
}
export function Icon({name, className = 'size-[18px]'}:{name:Glyph;className?:string}) {
  return <svg aria-hidden="true" className={`shrink-0 ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[name]}/></svg>
}
const art: Record<Section,ReactNode> = {
  ingredients:<><path fill="#b6c78e" d="M80 70C64 56 65 34 86 26c14 16 9 35-6 44Z"/><path fill="#c4d39f" d="M80 70c3-22 20-36 42-29-3 21-21 32-42 29Z"/><path fill="#edf0cd" d="M78 74c-20 3-36-6-40-22 18-5 34 2 40 22Z"/><path d="M63 91c9-6 14-12 17-21l6-32M80 71l27-20M76 74 52 59"/><path d="M115 74v13m-6-6h12M53 33v11m-5-5h10"/><circle cx="101" cy="88" r="2" fill="currentColor" stroke="none"/></>,
  recipes:<><g transform="rotate(-8 80 61)"><path fill="#f5e2d4" d="M38 38c16-3 30 0 42 9 12-9 26-12 42-9v49c-16-3-30 0-42 8-12-8-26-11-42-8Z"/><path d="M80 47v48m-33-45c8 0 16 1 25 5m-25 4c8 0 16 1 25 5m-25 4c8 0 16 1 25 5m16-18c8-4 16-5 24-5m-24 14c8-4 16-5 24-5m-24 14c8-4 16-5 24-5"/><path fill="#c28777" d="m99 42 9-2v22l-4-3-5 5z"/></g><path d="M126 28v12m-6-6h12M29 79v10m-5-5h10"/></>,
  planning:<><g transform="rotate(7 80 58)"><rect x="46" y="35" width="68" height="57" rx="6" fill="#e9edf4"/><path fill="#b1c3df" d="M46 48v-7a6 6 0 0 1 6-6h56a6 6 0 0 1 6 6v7Z"/><path d="M61 29v13m38-13v13m-38 18h7m9 0h7m9 0h7m-39 14h7m9 0h7"/><path d="m93 74 4 4 7-9" strokeWidth="2.3"/></g><path d="M34 44v12m-6-6h12m83 25v12m-6-6h12"/></>,
  shopping:<><path fill="#f4e9cb" d="m41 60 9 30h60l9-30Z"/><path d="m52 60 17-31m38 31-17-31M62 68l4 14m14-14v14m18-14-4 14"/><rect x="37" y="55" width="86" height="9" rx="4" fill="#d6bb7c"/><path d="M122 34v12m-6-6h12M35 74v10m-5-5h10"/><path d="m77 38 3-7 4 7-4 7Z" fill="#c9a864"/></>,
  prep:<><path fill="#eee4f1" d="M53 70a15 15 0 0 1 1-30c4 0 7 1 10 4a18 18 0 0 1 33 0c3-3 6-4 10-4a15 15 0 0 1 1 30l-4 19H57Z"/><path fill="#bfabce" d="M56 81h49l-1 10H57Z"/><path d="m67 60 3 15m23-15-3 15m-10-17v17m44-49v12m-6-6h12M32 68v12m-6-6h12"/></>,
  myself:<><rect x="44" y="33" width="72" height="50" rx="8" fill="#e4efe5"/><path d="M55 46h50M55 58h50M55 70h50"/><g fill="#a2c0ac"><circle cx="70" cy="46" r="4"/><circle cx="91" cy="58" r="4"/><circle cx="78" cy="70" r="4"/></g><path d="M32 53v10m-5-5h10m91 12v12m-6-6h12"/></>,
}
export function CardArt({section}:{section:Section}) {
  return <svg viewBox="0 0 160 116" className="h-full w-40" aria-hidden="true">
    <circle cx="80" cy="58" r="48" fill="none" stroke="currentColor" strokeOpacity=".25" strokeDasharray="2 5"/>
    <circle cx="80" cy="58" r="40" fill="#fff" fillOpacity=".18"/>
    <g fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">{art[section]}</g>
  </svg>
}
export function HeroArt() {
  return <svg aria-hidden="true" viewBox="0 0 520 270" className="absolute inset-y-0 right-2 hidden h-full w-[48%] md:block">
    <defs>
      <pattern id="paper-dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".55" fill="#c7d39d" opacity=".23"/></pattern>
    </defs>
    <path d="M18 0h502v270H18z" fill="url(#paper-dots)"/>
    <g fill="none" stroke="#c4cf9d" strokeLinecap="round" strokeLinejoin="round">
      <path d="M79 173c-33-25-36-65 6-97 25-19 63-25 77-13m250 87c22-29 21-67-18-84" strokeDasharray="3 8" opacity=".66"/>
      <ellipse cx="257" cy="230" rx="156" ry="15" strokeOpacity=".35"/>
      <g transform="translate(346 49) rotate(13)">
        <rect x="0" y="0" width="109" height="143" rx="9" fill="#30382a" strokeWidth="1.4"/>
        <path d="M0 28h109M18-6V9m24-15V9m24-15V9m24-15V9" strokeWidth="1.5"/>
        <path d="M20 49h12v12H20zm0 30h12v12H20zm0 30h12v12H20zm23-54h46M43 85h39m-39 30h46" opacity=".75"/>
        <path d="m21 53 5 5 10-12m-14 38 4 4 10-12" stroke="#e0e7b6" strokeWidth="1.8"/>
      </g>
      <path d="M124 144c11-12 28-15 42-14m135 1c22 2 40 8 47 17" strokeWidth="1.6"/>
      <path d="M142 139c-22-16-29-41-18-60 23 7 37 25 35 53M156 134c-9-31 4-55 26-69 18 22 12 53-5 74m81-5c-12-26 1-57 27-69 11 21 5 43-11 64m8 4c12-31 36-45 61-41-3 27-24 45-50 47" fill="#6c7d51" strokeWidth="1.4"/>
      <path d="M151 133c-8-12-16-27-21-44m39 48 11-62m88 62 11-61m8 60 46-36"/>
      <circle cx="200" cy="124" r="24" fill="#bb856b" stroke="#e1b297" strokeWidth="1.4"/>
      <path d="m202 109-6-9-4 9-9-2 8 7-3 9 10-6 9 5-3-9 9-6z" fill="#899963"/>
      <path d="M223 142c-17-17-16-42 4-55 19 12 24 39 10 55Z" fill="#aeb975" strokeWidth="1.4"/>
      <path d="M230 95v45m-7-32 7 8 7-8m-8 20 11-8m-12 8-8-7"/>
      <path d="M110 145h246c-8 48-43 78-93 82h-60c-50-4-85-34-93-82Z" fill="#30382a" strokeWidth="1.7"/>
      <ellipse cx="233" cy="145" rx="123" ry="15" fill="#89985f" stroke="#d1dba3" strokeWidth="1.6"/>
      <path d="M110 145c20 20 219 20 246 0-8 48-43 78-93 82h-60c-50-4-85-34-93-82Z" fill="#4a593a" strokeWidth="1.7"/>
      <path d="M135 169c33 13 146 18 199 0M147 185c37 13 133 14 174 0m-155 14c36 11 96 12 131 1" opacity=".6"/>
      <path d="M199 227h68l-5 8h-58z" fill="#829057"/>
      <path d="M54 122v21m-10-10h20m296-99v19m-9-9h18m87 157v18m-9-9h18M97 54v13m-6-6h12"/>
      <circle cx="83" cy="201" r="3" fill="#c4cf9d"/><circle cx="465" cy="153" r="2" fill="#c4cf9d"/><circle cx="312" cy="48" r="3"/>
    </g>
  </svg>
}
