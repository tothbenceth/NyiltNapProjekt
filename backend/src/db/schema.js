import { mysqlTable, serial, varchar, int, datetime, uniqueIndex } from 'drizzle-orm/mysql-core';

export const users = mysqlTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  role: varchar('role', { length: 32 }).notNull().default('visitor'),
  createdAt: datetime('created_at').defaultNow().notNull(),
});

export const lessons = mysqlTable('lessons', {
  id: serial('id').primaryKey(),
  subject: varchar('subject', { length: 255 }).notNull(),
  teacher: varchar('teacher', { length: 255 }).notNull(),
  room: varchar('room', { length: 100 }).notNull(),
  startTime: datetime('start_time').notNull(),
  endTime: datetime('end_time').notNull(),
  capacity: int('capacity').notNull(),
  createdAt: datetime('created_at').defaultNow().notNull(),
});

export const registrations = mysqlTable(
  'registrations',
  {
    id: serial('id').primaryKey(),
    userId: int('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lessonId: int('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    createdAt: datetime('created_at').defaultNow().notNull(),
  },
  (table) => ({
    userLessonUnique: uniqueIndex('user_lesson_unique_idx').on(table.userId, table.lessonId),
  })
);