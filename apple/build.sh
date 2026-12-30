#!/bin/bash
# iPhone and iPad app from the same pages as Android. Needs a Mac with Xcode; in this project GitHub does it.
#   apple/build.sh simulator   app for the simulator, with pictures in shots/
#   apple/build.sh device      unsigned .ipa for a real device; it must be signed before it can be installed
set -euo pipefail
cd "$(dirname "$0")/.."
name=$(sed -n 's/.*name="app_name">\([^<]*\)<.*/\1/p' android/app/src/main/res/values/strings.xml)
id=$(node -p 'require("./capacitor.config.json").appId'); version=$(node -p 'require("./package.json").version')
[ -d node_modules/@capacitor/ios ] || npm install --no-save --no-audit --no-fund "@capacitor/ios@$(node -p 'require("@capacitor/core/package.json").version')"
rm -rf ios; node copy-web.mjs; npx cap add ios; npx cap sync ios
app=ios/App/App
cat apple/StudyDocuments.swift >> "$app/AppDelegate.swift"
sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="StudyController" customModule="App" customModuleProvider="target"/' "$app/Base.lproj/Main.storyboard"
grep -q StudyController "$app/Base.lproj/Main.storyboard"
cp apple/icon.png "$app/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName $name" "$app/Info.plist"
/usr/libexec/PlistBuddy -c "Add :ITSAppUsesNonExemptEncryption bool false" "$app/Info.plist"
build() { xcodebuild build -quiet -project ios/App/App.xcodeproj -scheme App -configuration Release -derivedDataPath ios/out -destination "$1" CODE_SIGNING_ALLOWED=NO MARKETING_VERSION="$version" CURRENT_PROJECT_VERSION="${GITHUB_RUN_NUMBER:-1}"; }
case "${1:-simulator}" in
simulator)
  build 'generic/platform=iOS Simulator'; mkdir -p shots
  for kind in iPhone iPad; do
    device=$(xcrun simctl list devices available -j | node -e 'const d=Object.entries(JSON.parse(require("fs").readFileSync(0)).devices).filter(([k])=>k.includes("iOS")).flatMap(([,v])=>v).filter(x=>x.name.startsWith(process.argv[1]));console.log(d.at(-1).udid)' "$kind")
    xcrun simctl bootstatus "$device" -b >/dev/null
    xcrun simctl install "$device" ios/out/Build/Products/Release-iphonesimulator/App.app
    xcrun simctl launch "$device" "$id"; sleep 12
    xcrun simctl io "$device" screenshot "shots/$kind.png"
    running=$(xcrun simctl spawn "$device" launchctl list) # read all of it: grep -q would break the pipe and look like a crash
    grep -q "$id" <<< "$running" || { echo "$name closed itself on $kind"; exit 1; }
    xcrun simctl shutdown "$device"
  done ;;
device)
  build 'generic/platform=iOS'; rm -rf ios/ipa; mkdir -p ios/ipa/Payload
  cp -R ios/out/Build/Products/Release-iphoneos/App.app ios/ipa/Payload/
  (cd ios/ipa && zip -qry "../../$id-unsigned.ipa" Payload) ;;
*) echo "simulator or device"; exit 2 ;;
esac
