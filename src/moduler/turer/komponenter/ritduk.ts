import L from 'leaflet'

interface Inre {
  _ctx?: CanvasRenderingContext2D
  _redraw: () => void
}

/**
 * Leaflets duk, som inte faller när kartan stängs precis när något ska ritas om. Leaflet glömmer då ibland att avbryta
 * omritningen, och duken är redan borta.
 */
const Ritduk = L.Canvas.extend({
  _redraw(this: Inre) {
    if (this._ctx) (L.Canvas.prototype as unknown as Inre)._redraw.call(this)
  },
}) as unknown as new (val: L.RendererOptions) => L.Canvas

export const ritduk = (val: L.RendererOptions): L.Canvas => new Ritduk(val)
