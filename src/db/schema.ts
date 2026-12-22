import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export type OrderItem = {
  productId: number;
  name: string;
  price: number;
  qty: number;
  image: string | null;
};

/** عکس‌های بارگذاری‌شده (محصولات، بنر) در خود پایگاه داده ذخیره می‌شوند */
export const images = pgTable("images", {
  id: serial("id").primaryKey(),
  mime: text("mime").notNull(),
  data: bytea("data").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  namePs: text("name_ps"),
  nameEn: text("name_en"),
  icon: text("icon").default("🛍️").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    namePs: text("name_ps"),
    nameEn: text("name_en"),
    description: text("description").default("").notNull(),
    descriptionPs: text("description_ps"),
    descriptionEn: text("description_en"),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    price: integer("price").notNull(),
    purchaseCost: integer("purchase_cost").default(0).notNull(),
    salePrice: integer("sale_price"),
    stock: integer("stock").default(50).notNull(),
    images: jsonb("images").$type<string[]>().default([]).notNull(),
    featured: boolean("featured").default(false).notNull(),
    active: boolean("active").default(true).notNull(),
    sellerCustomerId: integer("seller_customer_id").references(() => customers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("products_category_idx").on(t.categoryId), index("products_seller_idx").on(t.sellerCustomerId)],
);

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull().unique(),
  birthDate: text("birth_date"),
  email: text("email"),
  passwordHash: text("password_hash").notNull(),
  points: integer("points").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  businessStatus: text("business_status").default("none").notNull(),
  businessRequestedAt: timestamp("business_requested_at"),
  businessExpiresAt: timestamp("business_expires_at"),
  businessTrialUsed: boolean("business_trial_used").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const businessApplications = pgTable("business_applications", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone").notNull(),
  province: text("province").notNull(),
  city: text("city").notNull(),
  documentMime: text("document_mime").notNull(),
  documentData: bytea("document_data").notNull(),
  requestedPlan: text("requested_plan").notNull().default("month"),
  status: text("status").notNull().default("pending"),
  reviewNote: text("review_note").default("").notNull(),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
});

export const customerSessions = pgTable("customer_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

export const coupons = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  type: text("type").notNull().default("percent"), // percent | fixed
  value: integer("value").notNull(),
  minOrder: integer("min_order").default(0).notNull(),
  maxUses: integer("max_uses").default(0).notNull(), // 0 = نامحدود
  used: integer("used").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
  expiresAt: timestamp("expires_at"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    customerId: integer("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    sellerCustomerId: integer("seller_customer_id").references(() => customers.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    address: text("address").notNull(),
    note: text("note"),
    items: jsonb("items").$type<OrderItem[]>().notNull(),
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").default(0).notNull(),
    pointsUsed: integer("points_used").default(0).notNull(),
    couponCode: text("coupon_code"),
    total: integer("total").notNull(),
    status: text("status").default("new").notNull(), // new | preparing | shipped | delivered | cancelled
    paymentMethod: text("payment_method").default("cod").notNull(),
    paymentStatus: text("payment_status").default("unpaid").notNull(),
    paymentRef: text("payment_ref"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("orders_customer_idx").on(t.customerId), index("orders_seller_idx").on(t.sellerCustomerId)],
);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    customerId: integer("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment").default("").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("reviews_product_idx").on(t.productId)],
);

export const wishlist = pgTable(
  "wishlist",
  {
    customerId: integer("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.customerId, t.productId] })],
);

export const customerMessages = pgTable("customer_messages", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  customerName: text("customer_name").notNull(),
  phone: text("phone").notNull(),
  message: text("message").notNull(),
  mediaDataUrl: text("media_data_url"),
  mediaType: text("media_type"),
  reply: text("reply").default("").notNull(),
  status: text("status").default("new").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  sellerCustomerId: integer("seller_customer_id").references(() => customers.id, { onDelete: "cascade" }),
  senderRole: text("sender_role").notNull(),
  message: text("message").default("").notNull(),
  mediaDataUrl: text("media_data_url"),
  mediaType: text("media_type"),
  status: text("status").default("sent").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [index("chat_messages_customer_created_idx").on(t.customerId, t.createdAt), index("chat_messages_seller_customer_created_idx").on(t.sellerCustomerId, t.customerId, t.createdAt)]);

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  type: text("type").default("message").notNull(), // message | product | discount
  title: text("title").notNull(),
  body: text("body").default("").notNull(),
  link: text("link"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});


export const manualSales = pgTable("manual_sales", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(),
  qty: integer("qty").notNull(),
  salePrice: integer("sale_price").notNull(),
  purchaseCost: integer("purchase_cost").default(0).notNull(),
  channel: text("channel").default("offline").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});


/** دفتر مالی مستقل هر فروشنده؛ فقط مالک حساب به رکوردهای خودش دسترسی دارد. */
export const sellerLedger = pgTable("seller_ledger", {
  id: serial("id").primaryKey(),
  sellerCustomerId: integer("seller_customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // expense | withdrawal | income
  title: text("title").notNull(),
  amount: integer("amount").notNull(),
  note: text("note").default("").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => [index("seller_ledger_owner_created_idx").on(t.sellerCustomerId, t.createdAt)]);
