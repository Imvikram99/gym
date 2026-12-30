# Nutrition tab · browser preview

The first goal is to log a familiar meal without typing a recipe. The next is to see how that meal changed the day's intake. This preview adds a local diary to Gym PPL. Android packaging is deferred until the preview has been reviewed.

## Try it in a minute

1. Open **Nutrition**. Open **Targets** to select an adult reference group and daily activity. Blank energy and protein fields follow that reference. Enter personal goals if you already have them.
2. Tap the egg’s **+** twice and choose **Wheat roti → 2 servings → Lunch**. Each plus adds a single serving using the time of day to suggest the meal.
3. Tap **Chicken curry → Grams**, enter 100 and add it to Lunch. **Food log** lets you change amounts, move a food to another meal, or remove it. **Undo** reverses the last change.
4. Open **Daily RDA** to compare protein, fibre, calcium, iron, magnesium, zinc and vitamin C with the selected reference. Change the date to review an earlier day. Each date keeps its own entries.
5. Try **Veg** or **Non-veg**, or search by familiar terms like *anda*, *chapati*, *chawal* and *sabzi*.

The standalone HTML opens with an editable sample diary. **Use my own diary** switches to a separate blank diary on first use. The integrated app starts empty. Food logs are stored per profile in this browser and stay separate from the openNutrition integration, trainer access, Health Connect and workout sync. Clearing the browser’s data removes these entries. Guest users of the same browser share a diary.

## How the numbers work

The [ICMR–NIN 2020 summary published by FSSAI](https://www.fssai.gov.in/upload/advisories/2021/08/6109077a384adDirection_RDA_02_08_2021.pdf#page=2) provides the adult nutrient values. The [ICMR–NIN energy table](https://www.nin.res.in/rdabook/brief_note.pdf#page=4) provides estimated daily energy needs by activity level. The initial example uses sedentary adult men. The other reference options cover adult women and moderate or heavy work. No personal characteristics are inferred from workouts or step counts. These references exclude children, pregnancy and breastfeeding.

The energy ring and protein goal use any custom values you set. Daily RDA uses the published reference values even when you change your personal goals. Carbohydrate and fat intake appear in grams. A percentage above 100% shows the amount relative to the reference. It does not indicate a safety limit. A single low day does not establish a deficiency. Changing the reference profile recalculates the comparison for all dates and leaves food quantities unchanged.

Portion estimates come from [Anuvaad Solutions’ Indian Nutrient Databank](https://www.anuvaad.org.in/indian-nutrient-databank/) ([November 2024 workbook](https://www.anuvaad.org.in/wp-content/uploads/2020/07/Anuvaad_INDB_2024.11.xlsx)). For each recipe, the app uses the per-100 g values scaled to the portion below, except for the egg, which uses the source value per egg. It sums unrounded portions before rounding displayed totals. Pictures illustrate the dish. Use the quantity shown when logging it.

| Food | Quick serving | INDB code |
| --- | --- | --- |
| Boiled egg | 1 egg | ASC056 |
| Roast chicken | 100 g | BFP212 |
| Wheat roti | 1 roti, about 36 g | ASC096 |
| Steamed rice | 1 bowl, 150 g cooked | ASC113 |
| Mixed vegetable curry with coconut | 1 bowl, 150 g | BFP241 |
| Chicken curry | 1 bowl, 150 g | ASC240 |
| Moong dal | 1 bowl, 150 g | ASC151 |
| Paneer curry | 1 bowl, 150 g | ASC195 |
| Idli | 1 piece, about 25 g | ASC144 |
| Fish curry | 1 bowl, 150 g | ASC246 |
| Masala dosa | 1 dosa, about 210 g | ASC146 |
| Poha | 55 g | BFP044 |

The 150 g bowl is a quick-entry convention. A home katori, recipe, cut of meat and amount of oil can substantially change these estimates. Weigh the cooked portion for a closer match. Each source recipe has a stable ID in [the food catalogue](../frontend/src/lib/indian-foods.json).

## What to decide after the preview

- **Ease of use.** Check how quickly you can log two rotis, dal and a curry. Decide whether saved meal combinations or a repeat-yesterday action would help most.
- **Food coverage.** Compare the example portions with your katori and common recipes. Prioritize the foods you actually eat for the next catalogue update.
- **Before an Android build.** Review target wording and portion assumptions, confirm how guest data should be cleared or exported, and test date changes and the numeric keyboard on a phone.
