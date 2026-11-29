// Flyttar koden till modulerna i src/moduler/ och ramen i src/app/, och skriver om importerna och sökvägarna i texterna.
//
//   node scripts/flytta.mjs <grupp> …       flyttar grupperna med git mv och skriver om allt som pekar på dem
//   node scripts/flytta.mjs --branch        lagar en branch som började före flytten: skriver bara om, utan git mv
//   node scripts/flytta.mjs --torr …        visar vad som skulle ändras, utan att skriva något
//
// Grupperna är namnen i FLYTTKARTA (komihag, vanner, konto …). En branch lagas så här:
//   git merge origin/main   (eller git rebase origin/main)
//   node scripts/flytta.mjs --branch
//   npm test
//
// Skriptet gör tre saker:
// 1. Skriver om varje import (from '…', import('…'), vi.mock('…') och ssrLoadModule('/src/…')) som pekar på en
//    flyttad fil, och de relativa importerna i de flyttade filerna själva.
// 2. En import av en annan moduls inre fil (@/moduler/mat/logik/kost) blir en import av modulens ingång
//    (@/moduler/mat), och namnen läggs till i modulens index.ts. Lata import() av sidor ändras inte.
// 3. Byter de gamla sökvägarna (src/lib/kost.ts, @/lib/kost) mot de nya i kommentarer, CLAUDE.md, docs/ och .claude/.
//
// En fil som en branch har lagt till på en gammal plats flyttas inte. Skriptet listar dem, så att de kan flyttas för
// hand till rätt modul.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROT = path.resolve(import.meta.dirname, '..')

/** Vart filerna flyttar, per grupp och i den ordning grupperna flyttas. Sökvägarna är utan .ts och .tsx. Ett test
 * med samma namn (kost.test.ts) följer med. En mapp skrivs med / sist. */
export const FLYTTKARTA = {
  grund: {
    'src/components/app/appKontext': 'src/hooks/useApp',
  },
  komihag: {
    'src/pages/KomIhag': 'src/moduler/komihag/sidor/KomIhag',
    'src/lib/lardomar': 'src/moduler/komihag/logik/lardomar',
    'src/hooks/useLardomar': 'src/moduler/komihag/hookar/useLardomar',
    'src/components/lardomar/': 'src/moduler/komihag/komponenter/',
  },
  vanner: {
    'src/pages/Vanner': 'src/moduler/vanner/sidor/Vanner',
    'src/pages/VanLank': 'src/moduler/vanner/sidor/VanLank',
    'src/lib/vanner': 'src/moduler/vanner/logik/vanner',
    'src/lib/grupper': 'src/moduler/vanner/logik/grupper',
    'src/lib/notiser': 'src/moduler/vanner/logik/notiser',
    'src/hooks/useVanner': 'src/moduler/vanner/hookar/useVanner',
    'src/hooks/useGrupper': 'src/moduler/vanner/hookar/useGrupper',
    'src/hooks/useNotiser': 'src/moduler/vanner/hookar/useNotiser',
    'src/components/vanner/': 'src/moduler/vanner/komponenter/',
  },
  konto: {
    'src/pages/LoggaIn': 'src/moduler/konto/sidor/LoggaIn',
    'src/pages/SkapaKonto': 'src/moduler/konto/sidor/SkapaKonto',
    'src/pages/GlomtLosenord': 'src/moduler/konto/sidor/GlomtLosenord',
    'src/pages/NyttLosenord': 'src/moduler/konto/sidor/NyttLosenord',
    'src/pages/Profil': 'src/moduler/konto/sidor/Profil',
    'src/pages/Installningar': 'src/moduler/konto/sidor/Installningar',
    'src/lib/konto': 'src/moduler/konto/logik/konto',
    'src/lib/profilbild': 'src/moduler/konto/logik/profilbild',
    'src/lib/tema': 'src/moduler/konto/logik/tema',
    'src/hooks/useSession': 'src/moduler/konto/hookar/useSession',
    'src/hooks/useTema': 'src/moduler/konto/hookar/useTema',
    'src/hooks/useProfilbilder': 'src/moduler/konto/hookar/useProfilbilder',
    'src/components/konto/KontoDelar': 'src/moduler/konto/komponenter/KontoDelar',
    'src/components/profil/Profilbildsval': 'src/moduler/konto/komponenter/Profilbildsval',
    'src/components/profil/Utseende': 'src/moduler/konto/komponenter/Utseende',
  },
  start: {
    'src/pages/Start': 'src/moduler/start/sidor/Start',
    'src/pages/Hem': 'src/moduler/start/sidor/Hem',
    'src/pages/HittaVandring': 'src/moduler/start/sidor/HittaVandring',
    'src/pages/PlaneradSida': 'src/moduler/start/sidor/PlaneradSida',
    'src/pages/Integritet': 'src/moduler/start/sidor/Integritet',
    'src/lib/hem': 'src/moduler/start/logik/hem',
    'src/hooks/useHem': 'src/moduler/start/hookar/useHem',
    'src/components/start/Bildspel': 'src/moduler/start/komponenter/Bildspel',
    'src/components/start/Levande': 'src/moduler/start/komponenter/Levande',
    'src/components/start/PacklistaSmakprov': 'src/moduler/start/komponenter/PacklistaSmakprov',
    'src/components/start/stig/': 'src/moduler/start/komponenter/stig/',
    'src/components/hem/HemVy': 'src/moduler/start/komponenter/HemVy',
    'src/components/planerade/Exempelsidor': 'src/moduler/start/komponenter/Exempelsidor',
    'src/components/planerade/Statistikexempel': 'src/moduler/start/komponenter/Statistikexempel',
  },
  jamfor: {
    'src/lib/jamfor': 'src/moduler/jamfor/logik/jamfor',
    'src/hooks/useJamfor': 'src/moduler/jamfor/hookar/useJamfor',
    'src/components/jamfor/': 'src/moduler/jamfor/komponenter/',
  },
  turer: {
    'src/pages/MinaTurer': 'src/moduler/turer/sidor/MinaTurer',
    'src/pages/GaMed': 'src/moduler/turer/sidor/GaMed',
    'src/pages/tur/TurRam': 'src/moduler/turer/sidor/TurRam',
    'src/pages/tur/TurOversikt': 'src/moduler/turer/sidor/TurOversikt',
    'src/pages/tur/TurEtapper': 'src/moduler/turer/sidor/TurEtapper',
    'src/pages/tur/TurAnteckningar': 'src/moduler/turer/sidor/TurAnteckningar',
    'src/pages/tur/TurKommerSnart': 'src/moduler/turer/sidor/TurKommerSnart',
    'src/lib/turlista': 'src/moduler/turer/logik/turlista',
    'src/lib/turdelar': 'src/moduler/turer/logik/turdelar',
    'src/lib/roller': 'src/moduler/turer/logik/roller',
    'src/lib/inbjudan': 'src/moduler/turer/logik/inbjudan',
    'src/lib/etapper': 'src/moduler/turer/logik/etapper',
    'src/lib/uppgifter': 'src/moduler/turer/logik/uppgifter',
    'src/lib/anteckningar': 'src/moduler/turer/logik/anteckningar',
    'src/lib/oversikt': 'src/moduler/turer/logik/oversikt',
    'src/lib/nytur': 'src/moduler/turer/logik/nytur',
    'src/hooks/useDinaTurer': 'src/moduler/turer/hookar/useDinaTurer',
    'src/hooks/useEtapper': 'src/moduler/turer/hookar/useEtapper',
    'src/hooks/useUppgifter': 'src/moduler/turer/hookar/useUppgifter',
    'src/hooks/useAnteckningar': 'src/moduler/turer/hookar/useAnteckningar',
    'src/hooks/useNyTur': 'src/moduler/turer/hookar/useNyTur',
    'src/components/tur/': 'src/moduler/turer/komponenter/',
    'src/components/anteckningar/AnteckningFormular': 'src/moduler/turer/komponenter/AnteckningFormular',
    'src/components/anteckningar/Anteckningskort': 'src/moduler/turer/komponenter/Anteckningskort',
    'src/components/app/TurKort': 'src/moduler/turer/komponenter/TurKort',
    'src/components/app/TurBild': 'src/moduler/turer/komponenter/TurBild',
    'src/components/app/turlistaMinne': 'src/moduler/turer/komponenter/turlistaMinne',
  },
  packning: {
    'src/pages/Packlista': 'src/moduler/packning/sidor/Packlista',
    'src/pages/Packlistor': 'src/moduler/packning/sidor/Packlistor',
    'src/pages/tur/TurPackning': 'src/moduler/packning/sidor/TurPackning',
    'src/lib/packlista': 'src/moduler/packning/logik/packlista',
    'src/lib/packmallar': 'src/moduler/packning/logik/packmallar',
    'src/lib/vikt': 'src/moduler/packning/logik/vikt',
    'src/lib/viktfalt': 'src/moduler/packning/logik/viktfalt',
    'src/lib/startmallar': 'src/moduler/packning/logik/startmallar',
    'src/hooks/usePacklista': 'src/moduler/packning/hookar/usePacklista',
    'src/hooks/usePackmallar': 'src/moduler/packning/hookar/usePackmallar',
    'src/components/packning/': 'src/moduler/packning/komponenter/',
    'src/components/packlistor/': 'src/moduler/packning/komponenter/packlistor/',
  },
  mat: {
    'src/pages/Matplanering': 'src/moduler/mat/sidor/Matplanering',
    'src/pages/Matkatalog': 'src/moduler/mat/sidor/Matkatalog',
    'src/pages/Recept': 'src/moduler/mat/sidor/Recept',
    'src/pages/Receptsida': 'src/moduler/mat/sidor/Receptsida',
    'src/pages/Torkapost': 'src/moduler/mat/sidor/Torkapost',
    'src/pages/Skafferi': 'src/moduler/mat/sidor/Skafferi',
    'src/pages/Mattips': 'src/moduler/mat/sidor/Mattips',
    'src/pages/Mattipsartikel': 'src/moduler/mat/sidor/Mattipsartikel',
    'src/pages/Kallor': 'src/moduler/mat/sidor/Kallor',
    'src/pages/tur/TurMat': 'src/moduler/mat/sidor/TurMat',
    'src/pages/tur/TurInkopslista': 'src/moduler/mat/sidor/TurInkopslista',
    'src/lib/mat': 'src/moduler/mat/logik/mat',
    'src/lib/matkatalog': 'src/moduler/mat/logik/matkatalog',
    'src/lib/handla': 'src/moduler/mat/logik/handla',
    'src/lib/handlingslista': 'src/moduler/mat/logik/handlingslista',
    'src/lib/kost': 'src/moduler/mat/logik/kost',
    'src/lib/livsmedel': 'src/moduler/mat/logik/livsmedel',
    'src/lib/livsmedelsgrupper': 'src/moduler/mat/logik/livsmedelsgrupper',
    'src/lib/naringsfilter': 'src/moduler/mat/logik/naringsfilter',
    'src/lib/naringsvy': 'src/moduler/mat/logik/naringsvy',
    'src/lib/recept': 'src/moduler/mat/logik/recept',
    'src/lib/receptkatalog': 'src/moduler/mat/logik/receptkatalog',
    'src/lib/receptbilderstora': 'src/moduler/mat/logik/receptbilderstora',
    'src/lib/skafferi': 'src/moduler/mat/logik/skafferi',
    'src/lib/skafferiratter': 'src/moduler/mat/logik/skafferiratter',
    'src/lib/tips': 'src/moduler/mat/logik/tips',
    'src/lib/torkasjalv': 'src/moduler/mat/logik/torkasjalv',
    'src/lib/torkasjalvdata': 'src/moduler/mat/logik/torkasjalvdata',
    'src/lib/varukatalog': 'src/moduler/mat/logik/varukatalog',
    'src/lib/bransle': 'src/moduler/mat/logik/bransle',
    'src/lib/livsmedelimport': 'src/moduler/mat/logik/livsmedelimport',
    'src/lib/matkatalogimport': 'src/moduler/mat/logik/matkatalogimport',
    'src/lib/receptkatalogimport': 'src/moduler/mat/logik/receptkatalogimport',
    'src/lib/varukatalogimport': 'src/moduler/mat/logik/varukatalogimport',
    'src/hooks/useMatplan': 'src/moduler/mat/hookar/useMatplan',
    'src/hooks/useMatlagen': 'src/moduler/mat/hookar/useMatlagen',
    'src/hooks/useNaringskatalog': 'src/moduler/mat/hookar/useNaringskatalog',
    'src/hooks/useRecept': 'src/moduler/mat/hookar/useRecept',
    'src/hooks/useReceptkatalog': 'src/moduler/mat/hookar/useReceptkatalog',
    'src/hooks/useSkafferi': 'src/moduler/mat/hookar/useSkafferi',
    'src/hooks/useVarufavoriter': 'src/moduler/mat/hookar/useVarufavoriter',
    'src/hooks/useVarukatalogForslag': 'src/moduler/mat/hookar/useVarukatalogForslag',
    'src/hooks/useLivsmedelForslag': 'src/moduler/mat/hookar/useLivsmedelForslag',
    'src/components/mat/': 'src/moduler/mat/komponenter/',
  },
  utrustning: {
    'src/pages/Forrad': 'src/moduler/utrustning/sidor/Forrad',
    'src/pages/Utrustningskatalog': 'src/moduler/utrustning/sidor/Utrustningskatalog',
    'src/lib/forrad': 'src/moduler/utrustning/logik/forrad',
    'src/lib/forradskok': 'src/moduler/utrustning/logik/forradskok',
    'src/lib/forradslista': 'src/moduler/utrustning/logik/forradslista',
    'src/lib/forradTillagg': 'src/moduler/utrustning/logik/forradTillagg',
    'src/lib/forradTillTur': 'src/moduler/utrustning/logik/forradTillTur',
    'src/lib/forradsrad': 'src/moduler/utrustning/logik/forradsrad',
    'src/lib/granskning': 'src/moduler/utrustning/logik/granskning',
    'src/lib/kladstorlek': 'src/moduler/utrustning/logik/kladstorlek',
    'src/lib/kokkarl': 'src/moduler/utrustning/logik/kokkarl',
    'src/lib/plaggtyp': 'src/moduler/utrustning/logik/plaggtyp',
    'src/lib/produktegenskaper': 'src/moduler/utrustning/logik/produktegenskaper',
    'src/lib/produktsok': 'src/moduler/utrustning/logik/produktsok',
    'src/lib/katalogimport': 'src/moduler/utrustning/logik/katalogimport',
    'src/lib/katalogstickprov': 'src/moduler/utrustning/logik/katalogstickprov',
    'src/components/forrad/': 'src/moduler/utrustning/komponenter/',
  },
  ramen: {
    'src/App': 'src/app/App',
    'src/components/app/AppSkal': 'src/app/AppSkal',
    'src/components/app/Bottenmeny': 'src/app/Bottenmeny',
    'src/components/app/DetaljerDarManStar': 'src/app/DetaljerDarManStar',
    'src/components/app/DetaljvyerDarManStar': 'src/app/DetaljvyerDarManStar',
    'src/components/app/DinaTurer': 'src/app/DinaTurer',
    'src/components/app/Menyikon': 'src/app/Menyikon',
    'src/components/app/Menykurvor': 'src/app/Menykurvor',
    'src/components/app/Notisklocka': 'src/app/Notisklocka',
    'src/components/app/Sidomeny': 'src/app/Sidomeny',
    'src/components/Felgrans': 'src/app/Felgrans',
    'src/components/Layout': 'src/app/Layout',
    'src/components/RullaUpp': 'src/app/RullaUpp',
    'src/components/Sidfot': 'src/app/Sidfot',
  },
}

const KOD = /\.(ts|tsx|mjs|cjs|js)$/
const TEXT = /\.(ts|tsx|mjs|cjs|js|md|json|css|html)$/
const ANDELSER = ['.ts', '.tsx', '.d.ts', '/index.ts', '/index.tsx', '']

const git = (...args) => execFileSync('git', args, { cwd: ROT, encoding: 'utf8' })
const las = (fil) => readFileSync(path.join(ROT, fil), 'utf8')
const posix = (p) => p.split(path.sep).join('/')

/** Alla filer i repot som skriptet läser: spårade och nya som inte är ignorerade. */
function allaFiler() {
  return git('ls-files', '-co', '--exclude-standard')
    .split('\n')
    .filter(Boolean)
    .filter((f) => existsSync(path.join(ROT, f)))
}

/** Kartan som filer: gammal sökväg med ändelse → ny. Mappar och test följer med. */
function filkarta(grupper, filer) {
  const karta = new Map()
  for (const grupp of grupper) {
    for (const [fran, till] of Object.entries(FLYTTKARTA[grupp])) {
      for (const f of filer) {
        if (fran.endsWith('/')) {
          if (f.startsWith(fran)) karta.set(f, till + f.slice(fran.length))
        } else {
          const m = f.match(/^(.*?)((?:\.test)?\.(?:ts|tsx))$/)
          if (m && m[1] === fran) karta.set(f, till + m[2])
        }
      }
    }
  }
  return karta
}

/** Kartan för --branch: alla gruppers filer, även de som inte finns här längre, så att gamla importer hittar rätt. */
function teoretiskKarta(filer) {
  const karta = new Map()
  const finns = new Set(filer)
  for (const grupp of Object.keys(FLYTTKARTA)) {
    for (const [fran, till] of Object.entries(FLYTTKARTA[grupp])) {
      if (fran.endsWith('/')) {
        // Filerna i mappen hittas på sina nya platser.
        for (const f of filer) if (f.startsWith(till)) karta.set(fran + f.slice(till.length), f)
      } else {
        for (const and of ['.ts', '.tsx', '.test.ts', '.test.tsx']) if (finns.has(till + and)) karta.set(fran + and, till + and)
      }
    }
  }
  return karta
}

/** Var specifikationen pekar, eller null om den inte pekar på en fil i repot. */
function losUpp(spec, fran, finns) {
  const [ren] = spec.split('?')
  let bas
  if (ren.startsWith('@/')) bas = 'src/' + ren.slice(2)
  else if (ren.startsWith('/src/')) bas = ren.slice(1)
  else if (ren.startsWith('.')) bas = posix(path.posix.normalize(path.posix.join(path.posix.dirname(fran), ren)))
  else return null
  for (const and of ANDELSER) if (finns(bas + and)) return bas + and
  return null
}

/** Specifikationen för mal sedd från filen fran, i samma stil som den gamla. */
function skrivSpec(gammal, fran, mal) {
  const [ren, fraga] = gammal.split('?')
  const tillagg = fraga === undefined ? '' : '?' + fraga
  const harAndelse = /\.(ts|tsx|css|svg|json|mjs)$/.test(ren)
  let ut = harAndelse ? mal : mal.replace(/\.(d\.ts|ts|tsx)$/, '').replace(/\/index$/, '')
  if (ren.startsWith('@/')) return '@/' + ut.slice(4) + tillagg
  if (ren.startsWith('/src/')) return '/' + ut + tillagg
  // En relativ import in i eller ut ur en modul blir @/…, eftersom moduler.test.ts stoppar relativa importer ut ur en modul.
  const franModul = modulAv(fran)
  const tillModul = modulAv(ut)
  if (fran.startsWith('src/') && ut.startsWith('src/') && franModul !== tillModul) return '@/' + ut.slice(4) + tillagg
  let rel = path.posix.relative(path.posix.dirname(fran), ut)
  if (!rel.startsWith('.')) rel = './' + rel
  return rel + tillagg
}

const SPECAR = [
  /(\bfrom\s*)(['"])([^'"\n]+)\2/g,
  /(\bimport\s*\(\s*)(['"])([^'"\n]+)\2/g,
  /(\bvi\.mock\(\s*)(['"])([^'"\n]+)\2/g,
  /(\bssrLoadModule\(\s*)(['"])([^'"\n]+)\2/g,
  /(^\s*import\s+)(['"])([^'"\n]+)\2/gm,
]

/** Steg 1: skriver om importerna i en fil som låg på gammal och nu ligger på ny. */
function skrivOmImporter(kod, gammal, ny, karta, finns) {
  let ut = kod
  for (const monster of SPECAR) {
    ut = ut.replace(monster, (hela, fore, citat, spec) => {
      const mal = losUpp(spec, gammal, finns)
      if (!mal) return hela
      const nyttMal = karta.get(mal) ?? mal
      const ut_ = spec.startsWith('.') && ny.startsWith('src/') && nyttMal.startsWith('src/') && modulAv(ny) !== modulAv(nyttMal)
      if (nyttMal === mal && ny === gammal && !ut_) return hela
      const nySpec = skrivSpec(spec, ny, nyttMal)
      return nySpec === spec ? hela : fore + citat + nySpec + citat
    })
  }
  return ut
}

const modulAv = (fil) => fil.match(/^src\/moduler\/([^/]+)\//)?.[1] ?? null
const arIngang = (fil) => /^src\/moduler\/[^/]+\/(index\.ts|rutter\.tsx)$/.test(fil)

/** Namnen i en importklausul som { a, type B, c as d }, med om de är typer. */
function namnIKlausul(klausul, helaTyp) {
  const inre = klausul.match(/^\{([\s\S]*)\}$/)
  if (!inre) return null
  return inre[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const typ = helaTyp || s.startsWith('type ')
      const utan = s.replace(/^type\s+/, '')
      const [namn, alias] = utan.split(/\s+as\s+/)
      return { namn: namn.trim(), alias: alias?.trim(), typ }
    })
}

const IMPORT = /^(import|export)(\s+type)?\s+(\{[^}]*\})\s+from\s+(['"])([^'"\n]+)\4;?[ \t]*$/gm
// En typ som import('…').Van. Ett anrop som import('…').then(…) är en lat import och räknas inte.
const TYPIMPORT = /\bimport\(\s*(['"])([^'"\n]+)\1\s*\)\.([A-Za-z_$][\w$]*)\b(?!\s*\()/g

/**
 * Steg 2: en import av en annan moduls inre fil blir en import av modulens index.ts. Returnerar den nya koden och
 * namnen som ska exporteras från varje modul.
 */
function viaIngangen(kod, fil, finns, fel) {
  const export_ = new Map() // modul → Map(namn → { fil, typ })
  const egen = modulAv(fil)
  const notera = (modul, mal, namn, typ) => {
    if (!export_.has(modul)) export_.set(modul, new Map())
    const m = export_.get(modul)
    const forut = m.get(namn)
    if (forut && forut.fil !== mal) fel.push(`${namn} kommer från både ${forut.fil} och ${mal} (modulen ${modul})`)
    m.set(namn, { fil: mal, typ: (forut ? forut.typ : true) && typ })
  }
  const inre = (spec) => {
    const mal = losUpp(spec, fil, finns)
    const modul = mal && modulAv(mal)
    if (!modul || modul === egen || arIngang(mal)) return null
    return { mal, modul }
  }
  let ut = kod.replace(IMPORT, (hela, _sort, typ, klausul, citat, spec) => {
    const traff = inre(spec)
    if (!traff) return hela
    const namn = namnIKlausul(klausul, Boolean(typ))
    if (!namn) {
      fel.push(`${fil}: kan inte läsa importen ${hela.trim()}`)
      return hela
    }
    for (const n of namn) notera(traff.modul, traff.mal, n.namn, n.typ)
    return hela.replace(`${citat}${spec}${citat}`, `${citat}@/moduler/${traff.modul}${citat}`)
  })
  ut = ut.replace(TYPIMPORT, (hela, citat, spec, namn) => {
    const traff = inre(spec)
    if (!traff) return hela
    notera(traff.modul, traff.mal, namn, true)
    return `import(${citat}@/moduler/${traff.modul}${citat}).${namn}`
  })
  return { kod: slaIhop(ut), export_ }
}

/** Slår ihop flera importer från samma modulingång i en fil till en. */
function slaIhop(kod) {
  const per = new Map()
  for (const m of kod.matchAll(IMPORT)) {
    if (m[1] !== 'import' || !m[5].startsWith('@/moduler/') || m[5].split('/').length !== 3) continue
    if (!per.has(m[5])) per.set(m[5], [])
    per.get(m[5]).push(m)
  }
  let ut = kod
  for (const [spec, lista] of per) {
    if (lista.length < 2) continue
    const namn = lista.flatMap((m) => namnIKlausul(m[3], Boolean(m[2])))
    const unika = [...new Map(namn.map((n) => [`${n.typ}:${n.namn}:${n.alias ?? ''}`, n])).values()]
    const allaTyper = unika.every((n) => n.typ)
    const delar = unika.map((n) => `${n.typ && !allaTyper ? 'type ' : ''}${n.namn}${n.alias ? ` as ${n.alias}` : ''}`)
    const ny = `import${allaTyper ? ' type' : ''} { ${delar.join(', ')} } from '${spec}'`
    ut = ut.replace(lista[0][0], ny)
    for (const m of lista.slice(1)) ut = ut.replace(new RegExp(`${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\r?\\n`), '')
  }
  return ut
}

/** Läser exporterna i en index.ts som skriptet har skrivit: namn → { fil, typ }. */
function lasIndex(kod) {
  const ut = new Map()
  for (const m of kod.matchAll(/^export(\s+type)?\s+\{([^}]*)\}\s+from\s+'\.\/([^']+)'/gm)) {
    for (const n of namnIKlausul(`{${m[2]}}`, Boolean(m[1]))) ut.set(n.namn, { fil: m[3], typ: n.typ })
  }
  return ut
}

/** Skriver modulens index.ts: exporterna per fil, med vilka som använder dem. */
function skrivIndex(modul, exporter, anvandare) {
  const perFil = new Map()
  for (const [namn, { fil, typ }] of exporter) {
    if (!perFil.has(fil)) perFil.set(fil, [])
    perFil.get(fil).push({ namn, typ })
  }
  const rader = [
    `// Modulens ingång. Andra moduler och ramen använder bara det som exporteras här (se src/moduler.test.ts).`,
    `// Raderna skrivs av scripts/flytta.mjs, med vilka som använder dem.`,
    '',
  ]
  for (const fil of [...perFil.keys()].sort()) {
    const lista = perFil.get(fil).sort((a, b) => a.namn.localeCompare(b.namn))
    const vem = [...new Set(lista.flatMap((n) => [...(anvandare.get(n.namn) ?? [])]))].sort()
    rader.push(`// ${vem.length ? 'Används av ' + vem.join(', ') : 'Används inte än'}.`)
    const varden = lista.filter((n) => !n.typ).map((n) => n.namn)
    const typer = lista.filter((n) => n.typ).map((n) => n.namn)
    if (varden.length) rader.push(`export { ${varden.join(', ')} } from './${fil}'`)
    if (typer.length) rader.push(`export type { ${typer.join(', ')} } from './${fil}'`)
  }
  void modul
  return rader.join('\n') + '\n'
}

/** Vilka delar som använder namnen i en moduls ingång: modulnamnet, app eller den gemensamma mappen. */
function delAv(fil) {
  if (modulAv(fil)) return modulAv(fil)
  if (fil.startsWith('src/app/')) return 'ramen'
  // En fil som inte är flyttad än räknas till sin grupp i flyttkartan.
  const stam = fil.replace(/(\.test)?\.(ts|tsx)$/, '')
  for (const [grupp, karta] of Object.entries(FLYTTKARTA)) {
    if (grupp === 'grund') continue
    if (Object.keys(karta).some((g) => (g.endsWith('/') ? fil.startsWith(g) : stam === g))) return grupp
  }
  return 'det gemensamma'
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Steg 3: byter gamla sökvägar mot nya i text (kommentarer och dokument). */
function bytText(kod, fil, ersattningar) {
  // Raden efter en kommentar med "flytta.mjs: behåll" ändras inte, till exempel text som ska vara som i en migrering.
  if (kod.includes('flytta.mjs: behåll')) {
    const rader = kod.split('\n')
    return rader.map((r, i) => (i > 0 && rader[i - 1].includes('flytta.mjs: behåll') ? r : bytAllt(r, fil, ersattningar))).join('\n')
  }
  return bytAllt(kod, fil, ersattningar)
}

function bytAllt(kod, fil, ersattningar) {
  let ut = kod
  for (const { fran, till, monster } of ersattningar) {
    ut = ut.replace(monster, (_, fore, and) => `${fore}${till}${and ?? ''}`)
    // Nycklarna i standarder.test.ts är relativa till src/.
    if (fil === 'src/standarder.test.ts') {
      ut = ut.replace(new RegExp(`'\\./${escape(fran.slice(4))}(\\.tsx?)'`, 'g'), `'./${till.slice(4)}$1'`)
    }
  }
  return ut
}

function ersattningarFor(karta) {
  // Hela mappar som flyttar till samma mapp skrivs också om (src/components/mat/ → src/moduler/mat/komponenter/).
  const mappar = new Map()
  for (const [fran, till] of karta) {
    const a = path.posix.dirname(fran) + '/'
    const b = path.posix.dirname(till) + '/'
    if (path.posix.basename(fran) !== path.posix.basename(till)) continue
    if (!mappar.has(a)) mappar.set(a, new Set())
    mappar.get(a).add(b)
  }
  const ut = []
  const stammar = new Map()
  for (const [fran, till] of karta) {
    const f = fran.replace(/(\.test)?\.(ts|tsx)$/, '')
    const t = till.replace(/(\.test)?\.(ts|tsx)$/, '')
    stammar.set(f, t)
  }
  for (const [f, t] of stammar) {
    for (const [pf, pt] of [['src/', 'src/'], ['@/', '@/']]) {
      ut.push({
        fran: f,
        till: pt + t.slice(4),
        monster: new RegExp(`(^|[^\\w/.@-])${escape(pf + f.slice(4))}((?:\\.test)?\\.(?:tsx|ts))?(?![\\w/-])`, 'gm'),
      })
    }
  }
  const alla = new Map()
  for (const f of allaFilerCache) {
    const d = path.posix.dirname(f) + '/'
    alla.set(d, (alla.get(d) ?? 0) + 1)
  }
  for (const [a, b] of mappar) {
    const flyttade = [...karta.keys()].filter((f) => path.posix.dirname(f) + '/' === a).length
    if (b.size !== 1 || flyttade !== alla.get(a)) continue
    const nyMapp = [...b][0]
    for (const [pf, pt] of [['src/', 'src/'], ['@/', '@/']]) {
      ut.push({ fran: a, till: pt + nyMapp.slice(4), monster: new RegExp(`(^|[^\\w/.@-])${escape(pf + a.slice(4))}()`, 'gm') })
    }
  }
  return ut
}

let allaFilerCache = []

function main() {
  const args = process.argv.slice(2)
  const branch = args.includes('--branch')
  const torr = args.includes('--torr')
  const grupper = args.filter((a) => !a.startsWith('--'))
  for (const g of grupper) if (!FLYTTKARTA[g]) throw new Error(`Okänd grupp: ${g}. Grupperna är ${Object.keys(FLYTTKARTA).join(', ')}.`)
  if (!branch && grupper.length === 0) {
    console.log('Ange grupperna som ska flyttas, eller --branch för att laga en branch.')
    process.exit(1)
  }

  const filer = allaFiler()
  allaFilerCache = filer
  const finnsFore = new Set(filer)
  const karta = branch ? teoretiskKarta(filer) : filkarta(grupper, filer)
  const flyttar = branch ? new Map() : karta

  for (const [fran, till] of flyttar) if (finnsFore.has(till)) throw new Error(`${till} finns redan, så ${fran} kan inte flyttas dit.`)

  // Steg 1, med filerna på sina gamla platser.
  const finns = (f) => finnsFore.has(f) || (branch && karta.has(f))
  const nytt = new Map() // ny sökväg → kod
  const ursprung = new Map() // ny sökväg → gammal sökväg
  const forutKod = new Map() // gammal sökväg → koden före
  for (const f of filer) {
    if (!TEXT.test(f)) continue
    const ny = flyttar.get(f) ?? f
    const kod = las(f)
    forutKod.set(f, kod)
    nytt.set(ny, KOD.test(f) ? skrivOmImporter(kod, f, ny, karta, finns) : kod)
    ursprung.set(ny, f)
  }

  // Steg 2, med filerna på sina nya platser.
  const finnsEfter = new Set([...filer.map((f) => flyttar.get(f) ?? f)])
  const finns2 = (f) => finnsEfter.has(f)
  const fel = []
  const nyaExporter = new Map()
  for (const [f, kod] of nytt) {
    if (!f.startsWith('src/') || !/\.(ts|tsx)$/.test(f)) continue
    const { kod: ny, export_ } = viaIngangen(kod, f, finns2, fel)
    nytt.set(f, ny)
    for (const [modul, namn] of export_) {
      if (!nyaExporter.has(modul)) nyaExporter.set(modul, new Map())
      for (const [n, info] of namn) nyaExporter.get(modul).set(n, info)
    }
  }

  // Modulernas index.ts: de exporter som redan finns och de nya, med vilka som använder dem.
  const moduler = new Set([...finnsEfter].map(modulAv).filter(Boolean))
  for (const modul of moduler) {
    const indexFil = `src/moduler/${modul}/index.ts`
    const exporter = nytt.has(indexFil) ? lasIndex(nytt.get(indexFil)) : new Map()
    for (const [n, { fil, typ }] of nyaExporter.get(modul) ?? []) {
      const rel = fil.replace(`src/moduler/${modul}/`, '').replace(/\.(ts|tsx)$/, '')
      const forut = exporter.get(n)
      if (forut && forut.fil !== rel) fel.push(`${n} finns redan i ${indexFil} från ${forut.fil}, men importeras också från ${rel}`)
      exporter.set(n, { fil: rel, typ: forut ? forut.typ && typ : typ })
    }
    const anvandare = new Map()
    for (const [f, kod] of nytt) {
      if (!/\.(ts|tsx)$/.test(f) || modulAv(f) === modul) continue
      const spec = `@/moduler/${modul}`
      for (const m of kod.matchAll(IMPORT)) {
        if (m[5] !== spec) continue
        for (const n of namnIKlausul(m[3], Boolean(m[2])) ?? []) {
          if (!anvandare.has(n.namn)) anvandare.set(n.namn, new Set())
          anvandare.get(n.namn).add(delAv(f))
        }
      }
      for (const m of kod.matchAll(TYPIMPORT)) {
        if (m[2] !== spec) continue
        if (!anvandare.has(m[3])) anvandare.set(m[3], new Set())
        anvandare.get(m[3]).add(delAv(f))
      }
    }
    // Ett namn som ingen använder längre tas bort ur ingången.
    for (const n of [...exporter.keys()]) if (!anvandare.has(n)) exporter.delete(n)
    if (exporter.size === 0 && !nytt.has(indexFil)) continue
    nytt.set(indexFil, skrivIndex(modul, exporter, anvandare))
  }

  // Steg 3.
  const ersattningar = ersattningarFor(karta)
  for (const [f, kod] of nytt) {
    if (f.startsWith('supabase/migrations/') || f.startsWith('Claude outputs/') || f === 'scripts/flytta.mjs' || f.endsWith('package-lock.json')) continue
    nytt.set(f, bytText(kod, f, ersattningar))
  }

  if (fel.length) {
    console.error('Stoppade, inget är ändrat:\n' + fel.map((f) => '  ' + f).join('\n'))
    process.exit(1)
  }

  // Skriv.
  let andrade = 0
  for (const [fran, till] of flyttar) {
    if (!torr) {
      mkdirSync(path.join(ROT, path.dirname(till)), { recursive: true })
      git('mv', fran, till)
    }
    console.log(`flyttad: ${fran} → ${till}`)
  }
  for (const [f, kod] of nytt) {
    const gammal = ursprung.get(f)
    const forut = gammal ? forutKod.get(gammal) : null
    if (forut === kod && (!gammal || gammal === f)) continue
    if (forut !== kod) andrade++
    if (!torr) {
      mkdirSync(path.join(ROT, path.dirname(f)), { recursive: true })
      writeFileSync(path.join(ROT, f), kod)
    }
    if (forut !== kod) console.log(`ändrad: ${f}`)
  }
  console.log(`${flyttar.size} filer flyttade och ${andrade} ändrade${torr ? ' (torrkörning, inget är skrivet)' : ''}.`)

  if (branch) {
    // Filer som ligger där gamla filer låg: de flyttas för hand till rätt modul.
    const gamla = Object.values(FLYTTKARTA).flatMap((g) => Object.keys(g))
    const kvar = filer.filter((f) => /\.(ts|tsx)$/.test(f) && gamla.some((g) => (g.endsWith('/') ? f.startsWith(g) : f.replace(/(\.test)?\.(ts|tsx)$/, '') === g)))
    const iGamlaMappar = filer.filter((f) => /^src\/(pages|components\/(mat|forrad|tur|packning|packlistor|jamfor|vanner|lardomar|anteckningar|hem|start|planerade|konto|profil))\//.test(f))
    const lista = [...new Set([...kvar, ...iGamlaMappar])]
    if (lista.length) console.log('\nDe här filerna ligger kvar på gamla platser. Flytta dem till rätt modul med git mv:\n' + lista.map((f) => '  ' + f).join('\n'))
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main()
