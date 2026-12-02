package com.rookhaven.rookhaven

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.view.Gravity
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import java.io.ByteArrayInputStream
import java.io.IOException

internal class GameWebView(
    context: Context,
    private val assetKey: (String) -> String
) : FrameLayout(context) {
    private val gameBackgroundColor = Color.rgb(21, 17, 31)
    private val overlay = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(gameBackgroundColor)
    }
    private val message = TextView(context).apply {
        setTextColor(Color.WHITE)
        gravity = Gravity.CENTER
        textSize = 17f
        accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
    }
    private val retry = Button(context).apply {
        text = "Try again"
        setOnClickListener { start() }
    }
    private var webView: WebView? = null
    private var waiting = false
    private val timeout = Runnable {
        if (waiting) showError("Rookhaven took too long to start.")
    }

    init {
        setBackgroundColor(gameBackgroundColor)
        overlay.addView(message)
        overlay.addView(retry)
        addView(overlay, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        start()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun start() {
        releaseWebView()
        waiting = true
        overlay.visibility = View.VISIBLE
        message.text = "Loading Rookhaven…"
        retry.visibility = View.GONE

        val view = try {
            WebView(context)
        } catch (_: RuntimeException) {
            showError("Android WebView is unavailable. Update it and try again.")
            return
        }
        webView = view
        view.setBackgroundColor(gameBackgroundColor)
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        view.addJavascriptInterface(GameBridge(view), "RookhavenAndroid")
        view.webViewClient = GameClient()
        addView(view, 0, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
        postDelayed(timeout, 12_000L)
        view.loadUrl(HOME)
    }

    private fun showError(text: String) {
        waiting = false
        removeCallbacks(timeout)
        overlay.visibility = View.VISIBLE
        message.text = text
        retry.visibility = View.VISIBLE
    }

    fun goBack(): Boolean {
        val view = webView ?: return false
        if (overlay.visibility == View.VISIBLE || !view.canGoBack()) return false
        view.goBack()
        return true
    }

    private fun releaseWebView() {
        val view = webView ?: return
        webView = null
        removeView(view)
        view.destroy()
    }

    fun dispose() {
        waiting = false
        removeCallbacks(timeout)
        releaseWebView()
    }

    private inner class GameBridge(private val view: WebView) {
        @JavascriptInterface
        fun ready() {
            post {
                if (view === webView && waiting) {
                    waiting = false
                    removeCallbacks(timeout)
                    overlay.visibility = View.GONE
                }
            }
        }

        @JavascriptInterface
        fun startupFailed() {
            post {
                if (view === webView && waiting) showError("The chessboard could not start.")
            }
        }

        @JavascriptInterface
        fun copyDraft(text: String): Boolean {
            if (text.length > 3_200) return false
            val clipboard = context.getSystemService(ClipboardManager::class.java) ?: return false
            clipboard.setPrimaryClip(ClipData.newPlainText("Rookhaven message", text))
            return true
        }
    }

    private inner class GameClient : WebViewClient() {
        override fun shouldInterceptRequest(
            view: WebView,
            request: WebResourceRequest
        ): WebResourceResponse {
            val name = assetName(request.url)
            val mime = TYPES[name]
            if (name == null || mime == null || request.method != "GET") return missing()
            return try {
                val data = context.assets.open(assetKey("assets/game/$name"))
                val encoding = if (mime.startsWith("text/")) "UTF-8" else null
                WebResourceResponse(mime, encoding, data)
            } catch (_: IOException) {
                missing()
            }
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (assetName(request.url) in TYPES) return false
            if (request.isForMainFrame && request.url.scheme == "mailto") {
                try {
                    context.startActivity(Intent(Intent.ACTION_SENDTO, request.url))
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(context, "No email app is available. Copy the message instead.", Toast.LENGTH_LONG).show()
                }
            }
            return true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (view === webView && request.isForMainFrame) {
                showError("Rookhaven could not open the game page (WebView error ${error.errorCode}).")
            }
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (view === webView && request.isForMainFrame) {
                showError("Rookhaven could not open the game page (file error ${response.statusCode}).")
            }
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (view === webView) {
                releaseWebView()
                showError("Android WebView stopped. Try opening the game again.")
            }
            return true
        }
    }

    private fun assetName(uri: Uri): String? {
        if (uri.scheme != "https" || uri.host != HOST || uri.port != -1 || uri.userInfo != null) return null
        val path = uri.path ?: return null
        if (!path.startsWith(PREFIX)) return null
        return path.removePrefix(PREFIX)
    }

    private fun missing() = WebResourceResponse(
        "text/plain", "UTF-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0))
    )

    companion object {
        private const val HOST = "appassets.androidplatform.net"
        private const val PREFIX = "/assets/flutter_assets/assets/game/"
        private const val HOME = "https://$HOST${PREFIX}index.html"
        private val TYPES = mapOf(
            "index.html" to "text/html",
            "style.css" to "text/css",
            "app.js" to "text/javascript",
            "chess.js" to "text/javascript",
            "engine.js" to "text/javascript",
            "puzzles.js" to "text/javascript",
            "worker.js" to "text/javascript",
            "chess-pieces.woff" to "font/woff",
            "chess-license.txt" to "text/plain",
            "font-license.txt" to "text/plain",
            "icon.svg" to "image/svg+xml",
            "icon-192.png" to "image/png",
            "icon-512.png" to "image/png",
            "manifest.webmanifest" to "application/manifest+json"
        )
    }
}
