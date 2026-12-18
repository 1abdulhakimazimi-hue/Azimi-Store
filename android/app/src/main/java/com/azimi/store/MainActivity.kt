package com.azimi.store

import android.app.Activity
import android.Manifest
import android.content.pm.PackageManager
import android.media.MediaRecorder
import android.os.Bundle
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.BitmapFactory
import android.media.MediaPlayer
import android.graphics.drawable.GradientDrawable
import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.provider.MediaStore
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import android.text.InputType
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.io.OutputStreamWriter
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val base = "https://azimi-store-5mu8.vercel.app"
    private val navy = Color.rgb(34, 34, 34)
    private val navy2 = Color.rgb(230, 91, 0)
    private val gold = Color.rgb(255, 154, 69)
    private val pale = Color.rgb(245, 245, 245)
    private val ink = Color.rgb(45, 45, 45)
    private val worker = Executors.newSingleThreadExecutor()
    private val prefs by lazy { getSharedPreferences("azimi_store", MODE_PRIVATE) }
    private val cart = linkedMapOf<Int, CartLine>()
    private var couponCode = ""
    private var usePoints = false
    private var products = JSONArray()
    private var categories = JSONArray()
    private var screen = "shop"
    private var authError = ""
    private var searchText = ""
    private var selectedCategory = 0
    private var productPage = 0
    private var customer: JSONObject? = null
    private var accountOrders = JSONArray()
    private var leaderboard = JSONArray()
    private var storeSettings = JSONObject()
    private var businessInfo: JSONObject? = null
    private var businessOrders = JSONArray()
    private var businessTab = "overview"
    private var chatMode = "customer"
    private var chatMetaLoaded = false
    private var chatBusinessAvailable = false
    private var chatThreadOpen = false
    private var chatSellerId = 0
    private var chatTargetCustomerId = 0
    private var chatSellerName = "پشتیبانی فروشگاه"
    private var chatSellers = JSONArray()
    private var chatInbox = JSONArray()
    private var chatRows = JSONArray()
    private var language = "fa"
    private var pendingMediaData: String? = null
    private var pendingMediaType: String? = null
    private var voiceRecorder: MediaRecorder? = null
    private var voiceFile: File? = null
    private var isRecordingVoice = false
    private var isSendingMessage = false
    private var chatLoading = false
    private var chatLoadError = ""
    private var chatDraft = ""
    private lateinit var headerLogo: ImageView
    private lateinit var root: LinearLayout
    private lateinit var content: LinearLayout
    private lateinit var status: TextView
    private lateinit var searchBarView: LinearLayout
    private lateinit var scrollContainer: ScrollView
    data class CartLine(val id: Int, val name: String, val price: Int, var qty: Int, val image: String?)

    override fun onBackPressed() {
        if (isRecordingVoice) {
            android.app.AlertDialog.Builder(this).setMessage("ضبط پیام صوتی متوقف شود؟")
                .setPositiveButton("توقف") { _, _ -> stopVoiceRecording(); screen = "shop"; render() }
                .setNegativeButton("لغو", null).show()
            return
        }
        if (screen != "shop") { screen = "shop"; render(); return }
        android.app.AlertDialog.Builder(this).setTitle("بستن فروشگاه عظیمی")
            .setMessage("آیا می‌خواهید از برنامه خارج شوید؟")
            .setPositiveButton("بستن برنامه") { _, _ -> finish() }
            .setNegativeButton("لغو", null).show()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = navy
        window.navigationBarColor = navy
        language = prefs.getString("language", "fa") ?: "fa"
        showStartupAnnouncement()
    }

    private fun showStartupAnnouncement() {
        val poster = ImageView(this).apply {
            setImageResource(R.drawable.azimi_store_splash)
            scaleType = ImageView.ScaleType.FIT_CENTER
            setBackgroundColor(Color.rgb(130, 12, 75))
            contentDescription = "پوستر آغازین فروشگاه عظیمی"
        }
        val splash = android.widget.FrameLayout(this).apply {
            setBackgroundColor(Color.rgb(130, 12, 75))
            addView(poster, android.widget.FrameLayout.LayoutParams(-1, -1))
        }
        setContentView(splash)
        android.os.Handler(mainLooper).postDelayed({
            if (!isFinishing && !isDestroyed) {
                buildShell()
                loadStore()
            }
        }, 5000L)
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun shape(color: Int, radius: Int, stroke: Int = Color.TRANSPARENT, strokeWidth: Int = 0): GradientDrawable =
        GradientDrawable().apply { setColor(color); cornerRadius = dp(radius).toFloat(); if (strokeWidth > 0) setStroke(dp(strokeWidth), stroke) }

    private fun label(value: String, size: Float = 14f, color: Int = ink, bold: Boolean = false): TextView =
        TextView(this).apply {
            text = translate(value); textSize = size; setTextColor(color)
            if (bold) setTypeface(typeface, Typeface.BOLD)
            gravity = Gravity.CENTER_VERTICAL
            textDirection = View.TEXT_DIRECTION_RTL
        }

    private fun actionButton(value: String, action: () -> Unit): TextView =
        TextView(this).apply {
            text = translate(value); textSize = 14f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            minHeight = dp(48)
            setPadding(dp(18), dp(12), dp(18), dp(12))
            background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(230, 91, 0), Color.rgb(190, 65, 0))).apply {
                cornerRadius = dp(16).toFloat()
                setStroke(dp(2), gold)
            }
            elevation = dp(3).toFloat()
            isClickable = true
            setOnClickListener { action() }
        }

    private fun addGap(parent: LinearLayout, h: Int) {
        parent.addView(View(this), LinearLayout.LayoutParams(1, dp(h)))
    }

    private fun buildShell() {
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(pale)
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(10), dp(14), dp(10)); background = shape(Color.WHITE, 0)
        }
        headerLogo = ImageView(this).apply {
            setImageResource(R.drawable.azimi_banner); scaleType = ImageView.ScaleType.CENTER_CROP
            background = shape(Color.WHITE, 15, gold, 2); clipToOutline = true
        }
        header.addView(headerLogo, LinearLayout.LayoutParams(dp(58), dp(58)))
        val brand = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL; setPadding(dp(10), 0, dp(10), 0)
        }
        brand.addView(label("فروشگاه", 19f, ink, true))
        brand.addView(label("عظیمی", 21f, navy2, true))
        header.addView(brand, LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(label("🔔", 23f, navy2).apply {
            gravity = Gravity.CENTER; setPadding(dp(9),0,dp(9),0)
            setOnClickListener { screen = "notifications"; render() }
        })
        header.addView(label("⚙️", 22f, navy2, true).apply {
            gravity = Gravity.CENTER; setPadding(dp(9),0,dp(9),0)
            setOnClickListener { screen = "settings"; render() }
        })
        root.addView(header)

        searchBarView = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(10), dp(12), dp(10)); background = shape(Color.WHITE, 0)
        }
        val search = EditText(this).apply {
            hint = "جست‌وجوی محصول..."
            textSize = 14f; setSingleLine(true); setTextColor(ink); setHintTextColor(Color.GRAY)
            setPadding(dp(16), 0, dp(16), 0); background = shape(pale, 28, navy2, 1)
            setText(searchText)
            addTextChangedListener(object : android.text.TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { searchText = s?.toString() ?: ""; productPage = 0; render() }
                override fun afterTextChanged(s: android.text.Editable?) {}
            })
        }
        searchBarView.addView(search, LinearLayout.LayoutParams(0, dp(48), 1f))
        val go = TextView(this).apply {
            text = "🔍"; textSize = 22f; gravity = Gravity.CENTER
            background = shape(gold, 28); setOnClickListener { searchText = search.text.toString(); productPage = 0; render() }
        }
        searchBarView.addView(go, LinearLayout.LayoutParams(dp(54), dp(48)).apply { marginStart = dp(6) })
        root.addView(searchBarView)

        status = label("در حال دریافت محصولات...", 11f, Color.LTGRAY)
        status.setPadding(dp(14), dp(4), dp(14), dp(4))
        status.setBackgroundColor(navy)
        root.addView(status)

        scrollContainer = ScrollView(this).apply { setFillViewport(true); clipToPadding = false }
        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(14), dp(14), dp(20))
        }
        scrollContainer.addView(content)
        root.addView(scrollContainer, LinearLayout.LayoutParams(-1, 0, 1f))

        val nav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
            background = shape(Color.WHITE, 0)
            setPadding(dp(3), dp(5), dp(3), dp(5))
        }
        listOf(Triple("💬","پیام","messages"), Triple("🏪","تجاری","business"), Triple("👤","حساب","account"), Triple("🛒","سبد","cart"), Triple("📦","پیگیری","track"), Triple("❤️","علاقه","favorites"), Triple("🛍","فروشگاه","shop"), Triple("⚙️","تنظیمات","settings")).forEach { item ->
            val cell = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
                setPadding(dp(2), dp(4), dp(2), dp(4))
                setOnClickListener { if (item.third == "business") loadBusinessAccount() else { screen = item.third; render() } }
            }
            cell.addView(label(item.first, 19f, if (screen == item.third) navy2 else Color.GRAY).apply { gravity = Gravity.CENTER })
            cell.addView(label(item.second, 9f, if (screen == item.third) navy2 else Color.DKGRAY).apply { gravity = Gravity.CENTER })
            nav.addView(cell, LinearLayout.LayoutParams(dp(66), dp(54)))
        }
        val navScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; background = nav.background; addView(nav) }
        root.addView(navScroll, LinearLayout.LayoutParams(-1, dp(64)))
        setContentView(root)
    }

    private fun api(path: String, method: String = "GET", data: JSONObject? = null): String {
        val conn = URL(base + "/api/" + path).openConnection() as HttpURLConnection
        conn.requestMethod = method; conn.connectTimeout = 15000; conn.readTimeout = 20000
        conn.setRequestProperty("Accept", "application/json")
        prefs.getString("cookie", null)?.takeIf { it.isNotBlank() }?.let { conn.setRequestProperty("Cookie", it) }
        if (data != null) {
            conn.doOutput = true; conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(data.toString()) }
        }
        conn.getHeaderField("Set-Cookie")?.takeIf { it.isNotBlank() }?.let { prefs.edit().putString("cookie", it.substringBefore(";")).apply() }
        val code = conn.responseCode
        val stream = if (code in 200..399) conn.inputStream else conn.errorStream
        val result = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
        conn.disconnect()
        if (code !in 200..299) throw Exception(try { JSONObject(result).optString("error", "خطای ارتباط با فروشگاه") } catch (_: Exception) { "خطای ارتباط ($code)" })
        return result
    }

    private fun loadStore() {
        status.text = "در حال دریافت محصولات..."
        worker.execute {
            try {
                val p = JSONArray(api("products"))
                val c = JSONArray(api("categories"))
                storeSettings = JSONObject(api("settings"))
                prefs.edit().putString("cached_products", p.toString())
                    .putString("cached_categories", c.toString()).apply()
                runOnUiThread {
                    products = p; categories = c
                    status.text = "محصولات فروشگاه به‌روز است"
                    render()
                    loadCustomer(false)
                }
                checkForUpdates(false)
            } catch (e: Exception) {
                val cachedProducts = prefs.getString("cached_products", null)
                val cachedCategories = prefs.getString("cached_categories", null)
                if (!cachedProducts.isNullOrBlank()) {
                    try {
                        val p = JSONArray(cachedProducts)
                        val c = JSONArray(cachedCategories ?: "[]")
                        runOnUiThread {
                            products = p; categories = c
                            status.text = "حالت آفلاین: محصولات ذخیره‌شده نمایش داده می‌شود"
                            render()
                        }
                    } catch (_: Exception) {
                        runOnUiThread { status.text = "اتصال برقرار نشد"; renderError(e.message ?: "") }
                    }
                } else {
                    runOnUiThread { status.text = "اتصال برقرار نشد"; renderError(e.message ?: "") }
                }
            }
        }
    }

    private fun checkForUpdates(manual: Boolean) {
        worker.execute {
            try {
                val conn = URL("$base/api/app-version").openConnection() as HttpURLConnection
                conn.connectTimeout = 8000
                conn.readTimeout = 8000
                val remote = conn.inputStream.bufferedReader(Charsets.UTF_8).use { JSONObject(it.readText()) }
                conn.disconnect()
                val latest = remote.optInt("versionCode", 0)
                val current = packageManager.getPackageInfo(packageName, 0).longVersionCode.toInt()
                if (latest > current) {
                    val lastShown = prefs.getInt("last_update_notice", 0)
                    if (manual || lastShown < latest) {
                        prefs.edit().putInt("last_update_notice", latest).apply()
                        runOnUiThread {
                            android.app.AlertDialog.Builder(this)
                                .setTitle("نسخهٔ جدید فروشگاه عظیمی")
                                .setMessage("نسخه ${remote.optString("versionName")} آماده است. برای دانلود مستقیم فایل برنامه روی دکمه زیر بزنید.\n\n${remote.optString("notes")}")
                                .setNegativeButton("بعداً", null)
                                .setPositiveButton("دانلود نسخه جدید") { _, _ ->
                                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(remote.optString("downloadUrl", "https://t.me/azimi800"))))
                                }.show()
                        }
                    }
                } else if (manual) {
                    runOnUiThread { Toast.makeText(this, "برنامه به‌روز است", Toast.LENGTH_SHORT).show() }
                }
            } catch (_: Exception) {
                if (manual) runOnUiThread { Toast.makeText(this, "بررسی نسخه انجام نشد؛ اینترنت را بررسی کن", Toast.LENGTH_SHORT).show() }
            }
        }
    }

    private fun showFullScreenImage(source: android.graphics.drawable.Drawable?) {
        if (source == null) return
        val image = ImageView(this).apply {
            setImageDrawable(source.constantState?.newDrawable()?.mutate() ?: source)
            scaleType = ImageView.ScaleType.FIT_CENTER
            setBackgroundColor(Color.BLACK)
        }
        val dialog = android.app.Dialog(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen)
        dialog.setContentView(image, ViewGroup.LayoutParams(-1, -1))
        image.setOnClickListener { dialog.dismiss() }
        dialog.show()
        dialog.window?.setBackgroundDrawableResource(android.R.color.black)
    }

    private fun clear() = content.removeAllViews()
    private fun sectionTitle(s: String) {
        content.addView(label(s, 19f, navy, true).apply { setPadding(dp(2), dp(12), dp(2), dp(9)) })
    }
    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
        setPadding(dp(13), dp(12), dp(13), dp(12))
        background = shape(Color.WHITE, 20, Color.rgb(235, 220, 210), 1)
        elevation = dp(3).toFloat()
    }
    private fun renderError(message: String) {
        clear(); sectionTitle("فروشگاه عظیمی")
        content.addView(label("برای دریافت محصولات، اینترنت را بررسی کن. $message"))
        addGap(content, 12); content.addView(actionButton("تلاش دوباره") { loadStore() })
    }

    private fun render() {
        val compactHeaderScreens = screen in setOf("messages", "login", "register")
        searchBarView.visibility = if (compactHeaderScreens) View.GONE else View.VISIBLE
        status.visibility = if (compactHeaderScreens) View.GONE else View.VISIBLE
        clear()
        when (screen) {
            "shop" -> renderShop()
            "login" -> renderAuth("login")
            "register" -> renderAuth("register")
            "cart" -> renderCart()
            "track" -> renderTrack()
            "account" -> renderAccount()
            "settings" -> renderSettings()
            "about" -> renderAbout()
            "ranking" -> renderRanking()
            "notifications" -> renderNotifications()
            "messages" -> renderMessages()
            "business" -> renderBusinessDashboard()
            "favorites" -> renderShop()
        }
        if (screen == "messages" && chatThreadOpen) scrollContainer.post { scrollContainer.fullScroll(View.FOCUS_DOWN) }
    }

    private fun filteredProducts(): List<JSONObject> {
        val favorites = favoriteIds()
        val query = searchText.trim().lowercase()
        return (0 until products.length()).mapNotNull { products.optJSONObject(it) }
            .filter { p ->
                val matchesCategory = selectedCategory == 0 || p.optInt("categoryId", -1) == selectedCategory
                val matchesSearch = query.isBlank() || p.optString("name").lowercase().contains(query) || p.optString("description").lowercase().contains(query)
                val matchesFavorites = screen != "favorites" || favorites.contains(p.optInt("id").toString())
                p.optBoolean("active", true) && matchesCategory && matchesSearch && matchesFavorites
            }
    }

    private fun renderShop() {
        val filteredProducts = filteredProducts()
        val hero = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setPadding(dp(18), dp(20), dp(18), dp(20))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.rgb(255, 138, 40), Color.rgb(230, 91, 0), Color.rgb(169, 50, 0))).apply {
                cornerRadius = dp(28).toFloat(); setStroke(dp(3), gold)
            }
        }
        val heroBanner = ImageView(this).apply {
            setImageResource(R.drawable.azimi_banner)
            scaleType = ImageView.ScaleType.FIT_CENTER
            background = shape(Color.WHITE, 18, gold, 2)
            clipToOutline = true
            contentDescription = "تصویر اصلی فروشگاه عظیمی"
        }
        heroBanner.setOnClickListener { showFullScreenImage(heroBanner.drawable) }
        hero.addView(heroBanner, LinearLayout.LayoutParams(-1, dp(310)))
        hero.addView(label("فروشگاه", 28f, Color.WHITE, true).apply { gravity = Gravity.CENTER })
        hero.addView(label("عظیمی", 32f, gold, true).apply { gravity = Gravity.CENTER })
        hero.addView(label("برای تمام خانواده‌ها", 14f, Color.LTGRAY).apply { gravity = Gravity.CENTER })
        addGap(hero, 12)
        hero.addView(actionButton("📦  ارسال به سراسر افغانستان") { Toast.makeText(this, "ارسال به سراسر افغانستان", Toast.LENGTH_SHORT).show() })
        content.addView(hero, LinearLayout.LayoutParams(-1, -2))
        addGap(content, 10)
        val address = card()
        address.addView(label("📍 مزارشریف، نوآباد، کوچه یکه‌باغ، فروشگاه عظیمی", 12f, navy, true))
        address.addView(label("خرید آسان، سفارش سریع و ارسال در افغانستان", 12f, Color.GRAY))
        content.addView(address)
        addGap(content, 8)
        sectionTitle("دسته‌بندی محصولات")
        val cats = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        cats.addView(actionButton("همه") { selectedCategory = 0; render() })
        for (i in 0 until categories.length()) {
            val c = categories.optJSONObject(i) ?: continue
            val id = c.optInt("id")
            val chip = actionButton(c.optString("name")) { selectedCategory = id; productPage = 0; render() }
            cats.addView(chip, LinearLayout.LayoutParams(-2, -2).apply { marginStart = dp(6) })
        }
        val catScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(cats) }
        content.addView(catScroll)
        sectionTitle("محصولات فروشگاه")
        val shown = filteredProducts.size
        val pageItems = filteredProducts
        val productRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.TOP
        }
        val productScroller = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
            addView(productRow)
        }
        content.addView(productScroller, LinearLayout.LayoutParams(-1, -2))
        for (p in pageItems) {
            val name = p.optString("name")
            val price = p.optInt("price")
            val sale = p.optInt("salePrice", 0)
            val finalPrice = if (sale > 0 && sale < price) sale else price
            val box = card()
            val photo = ImageView(this).apply {
                scaleType = ImageView.ScaleType.FIT_CENTER
                adjustViewBounds = true
                setPadding(dp(4), dp(4), dp(4), dp(4))
                background = shape(Color.WHITE, 14); clipToOutline = true
                setImageResource(android.R.drawable.ic_menu_gallery)
                contentDescription = "تصویر $name"
            }
            photo.setOnClickListener { showFullScreenImage(photo.drawable) }
            box.addView(photo, LinearLayout.LayoutParams(-1, dp(155)))
            val imagePath = p.optJSONArray("images")?.optString(0)
            if (!imagePath.isNullOrBlank() && imagePath != "null") loadProductImage(imagePath, photo)
            addGap(box, 8)
            val titleView = label(name, 14f, navy, true).apply {
                maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.END; minHeight = dp(38)
                setOnClickListener { showProductDetails(p) }
            }
            box.addView(titleView)
            box.addView(label("⭐ ${"%.1f".format(p.optDouble("ratingAvg", 0.0))}  ·  ${p.optInt("ratingCount")} دیدگاه", 11f, Color.rgb(190, 110, 0)))
            val fav = TextView(this).apply {
                text = if (favoriteIds().contains(p.optInt("id").toString())) "❤️ حذف از علاقه‌مندی‌ها" else "♡ افزودن به علاقه‌مندی‌ها"
                textSize = 11f; setTextColor(Color.rgb(230, 91, 0)); gravity = Gravity.CENTER
                maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END
                setPadding(dp(4), dp(4), dp(4), dp(4))
                setOnClickListener { val set = favoriteIds(); val key = p.optInt("id").toString(); if (!set.add(key)) set.remove(key); prefs.edit().putStringSet("favorites", set).apply(); render() }
            }
            box.addView(fav)
            val desc = p.optString("description")
            if (desc.isNotBlank()) box.addView(label(desc, 10f, Color.GRAY).apply { maxLines = 2; ellipsize = android.text.TextUtils.TruncateAt.END; minHeight = dp(28) })
            if (finalPrice < price) {
                val discount = if (price > 0) ((price - finalPrice) * 100 / price) else 0
                box.addView(label("$discount٪ تخفیف ویژه", 14f, Color.RED, true))
                val oldPrice = label("قیمت قبلی: $price افغانی", 12f, Color.GRAY)
                oldPrice.paintFlags = oldPrice.paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
                box.addView(oldPrice)
            }
            box.addView(label("قیمت: $finalPrice", 17f, Color.rgb(25, 112, 70), true))
            box.addView(label("موجودی: ${p.optInt("stock")}", 12f, Color.GRAY))
            addGap(box, 8)
            val outOfStock = p.optInt("stock") <= 0
            val add = TextView(this).apply {
                text = if (outOfStock) "ناموجود" else "افزودن به سبد خرید  🛒"; gravity = Gravity.CENTER
                setTextColor(if (outOfStock) Color.GRAY else Color.WHITE); textSize = 14f; setTypeface(typeface, Typeface.BOLD)
                isEnabled = !outOfStock
                alpha = if (outOfStock) 0.55f else 1f
                setPadding(dp(8), dp(8), dp(8), dp(8))
                background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(230, 91, 0), Color.rgb(190, 65, 0))).apply { cornerRadius = dp(14).toFloat(); setStroke(dp(2), gold) }
                elevation = dp(3).toFloat()
                setOnClickListener {
                    val id = p.optInt("id")
                    val line = cart[id]
                    if (line == null) cart[id] = CartLine(id, name, finalPrice, 1, imagePath) else line.qty++
                    Toast.makeText(this@MainActivity, "به سبد خرید اضافه شد", Toast.LENGTH_SHORT).show()
                }
            }
            box.addView(add)
            productRow.addView(box, LinearLayout.LayoutParams(dp(164), -2).apply {
                marginStart = dp(7)
                marginEnd = dp(7)
                bottomMargin = dp(12)
            })
        }
        if (shown == 0) content.addView(label(if (screen == "favorites") "هنوز محصولی را قلب نکرده‌ای." else if (products.length() == 0) "محصولی برای نمایش موجود نیست." else "محصولی پیدا نشد."))

    }

    private fun showProductDetails(product: JSONObject) {
        val name = product.optString("name")
        val original = product.optInt("price")
        val sale = product.optInt("salePrice")
        val price = if (sale > 0 && sale < original) sale else original
        val details = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(8), dp(20), dp(8)) }
        details.addView(label(product.optString("description", "توضیحی برای این محصول ثبت نشده است."), 14f, ink))
        details.addView(label("قیمت: $price افغانی", 18f, Color.rgb(25,112,70), true))
        if (price < original) details.addView(label("قیمت قبلی: $original افغانی", 12f, Color.GRAY))
        details.addView(label("موجودی: ${product.optInt("stock")}", 13f, Color.GRAY))
        details.addView(label("امتیاز: ${"%.1f".format(product.optDouble("ratingAvg", 0.0))} از ۵ · ${product.optInt("ratingCount")} دیدگاه", 12f, Color.rgb(190,110,0)))
        val builder = android.app.AlertDialog.Builder(this).setTitle(name).setView(details).setNegativeButton("بستن", null)
        if (product.optInt("stock") > 0) builder.setPositiveButton("افزودن به سبد خرید") { _, _ ->
            val id = product.optInt("id")
            val line = cart[id]
            if (line == null) cart[id] = CartLine(id, name, price, 1, product.optJSONArray("images")?.optString(0))
            else line.qty++
            Toast.makeText(this, "به سبد خرید اضافه شد", Toast.LENGTH_SHORT).show()
        }
        builder.show()
    }

    private fun loadProductImage(path: String, target: ImageView) {
        val normalized = path.trim()
        val full = when {
            normalized.startsWith("http://") || normalized.startsWith("https://") -> normalized
            normalized.startsWith("data:image/") -> normalized
            normalized.startsWith("/") -> base + normalized
            else -> "$base/$normalized"
        }
        worker.execute {
            try {
                val folder = File(filesDir, "product-images").apply { mkdirs() }
                val cached = File(folder, "${normalized.hashCode()}.img")
                var bitmap = if (cached.exists()) BitmapFactory.decodeFile(cached.absolutePath) else null
                if (bitmap == null) {
                    val bytes = if (full.startsWith("data:image/")) {
                        android.util.Base64.decode(full.substringAfter(","), android.util.Base64.DEFAULT)
                    } else {
                        val conn = URL(full).openConnection() as HttpURLConnection
                        conn.connectTimeout = 12000; conn.readTimeout = 15000
                        conn.setRequestProperty("Accept", "image/*")
                        try { conn.inputStream.use { it.readBytes() } } finally { conn.disconnect() }
                    }
                    cached.writeBytes(bytes)
                    bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                }
                if (bitmap != null) runOnUiThread { target.setImageBitmap(bitmap) }
            } catch (_: Exception) {
                try {
                    val cached = File(File(filesDir, "product-images"), "${normalized.hashCode()}.img")
                    if (cached.exists()) { val bitmap = BitmapFactory.decodeFile(cached.absolutePath); if (bitmap != null) runOnUiThread { target.setImageBitmap(bitmap) } }
                } catch (_: Exception) { }
            }
        }
    }

    private fun field(hint: String, type: Int = InputType.TYPE_CLASS_TEXT): EditText =
        EditText(this).apply { this.hint = hint; inputType = type; textSize = 14f; setSingleLine(false); textDirection = View.TEXT_DIRECTION_RTL }

    private fun renderCart() {
        sectionTitle("سبد خرید")
        if (cart.isEmpty()) { content.addView(label("سبد خرید شما خالی است.")); addGap(content, 10); content.addView(actionButton("بازگشت به فروشگاه") { screen = "shop"; render() }); return }
        cart.values.toList().forEach { item ->
            val box = card()
            box.addView(label(item.name, 16f, navy, true))
            box.addView(label("قیمت: ${item.price}"))
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER; layoutDirection = View.LAYOUT_DIRECTION_RTL }
            row.addView(actionButton("−") { if (item.qty > 1) item.qty-- else cart.remove(item.id); render() })
            row.addView(label("  تعداد: ${item.qty}  "))
            row.addView(actionButton("+") { item.qty++; render() })
            row.addView(actionButton("حذف") { cart.remove(item.id); render() })
            box.addView(row); content.addView(box); addGap(content, 8)
        }
        val total = cart.values.sumOf { it.price * it.qty }
        sectionTitle("مجموع خرید: $total افغانی")
        val couponField = field("کد تخفیف (اختیاری)")
        couponField.setText(couponCode)
        content.addView(couponField)
        content.addView(actionButton("اعمال کد تخفیف") {
            couponCode = couponField.text.toString().trim().uppercase()
            Toast.makeText(this, if (couponCode.isBlank()) "کد تخفیف پاک شد." else "کد تخفیف هنگام ثبت سفارش بررسی می‌شود.", Toast.LENGTH_SHORT).show()
        })
        val pointsToggle = CheckBox(this).apply {
            text = "استفاده از امتیازهای خرید"
            isChecked = usePoints
            setTextColor(ink)
            setOnCheckedChangeListener { _, checked -> usePoints = checked }
        }
        content.addView(pointsToggle)
        content.addView(actionButton("ثبت سفارش نهایی") { couponCode = couponField.text.toString().trim().uppercase(); checkout() })
    }

    private fun checkout() {
        val name = field("نام کامل")
        val phone = field("شماره تلفن", InputType.TYPE_CLASS_PHONE)
        customer?.let { name.setText(it.optString("name")); phone.setText(it.optString("phone")) }
        val address = field("آدرس کامل")
        val note = field("یادداشت (اختیاری)")
        val form = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        form.addView(name); form.addView(phone); form.addView(address); form.addView(note)
        val dialog = android.app.AlertDialog.Builder(this).setTitle("اطلاعات سفارش").setView(form)
            .setNegativeButton("بازگشت", null).setPositiveButton("ثبت نهایی", null).create()
        dialog.setOnShowListener {
            dialog.getButton(-1).setOnClickListener {
                if (name.text.length < 2 || phone.text.length < 9 || address.text.length < 5) {
                    Toast.makeText(this, "نام، شماره و آدرس را درست وارد کن", Toast.LENGTH_LONG).show(); return@setOnClickListener
                }
                val data = JSONObject().put("name", name.text.toString()).put("phone", phone.text.toString())
                    .put("address", address.text.toString()).put("note", note.text.toString())
                    .put("couponCode", couponCode).put("usePoints", usePoints)
                val items = JSONArray()
                cart.values.forEach { items.put(JSONObject().put("id", it.id).put("qty", it.qty)) }
                data.put("items", items); dialog.dismiss()
                worker.execute {
                    try {
                        val result = JSONObject(api("orders", "POST", data))
                        runOnUiThread {
                            cart.clear(); couponCode = ""; usePoints = false
                            android.app.AlertDialog.Builder(this).setTitle("سفارش دریافت شد")
                                .setMessage("سفارش شما در انتظار تأیید فروشگاه عظیمی است.\nکد پیگیری: ${result.optString("code")}\nمبلغ: ${result.optInt("total")} افغانی")
                                .setPositiveButton("مشاهده حساب") { _, _ ->
                                    if (customer != null) { screen = "account"; loadCustomer(false) }
                                    else { screen = "track"; renderTrackWithCode(result.optString("code")) }
                                }.show()
                        }
                    } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "ثبت سفارش ناموفق بود", Toast.LENGTH_LONG).show() } }
                }
            }
        }
        dialog.show()
    }

    private fun renderTrack() {
        sectionTitle("پیگیری سفارش")
        val code = field("کد سفارش، مانند AZ-XXXXXX")
        content.addView(code); content.addView(actionButton("بررسی وضعیت") { track(code.text.toString()) })
    }
    private fun renderTrackWithCode(value: String) { renderTrack(); (content.getChildAt(1) as? EditText)?.setText(value) }
    private fun track(value: String) {
        worker.execute {
            try {
                val result = JSONObject(api("orders/track?code=${URLEncoder.encode(value, "UTF-8")}"))
                runOnUiThread {
                    android.app.AlertDialog.Builder(this).setTitle("وضعیت سفارش")
                        .setMessage("کد: ${result.optString("code")}\nوضعیت: ${statusFa(result.optString("status"))}\nمبلغ: ${result.optInt("total")}")
                        .setPositiveButton("باشه", null).show()
                }
            } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "سفارش پیدا نشد", Toast.LENGTH_LONG).show() } }
        }
    }
    private fun statusFa(s: String) = when (s) {
        "new" -> "در انتظار تأیید فروشگاه"
        "preparing" -> "سفارش شما ثبت شد توسط فروشگاه عظیمی"
        "shipped" -> "سفارش تأیید و ارسال شده"
        "delivered" -> "سفارش تحویل داده شد"
        "cancelled" -> "سفارش لغو شده"
        else -> s
    }

    private fun renderAuth(mode: String) {
        val registering = mode == "register"
        sectionTitle(if (registering) "ایجاد حساب مشتری" else "ورود مشتریان")
        val panel = card()
        panel.addView(label("فروشگاه عظیمی", 22f, ink, true))
        panel.addView(label(if (registering) "برای ساخت حساب معلومات زیر را تکمیل کنید." else "شماره تلفن و رمز عبور خود را وارد کنید.", 13f, Color.GRAY))
        val name = field("نام کامل")
        val phone = field("شماره تلفن افغانستان، نمونه +93701234567", InputType.TYPE_CLASS_PHONE)
        val birthDate = field("تاریخ تولد به شکل YYYY-MM-DD")
        val password = field("رمز عبور (حداقل ۶ حرف)", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        if (registering) { panel.addView(name); panel.addView(birthDate) }
        panel.addView(phone); panel.addView(password)
        if (authError.isNotBlank()) panel.addView(label(authError, 12f, Color.RED, true))
        panel.addView(actionButton(if (registering) "ساخت حساب کاربری" else "ورود به حساب") {
            authError = ""
            auth(if (registering) "register" else "login", name, phone, password, if (registering) birthDate else null)
        })
        if (!registering) {
            panel.addView(actionButton("رمز عبور را فراموش کرده‌اید؟") {
                val forgotName = field("نام کامل")
                val forgotPhone = field("شماره تلفن", InputType.TYPE_CLASS_PHONE)
                val form = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; addView(forgotName); addView(forgotPhone) }
                android.app.AlertDialog.Builder(this).setTitle("درخواست بازیابی رمز").setView(form)
                    .setNegativeButton("لغو", null).setPositiveButton("ارسال درخواست", null).create().also { dialog ->
                        dialog.setOnShowListener {
                            dialog.getButton(-1).setOnClickListener {
                                if (forgotName.text.length < 2 || forgotPhone.text.length < 9) {
                                    Toast.makeText(this, "نام و شماره تلفن را وارد کنید.", Toast.LENGTH_SHORT).show(); return@setOnClickListener
                                }
                                worker.execute {
                                    try {
                                        api("messages", "POST", JSONObject().put("name", forgotName.text.toString()).put("phone", forgotPhone.text.toString()).put("message", "درخواست بازیابی رمز عبور حساب فروشگاه عظیمی؛ لطفاً پس از بررسی هویت برای تنظیم رمز تازه راهنمایی کنید."))
                                        runOnUiThread { dialog.dismiss(); Toast.makeText(this, "درخواست به مدیر فرستاده شد.", Toast.LENGTH_LONG).show() }
                                    } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "ارسال ناموفق بود", Toast.LENGTH_LONG).show() } }
                                }
                            }
                        }
                        dialog.show()
                    }
            })
            panel.addView(actionButton("حساب ندارید؟ ثبت‌نام کنید") { screen = "register"; authError = ""; render() })
        } else {
            panel.addView(actionButton("قبلاً حساب ساخته‌اید؟ ورود") { screen = "login"; authError = ""; render() })
        }
        content.addView(panel)
        content.addView(actionButton("بازگشت به فروشگاه") { screen = "shop"; render() })
    }

    private fun renderAccount() {
        if (customer == null) {
            sectionTitle(tr("حساب مشتری", "Mijoz hisobi"))
            val panel = card()
            panel.addView(label("برای دیدن سفارش‌ها و معلومات شخصی، وارد حساب شوید.", 14f, ink, true))
            panel.addView(actionButton("ورود به حساب") { screen = "login"; render() })
            addGap(panel, 8)
            panel.addView(actionButton("ساخت حساب جدید") { screen = "register"; render() })
            content.addView(panel)
            return
        }
        val cu = customer!!
        sectionTitle(tr("حساب من", "Mening hisobim"))
        val summary = card()
        val avatar = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            background = shape(Color.rgb(255, 242, 232), 48, gold, 2)
            clipToOutline = true
            val saved = prefs.getString("customer_avatar_uri", null)
            if (!saved.isNullOrBlank()) try { setImageURI(Uri.parse(saved)) } catch (_: Exception) {}
        }
        summary.addView(avatar, LinearLayout.LayoutParams(dp(88), dp(88)).apply { gravity = Gravity.CENTER })
        summary.addView(actionButton("انتخاب عکس پروفایل") {
            val pick = Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); type = "image/*" }
            startActivityForResult(pick, 410)
        })
        summary.addView(label(tr("خوش آمدی، ", "Xush kelibsiz, ") + cu.optString("name"), 20f, navy, true))
        summary.addView(label("شماره: ${cu.optString("phone")}", 13f, Color.DKGRAY))
        summary.addView(label("امتیاز خرید: ${cu.optInt("points")}", 15f, Color.rgb(170, 95, 0), true))
        val spent = (0 until accountOrders.length()).sumOf { i -> val o = accountOrders.optJSONObject(i); if (o?.optString("status") == "cancelled") 0 else o?.optInt("total") ?: 0 }
        summary.addView(label("تعداد سفارش‌ها: ${accountOrders.length()}  |  مجموع خریدها: $spent افغانی", 14f, navy, true))
        content.addView(summary)
        addGap(content, 10)
        sectionTitle(tr("سفارش‌های من", "Buyurtmalarim"))
        if (accountOrders.length() == 0) content.addView(label(tr("هنوز سفارشی ثبت نکرده‌ای.", "Hali buyurtma bermagansiz.")))
        for (i in 0 until accountOrders.length()) {
            val o = accountOrders.optJSONObject(i) ?: continue
            val orderCard = card()
            orderCard.addView(label("کد سفارش: ${o.optString("code")}", 14f, navy, true))
            orderCard.addView(label("مبلغ: ${o.optInt("total")} افغانی", 14f, Color.rgb(25,112,70), true))
            orderCard.addView(label("وضعیت: ${statusFa(o.optString("status"))}", 13f, Color.DKGRAY, true))
            orderCard.addView(label("تاریخ: ${o.optString("createdAt").take(10)}", 11f, Color.GRAY))
            val items = o.optJSONArray("items") ?: JSONArray()
            for (j in 0 until items.length()) {
                val it = items.optJSONObject(j) ?: continue
                orderCard.addView(label("${it.optString("name")} × ${it.optInt("qty")}", 12f, Color.GRAY))
            }
            content.addView(orderCard); addGap(content, 8)
        }
        content.addView(actionButton("🏪 داشبورد حساب تجاری") { showBusinessSettings() })
        content.addView(actionButton("🏆 مشاهده رتبه‌بندی همه مشتریان") { screen = "ranking"; render() })
        content.addView(actionButton("🔔 اعلان‌های فروشگاه") { screen = "notifications"; render() })
        content.addView(actionButton("تازه‌سازی سفارش‌ها") { loadCustomer(true) })
        content.addView(actionButton("خروج از حساب") { logout() })
    }

    private fun renderRanking() {
        sectionTitle("🏆 رتبه‌بندی مشتریان")
        content.addView(label("خرید بیشتر، رتبه بالاتر ⭐", 15f, Color.rgb(170, 95, 0), true))
        if (leaderboard.length() == 0) content.addView(label("هنوز اطلاعات رتبه‌بندی دریافت نشده است."))
        for (i in 0 until leaderboard.length()) {
            val r = leaderboard.optJSONObject(i) ?: continue
            val row = card()
            val medal = when (i) { 0 -> "🥇"; 1 -> "🥈"; 2 -> "🥉"; else -> "${i + 1}." }
            val rankName = r.optString("name")
            val totalSpent = r.optInt("totalSpent")
            val orderCount = r.optInt("orderCount")
            row.addView(label("$medal $rankName", 15f, navy, true))
            row.addView(label("مجموع خرید: $totalSpent افغانی  |  سفارش: $orderCount", 12f, Color.DKGRAY))
            row.isClickable = true
            row.setOnClickListener { showCustomerPublicProfile(r.optInt("id")) }
            row.addView(label("مشاهده پروفایل مشتری  ›", 11f, Color.rgb(190, 20, 120), true))
            content.addView(row); addGap(content, 7)
        }
        content.addView(actionButton("تازه‌سازی رتبه‌بندی") { loadCustomer(true) })
    }

    private fun showCustomerPublicProfile(customerId: Int) {
        if (customerId <= 0) return
        worker.execute {
            try {
                val profile = JSONObject(api("customer-profile/$customerId"))
                runOnUiThread {
                    val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(12), dp(8), dp(12), dp(8)) }
                    box.addView(label("👤 ${profile.optString("name")}", 20f, navy, true))
                    box.addView(label("رتبه مشتری: ${profile.optInt("rank")} ⭐", 16f, Color.rgb(170, 95, 0), true))
                    box.addView(label("امتیاز: ${profile.optInt("points")}", 14f, Color.DKGRAY))
                    box.addView(label("تعداد خریدها: ${profile.optInt("orderCount")}", 14f, Color.DKGRAY))
                    box.addView(label("مجموع خرید: ${profile.optInt("totalSpent")} افغانی", 14f, Color.DKGRAY))
                    android.app.AlertDialog.Builder(this).setTitle("پروفایل مشتری").setView(box).setPositiveButton("بستن", null).show()
                }
            } catch (e: Exception) {
                runOnUiThread { Toast.makeText(this, "پروفایل دریافت نشد", Toast.LENGTH_SHORT).show() }
            }
        }
    }


    private fun renderMessages() {
        val hero = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(18), dp(18), dp(18))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR,
                intArrayOf(Color.rgb(111, 12, 79), Color.rgb(190, 18, 117), Color.rgb(88, 23, 112))).apply {
                cornerRadius = dp(25).toFloat()
                setStroke(dp(1), Color.rgb(238, 170, 211))
            }
        }
        val heroTop = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        val logo = TextView(this).apply {
            text = "💬"; textSize = 27f; gravity = Gravity.CENTER
            background = shape(Color.WHITE, 18)
        }
        heroTop.addView(logo, LinearLayout.LayoutParams(dp(54), dp(54)))
        val heroText = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL; setPadding(dp(11), 0, 0, 0) }
        heroText.addView(label("مرکز پیام‌رسان AZIMI", 18f, Color.WHITE, true))
        heroText.addView(label("گفت‌وگوی مستقیم با فروشگاه و فروشندگان", 11f, Color.rgb(255, 222, 241)))
        heroTop.addView(heroText, LinearLayout.LayoutParams(0, -2, 1f))
        hero.addView(heroTop)
        addGap(hero, 12)
        val secure = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        secure.addView(label("● پیام‌رسان خصوصی", 11f, Color.rgb(198, 255, 220), true))
        secure.addView(label("   •   ارسال متن، عکس و صدا", 11f, Color.WHITE))
        hero.addView(secure)
        content.addView(hero)
        addGap(content, 12)
        if (customer == null) {
            val loginCard = card()
            loginCard.addView(label("برای استفاده از پیام‌رسان وارد حساب خود شوید.", 15f, navy, true))
            loginCard.addView(label("پس از ورود می‌توانید با پشتیبانی یا فروشندگان فعال گفت‌وگو کنید.", 12f, Color.GRAY))
            addGap(loginCard, 8)
            loginCard.addView(actionButton("ورود یا ساخت حساب  ←") { screen = "account"; render() })
            content.addView(loginCard)
            return
        }
        if (!chatMetaLoaded) {
            val loading = card()
            loading.addView(ProgressBar(this).apply { isIndeterminate = true })
            loading.addView(label("در حال آماده‌سازی پیام‌رسان…", 13f, Color.GRAY, true))
            content.addView(loading)
            chatMetaLoaded = true
            worker.execute {
                try {
                    val sellers = JSONArray(api("chat/sellers"))
                    val active = try { JSONObject(api("business/me")).optBoolean("active") } catch (_: Exception) { false }
                    val inbox = if (active) try { JSONArray(api("chat/inbox")) } catch (_: Exception) { JSONArray() } else JSONArray()
                    runOnUiThread {
                        chatSellers = sellers; chatBusinessAvailable = active; chatInbox = inbox
                        if (screen == "messages") { clear(); renderMessages() }
                    }
                } catch (_: Exception) {
                    runOnUiThread {
                        if (screen == "messages") {
                            chatMetaLoaded = false
                            content.addView(actionButton("اتصال ناموفق بود؛ تلاش دوباره") { clear(); renderMessages() })
                        }
                    }
                }
            }
            return
        }
        if (!chatThreadOpen) {
            val modes = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
                setPadding(dp(4), dp(4), dp(4), dp(4)); background = shape(Color.rgb(246, 230, 241), 18)
            }
            modes.addView(actionButton(if (chatMode == "customer") "● گفت‌وگوها" else "گفت‌وگوها") {
                chatMode = "customer"; render()
            }, LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(4) })
            if (chatBusinessAvailable) {
                modes.addView(actionButton(if (chatMode == "seller") "● صندوق فروشنده" else "صندوق فروشنده") {
                    chatMode = "seller"
                    worker.execute {
                        try { chatInbox = JSONArray(api("chat/inbox")) } catch (_: Exception) {}
                        runOnUiThread { if (screen == "messages") render() }
                    }
                }, LinearLayout.LayoutParams(0, dp(46), 1f).apply { marginStart = dp(4) })
            }
            content.addView(modes)
            addGap(content, 12)
            if (chatMode == "customer") {
                val support = card()
                support.background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
                    intArrayOf(Color.rgb(255, 255, 255), Color.rgb(255, 238, 247))).apply {
                    cornerRadius = dp(20).toFloat(); setStroke(dp(1), Color.rgb(235, 180, 212))
                }
                val supportRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
                supportRow.addView(TextView(this).apply {
                    text = "🎧"; textSize = 24f; gravity = Gravity.CENTER; background = shape(Color.rgb(250, 220, 237), 16)
                }, LinearLayout.LayoutParams(dp(50), dp(50)))
                val supportText = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10), 0, 0, 0) }
                supportText.addView(label("پشتیبانی فروشگاه", 15f, navy, true))
                supportText.addView(label("برای پرسش‌ها و پیگیری سفارش", 11f, Color.GRAY))
                supportRow.addView(supportText, LinearLayout.LayoutParams(0, -2, 1f))
                support.addView(supportRow)
                addGap(support, 8)
                support.addView(actionButton("شروع گفت‌وگو با پشتیبانی  ←") {
                    chatSellerId = 0; chatSellerName = "پشتیبانی فروشگاه"; chatThreadOpen = true; loadChatThread()
                })
                content.addView(support)
                sectionTitle("فروشندگان فعال")
                if (chatSellers.length() == 0) {
                    val empty = card()
                    empty.addView(label("فعلاً فروشندهٔ فعال دیگری برای گفت‌وگو موجود نیست.", 13f, Color.GRAY))
                    content.addView(empty)
                }
                for (i in 0 until chatSellers.length()) {
                    val seller = chatSellers.optJSONObject(i) ?: continue
                    val item = card()
                    val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
                    row.addView(TextView(this).apply {
                        text = "🏪"; textSize = 22f; gravity = Gravity.CENTER
                        background = shape(Color.rgb(246, 229, 241), 16)
                    }, LinearLayout.LayoutParams(dp(48), dp(48)))
                    val details = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10), 0, 0, 0) }
                    details.addView(label(seller.optString("name", "فروشگاه"), 14f, navy, true))
                    details.addView(label("● آمادهٔ دریافت پیام", 10f, Color.rgb(22, 135, 80), true))
                    row.addView(details, LinearLayout.LayoutParams(0, -2, 1f))
                    item.addView(row)
                    addGap(item, 8)
                    item.addView(actionButton("ارسال پیام به فروشنده  ←") {
                        chatSellerId = seller.optInt("id")
                        chatSellerName = seller.optString("name", "فروشنده")
                        chatThreadOpen = true
                        loadChatThread()
                    })
                    content.addView(item); addGap(content, 8)
                }
            } else {
                val title = card()
                title.addView(label("صندوق اختصاصی مشتریان", 16f, navy, true))
                title.addView(label("پیام‌های دریافتی مربوط به حساب تجاری خودتان در این بخش نمایش داده می‌شود.", 11f, Color.GRAY))
                content.addView(title)
                sectionTitle("گفت‌وگوهای اخیر")
                if (chatInbox.length() == 0) {
                    val empty = card()
                    empty.addView(label("هنوز پیامی دریافت نشده است.", 13f, Color.GRAY))
                    empty.addView(label("وقتی مشتری به فروشگاه شما پیام بدهد، گفت‌وگو در این بخش ظاهر می‌شود.", 11f, Color.GRAY))
                    content.addView(empty)
                }
                for (i in 0 until chatInbox.length()) {
                    val row = chatInbox.optJSONObject(i) ?: continue
                    val item = card()
                    val top = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
                    top.addView(TextView(this).apply {
                        text = "👤"; textSize = 21f; gravity = Gravity.CENTER
                        background = shape(Color.rgb(246, 229, 241), 16)
                    }, LinearLayout.LayoutParams(dp(46), dp(46)))
                    val who = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(9), 0, 0, 0) }
                    who.addView(label(row.optString("customerName", "مشتری"), 14f, navy, true))
                    who.addView(label(row.optString("phone"), 10f, Color.GRAY))
                    top.addView(who, LinearLayout.LayoutParams(0, -2, 1f))
                    if (row.optInt("unread") > 0) top.addView(label(row.optInt("unread").toString(), 11f, Color.WHITE, true).apply {
                        gravity = Gravity.CENTER; background = shape(Color.rgb(205, 20, 125), 30); setPadding(dp(9), dp(4), dp(9), dp(4))
                    })
                    item.addView(top)
                    addGap(item, 8)
                    item.addView(label(row.optString("message", "پیوست فرستاده شده است"), 12f, Color.DKGRAY))
                    addGap(item, 7)
                    item.addView(actionButton("باز کردن گفت‌وگو  ←") {
                        chatTargetCustomerId = row.optInt("customerId")
                        chatSellerName = row.optString("customerName", "مشتری")
                        chatThreadOpen = true
                        loadChatThread()
                    })
                    content.addView(item); addGap(content, 8)
                }
                content.addView(actionButton("↻ تازه‌سازی صندوق پیام‌ها") {
                    worker.execute {
                        try { chatInbox = JSONArray(api("chat/inbox")) } catch (_: Exception) {}
                        runOnUiThread { if (screen == "messages") render() }
                    }
                })
            }
            return
        }

        val conversation = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(13), dp(12), dp(13), dp(12))
            background = shape(Color.WHITE, 19, Color.rgb(238, 190, 218), 1)
        }
        conversation.addView(TextView(this).apply {
            text = if (chatMode == "seller") "👤" else if (chatSellerId == 0) "🎧" else "🏪"
            textSize = 22f; gravity = Gravity.CENTER; background = shape(Color.rgb(248, 226, 241), 16)
        }, LinearLayout.LayoutParams(dp(48), dp(48)))
        val person = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10), 0, 0, 0) }
        person.addView(label(chatSellerName, 15f, navy, true))
        person.addView(label(if (chatMode == "seller") "گفت‌وگو با مشتری" else "گفت‌وگوی خصوصی", 10f, Color.rgb(25, 135, 80), true))
        conversation.addView(person, LinearLayout.LayoutParams(0, -2, 1f))
        conversation.addView(label("←", 23f, navy, true).apply {
            setPadding(dp(10), dp(4), dp(10), dp(4))
            setOnClickListener { chatThreadOpen = false; render() }
        })
        content.addView(conversation)
        addGap(content, 8)
        content.addView(actionButton("↻ تازه‌سازی پیام‌ها") { loadChatThread() })

        if (chatLoading) {
            val loadingCard = card().apply { gravity = Gravity.CENTER }
            addGap(loadingCard, 6)
            loadingCard.addView(ProgressBar(this).apply { isIndeterminate = true })
            loadingCard.addView(label("در حال دریافت پیام‌ها…", 12f, Color.GRAY, true).apply { gravity = Gravity.CENTER })
            addGap(loadingCard, 6)
            content.addView(loadingCard)
        }
        if (!chatLoading && chatLoadError.isNotBlank()) {
            val errorCard = card()
            errorCard.addView(label("دریافت پیام‌ها انجام نشد", 14f, navy, true))
            errorCard.addView(label(chatLoadError, 11f, Color.GRAY))
            addGap(errorCard, 8)
            errorCard.addView(actionButton("تلاش دوباره") { loadChatThread() })
            content.addView(errorCard)
        }
        if (chatRows.length() == 0 && !chatLoading && chatLoadError.isBlank()) {
            val empty = card()
            empty.gravity = Gravity.CENTER
            empty.addView(label("👋", 30f, navy, true).apply { gravity = Gravity.CENTER })
            empty.addView(label("گفت‌وگو را شروع کنید", 14f, navy, true).apply { gravity = Gravity.CENTER })
            empty.addView(label("پیام شما به‌صورت خصوصی ارسال می‌شود.", 11f, Color.GRAY).apply { gravity = Gravity.CENTER })
            content.addView(empty); addGap(content, 8)
        }
        for (i in 0 until chatRows.length()) {
            val row = chatRows.optJSONObject(i) ?: continue
            val sender = row.optString("senderRole")
            val mine = if (chatMode == "seller") sender == "business" else sender == "customer"
            val bubble = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(dp(13), dp(10), dp(13), dp(9))
                background = GradientDrawable(GradientDrawable.Orientation.TL_BR,
                    if (mine) intArrayOf(Color.rgb(255, 224, 242), Color.rgb(249, 207, 231))
                    else intArrayOf(Color.WHITE, Color.rgb(250, 246, 249))).apply {
                    cornerRadius = dp(18).toFloat()
                    setStroke(dp(1), if (mine) Color.rgb(239, 177, 214) else Color.rgb(231, 220, 229))
                }
                elevation = dp(1).toFloat()
            }
            val text = row.optString("message")
            if (text.isNotBlank() && text != "null") bubble.addView(label(text, 14f, ink))
            val media = row.optString("mediaDataUrl")
            if (media.startsWith("data:image/")) {
                try {
                    val bytes = Base64.decode(media.substringAfter(","), Base64.DEFAULT)
                    val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    if (bitmap != null) bubble.addView(ImageView(this).apply {
                        setImageBitmap(bitmap); adjustViewBounds = true; maxHeight = dp(230)
                        scaleType = ImageView.ScaleType.CENTER_CROP
                        setOnClickListener { showFullScreenImage(drawable) }
                    })
                } catch (_: Exception) {}
            } else if (media.startsWith("data:audio/")) {
                bubble.addView(actionButton("▶  پخش پیام صوتی") { playVoiceMessage(media) })
            }
            val stamp = row.optString("createdAt").replace("T", " ").take(16)
            bubble.addView(label((if (mine) "شما  ·  " else if (sender == "admin") "پشتیبانی  ·  " else "طرف گفت‌وگو  ·  ") + stamp, 9f, Color.GRAY))
            val line = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = if (mine) Gravity.END else Gravity.START
            }
            val bubbleWidth = (resources.displayMetrics.widthPixels / resources.displayMetrics.density).toInt() - 72
            line.addView(bubble, LinearLayout.LayoutParams(dp(bubbleWidth.coerceIn(220, 340)), -2))
            content.addView(line); addGap(content, 7)
        }
        val composer = card()
        composer.background = shape(Color.WHITE, 21, Color.rgb(232, 190, 216), 1)
        composer.addView(label("پیام تازه", 13f, navy, true))
        val message = EditText(this).apply {
            hint = "پیام خود را اینجا بنویسید…"
            setText(chatDraft)
            textSize = 14f; minLines = 2; maxLines = 5; gravity = Gravity.TOP
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE or android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            setTextColor(ink); setHintTextColor(Color.GRAY)
            setPadding(dp(13), dp(12), dp(13), dp(12))
            background = shape(Color.rgb(255, 249, 253), 15, Color.rgb(240, 218, 233), 1)
            addTextChangedListener(object : android.text.TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { chatDraft = s?.toString() ?: "" }
                override fun afterTextChanged(s: android.text.Editable?) {}
            })
        }
        composer.addView(message, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(7) })
        addGap(composer, 8)
        val tools = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        tools.addView(actionButton("📷  عکس") { chooseChatAttachment("image") }, LinearLayout.LayoutParams(0, dp(44), 1f).apply { marginEnd = dp(4) })
        tools.addView(actionButton(if (isRecordingVoice) "⏹ پایان ضبط" else "🎙  پیام صوتی") {
            if (isRecordingVoice) stopVoiceRecording() else startVoiceRecording()
        }, LinearLayout.LayoutParams(0, dp(44), 1f).apply { marginStart = dp(4) })
        composer.addView(tools)
        composer.addView(label(if (pendingMediaData == null) "پیوستی انتخاب نشده" else "✓ پیوست آمادهٔ ارسال است", 10f,
            if (pendingMediaData == null) Color.GRAY else Color.rgb(20, 135, 75), true).apply { setPadding(0, dp(6), 0, dp(4)) })
        if (pendingMediaData != null) {
            composer.addView(actionButton("حذف پیوست") {
                pendingMediaData = null; pendingMediaType = null; render()
            })
        }
        composer.addView(actionButton(if (isSendingMessage) "در حال ارسال پیام…" else "ارسال پیام  ➤") {
            if (isSendingMessage) return@actionButton
            val text = chatDraft.trim()
            if (text.isEmpty() && pendingMediaData == null) {
                Toast.makeText(this, "متن پیام یا یک پیوست انتخاب کنید.", Toast.LENGTH_SHORT).show()
            } else {
                isSendingMessage = true
                val payload = JSONObject().put("message", text)
                    .put("mediaDataUrl", pendingMediaData).put("mediaType", pendingMediaType)
                if (chatMode == "seller") payload.put("customerId", chatTargetCustomerId)
                else payload.put("sellerId", chatSellerId)
                worker.execute {
                    try {
                        api("chat", "POST", payload)
                        pendingMediaData = null; pendingMediaType = null; chatDraft = ""
                        runOnUiThread {
                            isSendingMessage = false
                            Toast.makeText(this, "پیام با موفقیت ارسال شد.", Toast.LENGTH_SHORT).show()
                            loadChatThread()
                        }
                    } catch (e: Exception) {
                        runOnUiThread {
                            isSendingMessage = false
                            Toast.makeText(this, e.message ?: "ارسال پیام ناموفق بود.", Toast.LENGTH_LONG).show()
                            render()
                        }
                    }
                }
            }
        })
        content.addView(composer)
    }

    private fun loadChatThread() {
        chatLoading = true
        chatLoadError = ""
        chatRows = JSONArray()
        if (screen == "messages") render()
        worker.execute {
            try {
                val path = if (chatMode == "seller") "chat/thread?customerId=" + chatTargetCustomerId
                    else if (chatSellerId > 0) "chat?sellerId=" + chatSellerId else "chat"
                val rows = JSONArray(api(path))
                runOnUiThread {
                    chatRows = rows
                    chatLoadError = ""
                    chatLoading = false
                    if (screen == "messages") render()
                }
            } catch (e: Exception) {
                runOnUiThread {
                    chatLoading = false
                    chatLoadError = e.message ?: "گفت‌وگو دریافت نشد."
                    Toast.makeText(this, chatLoadError, Toast.LENGTH_LONG).show()
                    if (screen == "messages") render()
                }
            }
        }
    }

    private fun chooseChatAttachment(type: String) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply { addCategory(Intent.CATEGORY_OPENABLE); this.type = if (type == "audio") "audio/*" else "image/*" }
        startActivityForResult(intent, if (type == "audio") 412 else 411)
    }

    private fun startVoiceRecording() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 413); return
        }
        try {
            val file = File.createTempFile("azimi-voice-", ".m4a", cacheDir)
            val recorder = if (android.os.Build.VERSION.SDK_INT >= 31) MediaRecorder(this) else MediaRecorder()
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            recorder.setAudioEncodingBitRate(64000)
            recorder.setAudioSamplingRate(22050)
            recorder.setOutputFile(file.absolutePath)
            recorder.prepare(); recorder.start()
            voiceRecorder = recorder; voiceFile = file; isRecordingVoice = true
            Toast.makeText(this, "ضبط پیام صوتی شروع شد؛ برای پایان دوباره دکمه را بزن.", Toast.LENGTH_LONG).show()
            render()
        } catch (e: Exception) {
            voiceRecorder?.release(); voiceRecorder = null; isRecordingVoice = false
            Toast.makeText(this, "شروع ضبط ممکن نشد", Toast.LENGTH_LONG).show()
        }
    }

    private fun stopVoiceRecording() {
        try {
            val recorder = voiceRecorder ?: return
            recorder.stop(); recorder.release(); voiceRecorder = null; isRecordingVoice = false
            val file = voiceFile
            if (file != null && file.exists()) {
                val bytes = file.readBytes()
                if (bytes.size > 1800000) Toast.makeText(this, "حجم پیام صوتی زیاد است؛ کوتاه‌تر ضبط کن.", Toast.LENGTH_LONG).show()
                else {
                    pendingMediaType = "audio"
                    pendingMediaData = "data:audio/mp4;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
                    Toast.makeText(this, "پیام صوتی آماده ارسال است.", Toast.LENGTH_SHORT).show()
                }
                file.delete(); voiceFile = null
            }
            render()
        } catch (_: Exception) {
            voiceRecorder?.release(); voiceRecorder = null; isRecordingVoice = false
            voiceFile?.delete(); voiceFile = null
            Toast.makeText(this, "ضبط پیام صوتی کامل نشد.", Toast.LENGTH_SHORT).show(); render()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 413) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) startVoiceRecording()
            else Toast.makeText(this, "برای ضبط پیام صوتی اجازه میکروفون لازم است.", Toast.LENGTH_LONG).show()
        }
    }

    private fun retryPendingMessage() {
        val raw = prefs.getString("pending_chat_message", null) ?: return
        val payload = try { JSONObject(raw) } catch (_: Exception) {
            prefs.edit().remove("pending_chat_message").apply()
            Toast.makeText(this, "پیام ذخیره‌شده قابل بازیابی نیست.", Toast.LENGTH_SHORT).show()
            return
        }
        if (isSendingMessage) return
        isSendingMessage = true
        Toast.makeText(this, "در حال تلاش دوباره…", Toast.LENGTH_SHORT).show()
        worker.execute {
            try {
                api("messages", "POST", payload)
                prefs.edit().remove("pending_chat_message").apply()
                runOnUiThread {
                    isSendingMessage = false
                    Toast.makeText(this, "✓ پیام ارسال شد", Toast.LENGTH_SHORT).show()
                    renderMessages()
                }
            } catch (_: Exception) {
                runOnUiThread {
                    isSendingMessage = false
                    Toast.makeText(this, "هنوز اینترنت وصل نیست؛ پیام ذخیره ماند.", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun loadMyMessages() {
        worker.execute {
            try {
                val rows = JSONArray(api("messages"))
                runOnUiThread {
                    if (screen != "messages") return@runOnUiThread
                    if (rows.length() == 0) content.addView(label("هنوز پیامی ندارید. اولین پیام خود را بفرستید.", 13f, Color.GRAY))
                    for (i in rows.length() - 1 downTo 0) {
                        val item = rows.optJSONObject(i) ?: continue
                        val bubble = LinearLayout(this).apply {
                            orientation = LinearLayout.VERTICAL
                            setPadding(dp(13), dp(9), dp(13), dp(8))
                            background = shape(Color.rgb(220,248,218), 18)
                            elevation = dp(1).toFloat()
                        }
                        bubble.addView(label(item.optString("message"), 14f, ink))
                        bubble.addView(label(item.optString("createdAt").replace("T", " ").take(16), 9f, Color.GRAY))
                        val media = item.optString("mediaDataUrl")
                        if (media.startsWith("data:image/")) {
                            try {
                                val bytes = Base64.decode(media.substringAfter(","), Base64.DEFAULT)
                                val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                                if (bitmap != null) bubble.addView(ImageView(this).apply {
                                    setImageBitmap(bitmap); adjustViewBounds = true; maxHeight = dp(230)
                                    setOnClickListener { showFullScreenImage(drawable) }
                                })
                            } catch (_: Exception) {}
                        } else if (media.startsWith("data:audio/")) {
                            bubble.addView(actionButton("▶ پخش پیام صوتی") { playVoiceMessage(media) })
                        }
                        val state = when (item.optString("status")) {
                            "answered" -> "✓✓ پاسخ داده شد"
                            "read" -> "✓✓ دیده شد"
                            "delivered" -> "✓✓ تحویل شد"
                            else -> "✓ ارسال شد"
                        }
                        bubble.addView(label(state, 10f, if (item.optString("status") in listOf("answered", "read", "delivered")) Color.rgb(20,110,190) else Color.GRAY))
                        val mineRow = LinearLayout(this).apply {
                            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.END
                            layoutDirection = View.LAYOUT_DIRECTION_LTR
                        }
                        mineRow.addView(bubble, LinearLayout.LayoutParams(dp(290), -2))
                        content.addView(mineRow)
                        addGap(content, 7)
                        val replyText = item.optString("reply").trim()
                        if (replyText.isNotEmpty()) {
                            val replyRow = LinearLayout(this).apply {
                                orientation = LinearLayout.HORIZONTAL; gravity = Gravity.START
                            }
                            val reply = LinearLayout(this).apply {
                                orientation = LinearLayout.VERTICAL; setPadding(dp(13), dp(9), dp(13), dp(9))
                                background = shape(Color.WHITE, 18, Color.rgb(225,210,220), 1)
                            }
                            reply.addView(label("فروشگاه عظیمی", 11f, Color.rgb(170,20,110), true))
                            reply.addView(label(replyText, 14f, ink))
                            reply.addView(label(item.optString("createdAt").replace("T", " ").take(16), 9f, Color.GRAY))
                            replyRow.addView(reply, LinearLayout.LayoutParams(dp(290), -2))
                            content.addView(replyRow)
                            addGap(content, 7)
                        }
                    }
                }
            } catch (_: Exception) {
                runOnUiThread { if (screen == "messages") Toast.makeText(this, "پیام‌ها دریافت نشد؛ وارد حساب شوید و اینترنت را بررسی کنید.", Toast.LENGTH_SHORT).show() }
            }
        }
    }

    private fun playVoiceMessage(dataUrl: String) {
        try {
            val bytes = Base64.decode(dataUrl.substringAfter(","), Base64.DEFAULT)
            val audioFile = File.createTempFile("azimi-voice-", ".m4a", cacheDir)
            audioFile.writeBytes(bytes)
            val player = MediaPlayer()
            player.setDataSource(audioFile.absolutePath)
            player.setOnCompletionListener { it.release(); audioFile.delete() }
            player.prepare()
            player.start()
        } catch (_: Exception) {
            Toast.makeText(this, "پخش پیام صوتی ممکن نشد.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun renderNotifications() {
        sectionTitle("🔔 اعلان‌های فروشگاه عظیمی")
        content.addView(actionButton("تازه‌سازی اعلان‌ها") { loadNotifications() })
        val cached = prefs.getString("cached_notifications", "[]") ?: "[]"
        val rows = try { JSONArray(cached) } catch (_: Exception) { JSONArray() }
        renderNotificationRows(rows)
        loadNotifications()
    }

    private fun loadNotifications() {
        worker.execute {
            try {
                val rows = JSONArray(api("notifications"))
                prefs.edit().putString("cached_notifications", rows.toString()).apply()
                runOnUiThread { if (screen == "notifications") { clear(); sectionTitle("🔔 اعلان‌های فروشگاه عظیمی"); renderNotificationRows(rows) } }
            } catch (_: Exception) {
                runOnUiThread { if (screen == "notifications") Toast.makeText(this, "اعلان‌ها دریافت نشد؛ اینترنت را بررسی کن", Toast.LENGTH_SHORT).show() }
            }
        }
    }

    private fun renderNotificationRows(rows: JSONArray) {
        if (rows.length() == 0) content.addView(label("فعلاً اعلانی وجود ندارد."))
        for (i in 0 until rows.length()) {
            val n = rows.optJSONObject(i) ?: continue
            val box = card()
            box.addView(label(n.optString("title", "اعلان فروشگاه"), 16f, navy, true))
            box.addView(label(n.optString("message", n.optString("body", "")), 13f, Color.DKGRAY))
            box.addView(label(n.optString("createdAt").take(16), 11f, Color.GRAY))
            content.addView(box); addGap(content, 8)
        }
        content.addView(actionButton("بازگشت به حساب") { screen = "account"; render() })
    }

    private fun loadCustomer(showMessage: Boolean) {
        worker.execute {
            try {
                val me = JSONObject(api("auth/me")).optJSONObject("customer")
                val orders = if (me != null) JSONArray(api("account/orders")) else JSONArray()
                val ranks = JSONArray(api("ranking"))
                runOnUiThread {
                    customer = me
                    accountOrders = orders
                    leaderboard = ranks
                    if (screen == "account") render()
                    if (showMessage) Toast.makeText(this, "اطلاعات حساب به‌روز شد", Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                if (showMessage) runOnUiThread { Toast.makeText(this, e.message ?: "دریافت حساب ناموفق بود", Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun auth(action: String, name: EditText, phone: EditText, password: EditText, birthDate: EditText? = null) {
        val phoneValue = phone.text.toString().trim()
        val birthValue = birthDate?.text?.toString()?.trim().orEmpty()
        if (phoneValue.length < 9 || password.text.length < 6 ||
            (action == "register" && (name.text.length < 2 || !Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(birthValue)))) {
            Toast.makeText(this, "معلومات را درست تکمیل کن؛ تاریخ تولد به شکل YYYY-MM-DD و رمز حداقل ۶ حرف باشد.", Toast.LENGTH_LONG).show(); return
        }
        val data = JSONObject().put("phone", phoneValue).put("password", password.text.toString())
        if (action == "register") data.put("name", name.text.toString()).put("birthDate", birthValue)
        worker.execute {
            try {
                api("auth/$action", "POST", data)
                val me = JSONObject(api("auth/me")).optJSONObject("customer")
                val orders = if (me != null) JSONArray(api("account/orders")) else JSONArray()
                val ranks = JSONArray(api("ranking"))
                runOnUiThread {
                    customer = me; accountOrders = orders; leaderboard = ranks; render()
                    Toast.makeText(this, if (action == "login") "ورود موفق بود" else "حساب ساخته شد", Toast.LENGTH_LONG).show()
                }
            } catch (e: Exception) {
                val raw = e.message ?: "خطا"
                val friendly = when {
                    raw.contains("PHONE_EXISTS") -> "با این شماره قبلاً حساب ساخته شده است؛ وارد حساب شوید."
                    raw.contains("LOGIN_INVALID") -> "شماره یا رمز عبور درست نیست."
                    raw.contains("REGISTER_REQUIRED") -> "این شماره ثبت‌نام نشده است؛ لطفاً ثبت‌نام کنید."
                    raw.contains("PHONE_INVALID") -> "شماره تلفن افغانستان درست نیست؛ نمونه: +93701234567"
                    raw.contains("BIRTH_DATE_INVALID") -> "تاریخ تولد درست نیست."
                    else -> raw
                }
                runOnUiThread { authError = friendly; render(); Toast.makeText(this, friendly, Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun logout() {
        worker.execute {
            try { api("auth/logout", "POST", JSONObject()) } catch (_: Exception) {}
            prefs.edit().remove("cookie").apply()
            runOnUiThread { customer = null; accountOrders = JSONArray(); chatMetaLoaded = false; chatBusinessAvailable = false; chatRows = JSONArray(); chatSellers = JSONArray(); chatInbox = JSONArray(); chatThreadOpen = false; chatMode = "customer"; chatLoading = false; chatLoadError = ""; chatDraft = ""; pendingMediaData = null; pendingMediaType = null; businessInfo = null; businessOrders = JSONArray(); render() }
        }
    }

    private fun requestBusiness(plan: String) {
        worker.execute {
            try {
                api("business/me", "POST", JSONObject().put("plan", plan))
                runOnUiThread {
                    Toast.makeText(this, "درخواست حساب تجاری ثبت شد؛ وضعیت آن در داشبورد نمایش داده می‌شود.", Toast.LENGTH_LONG).show()
                    loadBusinessAccount()
                }
            } catch (e: Exception) {
                val raw = e.message ?: ""
                val message = when {
                    raw.contains("BUSINESS_TRIAL_ALREADY_USED") -> "دوره رایگان قبلاً استفاده شده است."
                    raw.contains("BUSINESS_ALREADY_ACTIVE") -> "حساب تجاری شما هم‌اکنون فعال است."
                    else -> raw.ifBlank { "ثبت درخواست ناموفق بود" }
                }
                runOnUiThread { Toast.makeText(this, message, Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun loadBusinessAccount() {
        if (customer == null) {
            Toast.makeText(this, "برای ورود به پنل فروشنده ابتدا وارد حساب شوید.", Toast.LENGTH_LONG).show()
            screen = "account"; render(); return
        }
        screen = "business"; businessInfo = null; render()
        worker.execute {
            try {
                val data = JSONObject(api("business/me"))
                val orders = if (data.optBoolean("active")) JSONArray(api("business/orders")) else JSONArray()
                runOnUiThread {
                    businessInfo = data
                    businessOrders = orders
                    if (screen == "business") render()
                }
            } catch (e: Exception) {
                runOnUiThread {
                    if (screen == "business") {
                        clear(); sectionTitle("🏪 پنل حرفه‌ای فروشنده")
                        content.addView(label("اطلاعات پنل دریافت نشد. اینترنت و ورود حساب را بررسی کنید.", 14f, Color.rgb(170,45,45), true))
                        content.addView(actionButton("تلاش دوباره") { loadBusinessAccount() })
                    }
                    Toast.makeText(this, e.message ?: "دریافت پنل فروشنده ناموفق بود", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    private fun renderBusinessDashboard() {
        sectionTitle("🏪 داشبورد حساب تجاری")
        val info = businessInfo
        if (info == null) {
            val loading = card()
            loading.addView(label("در حال دریافت اطلاعات فروشگاه شما…", 15f, navy, true))
            loading.addView(ProgressBar(this).apply { isIndeterminate = true })
            content.addView(loading)
            return
        }
        val active = info.optBoolean("active")
        val products = info.optJSONArray("products") ?: JSONArray()
        val orders = businessOrders
        val pending = (0 until orders.length()).count { orders.optJSONObject(it)?.optString("status") == "new" }
        val total = (0 until orders.length()).sumOf { i ->
            val o = orders.optJSONObject(i)
            if (o?.optString("status") == "cancelled") 0 else o?.optInt("total") ?: 0
        }
        val hero = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(18), dp(18), dp(18), dp(18))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.rgb(255,138,40), Color.rgb(230,91,0), Color.rgb(169,50,0))).apply { cornerRadius = dp(24).toFloat() }
        }
        hero.addView(label("پنل اختصاصی فروشنده", 20f, Color.WHITE, true))
        hero.addView(label(if (active) "● حساب شما فعال است" else "● وضعیت حساب: " + info.optString("businessStatus"), 13f, if (active) Color.rgb(190,255,214) else gold, true))
        if (active) hero.addView(label("اعتبار تا: " + info.optString("businessExpiresAt").take(10), 12f, Color.WHITE))
        hero.addView(label("مدیریت محصولات، سفارش‌ها و عملکرد فروشگاه در یک‌جا", 12f, Color.rgb(255,230,245)))
        content.addView(hero)
        addGap(content, 12)
        if (!active) {
            val statusCard = card()
            val statusText = when (info.optString("businessStatus")) {
                "pending" -> "درخواست حساب شما ثبت شده و در انتظار بررسی مدیر است."
                "rejected" -> "درخواست قبلی تأیید نشده است. می‌توانید دوباره درخواست بدهید."
                else -> "برای شروع فروش آنلاین، یکی از طرح‌های حساب تجاری را انتخاب کنید."
            }
            statusCard.addView(label(statusText, 14f, navy, true))
            statusCard.addView(actionButton("🎁 شروع رایگان · ۷ روز") { requestBusiness("trial") })
            statusCard.addView(actionButton("یک هفته · ۱۵۰ افغانی") { requestBusiness("week") })
            statusCard.addView(actionButton("یک ماه · ۵۰۰ افغانی") { requestBusiness("month") })
            content.addView(statusCard)
            content.addView(actionButton("↻ تازه‌سازی وضعیت") { loadBusinessAccount() })
            return
        }
        val stats = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        val first = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        val second = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        fun statCard(title: String, value: String, emoji: String): LinearLayout {
            val box = card()
            box.addView(label(emoji + "  " + title, 11f, Color.GRAY, true))
            box.addView(label(value, 21f, navy, true))
            return box
        }
        first.addView(statCard("محصولات", products.length().toString(), "📦"), LinearLayout.LayoutParams(0, -2, 1f).apply { marginEnd = dp(5) })
        first.addView(statCard("سفارش‌ها", orders.length().toString(), "🧾"), LinearLayout.LayoutParams(0, -2, 1f).apply { marginStart = dp(5) })
        second.addView(statCard("سفارش جدید", pending.toString(), "🔔"), LinearLayout.LayoutParams(0, -2, 1f).apply { marginEnd = dp(5) })
        second.addView(statCard("مجموع فروش", "$total افغانی", "💰"), LinearLayout.LayoutParams(0, -2, 1f).apply { marginStart = dp(5) })
        stats.addView(first); addGap(stats, 8); stats.addView(second)
        content.addView(stats)
        addGap(content, 12)
        val tabs = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        listOf("overview" to "نمای کلی", "products" to "محصولات", "orders" to "سفارش‌ها").forEach { (key, title) ->
            tabs.addView(actionButton(if (businessTab == key) "● $title" else title) { businessTab = key; render() },
                LinearLayout.LayoutParams(0, -2, 1f).apply { marginEnd = dp(4) })
        }
        content.addView(tabs)
        addGap(content, 8)
        if (businessTab == "overview" || businessTab == "products") {
            val heading = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
            heading.addView(label("محصولات شما", 17f, navy, true), LinearLayout.LayoutParams(0, -2, 1f))
            heading.addView(actionButton("＋ افزودن محصول") { openBusinessProductForm() })
            content.addView(heading)
            if (products.length() == 0) content.addView(label("هنوز محصولی ثبت نکرده‌اید. با دکمه افزودن محصول شروع کنید.", 13f, Color.GRAY))
            for (i in 0 until products.length()) {
                val p = products.optJSONObject(i) ?: continue
                val item = card()
                item.addView(label(p.optString("name", "محصول بدون نام"), 15f, navy, true))
                item.addView(label("قیمت: ${p.optInt("price")} افغانی  |  موجودی: ${p.optInt("stock", 0)}", 12f, Color.DKGRAY))
                item.addView(label(if (p.optBoolean("active", true)) "● فعال در فروشگاه" else "○ غیرفعال", 11f, if (p.optBoolean("active", true)) Color.rgb(20,130,70) else Color.GRAY))
                content.addView(item); addGap(content, 6)
            }
        }
        if (businessTab == "overview" || businessTab == "orders") {
            sectionTitle("🧾 سفارش‌های مشتریان")
            if (orders.length() == 0) content.addView(label("هنوز سفارشی برای فروشگاه شما ثبت نشده است.", 13f, Color.GRAY))
            for (i in 0 until orders.length()) {
                val o = orders.optJSONObject(i) ?: continue
                val item = card()
                item.addView(label("سفارش ${o.optString("code")}", 15f, navy, true))
                item.addView(label("${o.optString("name")}  ·  ${o.optString("phone")}", 12f, Color.DKGRAY))
                item.addView(label("مبلغ: ${o.optInt("total")} افغانی  |  ${statusFa(o.optString("status"))}", 12f, Color.rgb(25,112,70), true))
                val its = o.optJSONArray("items") ?: JSONArray()
                for (j in 0 until its.length()) {
                    val line = its.optJSONObject(j) ?: continue
                    item.addView(label("${line.optString("name")} × ${line.optInt("qty")}", 11f, Color.GRAY))
                }
                item.addView(actionButton("مدیریت وضعیت سفارش") { manageSellerOrder(o) })
                content.addView(item); addGap(content, 7)
            }
        }
        addGap(content, 8)
        content.addView(actionButton("↻ تازه‌سازی داشبورد") { loadBusinessAccount() })
        content.addView(actionButton("💬 رفتن به پیام‌رسان") { screen = "messages"; render() })
    }

    private fun manageSellerOrder(order: JSONObject) {
        val labels = arrayOf("تأیید و آماده‌سازی", "ارسال شد", "تحویل داده شد", "لغو سفارش")
        val values = arrayOf("preparing", "shipped", "delivered", "cancelled")
        android.app.AlertDialog.Builder(this).setTitle("مدیریت سفارش ${order.optString("code")}")
            .setItems(labels) { _, selected ->
                worker.execute {
                    try {
                        api("business/orders/${order.optInt("id")}", "PATCH", JSONObject().put("status", values[selected]))
                        runOnUiThread { Toast.makeText(this, "وضعیت سفارش به‌روز شد.", Toast.LENGTH_SHORT).show(); loadBusinessAccount() }
                    } catch (e: Exception) {
                        runOnUiThread { Toast.makeText(this, e.message ?: "تغییر وضعیت ناموفق بود", Toast.LENGTH_LONG).show() }
                    }
                }
            }.setNegativeButton("بازگشت", null).show()
    }

    private fun showSellerOrders(rows: JSONArray) {
        if (rows.length() == 0) {
            android.app.AlertDialog.Builder(this).setTitle("سفارش‌های شما").setMessage("هنوز سفارشی ثبت نشده است.")
                .setPositiveButton("باشه", null).show()
            return
        }
        val labels = (0 until rows.length()).map { i ->
            val o = rows.optJSONObject(i) ?: JSONObject()
            val items = o.optJSONArray("items") ?: JSONArray()
            val names = (0 until items.length()).mapNotNull { j ->
                items.optJSONObject(j)?.let { it.optString("name") + " × " + it.optInt("qty") }
            }.joinToString("، ")
            "${o.optString("code")} · ${statusFa(o.optString("status"))}\n${o.optString("name")} · ${o.optString("phone")}\n$names\nمبلغ: ${o.optInt("total")} افغانی"
        }.toTypedArray()
        android.app.AlertDialog.Builder(this).setTitle("سفارش‌های فروشگاه شما").setItems(labels) { _, index ->
            val order = rows.optJSONObject(index) ?: return@setItems
            val statusLabels = arrayOf("تأیید و آماده‌سازی", "ارسال شد", "تحویل داده شد", "لغو سفارش")
            val statusValues = arrayOf("preparing", "shipped", "delivered", "cancelled")
            android.app.AlertDialog.Builder(this).setTitle("سفارش ${order.optString("code")}")
                .setItems(statusLabels) { _, selected ->
                    worker.execute {
                        try {
                            api("business/orders/${order.optInt("id")}", "PATCH", JSONObject().put("status", statusValues[selected]))
                            runOnUiThread { Toast.makeText(this, "وضعیت سفارش تغییر کرد.", Toast.LENGTH_SHORT).show(); loadBusinessAccount() }
                        } catch (e: Exception) {
                            runOnUiThread { Toast.makeText(this, e.message ?: "تغییر وضعیت ناموفق بود", Toast.LENGTH_LONG).show() }
                        }
                    }
                }.setNegativeButton("بازگشت", null).show()
        }.setNegativeButton("بستن", null).show()
    }

    private fun openBusinessProductForm() {
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(8), dp(20), dp(4)) }
        val name = EditText(this).apply { hint = "نام محصول" }
        val price = EditText(this).apply { hint = "قیمت به افغانی"; inputType = InputType.TYPE_CLASS_NUMBER }
        val description = EditText(this).apply { hint = "توضیحات محصول"; minLines = 2 }
        val stock = EditText(this).apply { hint = "تعداد موجودی"; inputType = InputType.TYPE_CLASS_NUMBER; setText("1") }
        box.addView(name); box.addView(price); box.addView(description); box.addView(stock)
        android.app.AlertDialog.Builder(this).setTitle("ثبت محصول تجاری").setView(box).setNegativeButton("لغو", null).setPositiveButton("ثبت محصول") { _, _ ->
            val payload = JSONObject().put("name", name.text.toString()).put("price", price.text.toString().toIntOrNull() ?: 0).put("description", description.text.toString()).put("stock", stock.text.toString().toIntOrNull() ?: 1)
            worker.execute { try { api("business/products", "POST", payload); runOnUiThread { Toast.makeText(this, "محصول ثبت شد.", Toast.LENGTH_LONG).show(); loadBusinessAccount() } } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "ثبت محصول ناموفق بود", Toast.LENGTH_LONG).show() } } }
        }.show()
    }
    private fun showBusinessSettings() {
        if (customer == null) {
            Toast.makeText(this, "برای حساب تجاری ابتدا با شماره تلفن وارد شوید.", Toast.LENGTH_LONG).show()
            screen = "account"; render(); return
        }
        Toast.makeText(this, "در حال بررسی وضعیت حساب تجاری…", Toast.LENGTH_SHORT).show()
        worker.execute {
            try {
                val data = JSONObject(api("business/me"))
                runOnUiThread {
                    val active = data.optBoolean("active")
                    val currentStatus = when {
                        active -> "حساب تجاری شما فعال است تا ${data.optString("businessExpiresAt").take(10)}."
                        data.optString("businessStatus") == "pending" -> "درخواست قبلی شما ثبت شده و در انتظار بررسی مدیر است."
                        data.optString("businessStatus") == "rejected" -> "درخواست قبلی تأیید نشده است؛ می‌توانید دوباره درخواست بدهید."
                        else -> "هنوز درخواست حساب تجاری ثبت نکرده‌اید."
                    }
                    val panel = LinearLayout(this).apply {
                        orientation = LinearLayout.VERTICAL
                        setPadding(dp(18), dp(8), dp(18), dp(8))
                    }
                    panel.addView(label(currentStatus, 13f, if (active) Color.rgb(20,130,70) else navy, true))
                    addGap(panel, 8)
                    panel.addView(label("برای فروش محصولات خود یکی از طرح‌ها را انتخاب کنید. با زدن هر گزینه، درخواست در سیستم ثبت می‌شود.", 13f, Color.GRAY))
                    panel.addView(actionButton("🎁 شروع رایگان · ۷ روز") { requestBusiness("trial") })
                    panel.addView(actionButton("ثبت درخواست یک هفته · ۱۵۰ افغانی") { requestBusiness("week") })
                    panel.addView(actionButton("ثبت درخواست یک ماه · ۵۰۰ افغانی") { requestBusiness("month") })
                    panel.addView(actionButton("🏪 باز کردن داشبورد حرفه‌ای فروشنده") { loadBusinessAccount() })
                    panel.addView(label("پس از ثبت درخواست پولی، پیام پرداخت برای مدیر فروشگاه باز می‌شود. حساب پس از تأیید مدیر فعال خواهد شد.", 11f, Color.GRAY))
                    android.app.AlertDialog.Builder(this).setTitle("🏪 حساب تجاری").setView(panel).setNegativeButton("بستن", null).show()
                }
            } catch (e: Exception) {
                runOnUiThread { Toast.makeText(this, e.message ?: "وضعیت حساب تجاری دریافت نشد؛ وارد حساب شوید و دوباره تلاش کنید.", Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun renderSettings() {
        sectionTitle(tr("تنظیمات برنامه", "Ilova sozlamalari"))
        val shortcuts = card()
        shortcuts.addView(label("همه امکانات حساب در یک‌جا", 17f, navy, true))
        shortcuts.addView(actionButton("❤️ علاقه‌مندی‌ها") { screen = "favorites"; render() })
        shortcuts.addView(actionButton("🔔 اعلان‌ها") { screen = "notifications"; render() })
        shortcuts.addView(actionButton("💬 پیام‌ها و گفت‌وگو") { screen = "messages"; render() })
        shortcuts.addView(actionButton("🏪 حساب تجاری") { showBusinessSettings() })
        content.addView(shortcuts)
        addGap(content, 10)
        content.addView(label(tr("تغییر زبان", "Ilova tili"), 15f, navy, true))
        val languages = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        languages.addView(actionButton("دری") { setLanguage("fa") })
        languages.addView(actionButton("پشتو") { setLanguage("ps") })
        languages.addView(actionButton("English") { setLanguage("en") })
        languages.addView(actionButton("اوزبیکی افغانستان") { setLanguage("uz") })
        content.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(languages) })
        val versionInfo = packageManager.getPackageInfo(packageName, 0)
        val versionCard = card()
        versionCard.addView(label("نسخه نصب‌شده: ${versionInfo.versionName}  (کد ${versionInfo.longVersionCode})", 13f, navy, true))
        versionCard.addView(label("برای دریافت آخرین امکانات، دکمه بررسی به‌روزرسانی را بزنید.", 11f, Color.GRAY))
        content.addView(versionCard)
        val info = card()
        info.addView(label("📍 مزارشریف، نوآباد، کوچه یکه‌باغ، فروشگاه عظیمی", 13f, navy, true))
        info.addView(label("✉ 1AbdulHakimAzimi@gmail.com", 13f, Color.DKGRAY))
        info.addView(label("💬 واتساپ: ${storeSettings.optString("whatsapp", "09908561971")}", 13f, Color.DKGRAY))
        content.addView(info)
        val contactGroup = card()
        contactGroup.addView(label("ارتباط و خدمات فروشگاه", 17f, navy, true))
        contactGroup.addView(actionButton("✉ پیام به پشتیبانی فروشگاه") { screen = "messages"; render() })
        contactGroup.addView(actionButton("☎ تماس در واتساپ") { openWhatsApp() })
        contactGroup.addView(actionButton("📢 کانال واتساپ فروشگاه عظیمی") {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://whatsapp.com/channel/0029Vb7C3699mrGbMQs06F2p")))
        })
        contactGroup.addView(actionButton("📘 صفحه فیسبوک آموزش تکنولوژی") {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.facebook.com/profile.php?id=61585484556537")))
        })
        contactGroup.addView(actionButton("✨ پیشنهادهای ویژه؛ دیدن محصولات") { searchText = ""; selectedCategory = 0; productPage = 0; screen = "shop"; render() })
        content.addView(contactGroup)
        content.addView(actionButton("دربارهٔ برنامه") { screen = "about"; render() })
        content.addView(actionButton("بررسی به‌روزرسانی") { checkForUpdates(true) })
        content.addView(actionButton("کانال تلگرام فروشگاه") { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://t.me/azimi800"))) })
    }

    private fun renderAbout() {
        sectionTitle("دربارهٔ فروشگاه عظیمی")
        val about = card()
        about.addView(label("فروشگاه عظیمی", 22f, navy, true))
        about.addView(label("ساخته شده توسط تیم عظیمی", 17f, navy2, true))
        about.addView(label("اولین اپلیکیشن خرید آنلاین افغانستان با تمام امکانات؛ ساخته شده توسط تیم عظیمی.", 15f, Color.DKGRAY, true))
        about.addView(label("فروشگاه آنلاین برای خرید آسان لوازم کودکانه، پوشاک و لوازم آرایشی و زیبایی.", 14f, Color.DKGRAY))
        about.addView(label("هدف ما فراهم‌کردن خرید مطمئن، قیمت مناسب، تخفیف‌های روشن و ارسال سفارش به سراسر افغانستان است.", 13f, Color.GRAY))
        about.addView(label("امکانات برنامه: مرور و جست‌وجوی محصولات، دسته‌بندی‌ها، علاقه‌مندی‌ها، سبد خرید، ثبت و پیگیری سفارش، حساب مشتری، امتیاز خرید، پیام‌رسان متنی و تصویری و صوتی، اعلان‌ها و حساب تجاری فروشندگان.", 13f, Color.DKGRAY))
        about.addView(label("حساب تجاری برای فروشندگان امکان ثبت محصول و مدیریت سفارش‌ها را فراهم می‌کند. فعال‌سازی اشتراک‌های پولی پس از تأیید مدیر انجام می‌شود.", 13f, Color.DKGRAY))
        about.addView(label("نسخه نصب‌شده: ${packageManager.getPackageInfo(packageName, 0).versionName}  |  کد نسخه: ${packageManager.getPackageInfo(packageName, 0).longVersionCode}", 13f, navy, true))
        about.addView(label("پشتیبانی: 1AbdulHakimAzimi@gmail.com", 13f, Color.DKGRAY))
        content.addView(about)
        content.addView(actionButton("بازگشت به تنظیمات") { screen = "settings"; render() })
    }

    private fun translate(value: String): String {
        if (language == "fa" || language == "uz") return value
        val en = mapOf("خانه" to "Home", "فروشگاه" to "Store", "سبد خرید" to "Cart", "سبد" to "Cart", "علاقه‌مندی" to "Favorites", "علاقه" to "Favorites", "حساب من" to "My account", "حساب" to "Account", "تنظیمات" to "Settings", "تنظیمات برنامه" to "App settings", "رتبه" to "Ranking", "اعلان" to "Notices", "دسته‌بندی محصولات" to "Categories", "محصولات فروشگاه" to "Products", "جست‌وجوی محصول..." to "Search products...", "همه" to "All", "افزودن به سبد خرید  🛒" to "Add to cart 🛒", "دربارهٔ برنامه" to "About app", "بررسی به‌روزرسانی" to "Check for updates", "خرید بیشتر، رتبه بالاتر ⭐" to "More purchases, higher rank ⭐", "دری" to "Dari", "پشتو" to "Pashto", "اوزبیکی افغانستان" to "Afghan Uzbek")
        val ps = mapOf("خانه" to "کور", "فروشگاه" to "پلورنځی", "سبد خرید" to "د پېرود ټوکرۍ", "سبد" to "ټوکرۍ", "علاقه‌مندی" to "خوښې", "علاقه" to "خوښې", "حساب من" to "زما حساب", "حساب" to "حساب", "تنظیمات" to "امستنې", "تنظیمات برنامه" to "د اپلېکېشن امستنې", "رتبه" to "درجه بندي", "اعلان" to "خبرتیاوې", "دسته‌بندی محصولات" to "د توکو کټګورۍ", "محصولات فروشگاه" to "د پلورنځي توکي", "جست‌وجوی محصول..." to "د توکي لټون...", "همه" to "ټول", "افزودن به سبد خرید  🛒" to "ټوکرۍ ته واچوئ 🛒", "دربارهٔ برنامه" to "د اپلېکېشن په اړه", "بررسی به‌روزرسانی" to "د نوې بڼې کتنه", "خرید بیشتر، رتبه بالاتر ⭐" to "ډېر پېرود، لوړه درجه ⭐", "دری" to "دري", "پشتو" to "پښتو", "English" to "انګلیسي", "اوزبیکی افغانستان" to "ازبکي")
        return if (language == "en") en[value] ?: value else ps[value] ?: value
    }
    private fun favoriteIds(): MutableSet<String> = prefs.getStringSet("favorites", emptySet())?.toMutableSet() ?: mutableSetOf()

    private fun tr(fa: String, uz: String) = if (language == "uz") uz else fa

    private fun setLanguage(value: String) {
        language = value
        prefs.edit().putString("language", value).apply()
        val notice = when (value) { "uz" -> "O‘zbek tili tanlandi"; "ps" -> "پښتو ژبه وټاکل شوه"; "en" -> "English selected"; else -> "زبان دری انتخاب شد" }
        Toast.makeText(this, notice, Toast.LENGTH_SHORT).show()
        render()
    }

    private fun openSupportEmail() {
        val intent = Intent(Intent.ACTION_SENDTO).apply {
            data = Uri.parse("mailto:1AbdulHakimAzimi@gmail.com")
            putExtra(Intent.EXTRA_SUBJECT, "پیام مشتری فروشگاه عظیمی")
            putExtra(Intent.EXTRA_TEXT, "سلام، از برنامه فروشگاه عظیمی پیام می‌فرستم.\n\nنام:\nشماره تماس:\nمتن پیام:")
        }
        try { startActivity(intent) }
        catch (_: Exception) { Toast.makeText(this, "برنامه ایمیل در گوشی نصب یا تنظیم نشده است.", Toast.LENGTH_LONG).show() }
    }

    private fun openWhatsApp() {
        val raw = storeSettings.optString("whatsapp", "09908561971").filter { it.isDigit() }
        val international = if (raw.startsWith("0")) "93" + raw.drop(1) else raw
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$international")))
    }

    @Deprecated("Deprecated in Android")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if ((requestCode == 411 || requestCode == 412) && resultCode == RESULT_OK) {
            val uri = data?.data ?: return
            try {
                if (requestCode == 411) {
                    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                    contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
                    var sample = 1
                    while (bounds.outWidth / sample > 1600 || bounds.outHeight / sample > 1600) sample *= 2
                    val options = BitmapFactory.Options().apply { inSampleSize = sample.coerceAtLeast(1) }
                    val bitmap = contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
                        ?: throw Exception("تصویر قابل خواندن نیست")
                    var quality = 82
                    var bytes: ByteArray
                    do {
                        val output = ByteArrayOutputStream()
                        bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, quality, output)
                        bytes = output.toByteArray()
                        quality -= 8
                    } while (bytes.size > 1_800_000 && quality >= 50)
                    bitmap.recycle()
                    if (bytes.size > 1_800_000) { Toast.makeText(this, "حجم عکس زیاد است؛ عکس کوچک‌تری انتخاب کنید.", Toast.LENGTH_LONG).show(); return }
                    pendingMediaType = "image"
                    pendingMediaData = "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
                } else {
                    val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return
                    if (bytes.size > 1_800_000) { Toast.makeText(this, "حجم پیام صوتی باید کمتر از ۱.۸ مگابایت باشد.", Toast.LENGTH_LONG).show(); return }
                    val detectedMime = (contentResolver.getType(uri) ?: "audio/mp4").lowercase().substringBefore(";")
                    val mime = when (detectedMime) {
                        "audio/x-m4a", "audio/m4a", "audio/aac" -> "audio/mp4"
                        "audio/x-wav" -> "audio/wav"
                        "audio/opus" -> "audio/ogg"
                        else -> detectedMime
                    }
                    if (mime !in listOf("audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav")) {
                        Toast.makeText(this, "این نوع فایل صوتی پشتیبانی نمی‌شود.", Toast.LENGTH_LONG).show(); return
                    }
                    pendingMediaType = "audio"
                    pendingMediaData = "data:$mime;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
                }
                if (screen == "messages") render()
            } catch (_: Exception) { Toast.makeText(this, "خواندن یا آماده‌سازی فایل انجام نشد", Toast.LENGTH_SHORT).show() }
        }
        if (requestCode == 410 && resultCode == RESULT_OK) {
            val uri = data?.data ?: return
            try {
                contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                prefs.edit().putString("customer_avatar_uri", uri.toString()).apply()
                if (screen == "account") render()
            } catch (_: Exception) {
                Toast.makeText(this, "ذخیره عکس پروفایل انجام نشد", Toast.LENGTH_SHORT).show()
            }
        }
    }

    override fun onDestroy() { worker.shutdown(); super.onDestroy() }
}
