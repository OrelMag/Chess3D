/** The go teacher's dialog: the session under way or just over, step by step, and what comes next. */
import { KIND_NAMES, over, sits, STAGES, tally, topicBy, TOPICS, tried, type Chance, type Session, type Stage, type Task, type Teaching, type Topic } from '../teacher'

const $ = (id: string) => document.getElementById(id)!
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', more: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), { textContent: text }, more)

const KIND: Record<Task['kind'], string> = { lesson: 'Lesson', drill: 'Exercise', problem: 'Problem', corner: 'Corner sequence', endgame: 'Endgame', game: 'Game' }
const named = (t: Task) =>
  t.kind === 'lesson' ? `Lesson: ${t.title}` : t.kind === 'game' ? ('capture' in t.play ? 'A game of capture go' : `A game on ${t.play.size}×${t.play.size}, with the coach`) : `${KIND[t.kind]}${t.from ? ` from before: ${topicBy(t.from)!.name}` : ''}`
/** Exercises of one sort in a row share a line, with a sign for each. */
function rows(s: Session): { text: string; tasks: Task[]; here: boolean }[] {
  const out: { text: string; tasks: Task[]; here: boolean }[] = []
  for (const [i, t] of s.tasks.entries()) {
    const text = named(t)
    const before = out.at(-1)
    const row = before?.text === text && t.kind !== 'lesson' ? before : (out.push({ text, tasks: [], here: false }), out.at(-1)!)
    row.tasks.push(t)
    row.here ||= i === s.at
  }
  return out.map((r) => ({ ...r, text: r.tasks.length > 1 ? `${r.tasks.length} ${r.text.replace(/^(\w+)/, (w) => w.toLowerCase() + 's')}` : r.text }))
}
const SIGN = { clean: '✓', helped: '○', skipped: '–' } as const
const TOLD = { clean: 'done', helped: 'done with help', skipped: 'left out' } as const

/** when an idea comes back, in words */
function when(due: number, now: number): string {
  const days = Math.round((due - now) / 86_400_000)
  return days <= 0 ? 'soon' : days === 1 ? 'tomorrow' : `in ${days} days`
}

export interface TeacherShown {
  kept: Teaching
  /** the session under way */
  under: Session | null
  /** the one just over */
  last: Session | null
  next: { topic: Topic; again: boolean }
  /** the topic chosen by the player, or nothing */
  chosen: string
  /** what the game held for the session's idea */
  game: Chance[] | null
  /** what else the coach saw in it */
  seen: { name: string; found: number; missed: number }[]
  /** lessons done, as book/title */
  learnt: readonly string[]
  /** shows the game after so many half-moves */
  show: (ply: number) => void
}
export function drawTeacher({ kept, under, last, next, chosen, game, seen, learnt, show }: TeacherShown, now = Date.now()) {
  const s = under ?? last
  const topic = s && topicBy(s.topic)!
  const { of, clean } = s ? tally(s) : { of: 0, clean: 0 }
  const due = topic && kept.known[topic.id]?.due
  $('teacher-said').textContent = under
    ? `${topic!.name}: step ${under.at + 1} of ${under.tasks.length}.`
    : last
      ? !tried(last)
        ? `${topic!.name}: the exercises were left out, so the teacher counts nothing.`
        : `${topic!.name}: ${of ? `${clean} of ${of} at the first try.` : 'done.'} ${of && !sits(last) ? 'It comes back soon, for another look.' : due ? `It comes back ${when(due, now)}.` : 'You have learnt it.'}`
      : chosen || Object.keys(kept.known).length
        ? ''
        : 'A session is one idea: a few lessons on the board, some exercises, and a game to use it in. The teacher remembers what you found hard and brings it back.'
  $('teacher-said').hidden = !$('teacher-said').textContent
  $('teacher-tasks').replaceChildren(
    ...(s
      ? rows(s).map(({ text, tasks, here }) => {
          const li = make('li', text)
          li.classList.toggle('here', here && !over(s))
          if (here && !over(s)) li.ariaCurrent = 'step'
          const signs = make('span')
          for (const t of tasks) if (t.how) signs.append(make('i', SIGN[t.how], { className: t.how, title: TOLD[t.how], ariaLabel: TOLD[t.how], role: 'img' }))
          li.append(signs)
          return li
        })
      : []),
  )
  $('teacher-tasks').hidden = !s
  $('teacher-keep').textContent = topic ? topic.keep : ''
  $('teacher-keep').hidden = !topic
  // the game: the chances for this idea, each to be looked at again, and what else the coach was sure of
  const said: HTMLElement[] = []
  if (last && game) {
    const found = game.filter((c) => c.found).length
    const missed = game.filter((c) => !c.found)
    // it may have overlooked some: it speaks of what it found
    if (!game.length) said.push(make('p', 'The teacher found no clear chance for this idea in your game.'))
    else {
      const p = make('p', `The teacher found ${game.length === 1 ? 'one chance' : `${game.length} chances`} for this idea in your game. ${game.length === 1 ? (found ? 'You used it.' : 'You missed it.') : found === game.length ? 'You used them all.' : `You used ${found || 'none'}.`} `)
      for (const c of missed.slice(0, 3)) p.append(make('button', `Move ${c.ply + 1}: ${KIND_NAMES[c.kind]}`, { type: 'button', className: 'link', onclick: () => show(c.ply) }), ' ')
      said.push(p)
    }
  }
  if (seen.length) said.push(make('p', `The coach also saw: ${seen.map((x) => `${x.name.toLowerCase()} (${[x.found && `found ${x.found}`, x.missed && `missed ${x.missed}`].filter(Boolean).join(', ')})`).join('; ')}.`))
  $('teacher-game-said').replaceChildren(...said)
  $('teacher-next').hidden = !!under
  $('teacher-next-name').textContent = `${chosen || !s ? '' : 'Next: '}${next.topic.name}${next.again ? ', once more' : ''}`
  $('teacher-next-about').textContent = next.topic.about
  // every topic, by stage, with what is known of it
  const select = $('teacher-topic') as HTMLSelectElement
  select.replaceChildren(
    make('option', under ? 'The one under way' : 'What the teacher suggests', { value: '' }),
    ...(Object.keys(STAGES) as Stage[]).map((stage) => {
      const group = make('optgroup', '', { label: STAGES[stage].name })
      group.append(
        ...TOPICS.filter((t) => t.stage === stage).map((t) => {
          const known = kept.known[t.id]
          const done = known ? known.runs > 0 : t.lessons.length > 0 && t.lessons.every((l) => learnt.includes(l.join('/')))
          return make('option', `${t.name}${done ? ' ✓' : ''}`, { value: t.id })
        }),
      )
      return group
    }),
  )
  select.value = chosen
  // the choices are made once; after that they wait below
  if (!s) ($('teacher-choose') as HTMLDetailsElement).open = true
  $('teacher-stage-about').textContent = STAGES[kept.stage].about
  $('teacher-start').textContent = under ? 'Go on' : s && !chosen ? 'Next session' : 'Begin'
}
