/**
 * What `main.ts` asks of `Table` that belongs to chess, answered with nothing: for the tables that only know go
 * (`flat.ts`, `live.ts`). Chess loads the page again with its own table, so none of it is missed.
 */
import { DESIGNS } from './layout'

export class GoOnly {
  readonly pieces = { design: DESIGNS.staunton, onland: () => {}, at: () => undefined, release: () => {}, setKnights: () => {} }
  setClock = () => false
  onPage = () => null
  middle = () => ({ x: 0, y: 0 })
  arrange = () => {}
  mark = () => {}
  select = () => {}
  topple = () => {}
  pose = () => {}
  setBoard = () => {}
  setTimbers = () => {}
  setWear = () => {}
  setDesign = () => Promise.resolve()
}
