package com.azimi.store

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Button
import android.os.Handler
import android.os.Looper
import android.widget.Toast

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private var fileChooser: ValueCallback<Array<Uri>>? = null
    private val fileRequestCode = 4102
    private val audioRequestCode = 4103
    private var pendingWebPermission: PermissionRequest? = null
    private var offlineWarningShown = false
    private lateinit var loadingOverlay: FrameLayout
    private val loadHandler = Handler(Looper.getMainLooper())
    private var pageLoaded = false
    private val homeUrl = "https://azimi-store-5mu8.vercel.app/"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enterImmersiveFullscreen()
        buildWebsiteApp()
    }

    @Suppress("DEPRECATION")
    private fun enterImmersiveFullscreen() {
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        )
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersiveFullscreen()
    }

    private fun buildWebsiteApp() {
        val root = FrameLayout(this).apply { setBackgroundColor(Color.rgb(242, 246, 253)) }
        webView = WebView(this)
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 0
            progressTintList = android.content.res.ColorStateList.valueOf(Color.rgb(230, 91, 0))
            progressBackgroundTintList = android.content.res.ColorStateList.valueOf(Color.rgb(245, 245, 245))
        }
        root.addView(webView, FrameLayout.LayoutParams(-1, -1))
        root.addView(progress, FrameLayout.LayoutParams(-1, dp(3)))
        loadingOverlay = FrameLayout(this).apply { setBackgroundColor(Color.rgb(242, 246, 253)) }
        val loadingText = TextView(this).apply { text = "فروشگاه در حال باز شدن است..."; textSize = 16f; setTextColor(Color.rgb(35, 55, 90)); gravity = android.view.Gravity.CENTER }
        loadingOverlay.addView(loadingText, FrameLayout.LayoutParams(-1, -1))
        root.addView(loadingOverlay, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        loadHandler.postDelayed({ if (!pageLoaded && !isFinishing) showLoadError() }, 12000)

        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }
        webView.apply {
            setBackgroundColor(Color.rgb(242, 246, 253))
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                loadsImagesAutomatically = true
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_CACHE_ELSE_NETWORK
                useWideViewPort = true
                loadWithOverviewMode = true
                javaScriptCanOpenWindowsAutomatically = true
                setSupportMultipleWindows(false)
                mediaPlaybackRequiresUserGesture = true
                userAgentString = userAgentString + " AzimiStoreAndroid/1.6"
            }
            webViewClient = object : WebViewClient() {
                override fun onPageStarted(view: WebView, url: String, favicon: android.graphics.Bitmap?) {
                    super.onPageStarted(view, url, favicon)
                    pageLoaded = false
                    loadingOverlay.visibility = View.VISIBLE
                    this@MainActivity.progress.visibility = View.VISIBLE
                }

                override fun onPageFinished(view: WebView, url: String) {
                    super.onPageFinished(view, url)
                    pageLoaded = true
                    loadHandler.removeCallbacksAndMessages(null)
                    loadingOverlay.visibility = View.GONE
                    // Hide the app-download promotion only in the installed Android app.
                    // Keep the public website unchanged in ordinary browsers.
                    view.evaluateJavascript("""(function(){
                      function cleanText(el) {
                        return (el && (el.innerText || el.textContent) || '').replace(/\s+/g, ' ').trim();
                      }
                      function removeAppDownloadCard() {
                        var trigger = Array.from(document.querySelectorAll('a,button,[role="button"]'))
                          .find(function(el) {
                            return cleanText(el).includes('دانلود اپلیکیشن اندروید') ||
                                   cleanText(el).includes('دانلود برنامه اندروید');
                          });
                        if (!trigger) return false;

                        var section = trigger.closest('section');
                        if (!section) {
                          var node = trigger;
                          for (var i = 0; i < 10 && node && node !== document.body; i++, node = node.parentElement) {
                            var text = cleanText(node);
                            if (text.includes('نسخه اندروید فروشگاه') &&
                                text.includes('AZIMI STORE') &&
                                text.includes('دانلود اپلیکیشن اندروید')) {
                              section = node;
                              break;
                            }
                          }
                        }
                        if (!section || section === document.body) return false;

                        var sectionText = cleanText(section);
                        if (!sectionText.includes('نسخه اندروید فروشگاه') ||
                            !sectionText.includes('AZIMI STORE')) return false;

                        var note = section.nextElementSibling;
                        if (note && cleanText(note).includes('پس از دانلود')) note.remove();
                        section.remove();
                        return true;
                      }

                      removeAppDownloadCard();
                      var attempts = 0;
                      var observer = new MutationObserver(function() {
                        removeAppDownloadCard();
                        attempts++;
                        if (attempts > 30) observer.disconnect();
                      });
                      if (document.body) observer.observe(document.body, { childList: true, subtree: true });
                      [300, 700, 1400, 2500, 4000, 6000, 9000].forEach(function(delay) {
                        setTimeout(removeAppDownloadCard, delay);
                      });
                      setTimeout(function(){ observer.disconnect(); }, 12000);
                    })();""", null)
                }

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    return openExternalIfNeeded(request.url)
                }

                @Suppress("DEPRECATION")
                override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
                    return openExternalIfNeeded(Uri.parse(url))
                }

                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: android.webkit.WebResourceError) {
                    super.onReceivedError(view, request, error)
                    if (request.isForMainFrame) runOnUiThread { showLoadError() }
                }            }
            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView, newProgress: Int) {
                    this@MainActivity.progress.progress = newProgress
                    this@MainActivity.progress.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                }

                override fun onShowFileChooser(
                    webView: WebView,
                    callback: ValueCallback<Array<Uri>>,
                    params: FileChooserParams
                ): Boolean {
                    fileChooser?.onReceiveValue(null)
                    fileChooser = callback
                    return try {
                        startActivityForResult(params.createIntent(), fileRequestCode)
                        true
                    } catch (_: Exception) {
                        fileChooser = null
                        Toast.makeText(this@MainActivity, "باز کردن فایل‌ها ممکن نشد", Toast.LENGTH_SHORT).show()
                        false
                    }
                }

                override fun onPermissionRequest(request: PermissionRequest) {
                    runOnUiThread {
                        val asksAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                        if (!asksAudio) {
                            request.deny()
                        } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                            request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                        } else {
                            pendingWebPermission = request
                            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), audioRequestCode)
                        }
                    }
                }
            }
            loadUrl(homeUrl)
        }
    }


    private fun showLoadError() {
        if (!::loadingOverlay.isInitialized || pageLoaded || isFinishing) return
        loadingOverlay.removeAllViews()
        loadingOverlay.visibility = View.VISIBLE
        val panel = android.widget.LinearLayout(this).apply { orientation = android.widget.LinearLayout.VERTICAL; gravity = android.view.Gravity.CENTER; setPadding(dp(24), dp(24), dp(24), dp(24)) }
        val message = TextView(this).apply { text = "فروشگاه باز نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید."; textSize = 16f; setTextColor(Color.rgb(35, 55, 90)); gravity = android.view.Gravity.CENTER }
        val retry = Button(this).apply { text = "تلاش دوباره"; setOnClickListener { pageLoaded = false; loadingOverlay.visibility = View.VISIBLE; this@MainActivity.progress.visibility = View.VISIBLE; webView.loadUrl(homeUrl); loadHandler.postDelayed({ if (!pageLoaded && !isFinishing) showLoadError() }, 12000) } }
        panel.addView(message, android.widget.LinearLayout.LayoutParams(-1, dp(72)))
        panel.addView(retry, android.widget.LinearLayout.LayoutParams(-2, dp(52)))
        loadingOverlay.addView(panel, FrameLayout.LayoutParams(-1, -1))
    }

    private fun openExternalIfNeeded(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return false
        if (scheme == "whatsapp") {
            webView.loadUrl(homeUrl + "messages")
            return true
        }
        if (scheme == "http" || scheme == "https") {
            val host = uri.host?.lowercase().orEmpty()
            if (host == "wa.me" || host == "api.whatsapp.com" || host == "web.whatsapp.com") {
                webView.loadUrl(homeUrl + "messages")
                return true
            }
            if (host == "azimi-store-5mu8.vercel.app" || host.endsWith(".azimi-store-5mu8.vercel.app")) return false
        }
        return try {
            val intent = when (scheme) {
                "tel" -> Intent(Intent.ACTION_DIAL, uri)
                "mailto" -> Intent(Intent.ACTION_SENDTO, uri)
                "whatsapp" -> Intent(Intent.ACTION_VIEW, uri)
                "http", "https" -> Intent(Intent.ACTION_VIEW, uri)
                else -> return false
            }
            startActivity(intent)
            true
        } catch (_: Exception) {
            Toast.makeText(this, "برنامهٔ مناسب برای باز کردن این پیوند پیدا نشد", Toast.LENGTH_SHORT).show()
            true
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileRequestCode) {
            val result = if (resultCode == RESULT_OK) WebChromeClient.FileChooserParams.parseResult(resultCode, data) else null
            fileChooser?.onReceiveValue(result)
            fileChooser = null
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == audioRequestCode) {
            val request = pendingWebPermission
            pendingWebPermission = null
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED && request != null) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                request?.deny()
                Toast.makeText(this, "برای ضبط پیام صوتی اجازهٔ میکروفون لازم است", Toast.LENGTH_SHORT).show()
            }
        }
    }

    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        if (::webView.isInitialized) {
            webView.apply {
                stopLoading()
                webChromeClient = null
                destroy()
            }
        }
        fileChooser?.onReceiveValue(null)
        fileChooser = null
        super.onDestroy()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
