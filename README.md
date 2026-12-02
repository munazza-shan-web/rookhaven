# Rookhaven Chess for Android

This Flutter project packages the original Rookhaven game in an Android WebView. The chessboard, computer opponent, puzzles, branding, and information screens are bundled in the app. Gameplay works offline and game progress is saved on the device.

## Build an APK

1. Extract the ZIP and open the `rookhaven_flutter` folder in Android Studio, VS Code, or a terminal.
2. Install Flutter 3.38 or newer and the Android toolchain through Android Studio. Run `flutter doctor` and `flutter doctor --android-licenses` to check your setup.
3. From this folder, run:

   ```sh
   flutter pub get
   flutter build apk --release
   ```

The APK is at `build/app/outputs/flutter-apk/app-release.apk`. For a quick development build, run `flutter build apk --debug` and use `app-debug.apk` in the same folder. To run on an attached phone, use `flutter run` with USB debugging enabled.

## Configure a Google Play release

- Set your final `applicationId` in `android/app/build.gradle.kts` before the first upload. The included ID is `com.rookhaven.rookhaven`.
- Set `SUPPORT_EMAIL` in `assets/game/app.js` to enable the email draft action on Contact Us. The copy-message action is available regardless.
- Create an upload keystore, copy `android/key.properties.example` to `android/key.properties`, and fill in the real values. Keep the signing files and passwords private. Without this file, release APKs use the debug signing key for local testing.
- Run `flutter build appbundle --release` for the Play Console. The bundle is at `build/app/outputs/bundle/release/app-release.aab`.

The Flutter entry point is `lib/main.dart`. Android serves the packaged game files directly in its WebView. The loading screen clears when the chessboard is ready. If startup fails or exceeds 12 seconds, use **Try again** on the error screen. The five game and information screens are in `assets/game/index.html`. The bundled chess rules engine and piece font include their license notices in `assets/game/`.
