/** The networks that play go. No DOM. */
/** A network's file, and the browser's cache it is kept in: each has its own, as a cache holds one network. */
export interface Network {
  // named anew when the network changes, so that a browser does not keep the old one from its cache
  file: string
  bytes: number
  cache: string
}
/** Plays as people of a rank do */
export const PEOPLE: Network = { file: 'kata/human-sized.onnx', bytes: 27_342_539, cache: 'staunton-kata' }
/** Plays to win: the last of KataGo's networks of the same build */
export const STRONGEST: Network = { file: 'kata/strong-sized.onnx', bytes: 29_469_417, cache: 'staunton-kata-strong' }
