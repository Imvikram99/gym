# Nutrition and daily notifications

The local diary tracks meals and plain water by date. In the Android app, water and protein have separate progress notifications, independent of Steps. The browser preview can demonstrate the reminder interaction inside the page.

## Drinks and medicines

In **Nutrition → Drinks**, tap **+** to log one cup or tap its photo to adjust volume, milk and sugar. Tea and coffee default to 150 ml including 50 ml of toned milk and one teaspoon (4 g) of added sugar. Lemon tea starts with 140 ml of black tea and 10 ml of lemon juice, unsweetened. Ingredients scale with volume. Estimates use [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets/) SR Legacy records 173227, 171890, 167747 and 169655 and the existing toned milk label. Drink calories and nutrients count in the diary. Plain water is tracked separately.

**Nutrition → Medicines** under Water offers editable names for Zincovit, Limcee, Becosules, Vitamin D and Tata Magnesium Glycinate. Choose only the reminders you want and tap **Save medicines**. Each can be marked taken or undone independently. They return the next day. These entries track reminders only and make no assumptions about dosage, product formulation or nutrient intake.

## Daily notifications

Open **Nutrition** and tap **Water & protein reminders** just above **Daily energy**. You can also use the bell beside Nutrition or go to **Settings → Reminders → Daily health → Notifications**. If the phone cannot load the reminder settings, use **Retry** in the same panel. Set personal protein and water goals in **Targets**. Both progress notifications are on by default. Use **Enable reminders** and allow notifications if prompted. Each card shows intake, target and how much is left. Tap the card to open Nutrition. Turn either reminder off individually with the bell.

Reminders are scheduled for 8 AM, 10 AM, noon, 2 PM, 4 PM, 6 PM and 8 PM in the device time zone. Logging updates the cards silently. Each goal stops its own alerts when reached and resets at local midnight. Removing an entry or raising a goal can resume reminders. Android may delay delivery to save battery. Alerts delayed by an hour or more are skipped.

Save a name to enable a daily reminder. Tap **Add another reminder** for up to eight names. Each has its own notification and completion status. Use **Mark taken** after taking it. A green confirmation replaces the reminder briefly. Open the bell to see today's status or undo an accidental completion. Changing the name starts a new reminder. Clearing the name removes it. No medicine is selected automatically.

The reminder returns on the next local calendar day. Android can defer the midnight update during battery restrictions or after a force-stop. Reopening the app refreshes it. It is a daily checklist without a guaranteed alarm time. Android notification permission is required. The medication notification requests secret lock-screen visibility. The app stores the reminder locally for the active profile and omits its native preferences from cloud backup and transfer.

Expand the Android water notification and tap **+250 ml** to record a glass without opening Gym PPL. The phone may require unlocking. The diary imports these glasses by local date when Nutrition opens. To correct a tap, open Water and remove the entry.

Water and protein progress cards disappear at their goals. The step goal also disappears. To keep counting, Android still shows a quiet [foreground service notice](https://developer.android.com/develop/background-work/services/fgs). Finishing a goal gives a short celebration.

## Fruits and dry fruits

Use **Fruits** for banana, apple, orange, mango, guava, papaya, watermelon and grapes. Use **Dry fruits** for almonds, cashews, walnuts, pistachios, Medjool dates, golden raisins, dried figs and dried apricots. Search also understands names such as badam, kaju, pista, akhrot and anjeer.

Values come from the [USDA FoodData Central SR Legacy dataset](https://fdc.nal.usda.gov/download-datasets/) published in April 2018. The number after each food’s FDC prefix identifies the source record. Per-serving amounts equal the published amount per 100 g multiplied by the edible serving weight and divided by 100. A cup of mango is 165 g. A single almond is about 1.2 g, a cashew about 1.6 g, a shelled walnut about 4 g and a raisin portion 15 g. Choose **Grams** to log a weighed portion.

## Fill with AI

In **Add custom food** enter the food and serving size. In **Create your own exercise** enter its name and equipment. Choose **Fill with AI**. Copy the question into Gemini, Meta AI or ChatGPT and copy the complete answer back into the form. On Android, apps that share the answer as plain text can send it to **Gym PPL**. A link to a conversation cannot be imported. A draft needs your review and an explicit save.

On a phone with an approved personal Coach API connection, the helper also offers a direct request. This uses the selected provider, the existing device credential and one request from the daily Coach budget. It sends the item text and fixed form instructions. It omits diary history, body measurements, medication reminders and prior workouts. The chat app method works without API access.

Review AI estimates against the portion and package label. Enter calories and absolute nutrient amounts, never percentages. The diary calculates percentages using your own targets. Unknown values stay blank during review and contribute nothing to totals. Exercise imports accept the app’s body parts, equipment and muscles, plus a plain-text description. They do not import external media or open links.

## Dairy and custom food

Choose **Dairy** for whey, toned milk, curd, paneer and paneer dishes. The whey serving represents powder alone. Log milk separately. The catalogue uses sample labels for [whey](https://www.optimumnutrition.com/products/gold-standard-100-whey-protein-powder-eu), [milk](https://www.bigbasket.com/pd/306926/amul-homogenised-toned-milk-1-l-carton/), [curd](https://www.bigbasket.com/pd/40323755/amul-masti-dahi-1-kg-bucket/) and [paneer](https://www.swiggy.com/stores/instamart/item/IX8H30PL2E). Milk is approximated at 1 g per ml. These examples use rounded label values. Nutrients missing from the label contribute nothing to the reported totals, so micronutrients may be underestimated.

Choose **Add custom food** for another brand or recipe. Give it a serving name and enter calories and any known nutrients for that serving. Save to keep it on this profile, then choose the portion and meal to log. You can find saved foods by name.

## Try it in a minute

1. Open **Nutrition**. Open **Targets** to select an adult reference group and daily activity. Blank energy and protein fields follow that reference. Enter personal goals if you already have them.
2. Tap the egg’s **+** twice and choose **Wheat roti → 2 servings → Lunch**. Each plus adds one serving to the current meal. Matching foods in one meal share an editable diary row. Photo badges and captions total all meals for the selected date.
3. Tap **Chicken curry → Grams**, enter 100 and add it to Lunch. **Food diary** lets you change amounts, move a food to another meal, or remove it. **Undo** reverses the last change.
4. Open **Daily RDA** to compare protein, fibre, calcium, iron, magnesium, zinc and vitamin C with the selected reference. Change the date to review an earlier day. Each date keeps its own entries.
5. Use **Sweets** for mithai, or search for *paratha* to see plain, aloo and paneer versions. Choose **Coke** for a 200 ml glass, 300 ml, 330 ml or a custom volume. The portion editor shows added sugar for that drink.
6. Use **+250 ml** or **+500 ml** on the Water card. Tap **Water** to enter a custom amount or remove an entry. The water tracker starts at 2,000 ml. Change this in **Targets**. Plain water has its own dated log. Adding or removing a drink of water leaves calories and meal counts unchanged. Coke contributes to food totals only.

The standalone preview opens on your own diary, which starts empty. **View sample diary** switches to a separate set of example meals. The integrated app starts empty. Food logs are stored per profile in this browser and stay separate from the openNutrition integration, trainer access, Health Connect and workout sync. Clearing the browser’s data removes these entries. Guest users of the same browser share a diary.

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
| Plain paratha | 1 paratha, 56 g | ASC097 |
| Aloo paratha | 1 paratha, 93 g | ASC098 |
| Paneer paratha | 1 paratha, 85 g | ASC105 |
| Gulab jamun with milk powder | 1 piece, 30 g | BFP386 |
| Besan ladoo | 1 piece, 35 g | ASC343 |
| Kaju katli | 1 piece, 29 g | ASC339 |
| Gajar halwa | 1 small bowl, 100 g | ASC295 |

**Egg whites** counts the white separately from the yolk. One serving uses the [USDA large fresh white](https://www.ars.usda.gov/ARSUserFiles/oc/np/NutritiveValueofFoods/NutritiveValueofFoods.pdf#page=28) as a 33 g reference, with [nutrients per white](https://www.uhhospitals.org/health-information/health-and-wellness-library/article/nutritionfacts-v1/egg-white-raw-fresh-1-large). A cooked white can vary in weight.

For Coke, the app uses [Coca-Cola India's Original label](https://www.coca-cola.com/in/en/brands/coca-cola/products-coca-cola) with 44 kcal, 10.9 g carbohydrate and 10.6 g added sugars per 100 ml. The default is 200 ml. Nutrients missing from the label contribute no credit toward the displayed RDA percentages.

The 150 g bowl is a quick-entry convention. A home katori, recipe, cut of meat and amount of oil can substantially change these estimates. Weigh the cooked portion for a closer match. Each source recipe has a stable ID in [the food catalogue](../frontend/src/lib/indian-foods.json).

## What to decide after the preview

- **Ease of use.** Check how quickly you can log two rotis, dal and a curry. Decide whether saved meal combinations or a repeat-yesterday action would help most.
- **Food coverage.** Compare the example portions with your katori and common recipes. Prioritize the foods you actually eat for the next catalogue update.
- **Before an Android build.** Review target wording and portion assumptions, confirm how guest data should be cleared or exported, and test date changes and the numeric keyboard on a phone.
