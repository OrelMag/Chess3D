/** Goes through a finished game for the go teacher, off the page: some turns take a phone most of a second to read. */
import { Go, type SavedGo, type Stone } from './go'
import type { Kind } from './spot'
import { chances } from './teacher'

export interface Going {
  game: SavedGo
  me: Stone
  kinds: Kind[]
}
onmessage = ({ data }: MessageEvent<Going>) => postMessage([...chances(Go.restore(data.game), data.me, data.kinds)])
