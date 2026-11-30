import javax.inject.Inject

plugins {
    id("com.android.application")
}

android {
    namespace = "kr.special.stepguide"
    compileSdk = 35

    defaultConfig {
        applicationId = "kr.special.stepguide"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// 저장소 루트의 웹앱 파일(index.html 등)을 빌드할 때 assets/web 으로 복사한다.
// AGP 9부터는 sourceSets 에 생성 폴더를 직접 넣을 수 없어서 Variant API 로 연결한다.
abstract class SyncWebAssets : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.NAME_ONLY)
    abstract val webFiles: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @get:Inject
    abstract val fs: FileSystemOperations

    @TaskAction
    fun sync() {
        fs.sync {
            from(webFiles)
            into(outputDir.dir("web"))
        }
    }
}

val syncWeb = tasks.register<SyncWebAssets>("syncWeb") {
    val repoRoot = rootDir.parentFile
    webFiles.from(
        listOf("index.html", "icon.svg", "icon-192.png", "icon-512.png", "manifest.webmanifest")
            .map { repoRoot.resolve(it) }
    )
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(syncWeb, SyncWebAssets::outputDir)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.8.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
