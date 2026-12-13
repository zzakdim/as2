fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see [Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

## iOS

### ios setup

```sh
[bundle exec] fastlane ios setup
```

Once: register the bundle ID and create the app record. Apple's API can't create apps, so this logs in with your Apple ID (2FA once).

### ios privacy

```sh
[bundle exec] fastlane ios privacy
```

Upload App Privacy answers. Apple's API key can't do this, so it logs in with your Apple ID.

### ios web

```sh
[bundle exec] fastlane ios web
```

Build the web game and copy it into the Xcode project

### ios screenshots

```sh
[bundle exec] fastlane ios screenshots
```

Render App Store screenshots from the game

### ios listing

```sh
[bundle exec] fastlane ios listing
```

Upload the store listing: screenshots, text, categories, age rating, price. No binary.

### ios beta

```sh
[bundle exec] fastlane ios beta
```

Build a signed App Store build and upload it to TestFlight

### ios release

```sh
[bundle exec] fastlane ios release
```

Submit the latest TestFlight build for App Review. Waits for Apple to finish processing it first.

----

This README.md is auto-generated and will be re-generated every time [_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on [fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on [docs.fastlane.tools](https://docs.fastlane.tools).
