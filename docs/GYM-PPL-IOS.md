# Gym PPL for iPhone

The iPhone project shares its workout and nutrition screens with the Android app. Its minimum deployment target is iOS 15.5. Build with Xcode 26 or newer because existing Apple Health and workout code uses newer APIs behind availability checks.

## Build an IPA for a physical iPhone

This download is the build project. An IPA is created only after a successful Xcode device build. Use one of these two paths. Neither requires sharing an Apple password, certificate or private key in chat.

### Personal signing on your own iPhone

Use the **iPhone device IPA** GitHub Actions workflow on a trusted repository. It runs on a push to the dedicated `ios/device-build` branch, or you can run it manually once the workflow is on the default branch. It uses an Apple Silicon macOS runner with Xcode and needs no Apple credentials. The source, logs and temporary build artifacts are visible to people who can read the repository. Keep this workflow free of secrets and signed profiles.

Alternatively, on a Mac with Xcode 26+, CocoaPods and Node.js 22+, run these commands from the project root.

```sh
cd frontend
npm ci
npm run ios:ipa
```

Download the workflow artifact and unzip it once, or open `frontend/ios/App/output` after a local build. The file is named `Gym-PPL-personal-unsigned.ipa`. Leave the IPA itself intact. It needs signing before installation. From the folder containing the IPA and checksum, run `shasum -a 256 -c Gym-PPL-personal-unsigned.ipa.sha256` to check the file.

One personal signing option is [AltStore Classic with AltServer for macOS](https://faq.altstore.io/altstore-classic/how-to-install-altstore-macos). Follow its setup guide on your own Mac and iPhone. Save the IPA to Files on your phone. In AltStore Classic open My Apps, tap +, select the IPA, and follow the signing prompts. For a free account, [refresh the installation within seven days](https://faq.altstore.io/altstore-classic/your-altstore). Apple describes [personal account limits](https://developer.apple.com/help/account/basics/about-your-developer-account/). An unsigned IPA cannot be installed by tapping it in Files alone.

The personal version keeps device motion steps, workout logging, exercise demos, the nutrition diary, notification actions and brightness reminders. It leaves out HealthKit, NFC tag writing, shared app groups and Apple-hosted asset packs. Standard exercise animations are packaged inside the app. A personal signing tool can change the bundle identifier. Back up local records before changing signers or switching builds.

### Registered iPhones with a paid Apple Developer team

Use [Apple’s registered-device distribution](https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices) for an IPA signed for specific phones. Register the iPhone and sign in to Xcode with the developer team on your own Mac. Check the app ID, HealthKit, NFC tag reading and app group listed below. Set the team ID to your own ten-character ID.

```sh
cd frontend
npm ci
APPLE_TEAM_ID=YOURTEAMID npm run ios:adhoc
```

Xcode manages the archive and release-testing export. The script checks the embedded distribution profile, signature, entitlements, device architecture and packaged app resources. Install `frontend/ios/App/output/Gym-PPL-registered-devices.ipa` on a registered iPhone through Apple Configurator. Keep the signed IPA private. It contains the provisioning profile and registered device IDs.

## Run the simulator on a Mac

Install Xcode with the iOS SDK and a simulator runtime, Node.js 22 or newer and CocoaPods. Open Terminal in the extracted Gym-PPL-iOS directory or the repository root.

```sh
cd frontend
npm ci
npm run ios:simulator
open ios/App/App.xcworkspace
```

Choose the **App** scheme, select an iPhone simulator and press Run. The simulator build uses no signing credentials. The source ZIP includes the prepared mobile assets, so a new build can use the included exercise media even without the full catalogue checkout. Use the workspace that CocoaPods generates.

For a real phone, select your Apple team under **App → Signing & Capabilities**. The phone target uses `com.imvikram99.gym`, HealthKit, NFC tag reading and the app group `group.com.imvikram99.gym`. The team must be provisioned for those identifiers and capabilities. If Apple assigns another identifier, update the project, group, native task identifiers and build checks together. Choose the connected iPhone and press Run. A TestFlight release needs a signed archive and App Store Connect access.

## What to check on an iPhone

1. Finish setup and allow Motion & Fitness. Check Steps on Home after walking with the screen locked, then pause, walk, resume and check the total. The app uses iPhone motion data separately from Apple Health to avoid counting watch steps twice. iOS supplies history on return. There is no persistent Android-style step service notification.
2. Choose a plan in Settings. Expand a routine in Plan, start a workout, swap equipment, log a set and add a note. Tap Next on the demo to play the exercise’s videos in the iPhone player. Back and Next stay in that exercise. Close the player to resume logging. The YouTube button opens clips that disallow embedding.
3. Open Nutrition. Add four eggs to one meal and check for a single entry and a count of four. Check dairy, whey, fruits, dry fruits, custom foods, water, protein, daily nutrients and goal celebrations. In Add custom food or Create your own exercise, try Fill with AI. Paste the full chat reply or use the approved personal Coach connection. Review before saving.
4. In Nutrition, enable water and protein reminders and allow notifications. Use **Test notifications now**. Hold a water alert, unlock if asked, and tap **+250 ml**. Reopen Nutrition twice to verify a single glass. Finish a goal and check that its alerts clear. Test two named reminders, mark one taken and verify that it returns the next day. Reminder names may appear in notification previews.
5. Open **Settings → Reminders → Home brightness** at home. Allow Always and Precise Location and notifications. Check below and above 25%, leave the area, and try **Turn off and forget home**. The saved region has a radius of about 100 metres. Nearby streets can count as home.
6. Verify an ordinary rest timer and gym notification still work alongside daily reminders. Check guest and signed-in profiles separately. Notification actions are bound to the active profile and the delivery day.

## iOS scheduling

Water and protein are scheduled every two hours from 8 AM through 8 PM local time while a goal is unmet. Named reminders run at 8 AM. Tapping a notification opens Nutrition. The app schedules dated alerts for the remaining day and upcoming days, switching passed time slots to daily repeats. It reserves pending slots for other workout notifications and requests an evening refresh. iOS controls background execution and delivery. Open the app each day to keep progress and the schedule current, especially after a time-zone change. Focus and preview settings can affect what appears.

Home brightness is opt-in. iOS can notify the app about region changes and the app checks brightness while active. The app cannot continuously inspect brightness while suspended or change system brightness in the background.

## Build checks

- `npm run ios:check` validates the plists, parses the changed Swift code and compiles and runs the portable Swift tests. It does not compile UIKit or Core Motion.
- `npm run ios:prepare` also builds the mobile UI, stages the iPhone project and verifies the media and plugin configuration.
- `npm run ios:simulator` syncs CocoaPods and compiles the iPhone app. A manual **iPhone simulator build** GitHub Actions workflow is included for a macOS runner.
- The base target is the iPhone app. The optional upstream watch app, widget extensions and Garmin SDK have separate project generators in `frontend/ios/ci` and separate provisioning requirements. They are outside this phone build.

The source inherits openGym’s licence and attribution. The exercise visuals have separate terms in the exercise media notice. Review those terms before distributing a fork.
