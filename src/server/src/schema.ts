import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  accountName: text("account_name").notNull().default(""),
  positioning: text("positioning").notNull().default(""),
  audience: text("audience").notNull().default(""),
  pillars: text("pillars").notNull().default(""),
  platforms: text("platforms").notNull().default(""),
  cadence: text("cadence").notNull().default(""),
  note: text("note").notNull().default(""),
});

export const materials = sqliteTable("materials", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  url: text("url").notNull().default(""),
  note: text("note").notNull().default(""),
  tags: text("tags").notNull().default(""),
  createdAt: ts("created_at"),
});

export const topics = sqliteTable("topics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  angle: text("angle").notNull().default(""),
  platform: text("platform").notNull().default(""),
  priority: text("priority").notNull().default("中"),
  status: text("status").notNull().default("待做"),
  source: text("source").notNull().default(""),
  url: text("url").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: ts("created_at"),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  hook: text("hook").notNull().default(""),
  script: text("script").notNull().default(""),
  caption: text("caption").notNull().default(""),
  tags: text("tags").notNull().default(""),
  shootNotes: text("shoot_notes").notNull().default(""),
  platform: text("platform").notNull().default(""),
  status: text("status").notNull().default("灵感"),
  scheduledDate: text("scheduled_date").notNull().default(""),
  publishedDate: text("published_date").notNull().default(""),
  views: integer("views"),
  likes: integer("likes"),
  comments: integer("comments"),
  shares: integer("shares"),
  favorites: integer("favorites"),
  reviewNote: text("review_note").notNull().default(""),
  topicId: integer("topic_id"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

export const radarItems = sqliteTable("radar_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  url: text("url").notNull().default(""),
  source: text("source").notNull().default(""),
  platform: text("platform").notNull().default(""),
  category: text("category").notNull().default(""),
  priority: text("priority").notNull().default("中"),
  status: text("status").notNull().default("待筛选"),
  discardReason: text("discard_reason").notNull().default(""),
  snippet: text("snippet").notNull().default(""),
  dupNote: text("dup_note").notNull().default(""),
  origin: text("origin").notNull().default("手动"),
  createdAt: ts("created_at"),
});

export const todos = sqliteTable("todos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull().default(""),
  status: text("status").notNull().default("待办"),
  note: text("note").notNull().default(""),
  createdAt: ts("created_at"),
});

export const inspirations = sqliteTable("inspirations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull().default(""),
  url: text("url").notNull().default(""),
  note: text("note").notNull().default(""),
  tags: text("tags").notNull().default(""),
  converted: integer("converted").notNull().default(0),
  createdAt: ts("created_at"),
});

export const briefings = sqliteTable("briefings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull().unique(),
  text: text("text").notNull().default(""),
  updatedAt: ts("updated_at"),
});

export const meta = sqliteTable("meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const records = sqliteTable("records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  module: text("module").notNull(),
  title: text("title").notNull().default(""),
  status: text("status").notNull().default(""),
  date: text("date").notNull().default(""),
  amount: real("amount"),
  data: text("data").notNull().default("{}"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

