# X-RAY on iPhone and iPad

One app for both, made from the same pages as the Android app. `apple/build.sh` makes it; on GitHub the workflow "iPhone and iPad" does.

- **Simulator:** `apple/build.sh simulator` builds, starts the app on an iPhone and an iPad and takes a picture of each.
- **Real device:** `apple/build.sh device` makes an unsigned `.ipa`. Apple lets a device open only signed apps, so it must be signed with an Apple account first.
- Saving documents and printing work as on Android: `apple/StudyDocuments.swift`.

The folder `ios/` is made new each time and is not kept in the repository.
