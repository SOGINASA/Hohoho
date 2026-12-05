package kz.hohoho.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.window.OnBackInvokedDispatcher

/**
 * Обёртка над сайтом: один WebView на весь экран.
 * Ссылки на свой хост остаются внутри, остальные (Telegram, магазины) открываются снаружи.
 */
class MainActivity : Activity() {

    private val site: Uri = Uri.parse(BuildConfig.SITE_URL)

    private lateinit var root: FrameLayout
    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private lateinit var offline: View
    private lateinit var splash: View

    private var fileCallback: ValueCallback<Array<Uri>>? = null

    /** Сеть вернулась, а на экране «Нет связи» — перезагружаем сами */
    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            runOnUiThread {
                if (offline.visibility == View.VISIBLE) {
                    offline.visibility = View.GONE
                    webView.reload()
                }
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildLayout()
        setupWebView()
        setupBack()
        getSystemService(ConnectivityManager::class.java)?.registerDefaultNetworkCallback(networkCallback)

        if (savedInstanceState != null) {
            splash.visibility = View.GONE
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(startUrl(intent))
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val target = intent.data ?: return
        webView.loadUrl(startUrl(intent.setData(target)))
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        webView.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        runCatching { getSystemService(ConnectivityManager::class.java)?.unregisterNetworkCallback(networkCallback) }
        webView.destroy()
        super.onDestroy()
    }

    /** hohoho://join/K7MQX4 → /join/K7MQX4; ссылка на сайт — как есть; иначе главная */
    private fun startUrl(intent: Intent?): String {
        val data = intent?.data ?: return site.toString()
        if (data.scheme == "hohoho") {
            val path = listOfNotNull(data.host).plus(data.pathSegments).joinToString("/")
            return site.buildUpon().path(path).build().toString()
        }
        if (data.host == site.host) return data.toString()
        return site.toString()
    }

    // MARK: Разметка

    private fun buildLayout() {
        root = FrameLayout(this)

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(MATCH, MATCH)
            setBackgroundColor(getColor(R.color.surface))
        }

        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            layoutParams = FrameLayout.LayoutParams(MATCH, dp(3), Gravity.TOP)
            max = 100
            isIndeterminate = false
            progressTintList = android.content.res.ColorStateList.valueOf(getColor(R.color.accent))
            progressBackgroundTintList = android.content.res.ColorStateList.valueOf(android.graphics.Color.TRANSPARENT)
            visibility = View.GONE
        }

        offline = buildOfflineView()
        splash = buildSplashView()

        root.addView(webView)
        root.addView(progress)
        root.addView(offline)
        root.addView(splash)
        setContentView(root)

        // Android 15 рисует под системными панелями: отступаем на их высоту и на клавиатуру
        root.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            } else {
                @Suppress("DEPRECATION")
                view.setPadding(
                    insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom,
                )
            }
            insets
        }
    }

    /** Лого, пока сайт грузится в первый раз: вместо пустого экрана */
    private fun buildSplashView(): View = LinearLayout(this).apply {
        layoutParams = FrameLayout.LayoutParams(MATCH, MATCH)
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(getColor(R.color.surface))
        isClickable = true

        addView(android.widget.ImageView(context).apply {
            setImageResource(R.drawable.logo_mark)
            layoutParams = LinearLayout.LayoutParams(dp(88), dp(88))
            elevation = dp(6).toFloat()
            outlineProvider = object : android.view.ViewOutlineProvider() {
                override fun getOutline(view: View, outline: android.graphics.Outline) {
                    outline.setRoundRect(0, 0, view.width, view.height, view.width * 0.227f)
                }
            }
        })
        addView(TextView(context).apply {
            text = getString(R.string.app_name)
            textSize = 26f
            setTextColor(getColor(R.color.text))
            typeface = android.graphics.Typeface.create(android.graphics.Typeface.SERIF, android.graphics.Typeface.BOLD)
            gravity = Gravity.CENTER
            setPadding(0, dp(16), 0, 0)
        })
        // Знак мягко «дышит», пока ждём
        getChildAt(0).animate().scaleX(1.06f).scaleY(1.06f).setDuration(700).withEndAction(object : Runnable {
            override fun run() {
                val mark = getChildAt(0)
                if (visibility != View.VISIBLE) return
                val grow = mark.scaleX < 1.03f
                mark.animate().scaleX(if (grow) 1.06f else 1f).scaleY(if (grow) 1.06f else 1f)
                    .setDuration(700).withEndAction(this).start()
            }
        }).start()
    }

    private fun hideSplash() {
        if (splash.visibility != View.VISIBLE) return
        splash.animate().alpha(0f).setDuration(260).withEndAction { splash.visibility = View.GONE }.start()
    }

    private fun buildOfflineView(): View = LinearLayout(this).apply {
        layoutParams = FrameLayout.LayoutParams(MATCH, MATCH)
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(dp(32), dp(32), dp(32), dp(32))
        setBackgroundColor(getColor(R.color.surface))
        visibility = View.GONE
        isClickable = true

        addView(TextView(context).apply {
            text = getString(R.string.offline_title)
            textSize = 24f
            setTextColor(getColor(R.color.text))
            gravity = Gravity.CENTER
            typeface = android.graphics.Typeface.SERIF
        })
        addView(TextView(context).apply {
            text = getString(R.string.offline_text)
            textSize = 16f
            setTextColor(getColor(R.color.muted))
            gravity = Gravity.CENTER
            setPadding(0, dp(8), 0, dp(24))
        })
        addView(Button(context).apply {
            text = getString(R.string.retry)
            isAllCaps = false
            setTextColor(android.graphics.Color.WHITE)
            background = android.graphics.drawable.GradientDrawable().apply {
                cornerRadius = dp(26).toFloat()
                setColor(getColor(R.color.accent))
            }
            setPadding(dp(24), 0, dp(24), 0)
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(52))
            setOnClickListener {
                offline.visibility = View.GONE
                webView.reload()
            }
        })
    }

    // MARK: WebView

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, false)
        }

        webView.settings.apply {
            javaScriptEnabled = true
            // Сессия сайта лежит в localStorage
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            loadWithOverviewMode = true
            useWideViewPort = true
            setSupportZoom(false)
            builtInZoomControls = false
            allowFileAccess = false
            allowContentAccess = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString HohohoAndroid/${BuildConfig.VERSION_NAME}"
        }
        webView.isVerticalScrollBarEnabled = false
        webView.overScrollMode = View.OVER_SCROLL_NEVER

        webView.addJavascriptInterface(ShareBridge(), "HohohoAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == site.host && (url.scheme == "https" || url.scheme == "http")) return false
                openOutside(url)
                return true
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                progress.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView, url: String?) {
                progress.visibility = View.GONE
                hideSplash()
                // В WebView нет navigator.share — отдаём системному «Поделиться»
                view.evaluateJavascript(SHARE_POLYFILL, null)
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    offline.visibility = View.VISIBLE
                    hideSplash()
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                progress.progress = newProgress
                progress.visibility = if (newProgress < 100) View.VISIBLE else View.GONE
            }

            // <input type="file"> — фото к «спасибо» и аватар
            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams,
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    startActivityForResult(
                        Intent.createChooser(params.createIntent(), getString(R.string.choose_photo)),
                        FILE_REQUEST,
                    )
                    true
                } catch (_: ActivityNotFoundException) {
                    fileCallback = null
                    false
                }
            }
        }
    }

    @Deprecated("Activity API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != FILE_REQUEST) return
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
        fileCallback = null
    }

    private fun openOutside(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: ActivityNotFoundException) {
            // Нечем открыть — просто остаёмся на странице
        }
    }

    // MARK: Назад

    private fun setupBack() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) {
                goBackOrFinish()
            }
        }
    }

    @Deprecated("Для Android 12 и ниже")
    override fun onBackPressed() {
        goBackOrFinish()
    }

    private fun goBackOrFinish() {
        if (webView.canGoBack()) webView.goBack() else finish()
    }

    // MARK: Поделиться

    private inner class ShareBridge {
        @JavascriptInterface
        fun share(title: String?, text: String?, url: String?) {
            val body = listOfNotNull(text?.takeIf { it.isNotBlank() }, url?.takeIf { it.isNotBlank() })
                .joinToString("\n")
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, body)
                if (!title.isNullOrBlank()) putExtra(Intent.EXTRA_SUBJECT, title)
            }
            runOnUiThread { startActivity(Intent.createChooser(send, title ?: getString(R.string.app_name))) }
        }

        // MARK: Уведомления (см. Notifications.kt и shared/lib/push на сайте)

        @JavascriptInterface
        fun pushState(): String = PushSettings.state(this@MainActivity)

        /** Человек нажал «включить» на сайте. Системный запрос разрешения — только здесь. */
        @JavascriptInterface
        fun enablePush(refreshToken: String?) {
            if (refreshToken.isNullOrBlank()) return
            val context = this@MainActivity
            PushSettings.enable(context, refreshToken)
            runOnUiThread {
                if (PushSettings.permissionGranted(context)) {
                    pushEnabled()
                } else if (Build.VERSION.SDK_INT >= 33) {
                    PushSettings.markAsked(context)
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), NOTIFY_REQUEST)
                }
            }
        }

        @JavascriptInterface
        fun disablePush() {
            PushSettings.disable(this@MainActivity)
            NotificationPoller.cancel(this@MainActivity)
        }

        @JavascriptInterface
        fun signedOut() = PushSettings.signedOut(this@MainActivity)

        /** «Прислать проверочное»: показываем сразу, без сервера — проверяем канал и разрешение */
        @JavascriptInterface
        fun testPush(): Boolean = NotificationPoller.showTest(this@MainActivity)
    }

    private fun pushEnabled() {
        NotificationPoller.ensureChannel(this)
        NotificationPoller.schedule(this)
        // Первый проход сразу: запомнить, что уже было, чтобы потом показывать только новое
        Thread { NotificationPoller.poll(applicationContext) }.start()
        reportPushState()
    }

    private fun reportPushState() {
        val state = PushSettings.state(this)
        webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('hohoho-push-state', { detail: '$state' }))", null,
        )
    }

    @Deprecated("Activity API")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != NOTIFY_REQUEST) return
        if (PushSettings.permissionGranted(this)) pushEnabled() else reportPushState()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    companion object {
        private const val MATCH = ViewGroup.LayoutParams.MATCH_PARENT
        private const val FILE_REQUEST = 41

        private const val NOTIFY_REQUEST = 43
        private const val SHARE_POLYFILL = """
            (function () {
              if (!window.HohohoAndroid) return;
              navigator.share = function (data) {
                data = data || {};
                window.HohohoAndroid.share(data.title || '', data.text || '', data.url || '');
                return Promise.resolve();
              };
              navigator.canShare = function () { return true; };
            })();
        """
    }
}
