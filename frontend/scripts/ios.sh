#!/usr/bin/env bash
# Run from the checkout or the self-contained iPhone source package.
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-prepare}"
case "$mode" in
  prepare|simulator|check|device) ;;
  *) echo "Usage: bash scripts/ios.sh [prepare|simulator|check|device]" >&2; exit 2 ;;
esac

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
plutil -lint ios/App/App/{Info.plist,App.entitlements} ios/App/App.xcodeproj/project.pbxproj
swiftc -frontend -parse ios/App/App/{AppDelegate,MainViewController,DailyHealthPlugin,PedometerPlugin,ExercisePlayerPlugin,PhoneHealthCore,GymReminderPlugin}.swift
swiftc -frontend -parse -D GYM_PERSONAL ios/App/App/{MainViewController,WorkoutActivity}.swift
swiftc ios/App/App/PhoneHealthCore.swift ios/Tests/main.swift -o "$work/phone-tests"
"$work/phone-tests"
if [[ "$mode" == check ]]; then exit 0; fi

VITE_MOBILE=1 node_modules/.bin/vite build
node scripts/check-season-clock.mjs dist
if [[ -d ../catalogue/media/clip ]]; then
  node ../scripts/catalogue/stage-media.mjs dist
elif [[ -d ios/App/App/public/exercise-media/clip ]]; then
  # The portable project carries its media just once, in the staged iPhone bundle.
  cp -R ios/App/App/public/exercise-media dist/
else
  echo "Missing exercise media. Use a complete checkout or the original iPhone project ZIP." >&2
  exit 1
fi
node scripts/check-app-media.mjs dist
if [[ "$mode" == simulator || "$mode" == device ]]; then
  sdk=iphonesimulator
  if [[ "$mode" == device ]]; then sdk=iphoneos; fi
  xcrun --sdk "$sdk" --show-sdk-path
  command -v pod >/dev/null || { echo "Install CocoaPods to build the workspace." >&2; exit 1; }
  node_modules/.bin/cap sync ios
else
  node_modules/.bin/cap copy ios
fi
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { checkCopy } from './scripts/check-mobile-bundle.mjs'
import { checkAppMedia, loadCatalogue } from './scripts/check-app-media.mjs'
const dir = 'ios/App/App/public'
const problems = [...checkCopy(dir), ...checkAppMedia(dir, await loadCatalogue())]
const shell = JSON.parse(readFileSync('ios/App/App/capacitor.config.json', 'utf8'))
if (shell.appId !== 'com.imvikram99.gym' || !shell.packageClassList?.includes('LocalNotificationsPlugin'))
  problems.push('Wrong iOS identity or missing notifications plugin')
if (problems.length) throw Error(problems.join('\n'))
console.log('Verified the iOS mobile bundle, notification plugin and catalogue.')
JS
if [[ "$mode" == simulator ]]; then
  xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Debug \
    -destination 'generic/platform=iOS Simulator' -sdk iphonesimulator \
    CODE_SIGNING_ALLOWED=NO build
fi
