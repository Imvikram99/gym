import ItemAssist from '../components/ItemAssist.jsx'
import { nutrientFields } from '../lib/item-assist.js'
import { Burst } from '../components/Burst.jsx'
import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { ReminderEntry, AlertSettings, MedicineRow, useDailyHealth } from './DailyHealth.jsx'
import { DEFAULT_WATER_GOAL, foodFor, foods, importGlasses, labels, loadDiary, localDay, mealNow, meals, mergeMealEntries, reference, sumDay, units } from '../lib/food-log.js'
import './Nutrition.css'

const fmt = value => value.toLocaleString('en-IN', { maximumFractionDigits: 1 })
const kcal = value => Math.round(value).toLocaleString('en-IN')
const pct = (v, goal) => Math.round(v / goal * 100)
const portion = (food, qty = 1) => food.ml ? fmt(qty * food.ml) + ' ml' : fmt(qty) + ' ' + food.unit + (qty > 1 ? 's' : '')
const dateOf = day => new Date(day + 'T12:00:00')

function Photo({ food }) {
  if (food.tile == null) return <span aria-hidden="true" className="nd-photo nd-custom-icon"><Icon name="apple" size={38} /></span>
  if (food.id === 'EGG-WHITE') return <span aria-hidden="true" className="nd-photo nd-egg-whites" />
  if (food.hotDrink) return <span aria-hidden="true" className="nd-photo nd-hot-drink" style={{
    backgroundPosition: (food.tile - 41) * 50 + '% 50%',
  }} />
  if (food.tile >= 25) return <span aria-hidden="true" className="nd-photo nd-fruit" style={{
    backgroundPosition: ((food.tile - 25) % 4) * 100 / 3 + '% ' + Math.floor((food.tile - 25) / 4) * 100 / 3 + '%',
  }} />
  if (food.tile >= 20) return <span aria-hidden="true" className="nd-photo nd-dairy" style={{
    backgroundPosition: (food.tile % 2) * 100 + '% ' + (food.tile >= 22 ? 100 : 0) + '%',
  }} />
  const extra = food.tile >= 12
  const row = Math.floor((extra ? food.tile - 12 : food.tile) / 4)
  return <span aria-hidden="true" className={extra ? 'nd-photo nd-extra' : 'nd-photo'} style={{
    backgroundPosition: (food.tile % 4) * 100 / 3 + '% ' + row * (extra ? 100 : 50) + '%',
  }} />
}

function Sheet({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className="nd-sheet" ref={ref} aria-labelledby="nd-title" onCancel={close}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div className="nd-inner">
      <div className="nd-row"><h2 id="nd-title">{title}</h2>
        <button className="nd-icon" aria-label="Close" onClick={close}><Icon name="xmark" /></button>
      </div>
      {children}
    </div>
  </dialog>
}

function Targets({ diary, save, close }) {
  const [group, setGroup] = useState(diary.group)
  const [activity, setActivity] = useState(diary.activity)
  const [custom, setCustom] = useState(diary.custom)
  const ref = reference(group, activity)
  return <Sheet title="Daily targets" close={close}>
    <form onSubmit={e => {
      e.preventDefault()
      save({ group, activity, custom: Object.fromEntries(Object.entries(custom)
        .filter(([, n]) => n !== '').map(([k, n]) => [k, Number(n)])) })
    }}>
      <p>Choose an ICMR–NIN reference for healthy adults. These general values exclude pregnancy and breastfeeding.</p>
      <label>Reference group<select value={group} onChange={e => setGroup(e.target.value)}>
        <option value="men">Adult men · 65 kg reference</option>
        <option value="women">Adult women · 55 kg reference</option>
      </select></label>
      <label>Daily activity<select value={activity} onChange={e => setActivity(e.target.value)}>
        {['Sedentary', 'Moderate', 'Heavy'].map(a => <option key={a}>{a}</option>)}
      </select></label>
      <div className="nd-pair">
        {['kcal', 'protein'].map(k => <label key={k}>{k === 'kcal' ? 'Energy (kcal)' : 'Protein (g)'}
          <input type="number" min="1" max={k === 'kcal' ? 20000 : 1000} step={k === 'kcal' ? 1 : 0.1}
            placeholder={String(ref[k])} value={custom[k] ?? ''} onChange={e => setCustom({ ...custom, [k]: e.target.value })} />
        </label>)}
      </div>
      <label>Water goal (ml) · default {fmt(DEFAULT_WATER_GOAL)}
        <input type="number" min="1" step="1" inputMode="numeric" placeholder={String(DEFAULT_WATER_GOAL)}
          value={custom.water ?? ''} onChange={e => setCustom({ ...custom, water: e.target.value })} />
      </label>
      <p>Blank energy and protein fields use the reference values. Custom goals apply across dates. The RDA table always uses the selected reference group.</p>
      <button type="submit" className="nd-primary">Save targets</button>
    </form>
  </Sheet>
}

function Portion({ entry, editing, save, remove, close }) {
  const [recipe, setRecipe] = useState({})
  const draft = { ...entry, ...recipe }
  const food = foodFor(draft)
  const size = food.ml || food.grams
  const [measured, setMeasured] = useState(!!entry.weighed || !!food.ml)
  const [value, setValue] = useState(measured ? Math.round(entry.qty * size) : entry.qty)
  const [meal, setMeal] = useState(entry.meal)
  const qty = Number(value) / (measured ? size : 1)
  const limit = Math.max(food.category === 'Dry fruits' ? 250 : 50, editing ? Math.ceil(entry.qty) : 0)
  const valid = Number.isFinite(qty) && qty <= limit && (measured
    ? Number.isInteger(Number(value)) && qty > 0 : qty >= 0.01)
  const nutrients = sumDay([{ ...draft, qty: valid ? qty : 0 }])
  const step = food.ml ? 50 : measured ? 25 : 0.5
  function switchUnit(next) {
    if (next === measured) return
    setValue(next ? Math.max(1, Math.round(qty * size)) : Math.max(0.01, +qty.toFixed(2)))
    setMeasured(next)
  }
  return <Sheet title={food.name} close={close}>
    <div className="nd-dish"><Photo food={food} />
      <div><strong>{kcal(nutrients.kcal)} kcal</strong>
        {food.id === 'COKE-IN' ? <p>{fmt(nutrients.carbs)} g carbs · {fmt(valid ? qty * food.sugar : 0)} g added sugar</p>
          : <p>{fmt(nutrients.protein)} g protein · {fmt(nutrients.carbs)} g carbs · {fmt(nutrients.fat)} g fat</p>}
      </div>
    </div>
    <form onSubmit={e => { e.preventDefault(); if (valid) save({ ...draft, qty, meal, weighed: measured }) }}>
      <div className="nd-row"><b>{food.ml ? 'Volume (ml)' : 'Portion'}</b>
        {food.ml && <div className="nd-toggle">{(food.hotDrink ? [100, 150, 250] : food.dairy ? [100, 200, 250] : [200, 300, 330]).map(ml =>
          <button key={ml} type="button" aria-pressed={Number(value) === ml} onClick={() => setValue(ml)}>{ml}</button>)}</div>}
        {food.grams && <div className="nd-toggle">
          <button type="button" aria-pressed={!measured} onClick={() => switchUnit(false)}>Servings</button>
          <button type="button" aria-pressed={measured} onClick={() => switchUnit(true)}>Grams</button>
        </div>}
      </div>
      <div className="nd-step">
        <button type="button" aria-label="Decrease portion" onClick={() => setValue(Math.max(step, +value - step))} disabled={+value <= step}><Icon name="minus" /></button>
        <input aria-label={food.ml ? 'Volume (ml)' : measured ? 'Grams' : 'Servings'} type="number" inputMode={measured ? 'numeric' : 'decimal'}
          min={measured ? 1 : 0.01} max={measured ? limit * size : limit} step={measured ? 1 : 'any'}
          value={value} onChange={e => setValue(e.target.value)} required />
        <button type="button" aria-label="Increase portion" onClick={() => setValue(+((+value || 0) + step).toFixed(2))}><Icon name="plus" /></button>
      </div>
      {food.ml ? <p className="nd-center">{food.name} · excluded from plain water</p>
        : <p className="nd-center">{portion(food)}{food.grams ? ' ≈ ' + food.grams + ' g' : food.id === 'ASC056' ? ' · hard boiled' : ''}{food.id === 'BFP241' && ' · with coconut'}</p>}
      {food.hotDrink && <div className="nd-recipe">
        {food.id !== 'LEMON-TEA' && <div className="nd-row"><b>Milk</b>
          <div className="nd-toggle">{[false, true].map(milk =>
            <button key={String(milk)} type="button" aria-pressed={milk === food.milk}
              onClick={() => setRecipe({ ...recipe, milk })}>{milk ? 'With milk' : 'Black'}</button>)}</div>
        </div>}
        <div className="nd-row"><b>Sugar</b>
          <div className="nd-toggle">{[0, 1, 2].map(spoons =>
            <button key={spoons} type="button" aria-pressed={spoons === food.spoons}
              onClick={() => setRecipe({ ...recipe, spoons })}>{spoons ? spoons + ' tsp' : 'None'}</button>)}</div>
        </div>
        <p>Per 150 ml cup · {food.id === 'LEMON-TEA' ? '10 ml lemon juice' : food.milk ? '50 ml toned milk' : 'no milk'} · {food.spoons * 4} g added sugar. Amounts scale with volume.</p>
      </div>}
      {food.id === 'WHEY' && <p>Estimate for 30 g of powder alone. Log milk separately. Use Add custom food for a different label.</p>}
      <label>Meal<select value={meal} onChange={e => setMeal(e.target.value)}>
        {meals.map(item => <option key={item}>{item}</option>)}
      </select></label>
      <button type="submit" disabled={!valid} className="nd-primary">{editing ? 'Save changes' : 'Add to ' + meal.toLowerCase()}</button>
      {editing && <button type="button" className="nd-remove" onClick={remove}><Icon name="trash" />Remove entry</button>}
    </form>
  </Sheet>
}

function WaterLog({ amounts, close, add, remove }) {
  const [ml, setMl] = useState('')
  return <Sheet title="Water intake" close={close}>
    <form onSubmit={e => { e.preventDefault(); if (Number.isSafeInteger(+ml) && +ml > 0) add(+ml) }}>
      <label>Plain water (ml)
        <input type="number" inputMode="numeric" min="1" step="1" placeholder="Enter amount"
          required value={ml} onChange={e => setMl(e.target.value)} />
      </label>
      <button className="nd-primary" type="submit" disabled={!ml}>Add water</button>
    </form>
    <p>Change your daily goal in Targets. Coke is logged with food.</p>
    {amounts.map((amount, i) => <div className="nd-row nd-drink" key={i}>
      <b>{fmt(amount)} ml</b>
      <button aria-label={'Remove water entry ' + (i + 1)} onClick={() => remove(i)}><Icon name="trash" />Remove</button>
    </div>)}
  </Sheet>
}

function Water({ amounts, goal, add, open }) {
  const total = amounts.reduce((a, b) => a + b, 0)
  return <section className="nd-water" aria-label="Water intake">
    <div className="nd-row">
      <button className="nd-water-details" aria-label="Water intake details" onClick={open}>
        <svg className="icn" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12Z" /><path d="M8.5 14a3.5 3.5 0 0 0 3.5 3.5"/>
        </svg>
        <span><b>Water</b><small aria-live="polite">{fmt(total)}{goal ? ' / ' + fmt(goal) : ''} ml</small></span>
        <Icon name="chevronRight" />
      </button>
      {[250, 500].map(ml => <button className="nd-water-add" key={ml} aria-label={'Add ' + ml + ' ml water'} onClick={() => add(ml)}>+{ml} ml</button>)}
    </div>
    {goal > 0 && <div className="nd-track"><i style={{ width: Math.min(100, total / goal * 100) + '%' }} /></div>}
  </section>
}

function Summary({ total, diary, edit, children }) {
  const ref = reference(diary.group, diary.activity)
  const goal = { ...ref, ...diary.custom }
  const diff = Math.round(goal.kcal - total.kcal)
  return <aside>
    <section className="nd-summary">
      <div className="nd-row"><h2>Daily energy</h2>
        <button onClick={edit}><Icon name="target" />Targets</button>
      </div>
      <div className="nd-energy">
        <div className="nd-ring" style={{ '--fill': Math.min(100, total.kcal / goal.kcal * 100) + '%' }}>
          <div><strong>{kcal(total.kcal)}</strong><span>kcal eaten</span></div>
        </div>
        <div><strong>{kcal(Math.abs(diff))}</strong>
          <span>{diff < 0 ? 'kcal over goal' : 'kcal remaining'}</span>
          <small>Goal · {kcal(goal.kcal)} kcal</small>
        </div>
      </div>
      <div className="nd-macros">
        {['protein', 'carbs', 'fat'].map((key, i) => <div key={key}>
          <span><i />{['Protein', 'Carbs', 'Fat'][i]}</span>
          <b>{fmt(total[key])} g</b>
        </div>)}
      </div>
      <div className="nd-protein"><span>Protein goal · {fmt(goal.protein)} g</span><b>{pct(total.protein, goal.protein)}%</b></div>
      <div className="nd-track"><i style={{ width: Math.min(100, total.protein / goal.protein * 100) + '%' }} /></div>
    </section>
    {children}
    <details className="nd-rda" open>
      <summary><div><h2>Daily RDA</h2><small>Adult {diary.group} · {diary.activity} · ICMR–NIN</small></div><Icon name="chevronDown" /></summary>
      {Object.entries(labels).map(([key, label]) => <div key={key} className="nd-nutrient">
        <div className="nd-row"><b>{label}</b><span>{fmt(total[key])} / {fmt(ref[key])} {units(key)}</span>
          <strong>{pct(total[key], ref[key])}%</strong></div>
        <div className="nd-track"><i style={{ width: Math.min(100, total[key] / ref[key] * 100) + '%' }} /></div>
      </div>)}
      <p>RDA means recommended dietary allowance. These are general daily references. Energy is an estimate. A single day below 100% does not indicate a deficiency.</p>
      <p><a href="https://www.fssai.gov.in/upload/advisories/2021/08/6109077a384adDirection_RDA_02_08_2021.pdf#page=2" target="_blank" rel="noreferrer">Nutrient tables</a> · <a href="https://www.nin.res.in/rdabook/brief_note.pdf#page=4" target="_blank" rel="noreferrer">Energy references</a></p>
    </details>
  </aside>
}

function CustomFood({ close, save, initial, shared }) {
  const [name, setName] = useState(initial)
  const [values, setValues] = useState(shared?.values || {})
  return <Sheet title="Add custom food" close={close}>
    <form onSubmit={e => {
      e.preventDefault()
      if (!name.trim()) return
      const food = { id: 'custom-' + crypto.randomUUID(), name: name.trim(), unit: 'serving',
        keywords: '', values: Object.fromEntries(Object.keys(foods[0].values).map(k => [k, Number(values[k] || 0)])) }
      save(food)
    }}>
      <label>Food name<input required maxLength={64} placeholder="e.g. My whey, 1 scoop" value={name}
        onChange={e => setName(e.target.value)} /></label>
      <ItemAssist name={name} shared={shared} apply={item => { setName(item.name); setValues(item.values) }} />
      <p>Enter values for one serving. Include the serving size in the name. Blank nutrients won’t count toward your totals.</p>
      <div className="nd-pair">{Object.entries(nutrientFields).map(([key, label]) =>
        <label key={key}>{label}
          <input type="number" inputMode="decimal" min="0" max="20000" step="any" required={key === 'kcal'}
            value={values[key] ?? ''} placeholder={key === 'kcal' ? 'Required' : 'Optional'}
            onChange={e => setValues({ ...values, [key]: e.target.value })} />
        </label>)}</div>
      <button type="submit" disabled={!name.trim()} className="nd-primary">Save &amp; choose portion</button>
    </form>
  </Sheet>
}

const foodEntry = food => ({ id: food.id, qty: 1, meal: mealNow(), ...(food.tile == null ? { food } : {}) })

function loggedAmount(food, total) {
  if (food.ml) return fmt(total.qty * food.ml) + ' ml'
  if (food.grams && total.weighed) return fmt(total.qty * food.grams) + ' g'
  return total.qty.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

function FoodCaption({ food, total, showProtein }) {
  const qty = total?.qty ?? 1
  const grams = food.grams && (total?.weighed || food.unit === 'portion' || food.unit === 'serving')
  return <span className="nd-caption"><b>{food.name}</b>
    <small>{grams ? fmt(food.grams * qty) + ' g' : portion(food, qty)} · {kcal(total?.energy ?? food.values.kcal * qty)} kcal</small>
    {showProtein && <small>{fmt(food.values.protein * qty)} g protein</small>}
  </span>
}

function Library({ open, add, custom, create, rows }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  // Sum portions across meals for the selected date, including edits and undo.
  const totals = new Map()
  for (const row of rows) {
    const { id, qty, weighed } = row
    const previous = totals.get(id)
    totals.set(id, { qty: (previous?.qty || 0) + qty, weighed: previous?.weighed || weighed,
      energy: (previous?.energy || 0) + foodFor(row).values.kcal * qty })
  }
  const catalogue = filter === 'Drinks' ? [...foods.filter(f => f.hotDrink), ...foods.filter(f => f.ml && !f.hotDrink)]
    : filter === 'Dairy' ? [...foods.filter(f => f.dairy), ...foods.filter(f => f.id === 'ASC195' || f.id === 'ASC105')] : [...custom, ...foods]
  const list = catalogue.filter(f => {
    if (filter === 'Sweets' && !f.sweet) return false
    if ((filter === 'Fruits' || filter === 'Dry fruits') && f.category !== filter) return false
    if ((filter === 'Veg' || filter === 'Non-veg') && f.veg !== (filter === 'Veg')) return false
    return [f.name, f.keywords, f.category].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })
  return <>
    <div className="nd-tools">
      <div className="nd-search"><Icon name="magnifier" /><input type="search" placeholder="Search foods" aria-label="Search foods"
        value={query} onChange={e => setQuery(e.target.value)} /></div>
      <div className="nd-toggle">{['All', 'Dairy', 'Fruits', 'Dry fruits', 'Drinks', 'Veg', 'Non-veg', 'Sweets'].map(f => <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>)}</div>
    </div>
    {filter === 'Drinks' && <p className="nd-drink-hint">Tap a cup to change milk, sugar or volume. + logs 150 ml of tea or coffee with milk and sugar, or unsweetened lemon tea.</p>}
    <button className="nd-create" onClick={() => { create(query.trim()); setFilter('All'); setQuery('') }}>
      <Icon name="plus" />Add custom food
    </button>
    <div className="nd-grid">
      {list.map(food => <article key={food.id}>
        <button className="nd-food" aria-label={'Choose portion for ' + food.name} onClick={() => open(food)}
          aria-describedby={totals.has(food.id) ? 'nd-qty-' + food.id : undefined}>
          <span className="nd-picture">
            <Photo food={food} />
            {totals.has(food.id) && <span className="nd-qty" id={'nd-qty-' + food.id}>
              {loggedAmount(food, totals.get(food.id))}
            </span>}
          </span>
          <FoodCaption food={food} total={totals.get(food.id)}
            showProtein={filter === 'Dairy' || food.dairy || food.tile == null || food.id === 'EGG-WHITE' || food.id === 'ASC056'} />
        </button>
        <button className="nd-add" aria-label={'Quick add ' + food.name} onClick={() => add(food)}><Icon name="plus" /></button>
      </article>)}
    </div>
    {!list.length && <div className="nd-empty"><b>No matching foods</b><button onClick={() => { setQuery(''); setFilter('All') }}>Show all foods</button></div>}
    <p>Tap + to log one serving. The number on each photo is the day’s total. Edit logged portions in Food diary. Estimates use the <a href="https://www.anuvaad.org.in/indian-nutrient-databank/" target="_blank" rel="noreferrer">Indian Nutrient Databank</a> and <a href="https://www.coca-cola.com/in/en/brands/coca-cola/products-coca-cola" target="_blank" rel="noreferrer">Coca-Cola India</a>. Fruit, nut and hot drink estimates use <a href="https://fdc.nal.usda.gov/download-datasets/" target="_blank" rel="noreferrer">USDA FoodData Central</a>. Dairy and whey use sample product labels. Unlisted nutrients are excluded. Recipes and serving sizes vary.</p>
  </>
}

function Log({ rows, edit, browse }) {
  if (!rows.length) return <div className="nd-empty"><Icon name="apple" size={42} /><b>No food logged for this day</b>
    <button onClick={browse}>Choose a food</button></div>
  return meals.map(meal => {
    const group = rows.map((row, index) => ({ ...row, index })).filter(row => row.meal === meal)
    if (!group.length) return null
    return <section className="nd-meal" key={meal}>
      <div className="nd-row"><h2>{meal}</h2><b>{kcal(sumDay(group).kcal)} kcal</b></div>
      {group.map(row => {
        const { qty, index, weighed } = row
        const item = foodFor(row)
        return <button key={index} onClick={() => edit(index)}>
        <Photo food={item} />
        <span><b>{item.name}</b><small>{weighed && item.grams ? Math.round(qty * item.grams) + ' g' : portion(item, qty)} · {kcal(qty * item.values.kcal)} kcal</small>
          {item.hotDrink && <small>{item.id === 'LEMON-TEA' ? 'Lemon' : item.milk ? 'With milk' : 'Black'} · {item.spoons ? fmt(item.spoons * 4 * qty) + ' g sugar' : 'Unsweetened'}</small>}</span>
        <Icon name="pencil" />
      </button> })}
    </section>
  })
}

export default function Nutrition({ owner = 'guest', openAlerts = false, sharedFood, clearShared }) {
  const key = 'gym_food_diary_v1_' + owner
  const [diary, setDiary] = useState(() => loadDiary(key))
  const [today, setToday] = useState(localDay)
  const [past, setPast] = useState(null)
  const [showLog, setShowLog] = useState(false)
  const [dialog, setDialog] = useState(openAlerts ? { alerts: true } : null)
  const health = useDailyHealth(owner, diary, today)
  const editAlerts = () => { setUndo(null); setDialog({ alerts: true }) }
  const editMedicines = () => { setUndo(null); setDialog({ alerts: true, medicinesOnly: true }) }
  const [undo, setUndo] = useState(null)
  const [warning, setWarning] = useState('')
  const day = past || today
  const rows = diary.days[day] || []
  useEffect(() => {
    if (!sharedFood) return
    setDialog({ create: true, initial: sharedFood.name, shared: sharedFood, draftId: crypto.randomUUID(), day })
    clearShared(null)
  }, [sharedFood, day, clearShared])
  useEffect(() => {
    const refresh = () => setToday(localDay())
    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(null), 4800)
    return () => clearTimeout(timer)
  }, [undo])
  function persist(data) {
    setDiary(data)
    setDialog(null)
    try {
      if (data.unavailable) throw new Error()
      localStorage.setItem(key, JSON.stringify(data))
      setWarning('')
    } catch { setWarning('Storage unavailable. Changes will be lost when you leave this tab.') }
  }
  useEffect(() => {
    const merged = importGlasses(diary, health.state?.glasses)
    if (merged === diary) return
    setUndo(null)
    setDiary(merged)
    try { localStorage.setItem(key, JSON.stringify(merged)) }
    catch { setWarning('Could not save water entries. Reopen Nutrition to retry.') }
  }, [health.state, diary, key])
  function update(next, message, date = day, field = 'days') {
    if (field === 'days') next = mergeMealEntries(next)
    let win = false
    if (message && date === today) {
      const water = field === 'water'
      const amount = list => water ? list.reduce((a, b) => a + b, 0) : Math.round(sumDay(list).protein * 10) / 10
      const goal = water ? diary.custom.water || DEFAULT_WATER_GOAL :
        diary.custom.protein || reference(diary.group, diary.activity).protein
      win = amount(diary[field][date] || []) < goal && amount(next) >= goal
      if (win) message = water ? 'Water goal reached!' : 'Protein goal reached!'
    }
    setUndo(message ? { message, win, before: diary[field][date] || [], date, field } : null)
    persist({ ...diary, [field]: { ...diary[field], [date]: next } })
  }
  function addWater(ml, date = day) {
    update([...(diary.water[date] || []), ml], fmt(ml) + ' ml water added', date, 'water')
  }
  function add(row, date = day) {
    update([...(diary.days[date] || []), row], foodFor(row).name + ' added to ' + row.meal.toLowerCase(), date)
  }
  function go(date) {
    setPast(date === today ? null : date)
    setUndo(null)
  }
  const label = dateOf(day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(day === today ? {} : { year: 'numeric' }) })
  return <div className="nd">
    <header className="nd-row">
      <div className="nd-heading"><h1>Nutrition</h1>
        <button className="nd-bell" onClick={editAlerts} aria-label="Daily notifications" aria-haspopup="dialog">
          <Icon name="bell" /><span>Notifications</span>
        </button>
      </div>
      <div className="nd-date">
        <button aria-label="Previous day" onClick={() => go(localDay(dateOf(day), -1))}><Icon name="chevronLeft" /></button>
        <label>{day === today ? 'Today, ' : ''}{label}
          <input type="date" aria-label="Log date" max={today} value={day}
            onChange={e => { if (e.target.value && e.target.value <= today) go(e.target.value) }} />
        </label>
        <button aria-label="Next day" disabled={day >= today} onClick={() => go(localDay(dateOf(day), 1))}><Icon name="chevronRight" /></button>
      </div>
    </header>
    <ReminderEntry health={health} open={editAlerts} />
    {past && <button className="nd-today" onClick={() => go(today)}>Return to today</button>}
    {(warning || diary.unavailable) && <p role="alert">{warning || 'Could not open saved data. This session is temporary.'}</p>}
    {health.error && !dialog && <p role="alert">{health.error}</p>}
    <div className="nd-columns">
      <Summary total={sumDay(rows)} diary={diary} edit={() => setDialog({ targets: true })}>
        <Water amounts={diary.water[day] || []} goal={diary.custom.water || DEFAULT_WATER_GOAL} add={addWater} open={() => setDialog({ water: true, day })} />
        {day === today && <>
          <button type="button" className="nd-reminders nd-med-link" onClick={editMedicines} aria-label="Medicines" aria-haspopup="dialog">
            <Icon name="bell" />
            <span><b>Medicines</b><small>Add or edit daily reminders</small></span>
            <Icon name="chevronRight" />
          </button>
          <MedicineRow health={health} edit={editMedicines} />
        </>}
      </Summary>
      <div className="nd-main">
        <div className="nd-tabs">
          <button aria-pressed={!showLog} onClick={() => setShowLog(false)}><Icon name="grid" />Add food</button>
          <button aria-pressed={showLog} onClick={() => setShowLog(true)}><Icon name="list" />Food diary <span>{rows.length}</span></button>
        </div>
        {showLog ? <Log rows={rows} edit={index => setDialog({ index, entry: rows[index], day })} browse={() => setShowLog(false)} />
          : <Library rows={rows} custom={diary.foods || []} create={initial => setDialog({ create: true, initial, day })}
              open={food => setDialog({ entry: foodEntry(food), day })} add={food => add(foodEntry(food))} />}
        <p>Saved on this device only. Separate from openNutrition.</p>
      </div>
    </div>
    {undo && <div className="nd-toast" role="status">
      {undo.win && <span style={{ position: 'relative' }}><Burst />🎉</span>}{undo.message}
      <button onClick={() => update(undo.before, null, undo.date, undo.field)}>Undo</button>
    </div>}
    {dialog?.create && <CustomFood key={dialog.draftId || "manual"} shared={dialog.shared} initial={dialog.initial} close={() => setDialog(null)} save={food => {
      persist({ ...diary, foods: [food, ...(diary.foods || [])] })
      setDialog({ entry: foodEntry(food), day: dialog.day })
    }} />}
    {dialog?.targets && <Targets diary={diary} close={() => setDialog(null)} save={settings => persist({ ...diary, ...settings })} />}
    {dialog?.alerts && <Sheet title={dialog.medicinesOnly ? 'Medicines' : 'Water & protein reminders'} close={() => setDialog(null)}>
      <AlertSettings medicinesOnly={dialog.medicinesOnly} health={health} owner={owner} diary={diary} today={today} close={() => setDialog(null)} />
    </Sheet>}
    {dialog?.water && <WaterLog amounts={diary.water[dialog.day] || []} close={() => setDialog(null)}
      add={ml => addWater(ml, dialog.day)}
      remove={index => update(diary.water[dialog.day].filter((_, i) => i !== index), 'Water entry removed', dialog.day, 'water')} />}
    {dialog?.entry && <Portion entry={dialog.entry} editing={dialog.index != null} close={() => setDialog(null)}
      remove={() => update(diary.days[dialog.day].filter((_, i) => i !== dialog.index), 'Entry removed', dialog.day)}
      save={row => {
        const original = diary.days[dialog.day] || []
        if (dialog.index == null) add(row, dialog.day)
        else update(original.map((r, i) => i === dialog.index ? row : r), 'Entry updated', dialog.day)
      }} />}
  </div>
}
