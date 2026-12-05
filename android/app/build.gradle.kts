plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "kz.hohoho.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "kz.hohoho.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
        // Адрес сайта: поменяй здесь, если хост сменится
        buildConfigField("String", "SITE_URL", "\"https://foodtrack.beast-inside.kz\"")
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Для показа подписываем отладочным ключом; для Google Play замени на свой keystore
            signingConfig = signingConfigs.getByName("debug")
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
