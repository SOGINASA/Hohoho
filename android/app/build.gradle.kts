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
        // В CI номер сборки растёт с каждым запуском — телефон примет обновление поверх старой версии
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("VERSION_NAME") ?: "1.0"
        // Адрес сайта. Для проверки с локальным сервером: ./gradlew assembleDebug -PsiteUrl=http://10.0.2.2:5173
        val siteUrl = (project.findProperty("siteUrl") as String?) ?: "https://foodtrack.beast-inside.kz"
        buildConfigField("String", "SITE_URL", "\"$siteUrl\"")
    }

    buildFeatures {
        buildConfig = true
    }

    // Ключ подписи из CI (секреты ANDROID_KEYSTORE_*). Без него — отладочный ключ: собрать и поставить можно,
    // но обновление поверх версии с другим ключом Android не примет.
    val keystore = System.getenv("ANDROID_KEYSTORE_FILE")?.let { file(it) }?.takeIf { it.exists() }
    signingConfigs {
        if (keystore != null) {
            create("release") {
                storeFile = keystore
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD") ?: System.getenv("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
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
