# openGym · Training plans

This personal workout tracker starts from [openGym 1.4.7](https://github.com/DuarteSantos8/openGym/tree/1160bc003c7f568482331a089dcba18e6a472036) by Duarte Santos and contributors. The imported app already supports guest workouts, routines, set logging, rest timers, exercise demonstrations and history. New profiles start with **Push / Pull / Legs**. Choose another preset under **Settings → Plan & schedule**. Tap any weekday to change it. Original openGym and Custom plan keep their own schedules. If a preset has no assignments, use **Restore weekly schedule** to put its routines back on their usual days.

## Nutrition and daily notifications

Open **Nutrition** to log food and water, set goals and compare seven nutrients with Indian adult reference values. Use **+** for one serving or tap a picture to adjust the amount and meal. Daily RDA opens expanded on phones. Tap **Water & protein reminders → Test notifications now** to see whether Android posted each enabled card. Expand the Steps notification for intake totals and the Protein notification for daily reference percentages. The [portion guide](docs/NUTRITION.md) lists the recipe sources.

On Android, water and protein each have a progress notification, even when Steps is off. Tap one to open **Nutrition**. Reminders run every two hours from 8 AM through 8 PM local time until each goal is reached. Android may delay delivery. Use **Targets** to change the water goal (initially 2,000 ml) or protein goal. Open the bell on **Nutrition** to manage either reminder or add a daily medication reminder. The reminder is off until you save a name. Choose **Mark taken** to show a green confirmation and hide it until the next local day. Use the bell to undo a mistaken tap, rename the reminder or clear it. In a browser, the same controls work on the Nutrition page only.

## Home brightness on Android

At home, open **Settings → Reminders → Home brightness → Set current location as home**. Allow precise location, background location and notifications. The phone saves one location locally, excluded from backup and device transfer. **Turn off and forget home** removes it.

Android uses a 100 m radius, so a nearby street can count as home. At 25% brightness or higher, a notification opens Display settings. It clears when brightness drops below the threshold or the phone leaves the zone. The app never changes brightness. Location updates and background checks can be delayed. When the app process is alive it observes brightness changes near home. A non-waking 15-minute alarm provides a fallback.

On phones that show an estimated percentage, move the system slider to 25%, then tap **Calibrate 25% threshold** to use that setting as the cutoff. Adaptive brightness can change the reading.

## App limits on Android

On Home expand **Steps today → App limits · Walk to unlock**, or open **Settings → Reminders → App limits**. Pick apps, save and enable **Gym PPL app limits** in Android Accessibility. Limits apply to the listed Android apps, including the entire YouTube app. Browser sites and cloned apps with other package names are outside the selection.

- **Walk to unlock** is the default. A direct switch between selected apps continues one 10-minute timer. Leaving the selected group or turning the screen off resets an unfinished session. At 10 minutes the phone returns to Home. Reopening any selected app sends you Home until the phone counts 1,000 new steps. Previous steps do not count. The walking requirement persists across midnight and restarts. The next session starts fresh.
- **Daily timer** is an alternative. It allows each selected app 10 minutes of cumulative use until local midnight. It does not require a walk.

The Accessibility service uses window package names and Android’s Home action. It does not request window contents, gestures, keystrokes or usage history. Selections, timers and remaining steps stay in private device storage excluded from backup. Use **Turn off app limits** or disable the service in Accessibility at any time. A device that restricts sideloaded Accessibility services may prevent this feature from running. This is a voluntary app timer. Android can delay window or sensor events, and an interrupted service cannot enforce limits.

## Android step counter

Step counting starts automatically after setup on compatible Android phones. Allow physical activity and notifications when Android asks. The first sensor reading sets the starting point. Carry the phone while walking. The ongoing **Daily steps** notification shows progress even with the screen off. Tap **Pause** there or on Home to stop counting. Use **Resume** on Home to start again without including steps taken during the break.

Open **Last 7 days & daily goal** to see daily totals or change the initial 8,000-step goal. The phone keeps its own counts locally, separate from Health Connect and watch totals. The counter uses no GPS. It needs a hardware step counter or step detector. Android can batch readings, so updates may arrive late. A batch spanning midnight goes to the date of its last step.

The app tries to resume active tracking when Android restarts. A force-stop or battery restriction can interrupt it. If that happens, reopen Gym PPL to resume or check permissions on Home. A paused counter stays paused after a restart.

The design takes inspiration from [j4velin’s Pedometer](https://github.com/j4velin/Pedometer) and uses [Android’s step sensor](https://developer.android.com/health-and-fitness/guides/basic-fitness-app/read-step-count-data) with a [health foreground service](https://developer.android.com/develop/background-work/services/fgs/service-types#health).

## Exercise videos

Workout demos open at full size. Use **Minimize** to return to thumbnails. For supported movements, tap **Swap to machine** or **Swap to dumbbells** and choose an exercise. Swaps apply to this workout. The new movement uses its own loading history. If sets were already logged, confirm to keep them with the original exercise.

In a workout, use the numbered buttons to change exercises. Tap **Next ▶** below the video to play the next YouTube clip for the same exercise. The iPhone app opens it in YouTube or Safari. **Back** returns to the previous preview. Use **+** to save a YouTube or Shorts link with an optional label. Personal links follow the exercise across plans. Guest links stay in this browser.

The four preset plans cover 36 exercises. Each has a YouTube form guide alongside the original demo. Barbell Bent Over Row also has a common mistakes video and Hindi instruction.

The six Push / Pull / Legs workouts share 33 exercises. Each has three YouTube Shorts. **Form** shows the movement, **Mistakes** shows common errors, and **Muscles** shows the target anatomy. Use Back and Next to move between them. In a workout, routine instructions, coaching cues and progression explanations are hidden by default. Turn on **Workout settings → Routine tips** to see them.

For example, [seated dumbbell shoulder press](frontend/src/exercise-videos/dumbbell-seated-shoulder-press.json) includes [Sam Johnston’s shoulder press mistakes](https://www.youtube.com/shorts/-QqSIOAofTw). The catalogue records the creator, duration in seconds and kind (`form`, `mistakes` or `muscles`) for each Short. YouTube metadata and embedding checks support the initial selection. Review the actual coaching and device playback before release.

To add shared videos, edit the exercise’s JSON file in [the video catalogue](frontend/src/exercise-videos). For a new exercise, follow [barbell-bent-over-row.json](frontend/src/exercise-videos/barbell-bent-over-row.json). Match the catalogue name and stable exercise ID, including leading zeros. Array order determines playback order. The app discovers these files automatically, so every plan uses the same list.

## Run the web app

For a local guest session, use Node.js 26 and npm from the repository root.

```sh
cd frontend
npm ci --ignore-scripts
npm run dev -- --host 127.0.0.1
```

Open the printed local URL and select **Continue without account**. Guest workouts stay in this browser. Account and sync features need the API. See [self-hosting](docs/SELF_HOSTING.md) for the full setup and build from this checkout with `docker compose up --build`.

## Starting point and license

The web app uses React and Vite with a Node.js API. This replaces the initial Expo proposal. The existing [Capacitor projects](docs/MOBILE.md) provide a path to testing on Android and iOS. Keep the browser guest flow as the first release target.

This noncommercial fork retains the [AGPL license](LICENSE) and [third-party notices](NOTICE.md). The 28 December 2026 import keeps our requirements, omits upstream repository automation, and points the app's source and update links to this repository. Offer users the corresponding source for any modified network deployment.

The [Gym visual media](catalogue/media/NOTICE.md) is retained unchanged under the noncommercial fork terms. Replace or separately license it before commercial use. Upstream's app-store exception applies only to its original publisher. Resolve distribution rights and use independent app identifiers before store release.

## Product requirements · v1.4 · 30 December 2026

Choose a plan and open a routine, see what you lifted last time, check technique in a short video, and record each set without leaving the exercise. The following requirements describe the target experience for this fork.

## What a workout feels like

A lifter starts Push · Chest & shoulders and opens Barbell Bench Press. Last time they logged 40 kg × 10 and 40 kg × 8. They tap **How to do it**, watch the setup, and record 40 kg × 10. Their rest timer starts. They check **Common mistakes**, then switch to **In Hindi** for a coach's explanation. Their first set stays checked, the timer keeps counting down, and the next row is ready. On their next Push · Chest & shoulders, today's completed sets appear in the Previous column.

The numbers illustrate logging behavior. The app leaves weight and rep choices to the lifter.

## Release decisions

| Decision | v1 scope |
| --- | --- |
| Audience | Lifters who follow a repeatable training plan and occasionally need technique help between sets. |
| Access | Start immediately as a guest. All MVP features are free. |
| Workout data | Store routines, preferences, active workout and history on this device in this browser. Explain that clearing site data removes this history. |
| Coaching | Three distinct, manually selected YouTube Shorts per exercise. Start with English and Hindi. Hindi is the initial local-language assumption. |
| Priorities | Logging works independently of video loading, availability and playback. Opening a clip is optional. |

## Choose a training plan

Open **Settings → Plan & schedule** or tap the gear on **Plan**. Each plan shows its benefit and trade-off. Selecting a preset loads it immediately. Tap a routine to edit it, use its play button to start it, or change the weekly schedule in Plan. Changes stay with that selection. Finish or discard an active workout before switching.

| Option | Starting schedule | Benefit | Trade-off |
| --- | --- | --- | --- |
| Original openGym | Your existing week or rotation | Restores your routines, overrides and dashboard | You choose how to divide the week |
| Arnold split | Chest and back, shoulders and arms, legs and calves, repeated Monday through Saturday | Each pairing appears twice | One full day off |
| Ronnie Coleman | Back and biceps Monday and Friday, chest and triceps Tuesday and Saturday, legs Wednesday, shoulders Thursday | Dedicated shoulder session and repeated upper body work | One dedicated leg session across six training days |
| [Push / Pull / Legs](docs/PUSH_PULL_LEGS.md) | Push, Pull and Legs twice from Monday to Saturday | Two different sessions per movement group with muscle coverage, rest timers and progression | Six gym days require a good recovery base |
| Modern Push/Pull | Squats and presses Monday, deadlifts and pulldowns Tuesday, leg press and incline press Thursday, leg curls and rows Friday | Upper and lower body work in four sessions | Each session mixes upper and lower body lifts |
| Custom plan | Empty until you add routines or load a starter | Choose every exercise and training day | Requires setup |

The athlete-inspired examples use our own exercise choices, sets and reps. The groupings draw on [Arnold's training split](https://schwarzenegger.com.au/knowledge-centre/bodybuilding/arnold-schwarzenegger-workout-routine/) and [Coleman's six-day schedule](https://generationiron.com/ronnie-coleman-favorite-6-day-workout-split/). All presets are editable.

Workout history and body measurements are shared across plans. Each plan keeps its own routines, weekday assignments, date overrides, rotation and programmes.

## Functional requirements

| ID | Required behavior |
| --- | --- |
| R01 · Home | Show the selected plan, current week and today’s session. Keep the plan choices, benefits and trade-offs in Settings. Offer Original openGym as a reversible choice. Give an unfinished workout a prominent Resume action. Starting a second workout requires finishing or explicitly discarding the first. |
| R02 · Routines | Let the lifter reorder, remove, and add exercises from the openGym exercise library. Offer a reset to defaults with confirmation. Snapshot the routine at session start so edits cannot rewrite past sessions. |
| R03 · Exercise | Show the current exercise, its position in the workout, the three coaching choices, and a set table with Set, Previous, Weight, Reps and Done. Keep the log available without starting a video. Allow moving between exercises in any order. |
| R04 · Sets | Start with one editable row. Add, edit, undo completion or remove a set. Weight accepts nonnegative decimals and reps require a positive integer. Blank values stay drafts. Show validation beside the affected field. Default to kg and support lb, converting displayed loads when units change. |
| R05 · Previous | Match by exercise ID and set number in the latest finished workout containing that exercise. Show a dash when absent. Allow copying the previous values in one tap. Require a separate tap to mark the set done. |
| R06 · Rest | After a working set, use the exercise’s rest timer or the 90-second default. Let the lifter change the default, add 30 seconds, skip, or disable it. Use an end time so switching clips, locking the phone or reloading preserves the correct countdown. Editing a finished set leaves the timer alone. |
| R07 · Guidance | Load only the selected clip on demand. Let the lifter change clips or close the player without losing entered values, scroll position, exercise selection or timer. Stop playback when leaving the exercise or hiding the app. |
| R08 · Language | Offer English and Hindi in settings. Remember the choice locally. Hindi selects the Hindi explanation by default when opening guidance. Keep all three choices directly accessible, including the labeled Hindi clip for English users. The first release uses English interface text. |
| R09 · Recovery | Save each change locally, including unfinished rows. Restore after refresh or reopening. Once the app has loaded, a lost connection must leave logging and saving usable. Show a visible warning and allow retry if local storage fails. |
| R10 · Finish | Require at least one completed set. If there are partially filled or unchecked entries, offer to return to them or finish with completed sets only. Save exactly once, clear the active session, stop the timer and show duration, exercises and completed sets. Confirm discard separately. |
| R11 · History | List finished sessions newest first. Opening one shows the date, routine, exercises, weights and reps for every completed set. Skipped exercises and discarded sessions never replace previous results. |
| R12 · Push / Pull / Legs | Show main and assisting sets separately for the recurring week, flag exercises without a mapping, and update totals after edits. Include targets, coaching cues, rep ranges, side tracking and progressive overload in the actual routines. |

## Video selection and playback

| Button | What the clip must cover |
| --- | --- |
| How to do it | An English demonstration of the exact exercise, including equipment setup and a full repetition. |
| Common mistakes | A separate English clip showing a frequent error and its correction for that variation. |
| In Hindi | A coach explaining the same exercise in spoken Hindi. A translated title alone is insufficient. |

Start with **30 reviewed Shorts across 10 exercises** shared by the plans. Let every exercise work without videos while coverage grows. Store the exercise ID, clip type, spoken language, YouTube video ID, creator, review date and availability. Review the actual movement, language and clarity before publishing. A seated dumbbell press clip cannot stand in for a standing barbell press. Keep the mapping editable independently of workout history.

- Use the official YouTube embedded player. Keep attribution, controls and ads visible. Place the clip selector, timer and set log outside the player. Play one clip at a time, only after a tap.
- Before embedding, check availability, embedding permission and Made for Kids status through the YouTube Data API. Keep API credentials server-side. Select general-audience clips for this library. If a check fails or the status is unknown, keep the log usable and withhold the embed.
- For a blocked embed, offer **Open in YouTube** when the original link is available. For a missing clip or lost connection, show a short status and retry action. Preserve any draft set across the round trip. Never silently substitute a different language or exercise.
- Stream from YouTube. Store no video downloads. Include a privacy notice describing local storage and YouTube playback.

## Release acceptance tests

| Test | Pass condition |
| --- | --- |
| First workout | A new user starts Push · Chest & shoulders, enters a weight and reps, and completes a set without signing in or playing a clip. |
| Between sets | With one completed set and a partially entered second set, switch among all three clips, close guidance, and return to the log. Both rows survive and elapsed rest time is correct. |
| Recovery | Reload mid-workout, resume, then disconnect the network. Log another set and finish. Reopen history after reconnecting and find one complete session. |
| Switch plans | Edit a routine, switch plans, reload and return. Confirm the edit survives, history stays shared and Original openGym restores the previous schedule. |
| Repeat workout | Finish Push · Chest & shoulders, then Pull · Lats & upper back, then start Push · Chest & shoulders again. Each Push exercise shows its own previous completed sets, even after reordering. A new third set with no prior match shows a dash. |
| Invalid input and units | Reject negative weight and fractional reps. Switch 10 kg to lb and back. The stored load remains 10 kg. |
| Unavailable video | Simulate a disabled embed and a missing Hindi clip. The affected choice shows a clear status. Other available clips, the timer and logging still work. |
| Finish and discard | Double-tapping Finish creates one entry. Discarding a later draft leaves that entry and its previous-set values intact. |
| Mobile usability | On iPhone Safari and Android Chrome at widths down to 360 CSS pixels, log a set with the keyboard open, play a vertical clip and return. No horizontal scrolling or obstructed controls. Interactive targets are at least 44 × 44 CSS pixels. |
| Content review | Verify all 30 mappings for exact exercise, purpose, spoken language and playback on both mobile browsers before launch. |

## Later releases

After the first gym trials, evaluate additional languages, more coaching clips, cross-device sync, native Android and iOS builds, and watch support. Potential paid features include progression suggestions, advanced analysis and structured coaching plans. Keep embedded YouTube playback free.

For the first trials, observe whether a lifter can log a familiar set quickly, which clip they choose when uncertain, and whether they can resume logging without re-entering anything. Use that feedback to decide whether both technique topics need separate local-language versions.

## Basis for the decisions

- [Hevy](https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include) and [Strong](https://help.strongapp.io/article/105-what-is-included-in-strong-pro) support repeatable routines and free logging. [Boostcamp](https://www.boostcamp.app/is-boostcamp-free) shows how progression and analytics can support a paid tier.
- [MuscleWiki reviews](https://apps.apple.com/us/app/musclewiki-workout-fitness/id1096827640?see-all=reviews) and [Sahas](https://apps.apple.com/in/app/sahas-home-gym-workouts/id6819228721) informed the video and language choices. Demand for three separate clips per exercise still needs validation.
- [YouTube player requirements](https://developers.google.com/youtube/terms/required-minimum-functionality), [developer policies](https://developers.google.com/youtube/terms/developer-policies) and [video status fields](https://developers.google.com/youtube/data/reference/rest/v3/videos#status) govern playback and availability checks.
