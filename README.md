# Push / Pull Workout

This personal workout tracker starts from [openGym 1.4.7](https://github.com/DuarteSantos8/openGym/tree/1160bc003c7f568482331a089dcba18e6a472036) by Duarte Santos and contributors. The imported app already supports guest workouts, routines, set logging, rest timers, exercise demonstrations and history. The custom two-day plan and three YouTube Shorts per exercise are planned work.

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

## Product requirements · v1.1 · 28 December 2026

Open a Push or Pull routine, see what you lifted last time, check technique in a short video, and record each set without leaving the exercise. The following requirements describe the target experience for this fork.

## What a workout feels like

A lifter starts Push Day and opens Barbell Bench Press. Last time they logged 40 kg × 10 and 40 kg × 8. They tap **How to do it**, watch the setup, and record 40 kg × 10. Their rest timer starts. They check **Common mistakes**, then switch to **In Hindi** for a coach's explanation. Their first set stays checked, the timer keeps counting down, and the next row is ready. On their next Push Day, today's completed sets appear in the Previous column.

The numbers illustrate logging behavior. The app leaves weight and rep choices to the lifter.

## Release decisions

| Decision | v1 scope |
| --- | --- |
| Audience | Lifters who follow a repeatable push/pull routine and occasionally need technique help between sets. |
| Access | Start immediately as a guest. All MVP features are free. |
| Workout data | Store routines, preferences, active workout and history on this device in this browser. Explain that clearing site data removes this history. |
| Coaching | Three distinct, manually selected YouTube Shorts per exercise. Start with English and Hindi. Hindi is the initial local-language assumption. |
| Priorities | Logging works independently of video loading, availability and playback. Opening a clip is optional. |

## Starter library

Ship two editable routines. These are starting exercise lists. Each lifter chooses their own set count, reps and load.

| Push Day | Pull Day |
| --- | --- |
| Barbell bench press | Lat pulldown |
| Incline dumbbell press | Seated cable row |
| Seated dumbbell shoulder press | One-arm dumbbell row |
| Dumbbell lateral raise | Cable face pull |
| Rope triceps pushdown | Dumbbell biceps curl |

Each row represents two independent exercises. Each exercise needs a stable ID, name, equipment, Push/Pull category, weight convention, and three reviewed video entries. Record dumbbell weight per hand, barbell weight including the bar, and cable weight as displayed on the stack. Label unilateral reps per side.

## Functional requirements

| ID | Required behavior |
| --- | --- |
| R01 · Home | Show Push Day, Pull Day, the last completed session date for each, and History. Give an unfinished workout a prominent Resume action. Starting a second workout requires finishing or explicitly discarding the first. |
| R02 · Routines | Let the lifter reorder, remove, and add exercises from the starter library. Offer a reset to defaults with confirmation. Snapshot the routine at session start so edits cannot rewrite past sessions. |
| R03 · Exercise | Show the current exercise, its position in the workout, the three coaching choices, and a set table with Set, Previous, Weight, Reps and Done. Keep the log available without starting a video. Allow moving between exercises in any order. |
| R04 · Sets | Start with one editable row. Add, edit, undo completion or remove a set. Weight accepts nonnegative decimals and reps require a positive integer. Blank values stay drafts. Show validation beside the affected field. Default to kg and support lb, converting displayed loads when units change. |
| R05 · Previous | Match by exercise ID and set number in the latest finished workout containing that exercise. Show a dash when absent. Allow copying the previous values in one tap. Require a separate tap to mark the set done. |
| R06 · Rest | Start a 90-second timer when a set is marked done. Let the lifter change the default, add 30 seconds, skip, or disable it. Use an end time so switching clips, locking the phone or reloading preserves the correct countdown. Editing a finished set leaves the timer alone. |
| R07 · Guidance | Load only the selected clip on demand. Let the lifter change clips or close the player without losing entered values, scroll position, exercise selection or timer. Stop playback when leaving the exercise or hiding the app. |
| R08 · Language | Offer English and Hindi in settings. Remember the choice locally. Hindi selects the Hindi explanation by default when opening guidance. Keep all three choices directly accessible, including the labeled Hindi clip for English users. The first release uses English interface text. |
| R09 · Recovery | Save each change locally, including unfinished rows. Restore after refresh or reopening. Once the app has loaded, a lost connection must leave logging and saving usable. Show a visible warning and allow retry if local storage fails. |
| R10 · Finish | Require at least one completed set. If there are partially filled or unchecked entries, offer to return to them or finish with completed sets only. Save exactly once, clear the active session, stop the timer and show duration, exercises and completed sets. Confirm discard separately. |
| R11 · History | List finished sessions newest first. Opening one shows the date, routine, exercises, weights and reps for every completed set. Skipped exercises and discarded sessions never replace previous results. |

## Video selection and playback

| Button | What the clip must cover |
| --- | --- |
| How to do it | An English demonstration of the exact exercise, including equipment setup and a full repetition. |
| Common mistakes | A separate English clip showing a frequent error and its correction for that variation. |
| In Hindi | A coach explaining the same exercise in spoken Hindi. A translated title alone is insufficient. |

The launch library needs **30 reviewed Shorts across 10 exercises**. Store the exercise ID, clip type, spoken language, YouTube video ID, creator, review date and availability. Review the actual movement, language and clarity before publishing. A seated dumbbell press clip cannot stand in for a standing barbell press. Keep the mapping editable independently of workout history.

- Use the official YouTube embedded player. Keep attribution, controls and ads visible. Place the clip selector, timer and set log outside the player. Play one clip at a time, only after a tap.
- Before embedding, check availability, embedding permission and Made for Kids status through the YouTube Data API. Keep API credentials server-side. Select general-audience clips for this library. If a check fails or the status is unknown, keep the log usable and withhold the embed.
- For a blocked embed, offer **Open in YouTube** when the original link is available. For a missing clip or lost connection, show a short status and retry action. Preserve any draft set across the round trip. Never silently substitute a different language or exercise.
- Stream from YouTube. Store no video downloads. Include a privacy notice describing local storage and YouTube playback.

## Release acceptance tests

| Test | Pass condition |
| --- | --- |
| First workout | A new user starts Push Day, enters a weight and reps, and completes a set without signing in or playing a clip. |
| Between sets | With one completed set and a partially entered second set, switch among all three clips, close guidance, and return to the log. Both rows survive and elapsed rest time is correct. |
| Recovery | Reload mid-workout, resume, then disconnect the network. Log another set and finish. Reopen history after reconnecting and find one complete session. |
| Repeat workout | Finish Push, then Pull, then start Push again. Each Push exercise shows its own previous completed sets, even after reordering. A new third set with no prior match shows a dash. |
| Invalid input and units | Reject negative weight and fractional reps. Switch 10 kg to lb and back. The stored load remains 10 kg. |
| Unavailable video | Simulate a disabled embed and a missing Hindi clip. The affected choice shows a clear status. Other available clips, the timer and logging still work. |
| Finish and discard | Double-tapping Finish creates one entry. Discarding a later draft leaves that entry and its previous-set values intact. |
| Mobile usability | On iPhone Safari and Android Chrome at widths down to 360 CSS pixels, log a set with the keyboard open, play a vertical clip and return. No horizontal scrolling or obstructed controls. Interactive targets are at least 44 × 44 CSS pixels. |
| Content review | Verify all 30 mappings for exact exercise, purpose, spoken language and playback on both mobile browsers before launch. |

## Later releases

After the first gym trials, evaluate additional languages, more exercises, Push A/B and Pull A/B templates, cross-device sync, native Android and iOS builds, and watch support. Potential paid features include progression suggestions, advanced analysis and structured coaching plans. Keep embedded YouTube playback free.

For the first trials, observe whether a lifter can log a familiar set quickly, which clip they choose when uncertain, and whether they can resume logging without re-entering anything. Use that feedback to decide whether both technique topics need separate local-language versions.

## Basis for the decisions

- [Hevy](https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include) and [Strong](https://help.strongapp.io/article/105-what-is-included-in-strong-pro) support repeatable routines and free logging. [Boostcamp](https://www.boostcamp.app/is-boostcamp-free) shows how progression and analytics can support a paid tier.
- [MuscleWiki reviews](https://apps.apple.com/us/app/musclewiki-workout-fitness/id1096827640?see-all=reviews) and [Sahas](https://apps.apple.com/in/app/sahas-home-gym-workouts/id6819228721) informed the video and language choices. Demand for three separate clips per exercise still needs validation.
- [YouTube player requirements](https://developers.google.com/youtube/terms/required-minimum-functionality), [developer policies](https://developers.google.com/youtube/terms/developer-policies) and [video status fields](https://developers.google.com/youtube/data/reference/rest/v3/videos#status) govern playback and availability checks.
