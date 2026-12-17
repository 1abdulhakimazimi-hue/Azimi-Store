package com.azimi.store

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

class SplashActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(130, 12, 75)
        window.navigationBarColor = Color.rgb(130, 12, 75)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(24, 28, 24, 28)
            setBackgroundColor(Color.rgb(255, 246, 251))
        }
        val banner = ImageView(this).apply {
            setImageResource(R.drawable.azimi_banner)
            scaleType = ImageView.ScaleType.FIT_CENTER
            adjustViewBounds = true
            contentDescription = "فروشگاه عظیمی"
        }
        root.addView(banner, LinearLayout.LayoutParams(-1, 0, 1f))
        val title = TextView(this).apply {
            text = "فروشگاه عظیمی"
            textSize = 25f
            setTextColor(Color.rgb(130, 12, 75))
            gravity = Gravity.CENTER
            setPadding(0, 16, 0, 8)
        }
        root.addView(title)
        val message = TextView(this).apply {
            text = "در حال باز کردن برنامه و آماده‌سازی فروشگاه..."
            textSize = 14f
            setTextColor(Color.DKGRAY)
            gravity = Gravity.CENTER
            setPadding(0, 4, 0, 14)
        }
        root.addView(message)
        root.addView(ProgressBar(this))
        setContentView(root)
        Handler(Looper.getMainLooper()).postDelayed({
            startActivity(Intent(this, MainActivity::class.java))
            finish()
        }, 5000)
    }
}
