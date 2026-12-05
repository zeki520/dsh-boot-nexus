import { randomInt } from 'node:crypto'

/** A new policy is opt-in: existing random continues to draw only two engines. */
export function resolveBootChoice(choice, draw = randomInt) {
  if (choice === 'random') return ['clip', 'suite'][draw(2)]
  if (choice === 'random-all') return ['clip', 'suite', '550c'][draw(3)]
  return choice
}
