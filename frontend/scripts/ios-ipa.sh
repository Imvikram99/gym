#!/usr/bin/env bash
# Build for a physical iPhone. Personal produces an unsigned IPA for local signing.
# Ad hoc uses only the Apple team configured on this Mac. Never upload a profile or key.
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-personal}"
case "$mode" in
  personal) ;;
  adhoc)
    if [[ ! "${APPLE_TEAM_ID:-}" =~ ^[A-Z0-9]{10}$ ]]; then
      echo "Set APPLE_TEAM_ID to your 10-character Apple Developer team ID." >&2
      exit 2
    fi ;;
  *) echo "Usage: bash scripts/ios-ipa.sh [personal|adhoc]" >&2; exit 2 ;;
esac
if ! xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1; then
  echo "The iPhone SDK is missing. Use full Xcode 26+ or the GitHub iPhone build workflow." >&2
  exit 1
fi
command -v pod >/dev/null || { echo "Install CocoaPods before the iPhone build." >&2; exit 1; }
bash scripts/ios.sh device
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
out="$PWD/ios/App/output"
mkdir -p "$out"
args=(-workspace ios/App/App.xcworkspace -scheme App -configuration Release
      -sdk iphoneos -destination "generic/platform=iOS" -derivedDataPath "$work/DerivedData")
if [[ "$mode" == personal ]]; then
  # The mobile catalogue is bundled locally. Apple-hosted packs need an App Store app group.
  xcodebuild "${args[@]}" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_ENTITLEMENTS= 'SWIFT_ACTIVE_COMPILATION_CONDITIONS=$(inherited) GYM_PERSONAL' build
  app="$work/DerivedData/Build/Products/Release-iphoneos/App.app"
  mkdir -p "$work/Payload"
  ditto "$app" "$work/Payload/App.app"
  for key in BAAppGroupID BAHasManagedAssetPacks BAUsesAppleHosting; do
    plutil -remove "$key" "$work/Payload/App.app/Info.plist"
  done
  name=Gym-PPL-personal-unsigned.ipa
  (cd "$work" && /usr/bin/zip -qry "$name" Payload)
else
  # Xcode authenticates through its signed-in Apple account and provisions the
  # registered test devices. The archive and signed result stay on this Mac.
  archive="$work/GymPPL.xcarchive"
  xcodebuild "${args[@]}" -archivePath "$archive" -allowProvisioningUpdates \
    DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CODE_SIGN_STYLE=Automatic archive
  plutil -create xml1 "$work/export.plist"
  plutil -insert method -string release-testing "$work/export.plist"
  plutil -insert signingStyle -string automatic "$work/export.plist"
  plutil -insert teamID -string "$APPLE_TEAM_ID" "$work/export.plist"
  xcodebuild -exportArchive -archivePath "$archive" -exportPath "$work/export" \
    -exportOptionsPlist "$work/export.plist" -allowProvisioningUpdates
  files=("$work/export/"*.ipa)
  [[ ${#files[@]} -eq 1 && -f "${files[0]}" ]] || { echo 'Expected one exported IPA.' >&2; exit 1; }
  name=Gym-PPL-registered-devices.ipa
  mv "${files[0]}" "$work/$name"
  ditto -x -k "$work/$name" "$work/unpacked"
  codesign --verify --deep --strict --verbose=2 "$work/unpacked/Payload/App.app"
fi
python3 scripts/verify-ipa.py "$work/$name" "$mode"
mv "$work/$name" "$out/$name"
(cd "$out" && shasum -a 256 "$name" > "$name.sha256")
echo "Saved $out/$name"
if [[ "$mode" == personal ]]; then
  echo 'Requires personal signing on your Mac before you can install it on an iPhone.'
fi
