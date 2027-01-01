import { it, expect } from 'vitest'
import { itemQuestion, readItem, sharedItem } from './item-assist.js'
import { sumDay, foods } from './food-log.js'

it('uses edible portions and counts nuts individually', () => {
  for (const category of ['Fruits', 'Dry fruits']) expect(foods.filter(f => f.category === category)).toHaveLength(8)
  const meal = sumDay([{ id: 'FDC-173944', qty: 1 }, { id: 'FDC-170567', qty: 10 }])
  expect(meal.kcal).toBeCloseTo(174.5)
  expect(meal.vitC).toBeCloseTo(10.266)
})

it('accepts one fenced reply with optional unknown nutrients', () => {
  expect(itemQuestion('200 g mango')).toContain('200 g mango')
  const data = { type: 'food', name: 'Test (200 g)', kcal: 114, protein: 6, iron: 2, magnesium: null, fiber: 3, vitaminC: 25 }
  expect(readItem('Here you go\n```json\n' + JSON.stringify(data) + '\n```')).toEqual({
    name: data.name, values: { kcal: 114, protein: 6, iron: 2, fibre: 3, vitC: 25 },
  })
  for (const kcal of [null, -1, '1%', '100 kcal', true, {}, 20001])
    expect(() => readItem(JSON.stringify({ ...data, kcal }))).toThrow()
  expect(() => readItem(JSON.stringify(data) + JSON.stringify(data))).toThrow()
  expect(() => readItem('{"type":"exercise","name":"a"}')).toThrow()
})

it('accepts only a validated shared draft and never opens links', () => {
  const options = { parts: ['back'], equipment: ['cable'], muscles: ['lats'] }
  const item = { type: 'exercise', name: 'Pull', bodyPart: 'Back', equipment: 'Cable', primary: ['lats'] }
  expect(sharedItem(JSON.stringify(item), options)).toMatchObject({ kind: 'exercise', item: { bp: 'back', eq: 'cable' } })
  expect(() => sharedItem('https://example.org/chat', options)).toThrow()
  expect(() => sharedItem(JSON.stringify({ ...item, equipment: 'unknown' }), options)).toThrow()
  expect(() => sharedItem(JSON.stringify({ ...item, primary: ['unknown'] }), options)).toThrow()
})
