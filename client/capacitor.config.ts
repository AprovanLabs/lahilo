import { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.aprovan.lahilo',
  appName: 'Lahilo',
  webDir: 'build',
  server: {
    iosScheme: 'com.aprovan.lahilo',
  },
  cordova: {
    preferences: {
      ScrollEnabled: 'false',
      'android-minSdkVersion': '24',
      'android-compileSdkVersion': '35',
      'android-targetSdkVersion': '35',
      BackupWebStorage: 'none',
      SplashMaintainAspectRatio: 'true',
      FadeSplashScreenDuration: '300',
      SplashShowOnlyFirstTime: 'false',
      SplashScreen: 'screen',
      SplashScreenDelay: '30000',
      AndroidPersistentFileLocation: 'Compatibility',
      APPCENTER_ANALYTICS_ENABLE_IN_JS: 'false',
      'windows-target-version': '10.0',
    },
  },
}

export default config
