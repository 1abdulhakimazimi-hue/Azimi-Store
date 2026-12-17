package com.azimi.store

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.graphics.Typeface
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import android.text.InputType
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.io.OutputStreamWriter
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val base = "https://azimi-store-5mu8.vercel.app"
    private val worker = Executors.newSingleThreadExecutor()
    private val prefs by lazy { getSharedPreferences("azimi_store", MODE_PRIVATE) }
    private val cart = linkedMapOf<Int, CartLine>()
    private var products = JSONArray()
    private var categories = JSONArray()
    private var screen = "shop"
    private var searchText = ""
    private var selectedCategory = 0
    private var customerName = ""
    private var customerPhone = ""
    private lateinit var root: LinearLayout
    private lateinit var content: LinearLayout
    private lateinit var status: TextView

    data class CartLine(val id: Int, val name: String, val price: Int, var qty: Int, val image: String?)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(15, 23, 42)
        window.navigationBarColor = Color.rgb(15, 23, 42)
        buildShell()
        loadStore()
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun text(value: String, size: Float = 14f, color: Int = Color.rgb(30, 41, 59), bold: Boolean = false): TextView {
        return TextView(this).apply {
            text = value
            textSize = size
            setTextColor(color)
            if (bold) setTypeface(typeface, Typeface.BOLD)
            gravity = Gravity.CENTER_VERTICAL
        }
    }
    private fun button(label: String, action: () -> Unit): Button =
        Button(this).apply { text = label; isAllCaps = false; setOnClickListener { action() } }

    private fun buildShell() {
        root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.rgb(248,250,252)) }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(14), dp(10), dp(14), dp(10))
            setBackgroundColor(Color.rgb(27,35,67))
        }
        val logo = ImageView(this).apply { setImageResource(com.azimi.store.R.drawable.store_logo); scaleType = ImageView.ScaleType.CENTER_CROP; background = android.graphics.drawable.GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(14).toFloat() }; clipToOutline = true }
        header.addView(logo, LinearLayout.LayoutParams(dp(58), dp(58)))
        val brand = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(12), 0, 0, 0) }
        brand.addView(text("فروشگاه عظیمی", 21f, Color.WHITE, true))
        brand.addView(text("خرید آسان برای تمام خانواده‌ها", 11f, Color.rgb(255,204,229)))
        header.addView(brand, LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(text("🛍", 25f, Color.WHITE))
        root.addView(header)
        status = text("در حال اتصال...", 12f, Color.rgb(100,116,139))
        status.setPadding(dp(16), dp(5), dp(16), dp(5))
        root.addView(status)
        val scroll = ScrollView(this)
        content = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(14), dp(8), dp(14), dp(18)) }
        scroll.addView(content)
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        val nav = LinearLayout(this).apply {
            setBackgroundColor(Color.WHITE)
            setPadding(dp(4), dp(4), dp(4), dp(4))
            gravity = Gravity.CENTER
        }
        listOf("فروشگاه" to "shop", "سبد خرید" to "cart", "پیگیری" to "track", "حساب من" to "account").forEach { (label, key) ->
            nav.addView(Button(this).apply {
                text = label; isAllCaps = false; textSize = 12f
                setOnClickListener { screen = key; render() }
            }, LinearLayout.LayoutParams(0, dp(52), 1f))
        }
        root.addView(nav)
        setContentView(root)
    }

    private fun api(path: String, method: String = "GET", data: JSONObject? = null): String {
        val conn = (URL(base + "/api/" + path).openConnection() as HttpURLConnection)
        conn.requestMethod = method
        conn.connectTimeout = 15000
        conn.readTimeout = 20000
        conn.setRequestProperty("Accept", "application/json")
        val cookie = prefs.getString("cookie", null)
        if (!cookie.isNullOrBlank()) conn.setRequestProperty("Cookie", cookie)
        if (data != null) {
            conn.doOutput = true
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { it.write(data.toString()) }
        }
        val setCookie = conn.getHeaderField("Set-Cookie")
        if (!setCookie.isNullOrBlank()) prefs.edit().putString("cookie", setCookie.substringBefore(";")).apply()
        val code = conn.responseCode
        val stream = if (code in 200..399) conn.inputStream else conn.errorStream
        val result = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
        conn.disconnect()
        if (code !in 200..299) throw Exception(try { JSONObject(result).optString("error", "خطای ارتباط با فروشگاه") } catch (_: Exception) { "خطای ارتباط با فروشگاه ($code)" })
        return result
    }

    private fun loadStore() {
        status.text = "در حال دریافت محصولات..."
        worker.execute {
            try {
                val p = JSONArray(api("products?limit=100"))
                val c = JSONArray(api("categories"))
                runOnUiThread {
                    products = p; categories = c
                    status.text = "محصولات فروشگاه به‌روز است"
                    render()
                }
            } catch (e: Exception) {
                runOnUiThread { status.text = "اتصال برقرار نشد: ${e.message}"; renderError() }
            }
        }
    }

    private fun clear() { content.removeAllViews() }
    private fun heading(s: String) { content.addView(text(s, 20f, Color.rgb(15,23,42), true).apply { setPadding(0, dp(8), 0, dp(10)) }) }
    private fun field(hint: String, type: Int = InputType.TYPE_CLASS_TEXT): EditText =
        EditText(this).apply { this.hint = hint; inputType = type; textSize = 14f; setSingleLine(false) }
    private fun card(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(14), dp(12), dp(14), dp(12))
        background = android.graphics.drawable.GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(18).toFloat(); setStroke(dp(1), Color.rgb(244,224,236)) }
        elevation = dp(3).toFloat()
    }
    private fun renderError() {
        clear(); heading("فروشگاه عظیمی")
        content.addView(text("برای دریافت محصولات، اینترنت گوشی را بررسی کن و دوباره تلاش کن."))
        content.addView(button("تلاش دوباره") { loadStore() })
    }

    private fun render() {
        clear()
        when (screen) {
            "shop" -> renderShop()
            "cart" -> renderCart()
            "track" -> renderTrack()
            "account" -> renderAccount()
        }
    }

    private fun renderShop() {
        val welcome = card().apply { setPadding(dp(16), dp(14), dp(16), dp(14)); background = android.graphics.drawable.GradientDrawable().apply { setColor(Color.rgb(255,241,248)); cornerRadius = dp(18).toFloat() } }
        welcome.addView(text("به فروشگاه عظیمی خوش آمدید", 18f, Color.rgb(27,35,67), true))
        welcome.addView(text("لوازم دخترانه و پسرانه، اسباب‌بازی و زیبایی", 12f, Color.rgb(112,119,139)))
        welcome.addView(text("ارسال به سراسر افغانستان 🇦🇫", 13f, Color.rgb(225,28,126), true))
        content.addView(welcome)
        heading("محصولات فروشگاه")
        val search = field("نام محصول را جست‌وجو کن")
        search.setSingleLine(true)
        search.setText(searchText)
        content.addView(search)
        content.addView(button("جست‌وجو") { searchText = search.text.toString(); render() })
        val cats = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        cats.addView(button("همه") { selectedCategory = 0; render() })
        for (i in 0 until categories.length()) {
            val c = categories.optJSONObject(i) ?: continue
            val id = c.optInt("id")
            cats.addView(button(c.optString("name")) { selectedCategory = id; render() })
        }
        content.addView(cats)
        var shown = 0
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
            val photo = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP; background = android.graphics.drawable.GradientDrawable().apply { setColor(Color.rgb(255,241,248)); cornerRadius = dp(14).toFloat() }; clipToOutline = true }
            box.addView(photo, LinearLayout.LayoutParams(-1, dp(155)))
            val imagePath = p.optJSONArray("images")?.optString(0)
            if (!imagePath.isNullOrBlank() && imagePath != "null") loadProductImage(imagePath, photo)
            box.addView(text(name, 17f, Color.rgb(15,23,42), true))
            val desc = p.optString("description")
            if (desc.isNotBlank()) box.addView(text(desc.take(120), 12f, Color.rgb(100,116,139)))
            if (finalPrice < price) {
                box.addView(text("تخفیف ${p.optInt("discountPercent", 0)}٪", 13f, Color.RED, true))
                box.addView(text("قیمت قبلی: $price", 12f, Color.GRAY))
            }
            box.addView(text("قیمت: $finalPrice", 16f, Color.rgb(22,101,52), true))
            box.addView(text("موجودی: ${p.optInt("stock")}", 12f, Color.GRAY))
            box.addView(button("افزودن به سبد خرید") {
                val id = p.optInt("id")
                val line = cart[id]
                if (line == null) cart[id] = CartLine(id, name, finalPrice, 1, p.optJSONArray("images")?.optString(0))
                else line.qty++
                Toast.makeText(this, "به سبد خرید اضافه شد", Toast.LENGTH_SHORT).show()
            })
            content.addView(box, LinearLayout.LayoutParams(-1, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(12) })
        }
        if (shown == 0) content.addView(text("محصولی پیدا نشد."))
        content.addView(button("رفتن به سبد خرید (${cart.values.sumOf { it.qty }})") { screen = "cart"; render() })
    }

    private fun loadProductImage(path: String, target: ImageView) {
        val full = if (path.startsWith("http")) path else base + if (path.startsWith("/")) path else "/$path"
        Thread {
            try {
                val conn = URL(full).openConnection() as HttpURLConnection
                conn.connectTimeout = 10000
                conn.readTimeout = 12000
                val bitmap = conn.inputStream.use { android.graphics.BitmapFactory.decodeStream(it) }
                conn.disconnect()
                if (bitmap != null) runOnUiThread { target.setImageBitmap(bitmap) }
            } catch (_: Exception) { }
        }.start()
    }

    private fun renderCart() {
        heading("سبد خرید")
        if (cart.isEmpty()) { content.addView(text("سبد خرید خالی است.")); content.addView(button("دیدن محصولات") { screen = "shop"; render() }); return }
        cart.values.toList().forEach { item ->
            val box = card()
            box.addView(text(item.name, 16f, Color.rgb(15,23,42), true))
            box.addView(text("قیمت: ${item.price}"))
            val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
            row.addView(button("−") { if (item.qty > 1) item.qty-- else cart.remove(item.id); render() })
            row.addView(text("تعداد: ${item.qty}").apply { setPadding(dp(12), 0, dp(12), 0) })
            row.addView(button("+") { item.qty++; render() })
            row.addView(button("حذف") { cart.remove(item.id); render() })
            box.addView(row)
            content.addView(box, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(10) })
        }
        val total = cart.values.sumOf { it.price * it.qty }
        heading("مجموع: $total")
        content.addView(button("ثبت سفارش") { checkout() })
    }

    private fun checkout() {
        val name = field("نام کامل")
        val phone = field("شماره تلفن", InputType.TYPE_CLASS_PHONE)
        val address = field("آدرس کامل")
        val note = field("یادداشت (اختیاری)")
        val form = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        form.addView(name); form.addView(phone); form.addView(address); form.addView(note)
        val dialog = android.app.AlertDialog.Builder(this).setTitle("اطلاعات سفارش")
            .setView(form)
            .setNegativeButton("بازگشت", null)
            .setPositiveButton("ثبت نهایی", null).create()
        dialog.setOnShowListener {
            dialog.getButton(-1).setOnClickListener {
                if (name.text.length < 2 || phone.text.length < 9 || address.text.length < 5) {
                    Toast.makeText(this, "نام، شماره و آدرس را درست وارد کن", Toast.LENGTH_LONG).show(); return@setOnClickListener
                }
                val data = JSONObject().put("name", name.text.toString()).put("phone", phone.text.toString())
                    .put("address", address.text.toString()).put("note", note.text.toString())
                val items = JSONArray()
                cart.values.forEach { items.put(JSONObject().put("id", it.id).put("qty", it.qty)) }
                data.put("items", items)
                dialog.dismiss()
                worker.execute {
                    try {
                        val result = JSONObject(api("orders", "POST", data))
                        runOnUiThread {
                            cart.clear()
                            android.app.AlertDialog.Builder(this).setTitle("سفارش ثبت شد")
                                .setMessage("کد پیگیری: ${result.optString("code")}\nمبلغ: ${result.optInt("total")}\nاین کد را نگه‌دار.")
                                .setPositiveButton("باشه") { _, _ -> screen = "track"; renderTrackWithCode(result.optString("code")) }.show()
                        }
                    } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "ثبت سفارش ناموفق بود", Toast.LENGTH_LONG).show() } }
                }
            }
        }
        dialog.show()
    }

    private fun renderTrack() {
        heading("پیگیری سفارش")
        val code = field("کد سفارش، مانند AZ-XXXXXX")
        content.addView(code)
        content.addView(button("بررسی وضعیت") { track(code.text.toString()) })
    }
    private fun renderTrackWithCode(value: String) { renderTrack(); (content.getChildAt(1) as? EditText)?.setText(value) }
    private fun track(value: String) {
        worker.execute {
            try {
                val result = JSONObject(api("orders/track?code=${java.net.URLEncoder.encode(value, "UTF-8")}"))
                runOnUiThread {
                    android.app.AlertDialog.Builder(this).setTitle("وضعیت سفارش")
                        .setMessage("کد: ${result.optString("code")}\nوضعیت: ${statusFa(result.optString("status"))}\nمبلغ: ${result.optInt("total")}")
                        .setPositiveButton("باشه", null).show()
                }
            } catch (e: Exception) { runOnUiThread { Toast.makeText(this, e.message ?: "سفارش پیدا نشد", Toast.LENGTH_LONG).show() } }
        }
    }
    private fun statusFa(s: String) = when (s) { "new" -> "جدید"; "preparing" -> "در حال آماده‌سازی"; "shipped" -> "ارسال شده"; "delivered" -> "تحویل شده"; "cancelled" -> "لغو شده"; else -> s }

    private fun renderAccount() {
        heading("حساب مشتری")
        val name = field("نام")
        val phone = field("شماره تلفن", InputType.TYPE_CLASS_PHONE)
        val password = field("رمز عبور", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
        content.addView(name); content.addView(phone); content.addView(password)
        content.addView(button("ورود") { auth("login", name, phone, password) })
        content.addView(button("ساخت حساب جدید") { auth("register", name, phone, password) })
        content.addView(text("حساب مشتری با شماره تلفن و رمز عبور ساخته می‌شود.", 12f, Color.GRAY))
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
