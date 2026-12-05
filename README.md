# Lyra — find any song

A React Native app that identifies a song from a short recording or an uploaded audio clip using Google Gemini, then lets you play the match right in the app through an embedded YouTube player.

## How it works

1. **Audio in** — hold the phone near the speaker (10 second recording with live waveform) or upload an audio file (up to 15 MB).
2. **Gemini** — the clip is base64 encoded and sent to `generateContent` with a strict JSON schema: `ableToFind`, `confidence`, `heardLyrics`, `language`, `song { title, artist, album, year, genre }` and up to three `alternatives`. Models never return URLs; an LLM will happily invent a video ID.
3. **Model fallback** — models are tried in order and the app only errors once every one of them has failed:

   ```
   gemini-3.5-flash-lite → gemini-3.6-flash → gemini-3.8-flash → gemini-4-hydrogen
   ```

   A model that errors (rate limit, invalid key, timeout, bad JSON…) or one that says it cannot identify the clip moves on to the next. The Finding screen shows which model and attempt is running.
4. **Play it** — the app composes the YouTube search URL itself (`https://www.youtube.com/results?search_query=<title> <artist>`), fetches that results page and takes the first organic hit as the video to embed with the IFrame player (poster shows its thumbnail, title and channel). If a video blocks embedding, the player falls back to a "Watch on YouTube" button; if the search page can't be read (consent wall, offline, format change), you get a "Search on YouTube" button that opens the same URL instead. "All YouTube results" always opens the full search. Saved songs live on the home screen; every identified song is also kept in **Recently found** (clock icon, top right), newest first with a relative time, up to 50 songs on the device. Tap a song to reopen its result, "Clear" to wipe the list.

## API key

The app uses the first key it finds:

1. **Your own key**, set in the app: tap the key icon at the top right. It is stored on the device (AsyncStorage) and can be changed or removed at any time; the badge on the icon shows whether a key is active (green shield) or missing (amber shield).
2. **The bundled key**, read from a `.env` file in the project root and **inlined into the JS bundle at build time**. `.env` is git-ignored; only `.env.example` is committed. To set it:

   1. Open `.env` and paste your key after the `=`:

      ```
      GEMINI_API_KEY=AIza...
      ```

   2. Restart Metro so the new value is picked up (`npm start -- --reset-cache` if it was already running), then build. A change to `.env` automatically invalidates Metro's transform cache, so a plain restart is enough.

Without either key, a search stops at "No API key" with a button that opens the key sheet; saving a key resumes the search.

A key set in the app is stored app-private but not encrypted. Because the bundled key ships inside the app binary, anyone who unpacks the APK/IPA can read it. That is fine for a prototype; for a public release route requests through a tiny proxy that holds the key instead.

## Getting started

```sh
bun install                 # or npm install
cd ios && bundle exec pod install && cd ..   # iOS only, first time
bun run android             # or bun run ios
```

Permissions are already wired up: `RECORD_AUDIO` on Android (requested at runtime) and `NSMicrophoneUsageDescription` on iOS. The Bricolage Grotesque font is linked on both platforms.

## Checks

```sh
bun run lint   # eslint
bun run test   # jest (model fallback, YouTube parsing, API key handling, history, app render)
bunx tsc --noEmit
```

## Project layout

```
src/
  audio.ts          recording (react-native-nitro-sound), file picking, base64, mime types
  gemini.ts         prompt + JSON schema, model fallback chain, error mapping
  youtube.ts        search URL composition, YouTube results-page parsing, IFrame player HTML
  useYouTubeVideo.ts resolves the top YouTube hit for a song
  storage.ts        saved songs, history, theme mode and the user's API key (AsyncStorage)
  history.ts        recently-found list (dedupe, move to top, cap) and relative time labels
  apiKey.ts         key precedence (own key → bundled key → none), masking, sanity check
  KeySheet.tsx      bottom sheet for setting / removing the API key
  Lyra.tsx          view state machine: home → listen → think → result, plus history
  screens/          HomeScreen, ListenScreen, ThinkScreen, ResultScreen, HistoryScreen
  YoutubePlayer.tsx embedded player with poster / fallback states
```

## Notes and limits

- Gemini listens to the clip; it is not an audio fingerprinting service, so obscure recordings work best with a clear 8–10 s sample near a speaker.
- Uploaded files are sent inline, which Google caps at 20 MB per request; the app enforces a 15 MB ceiling on the raw file.
- Picking the video relies on the layout of YouTube's search page (`ytInitialData`). If YouTube changes it, the app degrades to the "Search on YouTube" button rather than breaking.
