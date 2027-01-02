import type { ReactNode } from 'react'

// Teckningarna i Mitt förråd: vandraren och det som hänger på kroken och ligger på hyllorna. Varje del är en egen grupp
// med samma nyckel som platsen i BILDPLATSER, så att Forradsbild kan rita konturen runt just den. Bara dekor: det som
// går att trycka på är knapparna ovanpå. Båda bilderna är 440 höga, så att de får samma skala och golv.

/** Tunna linjer på tyget: sömmar, dragkedjor och remmar. */
const SOM = 'fill-none stroke-rum-linje/45'
const LJUS_SOM = 'fill-none stroke-rum-tyg-ljus'

const spegel = (barn: ReactNode) => (
  <>
    {barn}
    <g transform="matrix(-1 0 0 1 300 0)">{barn}</g>
  </>
)

/** Vandraren, 300 × 440. Ritas i den här ordningen, så att jackan ligger över byxorna och byxorna över kängorna. */
export const VANDRARE: readonly { nyckel: string; rita: ReactNode }[] = [
  {
    nyckel: 'fotter',
    rita: spegel(
      <>
        <path d="M113 352 H142 V372 H113 Z" className="fill-rum-tyg-ljus" />
        <path d="M112 366 C118 370 136 370 142 366 L143 394 C143 401 141 404 135 404 H98 C90 404 88 395 95 391 C104 387 111 384 112 374 Z" className="fill-rum-tyg-mork" />
        <path d="M90 399 H143 V403 C143 406 141 408 138 408 H94 C90 408 88 403 90 399 Z" className="fill-rum-linje" />
        <path d="M116 378 L128 381 M113 384 L125 388 M108 389 L119 394" className={LJUS_SOM} strokeWidth="2" strokeLinecap="round" />
      </>,
    ),
  },
  {
    nyckel: 'ben',
    rita: (
      <>
        <path
          d="M108 226 H192 C198 262 196 296 192 326 L188 362 C178 366 168 366 159 362 L153 286 C152 278 148 278 147 286 L141 362 C132 366 122 366 112 362 L108 326 C104 296 102 262 108 226 Z"
          className="fill-rum-tyg-mork"
        />
        {spegel(
          <>
            <path d="M109 296 C118 291 132 291 143 295 L142 330 C132 334 120 334 110 331 Z" className="fill-rum-linje/35" />
            <path d="M106 258 L122 264 V284 L105 281" className="fill-none stroke-rum-tyg-ljus/50" strokeWidth="1.8" strokeLinejoin="round" />
          </>,
        )}
        <path d="M150 244 V276" className="fill-none stroke-rum-linje/50" strokeWidth="1.8" />
      </>
    ),
  },
  {
    nyckel: 'hander',
    rita: spegel(
      <>
        <path d="M88 222 C97 226 101 236 98 245 C96 250 90 249 88 243 Z" className="fill-rum-tyg-ljus" />
        <path d="M69 212 L92 216 C94 230 93 244 89 253 C85 262 74 262 69 254 C64 245 65 226 69 212 Z" className="fill-rum-tyg-ljus" />
        <path d="M75 250 V241 M82 251 V241" className={SOM} strokeWidth="1.8" strokeLinecap="round" />
      </>,
    ),
  },
  {
    nyckel: 'overkropp',
    rita: (
      <>
        {/* Huvan bakom nacken, ärmarna och kroppen. */}
        <path d="M121 106 C119 86 132 78 150 78 C168 78 181 86 179 106 Z" className="fill-rum-jacka-mork" />
        {spegel(
          <>
            <path d="M112 104 C98 107 90 118 87 132 L68 200 C66 207 66 212 67 217 C74 222 85 224 92 222 C95 214 98 206 100 198 L114 156 Z" className="fill-rum-jacka" />
            <path d="M68 207 C76 212 86 214 94 212" className={SOM} strokeWidth="2" />
          </>,
        )}
        <path
          d="M124 97 C114 100 106 103 103 111 C105 134 107 154 106 172 L102 232 C102 239 106 242 113 243 C138 246 162 246 187 243 C194 242 198 239 198 232 L194 172 C193 154 195 134 197 111 C194 103 186 100 176 97 C168 106 132 106 124 97 Z"
          className="fill-rum-jacka"
        />
        {/* Oket över axlarna. */}
        <path d="M124 97 C114 100 106 103 103 111 L104 127 C118 133 134 136 150 136 C166 136 182 133 196 127 L197 111 C194 103 186 100 176 97 C168 106 132 106 124 97 Z" className="fill-rum-jacka-mork" />
        <path d="M107 138 L101 168 M193 138 L199 168" className={SOM} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  {
    nyckel: 'huvud',
    rita: (
      <>
        <path d="M130 58 C127 74 129 86 134 92 H166 C171 86 173 74 170 58 Z" className="fill-rum-linje" />
        <path d="M141 78 H159 V98 C156 104 144 104 141 98 Z" className="fill-rum-hud" />
        <path d="M132 54 H168 V68 C168 81 160 90 150 90 C140 90 132 81 132 68 Z" className="fill-rum-hud" />
        <path d="M128 52 C126 28 136 17 150 17 C164 17 174 28 172 52 Z" className="fill-rum-tyg" />
        <rect x="125" y="44" width="50" height="14" rx="5" className="fill-rum-tyg-ljus" />
        <path d="M134 48 V54 M142 48 V54 M150 48 V54 M158 48 V54 M166 48 V54" className={SOM} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M142 69 V71 M158 69 V71" className="fill-none stroke-rum-linje" strokeWidth="3" strokeLinecap="round" />
        <path d="M145 80 C148 82.5 152 82.5 155 80" className="fill-none stroke-rum-linje/70" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
]

/** Det som ligger överst på vandraren: kragen framför hakan, dragkedjan och fickorna. Hör till jackan men får ingen egen kontur. */
export const VANDRARE_OVERST = (
  <>
    <path d="M126 96 C128 88 134 86 139 88 L150 102 L161 88 C166 86 172 88 174 96 C172 106 162 114 150 116 C138 114 128 106 126 96 Z" className="fill-rum-jacka" />
    <path d="M150 103 V243" className="fill-none stroke-rum-jacka-som" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M150 116 V124" className="fill-none stroke-rum-linje" strokeWidth="4" strokeLinecap="round" />
    <path d="M122 190 L115 222 M178 190 L185 222" className="fill-none stroke-rum-jacka-som/80" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M103 234 C130 239 170 239 197 234" className={SOM} strokeWidth="1.8" />
  </>
)

/** Kroken och hyllan med tre plan, bakom sakerna. */
export const INREDNING = (
  <>
    <rect x="36" y="46" width="158" height="15" rx="4" className="fill-rum-tra" />
    <path d="M62 54 V68 C62 74 70 74 70 68 M160 54 V68 C160 74 168 74 168 68" className="fill-none stroke-rum-metall" strokeWidth="4" strokeLinecap="round" />
    <path d="M232 26 H241 V408 H232 Z M521 26 H530 V408 H521 Z" className="fill-rum-stolpe" />
    {[136, 258, 380].map((y) => (
      <rect key={y} x="226" y={y} width="310" height="11" rx="3" className="fill-rum-tra" />
    ))}
  </>
)

/** Sakerna i förrådet, 560 × 440. */
export const FORRADET: readonly { nyckel: string; rita: ReactNode }[] = [
  {
    nyckel: 'ryggsackar',
    rita: (
      <>
        <path d="M106 92 C104 62 126 62 124 92" className="fill-none stroke-rum-tyg-mork" strokeWidth="5" />
        {/* Sidofickorna och höftbältet sticker ut bakom säcken. */}
        <path d="M70 214 C58 216 54 224 54 236 L57 280 C58 288 66 291 72 288 Z M160 214 C172 216 176 224 176 236 L173 280 C172 288 164 291 158 288 Z" className="fill-rum-tyg-mork" />
        <path d="M76 292 C62 294 50 302 50 311 C50 319 60 319 68 314 L86 304 Z M154 292 C168 294 180 302 180 311 C180 319 170 319 162 314 L144 304 Z" className="fill-rum-tyg-mork" />
        <path d="M74 124 H156 C161 168 164 222 163 276 C163 295 154 304 138 304 H92 C76 304 67 295 67 276 C66 222 69 168 74 124 Z" className="fill-rum-tyg" />
        {/* Framfickan med dragkedja, och remmarna från locket. */}
        <path d="M88 206 C88 197 93 193 101 193 H129 C137 193 142 197 142 206 L144 268 C144 279 138 284 129 284 H101 C92 284 86 279 86 268 Z" className="fill-rum-tyg-mork" />
        <path d="M94 212 C106 206 124 206 136 212" className={LJUS_SOM} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M92 130 V188 M138 130 V188" className="fill-none stroke-rum-tyg-ljus" strokeWidth="5" />
        <path d="M87 158 H97 V168 H87 Z M133 158 H143 V168 H133 Z" className="fill-rum-linje" />
        <path d="M71 176 L88 182 M159 176 L142 182" className={SOM} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M66 118 C64 96 82 86 115 86 C148 86 166 96 164 118 C164 133 157 139 146 139 H84 C73 139 66 133 66 118 Z" className="fill-rum-tyg-mork" />
        <path d="M84 118 H146" className={LJUS_SOM} strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  {
    nyckel: 'talt',
    rita: (
      <>
        <g transform="translate(-41 -312.2) scale(1.35)">
        {/* Stängerna sticker ut ur påsen. */}
        <path d="M352 296 H392 M352 304 H396 M352 312 H390" className="fill-none stroke-rum-metall" strokeWidth="4" strokeLinecap="round" />
        <path d="M244 300 C236 294 232 290 230 284 M244 308 C236 312 232 316 231 322" className="fill-none stroke-rum-tyg-ljus" strokeWidth="3" strokeLinecap="round" />
        <path d="M240 304 C244 290 254 279 270 278 H350 C366 278 374 288 374 305 C374 322 366 332 350 332 H270 C254 331 244 318 240 304 Z" className="fill-rum-tyg-mork" />
        <path d="M264 279 C258 294 258 316 264 331" className="fill-none stroke-rum-tyg-ljus/70" strokeWidth="2.5" />
        <path d="M282 278 V332 M352 278 V332" className="fill-none stroke-rum-tyg" strokeWidth="7" />
        {/* Ett litet tält på påsen. */}
        <path d="M317 289 L337 320 H297 Z" className="fill-rum-tyg-ljus" />
        <path d="M317 300 L325 320 H309 Z" className="fill-rum-tyg-mork" />
        </g>
      </>
    ),
  },
  {
    nyckel: 'sova',
    rita: (
      <>
        <g transform="translate(206 -148)">
        <path d="M68 356 H172 C186 356 193 367 193 381 C193 395 186 406 172 406 H68 Z" className="fill-rum-tyg-ljus" />
        <path d="M84 366 H184 M88 376 H191 M88 386 H191 M84 396 H184" className={SOM} strokeWidth="1.8" />
        <path d="M110 356 C116 372 116 390 110 406 M160 356 C166 372 166 390 160 406" className="fill-none stroke-rum-tyg-mork" strokeWidth="7" />
        <circle cx="66" cy="381" r="25" className="fill-rum-tyg" />
        <path d="M66 381 C66 375 75 376 75 383 C75 392 59 393 57 382 C55 369 74 364 81 374 C86 383 82 395 70 398" className={LJUS_SOM} strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="translate(6 -74)">
        <path d="M418 262 C410 282 410 312 418 332 H500 C508 312 508 282 500 262 Z" className="fill-rum-tyg" />
        <path d="M414 262 C412 246 432 238 459 238 C486 238 506 246 504 262 C502 269 416 269 414 262 Z" className="fill-rum-tyg-mork" />
        <path d="M450 239 C450 232 468 232 468 239" className="fill-none stroke-rum-metall" strokeWidth="4" strokeLinecap="round" />
        <path d="M436 266 C431 288 431 310 436 332 M482 266 C487 288 487 310 482 332" className="fill-none stroke-rum-tyg-ljus" strokeWidth="5" />
        <path d="M413 286 C440 292 478 292 505 286 M413 311 C440 317 478 317 505 311" className={SOM} strokeWidth="2" />
        </g>
      </>
    ),
  },
  {
    nyckel: 'kok',
    rita: (
      <>
        <g transform="translate(36 233.8) scale(0.85)">
        <path d="M268 172 C264 172 262 169 262 165 V150 C262 140 272 136 282 135 H310 C320 136 330 140 330 150 V165 C330 169 328 172 324 172 Z" className="fill-rum-jacka" />
        <path d="M262 153 H330" className="fill-none stroke-rum-jacka-som" strokeWidth="6" />
        <rect x="290" y="118" width="12" height="18" rx="2" className="fill-rum-metall" />
        <path d="M296 126 L270 113 V107 M296 126 L322 113 V107 M302 129 H318" className="fill-none stroke-rum-metall" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M334 74 H362 C368 74 368 84 362 84 H334" className="fill-none stroke-rum-metall" strokeWidth="4" strokeLinejoin="round" />
        <path d="M256 64 H336 V96 C336 103 332 107 325 107 H267 C260 107 256 103 256 96 Z" className="fill-rum-tyg-ljus" />
        <path d="M252 64 C254 55 272 52 296 52 C320 52 338 55 340 64 Z" className="fill-rum-tyg-mork" />
        <rect x="289" y="44" width="14" height="9" rx="3" className="fill-rum-metall" />
        <path d="M266 76 V94" className="fill-none stroke-background/70" strokeWidth="4" strokeLinecap="round" />
        </g>
        <path d="M392 356 H398 C404 356 404 369 398 369 H392" className="fill-none stroke-rum-tyg" strokeWidth="4" />
        <path d="M364 348 H393 V374 C393 378 391 380 387 380 H370 C366 380 364 378 364 374 Z" className="fill-rum-tyg" />
        <path d="M364 352 H393" className={LJUS_SOM} strokeWidth="3" />
      </>
    ),
  },
  {
    nyckel: 'vatten',
    rita: (
      <>
        <g transform="translate(34 216.6) scale(0.95)">
        <path d="M418 92 H446 V100 C454 103 458 108 458 116 V162 C458 169 455 172 449 172 H415 C409 172 406 169 406 162 V116 C406 108 410 103 418 100 Z" className="fill-rum-tyg-ljus" />
        <path d="M406 130 H458 V162 C458 169 455 172 449 172 H415 C409 172 406 169 406 162 Z" className="fill-rum-tyg" />
        <rect x="412" y="74" width="40" height="20" rx="4" className="fill-rum-tyg-mork" />
        <path d="M446 122 H452 M446 134 H452 M446 146 H452 M446 158 H452" className="fill-none stroke-rum-linje/60" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M480 88 H496 V98 C504 102 507 108 507 116 V164 C507 169 504 172 499 172 H477 C472 172 469 169 469 164 V116 C469 108 472 102 480 98 Z" className="fill-rum-tyg-mork" />
        <rect x="477" y="76" width="22" height="14" rx="4" className="fill-rum-metall" />
        <path d="M478 118 V158" className="fill-none stroke-rum-tyg-ljus/70" strokeWidth="3" strokeLinecap="round" />
        </g>
      </>
    ),
  },
]
