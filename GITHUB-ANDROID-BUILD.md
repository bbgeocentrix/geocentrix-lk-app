# GitHub Android APK build

This repository's checked-in `pnpm-lock.yaml` was only a 113-byte stub with an empty importer (`.: {}`). It cannot be used with `pnpm install --frozen-lockfile`. The GitHub workflow therefore uses Corepack to activate pnpm 9.12.0 and `pnpm install --no-frozen-lockfile` to resolve dependencies and generate a usable lockfile during the runner job.

## Run a test build
1. Commit `.github/workflows/android-build.yml` to your default branch.
2. Open GitHub → Actions → Build Android APK and Release.
3. Select **Run workflow**.
4. Download `geocentrix-lk-debug-apk` from the completed run's Artifacts section.

## Publish a GitHub Release
Create and publish a tag such as `v1.0.0` on the repository. The tag triggers the workflow and attaches `app-debug.apk` to the GitHub Release.

## Important
The attached APK is a **debug/testing APK**, suitable for installation and testing. It is not a production-signed Play Store release. A production release requires an Android signing keystore and GitHub Actions secrets, then a configured `assembleRelease` build. Never commit the keystore or passwords to the repository.

This workflow uses Expo Prebuild locally on the GitHub runner. It does not use Expo EAS and does not require `EXPO_TOKEN` or `extra.eas.projectId`.
