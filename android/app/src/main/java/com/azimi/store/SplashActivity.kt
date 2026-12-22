package com.azimi.store

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

class SplashActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        enterFullscreen()

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
        }

        // Fill the whole screen with the banner so no white space remains.
        // A second fitted copy keeps the complete banner and its text visible.
        val backgroundImage = ImageView(this).apply {
            setImageResource(R.drawable.azimi_banner)
            scaleType = ImageView.ScaleType.CENTER_CROP
            contentDescription = null
            alpha = 0.96f
        }
        root.addView(backgroundImage, FrameLayout.LayoutParams(-1, -1))

        val foregroundImage = ImageView(this).apply {
            setImageResource(R.drawable.azimi_banner)
            scaleType = ImageView.ScaleType.FIT_CENTER
            adjustViewBounds = true
            contentDescription = "فروشگاه عظیمی"
        }
        root.addView(
            foregroundImage,
            FrameLayout.LayoutParams(-1, -1, Gravity.CENTER)
        )

        val loadingPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(20, 12, 20, 18)
            setBackgroundColor(0xB8000000.toInt())
        }
        val title = TextView(this).apply {
            text = "فروشگاه عظیمی"
            textSize = 23f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 5)
        }
        loadingPanel.addView(title)
        val message = TextView(this).apply {
            text = "در حال باز کردن برنامه و آماده‌سازی فروشگاه..."
            textSize = 13f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(0, 0, 0, 12)
        }
        loadingPanel.addView(message)
        loadingPanel.addView(ProgressBar(this))
        val panelParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM
        )
        root.addView(loadingPanel, panelParams)

        setContentView(root)

        Handler(Looper.getMainLooper()).postDelayed({
            startActivity(Intent(this, MainActivity::class.java))
            finish()
        }, 1000)
    }

    @Suppress("DEPRECATION")
    private fun enterFullscreen() {
        window.decorView.systemUiVisibility = (
            android.view.View.SYSTEM_UI_FLAG_FULLSCREEN or
                android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            )
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
    }
}
