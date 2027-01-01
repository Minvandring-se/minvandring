import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// En fil under /assets som inte finns ska ge 404. Får den startsidan i stället sparar service workern HTML som kod, och
// då visar appen "Något gick fel" tills webbläsaren får en ny version.
it('svarar med startsidan för appens sidor men aldrig för filer under /assets', () => {
  const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { rewrites: { source: string; destination: string }[] }
  const startsidan = rewrites.filter((r) => r.destination === '/index.html')
  expect(startsidan).toHaveLength(1)
  const regel = new RegExp(`^${startsidan[0].source}$`)
  for (const sida of ['/', '/forrad', '/tur/abc/packning', '/hitta-vandring']) expect(regel.test(sida), sida).toBe(true)
  for (const fil of ['/assets/index-abc.js', '/assets/x-abc.css']) expect(regel.test(fil), fil).toBe(false)
})
