plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.azimi.store"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.azimi.store"
        minSdk = 23
        targetSdk = 35
        versionCode = 30
        versionName = "1.2.9"
    }

    signingConfigs {
        create("release") {
            storeFile = file("azimi-store.jks")
            storePassword = System.getenv("AZIMI_KEYSTORE_PASSWORD") ?: ""
            keyAlias = "azimi"
            keyPassword = System.getenv("AZIMI_KEYSTORE_PASSWORD") ?: ""
        }
    }

    buildTypes {
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}
