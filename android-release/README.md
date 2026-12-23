# The Heart Collection – dedicated closed beta (unlocked)

**This checkout is for closed testing only. Never promote its AAB to production.**

- Package: `com.miaslifestyle.heartcollection` (same existing Google Play app).
- Both decks, all 220 cards, Favorites, all 14 languages (including Russian), and the same Firebase couple-room implementation.
- `npm run prepare:web` / `npm run android:sync` automatically generate the **unlocked** Android assets. The checked-in web app and production branch remain locked/unchanged.
- Test access is controlled by the Google Play closed track. A copied beta APK could also contain full access; the build does not enforce per-user expiry or server entitlements. Real payments and protected production entitlements are not implemented here.

## Build the update on the original Windows build computer

1. Check out the `closed-beta-unlocked` branch. Use the existing Android SDK, JDK 21, Node.js 22+ and the original **upload keystore** for this same package.
2. In Google Play Console, find the highest previously uploaded versionCode. Choose a strictly higher one; do not reuse an old AAB.
3. From the repository root run:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\android-release\build-play-test.ps1
   ```

   Enter the new versionCode and the upload-key password locally when prompted. If the original keystore is at a different location, pass `-KeystorePath` and if necessary `-KeyAlias`. Never send the password or keystore in a chat.
4. The script syncs fresh unlocked assets, checks the native files, builds, signs using your existing key, verifies signature, and compares the *signed AAB* with the generated assets. Use its new `The-Heart-Collection-CLOSED-BETA-UNLOCKED-v<versionCode>.aab` only after all checks pass.
5. Upload to the existing closed-test track(s) used by testers (e.g. Closed Beta 2026 or Alpha 1.0), review and roll out to the testers; do not publish to production. Keep the existing opt-in link. Once the new version is available, testers must update the app in Google Play.
6. On two real Android devices, confirm the closed-beta banner, both decks, Russian, formerly locked cards, favorites, and live room synchronization. Paste the invitation link into the second tester's installed beta app; opening the public browser version does not grant beta access.

This change modifies the build source only, not the Play Console release. It does not create a signed AAB without the existing key and Android toolchain.
