package com.azimi.store

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.BitmapFactory
import android.graphics.drawable.GradientDrawable
import android.content.Intent
import android.net.Uri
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
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val base = "https://azimi-store-5mu8.vercel.app"
    private val navy = Color.rgb(130, 12, 75)
    private val navy2 = Color.rgb(231, 20, 125)
    private val gold = Color.rgb(255, 213, 0)
    private val pale = Color.rgb(255, 246, 251)
    private val ink = Color.rgb(58, 25, 49)
    private val worker = Executors.newSingleThreadExecutor()
    private val prefs by lazy { getSharedPreferences("azimi_store", MODE_PRIVATE) }
    private val cart = linkedMapOf<Int, CartLine>()
    private var products = JSONArray()
    private var categories = JSONArray()
    private var screen = "shop"
    private var searchText = ""
    private var selectedCategory = 0
    private var customer: JSONObject? = null
    private var accountOrders = JSONArray()
    private var storeSettings = JSONObject()
    private var language = "fa"
    private lateinit var root: LinearLayout
    private lateinit var content: LinearLayout
    private lateinit var status: TextView
    data class CartLine(val id: Int, val name: String, val price: Int, var qty: Int, val image: String?)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = navy
        window.navigationBarColor = navy
        language = prefs.getString("language", "fa") ?: "fa"
        buildShell()
        loadStore()
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun shape(color: Int, radius: Int, stroke: Int = Color.TRANSPARENT, strokeWidth: Int = 0): GradientDrawable =
        GradientDrawable().apply { setColor(color); cornerRadius = dp(radius).toFloat(); if (strokeWidth > 0) setStroke(dp(strokeWidth), stroke) }

    private fun label(value: String, size: Float = 14f, color: Int = ink, bold: Boolean = false): TextView =
        TextView(this).apply {
            text = value; textSize = size; setTextColor(color)
            if (bold) setTypeface(typeface, Typeface.BOLD)
            gravity = Gravity.CENTER_VERTICAL
            textDirection = View.TEXT_DIRECTION_RTL
        }

    private fun actionButton(value: String, action: () -> Unit): TextView =
        TextView(this).apply {
            text = value; textSize = 14f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            minHeight = dp(48)
            setPadding(dp(18), dp(12), dp(18), dp(12))
            background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(244, 20, 139), Color.rgb(142, 20, 145))).apply {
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
            setPadding(dp(14), dp(10), dp(14), dp(10)); background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(navy2, navy))
        }
        val logo = ImageView(this).apply {
            setImageResource(R.drawable.store_logo); scaleType = ImageView.ScaleType.FIT_CENTER
            background = shape(Color.WHITE, 15, gold, 2); clipToOutline = true
        }
        header.addView(logo, LinearLayout.LayoutParams(dp(58), dp(58)))
        val logoUrl = storeSettings.optString("bannerImage")
        if (logoUrl.isNotBlank() && logoUrl != "null") loadProductImage(logoUrl, logo)
        val brand = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER_VERTICAL; setPadding(dp(10), 0, dp(10), 0)
        }
        brand.addView(label("فروشگاه", 19f, Color.WHITE, true))
        brand.addView(label("عظیمی", 21f, gold, true))
        header.addView(brand, LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(label("🔔", 23f, Color.WHITE).apply {
            gravity = Gravity.CENTER; setPadding(dp(7),0,dp(7),0)
            setOnClickListener { checkForUpdates(true) }
        })
        header.addView(label("🌐", 22f, Color.WHITE).apply { gravity = Gravity.CENTER; setPadding(dp(7),0,dp(7),0) })
        root.addView(header)

        val searchBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(12), dp(10), dp(12), dp(10)); background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(navy, navy2))
        }
        val search = EditText(this).apply {
            hint = "جست‌وجوی محصول..."
            textSize = 14f; setSingleLine(true); setTextColor(ink); setHintTextColor(Color.GRAY)
            setPadding(dp(16), 0, dp(16), 0); background = shape(Color.WHITE, 28)
            setText(searchText)
            addTextChangedListener(object : android.text.TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { searchText = s?.toString() ?: ""; render() }
                override fun afterTextChanged(s: android.text.Editable?) {}
            })
        }
        searchBar.addView(search, LinearLayout.LayoutParams(0, dp(48), 1f))
        val go = TextView(this).apply {
            text = "🔍"; textSize = 22f; gravity = Gravity.CENTER
            background = shape(gold, 28); setOnClickListener { searchText = search.text.toString(); render() }
        }
        searchBar.addView(go, LinearLayout.LayoutParams(dp(54), dp(48)).apply { marginStart = dp(6) })
        root.addView(searchBar)

        status = label("در حال دریافت محصولات...", 11f, Color.LTGRAY)
        status.setPadding(dp(14), dp(4), dp(14), dp(4))
        status.setBackgroundColor(navy)
        root.addView(status)

        val scroll = ScrollView(this).apply { setFillViewport(true) }
        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(dp(14), dp(14), dp(14), dp(20))
        }
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))

        val nav = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
            gravity = Gravity.CENTER
            background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(137, 8, 77), Color.rgb(205, 10, 112)))
            setPadding(dp(3), dp(5), dp(3), dp(5))
        }
        listOf(Triple("🏠","خانه","shop"), Triple("🛍","فروشگاه","shop"), Triple("🛒","سبد خرید","cart"), Triple("❤️","علاقه‌مندی","favorites"), Triple("👤","حساب من","account"), Triple("⚙️","تنظیمات","settings")).forEach { item ->
            val cell = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
                setPadding(0, dp(4), 0, dp(4))
                setOnClickListener { screen = item.third; render() }
            }
            cell.addView(label(item.first, 20f, if (screen == item.third) gold else Color.WHITE).apply { gravity = Gravity.CENTER })
            cell.addView(label(item.second, 10f, if (screen == item.third) gold else Color.LTGRAY).apply { gravity = Gravity.CENTER })
            nav.addView(cell, LinearLayout.LayoutParams(0, dp(54), 1f))
        }
        root.addView(nav)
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
                val p = JSONArray(api("products?limit=100"))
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
                val conn = URL("$base/app-version.json").openConnection() as HttpURLConnection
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
                                .setMessage("نسخه ${remote.optString("versionName")} آماده است. برای دریافت نسخهٔ جدید وارد کانال تلگرام شوید.\n\n${remote.optString("notes")}")
                                .setNegativeButton("بعداً", null)
                                .setPositiveButton("رفتن به تلگرام") { _, _ ->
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

    private fun clear() = content.removeAllViews()
    private fun sectionTitle(s: String) {
        content.addView(label(s, 19f, navy, true).apply { setPadding(dp(2), dp(12), dp(2), dp(9)) })
    }
    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL; layoutDirection = View.LAYOUT_DIRECTION_RTL
        setPadding(dp(13), dp(12), dp(13), dp(12))
        background = shape(Color.WHITE, 20, Color.rgb(255, 190, 222), 1)
        elevation = dp(3).toFloat()
    }
    private fun renderError(message: String) {
        clear(); sectionTitle("فروشگاه عظیمی")
        content.addView(label("برای دریافت محصولات، اینترنت را بررسی کن. $message"))
        addGap(content, 12); content.addView(actionButton("تلاش دوباره") { loadStore() })
    }

    private fun render() {
        clear()
        when (screen) {
            "shop" -> renderShop()
            "cart" -> renderCart()
            "track" -> renderTrack()
            "account" -> renderAccount()
            "settings" -> renderSettings()
            "about" -> renderAbout()
            "favorites" -> { sectionTitle("علاقه‌مندی‌ها"); content.addView(label("هنوز محصولی به علاقه‌مندی‌ها اضافه نشده است.")) }
        }
    }

    private fun renderShop() {
        val hero = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER
            setPadding(dp(18), dp(20), dp(18), dp(20))
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Color.rgb(255, 91, 174), Color.rgb(191, 24, 132), Color.rgb(82, 20, 108))).apply {
                cornerRadius = dp(28).toFloat(); setStroke(dp(3), gold)
            }
        }
        val heroLogo = ImageView(this).apply {
            setImageResource(R.drawable.store_logo); scaleType = ImageView.ScaleType.FIT_CENTER
            background = shape(Color.WHITE, 22, gold, 2); clipToOutline = true
            setPadding(dp(8), dp(8), dp(8), dp(8))
        }
        hero.addView(heroLogo, LinearLayout.LayoutParams(dp(112), dp(112)))
        val bannerUrl = storeSettings.optString("bannerImage")
        if (bannerUrl.isNotBlank() && bannerUrl != "null") {
            val bannerView = ImageView(this).apply { scaleType = ImageView.ScaleType.FIT_CENTER; background = shape(Color.WHITE, 16, gold, 1) }
            hero.addView(bannerView, LinearLayout.LayoutParams(-1, dp(210)).apply { topMargin = dp(12) })
            loadProductImage(bannerUrl, bannerView)
        }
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
        val promo = card()
        promo.background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(255, 225, 75), Color.rgb(255, 246, 190))).apply {
            cornerRadius = dp(18).toFloat()
            setStroke(dp(2), Color.rgb(238, 37, 132))
        }
        promo.addView(label("✨ پیشنهادهای ویژه فروشگاه عظیمی", 15f, navy, true))
        promo.addView(label("محصولات منتخب با قیمت مناسب و تخفیف‌های تازه", 12f, Color.DKGRAY))
        addGap(promo, 5)
        promo.addView(actionButton("دیدن محصولات") { searchText = ""; selectedCategory = 0; render() })
        content.addView(promo)
        addGap(content, 8)
        sectionTitle("دسته‌بندی محصولات")
        val cats = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL }
        cats.addView(actionButton("همه") { selectedCategory = 0; render() })
        for (i in 0 until categories.length()) {
            val c = categories.optJSONObject(i) ?: continue
            val id = c.optInt("id")
            val chip = actionButton(c.optString("name")) { selectedCategory = id; render() }
            cats.addView(chip, LinearLayout.LayoutParams(-2, -2).apply { marginStart = dp(6) })
        }
        val catScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(cats) }
        content.addView(catScroll)
        sectionTitle("محصولات فروشگاه")
        var shown = 0
        var gridRow: LinearLayout? = null
        var gridColumn = 0
        for (i in 0 until products.length()) {
            val p = products.optJSONObject(i) ?: continue
            if (selectedCategory != 0 && p.optInt("categoryId") != selectedCategory) continue
            val name = p.optString("name")
            if (searchText.isNotBlank() && !name.contains(searchText, true)) continue
            shown++
            val price = p.optInt("price")
            val sale = p.optInt("salePrice", 0)
            val finalPrice = if (sale > 0 && sale < price) sale else price
            val box = card()
            val photo = ImageView(this).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                background = shape(Color.rgb(239, 235, 222), 14); clipToOutline = true
                setImageResource(R.drawable.store_logo)
                contentDescription = "تصویر $name"
            }
            box.addView(photo, LinearLayout.LayoutParams(-1, dp(180)))
            val imagePath = p.optJSONArray("images")?.optString(0)
            if (!imagePath.isNullOrBlank() && imagePath != "null") loadProductImage(imagePath, photo)
            addGap(box, 8)
            box.addView(label(name, 17f, navy, true))
            val desc = p.optString("description")
            if (desc.isNotBlank()) box.addView(label(desc.take(120), 12f, Color.GRAY))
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
            val add = TextView(this).apply {
                text = "افزودن به سبد خرید  🛒"; gravity = Gravity.CENTER
                setTextColor(Color.WHITE); textSize = 14f; setTypeface(typeface, Typeface.BOLD)
                setPadding(dp(12), dp(12), dp(12), dp(12))
                background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(Color.rgb(245, 20, 133), Color.rgb(166, 12, 115))).apply { cornerRadius = dp(14).toFloat(); setStroke(dp(2), gold) }
                elevation = dp(3).toFloat()
                setOnClickListener {
                    val id = p.optInt("id")
                    val line = cart[id]
                    if (line == null) cart[id] = CartLine(id, name, finalPrice, 1, imagePath) else line.qty++
                    Toast.makeText(this@MainActivity, "به سبد خرید اضافه شد", Toast.LENGTH_SHORT).show()
                }
            }
            box.addView(add)
            if (gridRow == null) {
                gridRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; layoutDirection = View.LAYOUT_DIRECTION_RTL; gravity = Gravity.TOP }
                content.addView(gridRow)
                gridColumn = 0
            }
            gridRow!!.addView(box, LinearLayout.LayoutParams(0, -2, 1f).apply {
                if (gridColumn == 0) marginStart = dp(5) else marginEnd = dp(5)
                bottomMargin = dp(12)
            })
            gridColumn++
            if (gridColumn == 2) gridRow = null
        }
        if (gridColumn == 1) gridRow?.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))
        if (shown == 0) content.addView(label(if (products.length() == 0) "محصولی برای نمایش موجود نیست." else "محصولی پیدا نشد."))
    }

    private fun loadProductImage(path: String, target: ImageView) {
        val full = if (path.startsWith("http")) path else base + if (path.startsWith("/")) path else "/$path"
        worker.execute {
            try {
                val conn = URL(full).openConnection() as HttpURLConnection
                conn.connectTimeout = 10000; conn.readTimeout = 12000
                val bitmap = conn.inputStream.use { BitmapFactory.decodeStream(it) }
                conn.disconnect()
                if (bitmap != null) runOnUiThread { target.setImageBitmap(bitmap) }
            } catch (_: Exception) { }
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
        sectionTitle("مجموع خرید: $total")
        content.addView(actionButton("ثبت سفارش نهایی") { checkout() })
    }

    private fun checkout() {
        val name = field("نام کامل")
        val phone = field("شماره تلفن", InputType.TYPE_CLASS_PHONE)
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
                val items = JSONArray()
                cart.values.forEach { items.put(JSONObject().put("id", it.id).put("qty", it.qty)) }
                data.put("items", items); dialog.dismiss()
                worker.execute {
                    try {
                        val result = JSONObject(api("orders", "POST", data))
                        runOnUiThread {
                            cart.clear()
                            android.app.AlertDialog.Builder(this).setTitle("سفارش ثبت شد")
                                .setMessage("کد پیگیری: ${result.optString("code")}\nمبلغ: ${result.optInt("total")}")
                                .setPositiveButton("باشه") { _, _ -> screen = "track"; renderTrackWithCode(result.optString("code")) }.show()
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
        "new" -> "جدید"; "preparing" -> "در حال آماده‌سازی"; "shipped" -> "ارسال شده"
        "delivered" -> "تحویل شده"; "cancelled" -> "لغو شده"; else -> s
    }

    private fun renderAccount() {
        sectionTitle("حساب مشتری")
        val name = field("نام")
        val phone = field("شماره تلفن", InputType.TYPE_CLASS_PHONE)
        val password = field("رمز عبور", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        content.addView(name); content.addView(phone); content.addView(password)
        content.addView(actionButton("ورود") { auth("login", name, phone, password) })
        addGap(content, 8)
        content.addView(actionButton("ساخت حساب جدید") { auth("register", name, phone, password) })
        content.addView(label("حساب مشتری با شماره تلفن و رمز عبور ساخته می‌شود.", 12f, Color.GRAY))
        addGap(content, 12)
        val info = card()
        info.addView(label("فروشگاه عظیمی", 16f, navy, true))
        info.addView(label("نشانی: مزارشریف، نوآباد، کوچه یکه‌باغ", 12f, Color.DKGRAY))
        info.addView(label("پشتیبانی و اطلاع از نسخه‌های جدید: کانال تلگرام azimi800", 12f, Color.GRAY))
        addGap(info, 8)
        info.addView(actionButton("بررسی به‌روزرسانی برنامه") { checkForUpdates(true) })
        content.addView(info)
    }
    private fun auth(action: String, name: EditText, phone: EditText, password: EditText) {
        if (phone.text.length < 9 || password.text.length < 6 || (action == "register" && name.text.length < 2)) {
            Toast.makeText(this, "اطلاعات را کامل وارد کن (رمز حداقل ۶ حرف)", Toast.LENGTH_LONG).show(); return
        }
        val data = JSONObject().put("phone", phone.text.toString()).put("password", password.text.toString())
        if (action == "register") data.put("name", name.text.toString())
        worker.execute {
            try {
                api("auth/$action", "POST", data)
                runOnUiThread { Toast.makeText(this, if (action == "login") "ورود موفق بود" else "حساب ساخته شد", Toast.LENGTH_LONG).show() }
            } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "خطا", Toast.LENGTH_LONG).show() } }
        }
    }

    override fun onDestroy() { worker.shutdown(); super.onDestroy() }
}
