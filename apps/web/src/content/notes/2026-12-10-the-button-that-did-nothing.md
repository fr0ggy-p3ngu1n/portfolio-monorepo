---
title: The button that did nothing
date: 2026-12-10
summary: Sprout v0.1.0 shipped with a setup screen you couldn't leave. Every test passed, because the tests made the same assumption as the bug.
topic: accessibility
tags: [flutter, riverpod, testing, sprout]
---

I was taking screenshots of [Sprout](https://sproutaac.org) for its website. I installed the release build fresh, went through setup, picked a starter board, and reached the last screen: "Maya's board is ready." I tapped **Open the board**.

Nothing happened. I tapped again. Still nothing. The only way out was to quit the app and open it again.

The bug had been in the code since March and shipped in v0.1.0. Every test passed.

## What was going on

Sprout decides what to show at launch with a provider that reads one flag: has onboarding been completed?

```dart
final onboardingCompleteProvider = FutureProvider<bool>((ref) async {
  final prefs = await SharedPreferences.getInstance();
  return prefs.getBool('onboarding_complete') ?? false;
});
```

Reading that flag takes a moment, which would show a loading spinner for one frame. To avoid that, `main()` read the flag before starting the app and **overrode** the provider with the value it found:

```dart
onboardingCompleteProvider.overrideWith((_) => onboardingDone),
```

The last onboarding step saves the flag as `true`, then the button tells the provider to read it again with `ref.invalidate(...)`. But "read it again" means "run the provider's function again", and the function was now the override. It returned the value from launch, which on a fresh install was `false`. The gate kept showing onboarding.

## Why the tests missed it

The widget tests overrode the provider with constants too, true in one test and false in another. They checked that the gate showed the right screen for each value, and it did. No test went through the real sequence: start as false, finish setup, and expect the gate to switch.

## The fix

Use the launch value for the first build only, then read the saved flag on every rebuild after that:

```dart
FutureOr<bool> Function(Ref) onboardingCompleteSeededWith(bool startupValue) {
  var useStartupValue = true;
  return (ref) {
    if (useStartupValue) {
      useStartupValue = false;
      return startupValue;
    }
    return SharedPreferences.getInstance()
        .then((prefs) => prefs.getBool('onboarding_complete') ?? false);
  };
}
```

The new test uses the same override as the app: start incomplete, complete onboarding, invalidate, and expect the main screen. I ran it against the old code first to make sure it failed. It did.

## What changed in how I work

The same session turned up a second bug: on macOS, the editor stayed blank after you set a PIN, because saving to the Keychain failed and nothing caught the error. Both were fixed in v0.1.1.

Neither bug could survive someone walking through the app as a new user. So now, before I tag a release, I install the real release build on a clean slate and walk the whole first-run path.
