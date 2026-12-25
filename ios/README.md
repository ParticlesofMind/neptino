# Neptino for iPhone and iPad

A small native app around the Neptino site. Pages, sign-in and lessons come from the site, so a
change published there reaches the app without a new version. It has no third-party packages.

- `Neptino/WebViewController.swift`: the page, outside links, dialogs, microphone, downloads.
- `Neptino/CoverView.swift`: the opening and offline screens.
- `NEPTINO_URL` in the build settings: the address the app opens. Change it when the site moves,
  then release a new version, because apps already installed keep the old address.

A new version is needed only for a change in this folder. Raise `CURRENT_PROJECT_VERSION` for
every upload. TestFlight builds stop opening 90 days after upload.

## Send a build to TestFlight

On a Mac whose Xcode is signed in to the developer account, from this folder:

    xcodebuild archive -scheme Neptino -destination generic/platform=iOS \
      -archivePath build/Neptino.xcarchive DEVELOPMENT_TEAM=3FLD9UYVVR -allowProvisioningUpdates
    xcodebuild -exportArchive -archivePath build/Neptino.xcarchive \
      -exportOptionsPlist ExportOptions.plist -exportPath build/export -allowProvisioningUpdates
