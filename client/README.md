# Lahilo / Client

## Mobile Apps

### iOS Setup

```sh
$> brew install cocoapods
client/ios/App/App$> pod install
client$> open ios/App/App.xcworkspace
```

### Configuring Build Steps

https://trapeze.dev/

### Deep Linking / Custom URL Schemas

https://forum.ionicframework.com/t/capacitor-ionic4-customurlscheme-not-redirecting-to-app-from-the-browser-app/187673/10

https://stackoverflow.com/a/33304998/11689586
https://stackoverflow.com/a/37491520/11689586

**Note**: Deep links redirect from the public URL to the privately registered app schema (e.g. `https://lahilo.aprovan.com` is redirected to `app.aprovan.lahilo://`).
