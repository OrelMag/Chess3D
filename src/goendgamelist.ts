// made by tools/goendgames/build.mjs, from easy to hard
import type { GoEndgame } from './goendgames'

export const ENDGAME_LIST: GoEndgame[] = [
  { id: '1', b: 'B1 D1 C2 E2 A3 B3 D3 E3 B4 C4 E4 F4 J4 C5 E5 F5 H5 J5 F6 G6 H6 G7 H8 J8 J9'.split(' '), w: 'E1 F1 G1 J1 F2 G2 J2 F3 H3 J3 A4 G4 H4 A5 B5 G5 B6 C6 D6 E6 D7 F7 D8 F8 G8 E9 F9'.split(' '), best: -7 },
  { id: '2', b: 'D2 C3 F3 H3 J3 B4 D4 E4 F4 J4 C5 E5 F5 G5 H5 J5 B6 C6 G6 C7 D7 J7 D8 G8 H8'.split(' '), w: 'D1 E1 E2 F2 G2 H2 J2 E3 G3 G4 H4'.split(' '), best: 12 },
  { id: '3', b: 'D1 E1 F1 F2 H2 F3 E4 F4 J4 A5 B5 F5 G5 H5 B6 E6 F6 B7 C7 D7 C8'.split(' '), w: 'C1 C2 D2 E2 E3 A4 B4 C4 D4 D5 E5 J5 C6 D6 G6 H6 J6 E7 F7 D8 F8 C9 E9'.split(' '), best: -5 },
  { id: '4', b: 'F1 G1 H1 D2 E2 G2 D3 C4 C5 E5 F5 G5 C6 E6 B7 D7 C8 D9'.split(' '), w: 'F2 H2 J2 E3 F3 G3 D4 E4 G4 H4 H5 F6 G6 E7 G7 D8 E8 G8 E9'.split(' '), best: 5 },
  { id: '5', b: 'D1 A2 C2 C3 D3 A4 B4 C4 E4 F4 B5 F5 G5 H5 E6 J6 F7 H7 F8 G8 G9'.split(' '), w: 'G1 D2 E2 H2 E3 F3 H3 D4 G4 H4 J4 A5 C5 D5 J5 A6 B6 C6 D6 E7 C8 D8 E8 E9 F9'.split(' '), best: -7 },
  { id: '6', b: 'B2 C2 C3 D3 F3 D4 E5 F5 G5 H5 A6 C6 E6 A7 B7 C7 D7 C8 B9'.split(' '), w: 'H4 J5 F6 G6 H6 E7 D8 E8 F8 C9 D9'.split(' '), best: 0 },
  { id: '7', b: 'C1 D1 E1 D2 D3 E3 F4 G4 A5 D5 E5 A6 B6 B7 C7 D7 E7 G7 H7 D8 F8 G8 J8'.split(' '), w: 'B1 F1 A2 C2 E2 F2 H2 C3 G3 H3 A4 C4 H4 B5 C5 F5 G5 J5 C6 F6 H6 J6 F7 J7'.split(' '), best: 3 },
  { id: '8', b: 'C1 D1 C2 C3 D3 B4 C4 F4 B5 F5 G5 A6 F6 G6 H6 A7 B7 D7 E7 F7 C8 E8'.split(' '), w: 'E1 D2 E2 E3 F3 D4 E4 G4 H4 C5 D5 H5 B6 C6 E6 J6 C7 G7 H7 F8 H8 E9 G9'.split(' '), best: -7 },
  { id: '9', b: 'A2 B2 C2 D2 C3 E3 E4 A5 E5 F5 C6 D6 E6 B7 C7 E7 C8 E8 B9'.split(' '), w: 'E2 F2 G2 F3 J3 F4 G4 H4 G5 F6 F7 G7 J7 G8 H8 G9 J9'.split(' '), best: 13 },
  { id: '10', b: 'A3 B3 B4 C4 E4 H4 C5 D5 E5 F5 G5 D6 F6 B7 C7 F7'.split(' '), w: 'H5 E6 G6 H6 A7 D7 E7 G7 B8 C8 D8 F8 H8 G9'.split(' '), best: -8 },
  { id: '11', b: 'F1 E2 F2 H2 E3 G3 H3 G4 H4 J5 H6'.split(' '), w: 'B1 D1 E1 A2 D2 D3 C4 D4 B5 C5 E5 G5 H5 A6 E6 F6 A7 D7 F7 H7 D8 G8 B9 E9 F9'.split(' '), best: -31 },
  { id: '12', b: 'E1 F1 F2 G2 H2 J3 F4 G4 H4 J4 B5 E5 F5 C6 D6 E6 E7 D8 D9 E9'.split(' '), w: 'D1 B2 E2 E3 F3 G3 H3 B4 C4 D4 E4 A5 D5 G5 H5 J5 F6 F7 H7 E8 F8 F9'.split(' '), best: -9 },
  { id: '13', b: 'B5 C5 D5 E5 C6 E6 F6 E7 G7 F8 G8 F9 H9'.split(' '), w: 'C1 F1 H1 J1 C2 D2 H2 J2 C3 D3 J3 A4 B4 C4 D4 E4 H4 J4 F5 G5 H5 J5 G6 H6 H7 J7 H8'.split(' '), best: -15 },
  { id: '14', b: 'B1 C1 E1 C2 D2 F2 D3 E3 F3 G3 F4 D5 H5 D6 E6 G6 H6 J6 C7 E7 F7 B8 D8 B9'.split(' '), w: 'B2 G2 H2 A3 C3 H3 B4 C4 D4 E4 G4 H4 J4 B5 E5 F5 G5 J5 C6 F6 B7 A8'.split(' '), best: 18 },
  { id: '15', b: 'G2 H2 H3 D4 E4 H4 A5 C5 D5 H5 J5 A6 B6 D6 D7 B8 D8 E8 E9 F9'.split(' '), w: 'G1 F2 D3 E3 G3 A4 B4 C4 F4 G4 B5 F5 E6 G6 H6 J6 F7 F8 G8 G9'.split(' '), best: -7 },
  { id: '16', b: 'D2 B3 D3 G3 C4 E4 F4 G4 H4 B5 E5 F5 G5 B6 D6 E6 F6 A7 C7 D7 F7 B8'.split(' '), w: 'F2 G2 H2 E3 F3 H3 J4 H5 G6 J6 E7 H7 C8 D8 E8 F8 G8 B9'.split(' '), best: 8 },
  { id: '17', b: 'A3 B3 E3 F3 A4 C4 D4 G4 H4 D5 E5 H5 J5 J6 D7 E7 J7 E8'.split(' '), w: 'B4 F4 A5 B5 C5 F5 G5 C6 H6 C7 F7 H7 C8 D8 F8 H8 J8 E9'.split(' '), best: 9 },
  { id: '18', b: 'G1 F2 H2 E3 F3 H3 F4 G4 C5 D5 G5 H5 D6 C7 D7 F7 G7 H7 D8 E8 G8 C9 D9'.split(' '), w: 'E1 F1 D2 E2 D3 C4 D4 E4 H4 J4 B5 E5 J5 B6 C6 E6 F6 G6 H6 B7 E7 B8 C8 B9'.split(' '), best: -7 },
  { id: '19', b: 'E1 D2 G2 H2 D3 E3 F3 H3 C4 D4 H4 J4 D6 E6 G6 H6 E7 F8 G8 H8 G9'.split(' '), w: 'C1 D1 C2 C3 G3 B4 E4 G4 B5 C5 D5 E5 G5 H5 J5 C6 J6 D7 D8 E8 E9 F9'.split(' '), best: -7 },
  { id: '20', b: 'C1 D1 E1 F1 G1 C2 E2 C3 B4 E4 F4 G4 C5 D5 E5 G5 H5 C6 H6 B7 B8 C8 C9 D9'.split(' '), w: 'H1 D2 F2 G2 J2 D3 E3 F3 G3 H3 C4 D4 H4 D6 E6 G6 C7 D7 E7 G7 H7 D8 E9 H9'.split(' '), best: 14 },
  { id: '21', b: 'C1 B2 D2 F2 G2 C3 E3 F3 H3 B4 C4 E4 B5'.split(' '), w: 'D3 G3 D4 F4 G4 H4 C5 D5 E5 G5 A6 B6 C6 E6 F6 G6 H6 A7 D7 H7 J7 B8 J8 E9 F9'.split(' '), best: -26 },
  { id: '22', b: 'E2 F2 B3 D3 A4 C4 E4 F4 B5 D5 E5 F6 G6 H6 G7 J7 E8 F8 H8 D9 E9'.split(' '), w: 'G1 G2 F3 G3 G4 C5 G5 H5 J5 A6 B6 C6 J6 D7 E7 F7 B8 D8 C9'.split(' '), best: 7 },
  { id: '23', b: 'E1 D2 E2 F2 H2 G3 J3 D4 H4 C5 D5 E5 G5 J5 E6 G6 J6 E7 F7 G7 H7 J8'.split(' '), w: 'C1 D1 C2 B3 D3 E3 A4 C4 E4 F4 G4 A5 B5 F5 B6 F6 C7 D8 E8'.split(' '), best: 1 },
  { id: '24', b: 'C1 D1 B2 E2 F2 G2 B3 D3 E3 F3 C4 C5 D5 E5 E6 F6 G6 G7 G8 H8 J8'.split(' '), w: 'G1 H2 G3 D4 E4 F4 H4 B5 F5 G5 B6 C6 D6 H6 B7 E7 F7 H7 J7 A8 D8 F8 B9 D9'.split(' '), best: -11 },
]
