# Neptino for iPhone and iPad

A SwiftUI app without third-party packages. The app itself draws sign-in, the tabs, courses,
lesson lists, comments, reviewing, search, joining and settings. The cards of a lesson and the
course builder are the site's own pages, so a new kind of card works in both at once.

## How the app and the site work together

- `src/app/api/app/` answers the app with a course's outline and a class's work, computed with
  the same code as the site's pages. The rest comes straight from Supabase.
- A page in the app is marked with `data-app` before it loads. The `in-app:` variant in
  `globals.css` hides the site's own headers and menus. `src/lib/app/host.ts` lists what a page
  tells the app and what the app may ask of it.
- App and pages share one session, in the cookie that the site itself uses (`Core/Session.swift`).
- `public/app-sw.js` and `src/lib/app/keep-course.ts` keep lessons for use without a connection.
  Only the app registers that service worker.
- Links to `/join/…` open in the app because of `/.well-known/apple-app-site-association`.

Publish a change to the site before an app that needs it. Apps already installed keep using the
endpoints and `host.ts`, so only add to those. `NEPTINO_URL` and `NEPTINO_HOST` in the build
settings hold the site's address.

## Try it signed in, on a local site

With Docker running, from the root of the repository:

    npx supabase start
    # .env.local: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 and the two keys it printed
    set -a; source .env.local; set +a
    node scripts/seed-app-test.mjs
    npm run build && npx next start

    xcodebuild -project ios/Neptino.xcodeproj -scheme Neptino -destination 'platform=iOS Simulator,name=…' \
      NEPTINO_URL=http://localhost:3000 NEPTINO_HOST=localhost build

## Send a build to TestFlight

Raise `CURRENT_PROJECT_VERSION` first. TestFlight builds stop opening 90 days after upload. On a
Mac whose Xcode is signed in to the developer account, from this folder:

    xcodebuild archive -scheme Neptino -destination generic/platform=iOS \
      -archivePath build/Neptino.xcarchive DEVELOPMENT_TEAM=3FLD9UYVVR -allowProvisioningUpdates
    xcodebuild -exportArchive -archivePath build/Neptino.xcarchive \
      -exportOptionsPlist ExportOptions.plist -exportPath build/export -allowProvisioningUpdates

## Five things to try first on a real iPhone

The simulator can't show these properly: it has no voice, no real finger and no real AI answers.
The lessons are those of "Shakespeare in Love". Allow the microphone and speech recognition when
iOS asks.

1. **"Hey Atlas", by voice.** Switch it on under You. Say "Hey Atlas" there, then ask something.
   - Good: Atlas opens, listens, answers aloud, and listens again.
   - Then open a lesson, leave it, and say the name again. It should still hear you.
   - The orange dot at the top of the screen should go out when you leave the app.
2. **Holding a word.** In lesson 5, hold a word of the poem, then choose Atlas in the menu.
   - Good: a short answer about that word in that line, with no praise and no greeting.
3. **A film.** In lesson 3, open "Listen" and play the film.
   - Good: the film turns sideways by itself and fills the screen. Closing it brings you back to
     the same card, upright.
4. **Drawing.** In lesson 5, open "The recipe" and go on to "Draw her".
   - Good: the pen is ready, a line follows your finger, and the page stays still.
   - Hand it in, leave, and come back. The drawing should still be there.
5. **Atlas on a comment.** This takes two accounts: a teacher who has commented on a piece of
   work, and the student who handed it in. As the student, hold the comment under Feedback and
   choose "Ask Atlas about this comment".
   - Good: Atlas says in plain words what the teacher asks for, and where to look first.
   - From build 8 on, Atlas also sees the task itself.

When something goes wrong, note the build number (the TestFlight app shows it), the lesson, and what you did just before.
