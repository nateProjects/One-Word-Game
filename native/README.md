# One Word: native app editions

The app editions of One Word, built with [Capacitor](https://capacitorjs.com) from the web files in the repo root. iOS is set up; Android will live here too.

## Editions

The same web code runs in every edition. What differs is described in data, not in separate copies of the code:

| Edition | Where it runs | Built from | Purchases |
|---------|---------------|------------|-----------|
| `web` | GitHub Pages and browsers | the repo root, served as-is | none |
| `ios` | iPhone and iPad app | `npm run build:ios` | App Store (to come) |
| `android` | Android app (to come) | `npm run build:android` (to come) | Google Play (to come) |

- The repo root's `edition.js` is the web edition.
- `editions.json` describes the app editions. The build writes one into `www/edition.js`, replacing the web one.
- Pages read `EDITION.platform` and `EDITION.store` when they need to behave differently. The service worker, for example, only registers on the web.

To add an edition, add an entry to `editions.json` and a matching `build:` script in `package.json`.

## What you need

- Node 18 or later.
- For iOS: Xcode, plus an iOS Simulator runtime or an iPhone. CocoaPods isn't needed, because Capacitor uses Swift Package Manager.

## Building for iOS

```
cd native
npm install          # first time only
npm run build:ios    # copy the web files into www/ and then into the Xcode project
npm run open:ios     # open the project in Xcode
```

In Xcode, pick a simulator or your iPhone and press Run.

To run it on your own iPhone:

1. In Xcode, select the **App** target, then open **Signing & Capabilities**.
2. Choose your team. A free Apple ID works for your own device; the paid Developer Program is needed for TestFlight and the App Store.

Run `npm run build:ios` again after changing any web file. Xcode only sees the copy.

## What the build copies

`scripts/build-www.mjs` copies:

- the root's `.html`, `.js` and `.css` files
- `fonts/` and `icons/`

It leaves out:

- `sw.js` and `manifest.webmanifest`: the files are already on the device.
- `test-game.html`, the tests and the docs.

`www/` is generated and isn't committed. The `ios/` project is committed, apart from what its own `.gitignore` lists.

## Bundle ID

The app's bundle ID is `io.github.nateprojects.oneword`, set in `capacitor.config.json` and the Xcode project. It can't change once the app is in App Store Connect, so settle it before the first upload.
