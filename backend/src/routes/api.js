import { Router } from 'express';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { lessons, registrations, users } from '../db/schema.js';

const router = Router();

function toMySqlDateTime(value) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// --- REGISZTRÁCIÓ ---
router.post('/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'E-mail cím és jelszó megadása kötelező.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await db.select().from(users).where(eq(users.email, normalizedEmail));
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Ez az e-mail cím már regisztrálva van.' });
    }

    const [created] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash: password,
        name: name && String(name).trim() ? String(name).trim() : normalizedEmail.split('@')[0],
        role: 'visitor',
      })
      .$returningId();

    return res.status(201).json({
      user: {
        id: created.id,
        email: normalizedEmail,
        name: name && String(name).trim() ? String(name).trim() : normalizedEmail.split('@')[0],
        role: 'visitor',
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ message: 'Hiba történt a regisztráció során.' });
  }
});

// --- BEJELENTKEZÉS ---
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const [user] = await db.select().from(users).where(eq(users.email, normalizedEmail));
    if (!user || user.passwordHash !== password) {
      return res.status(401).json({ message: 'Hibás e-mail cím vagy jelszó.' });
    }

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Hiba történt a bejelentkezés során.' });
  }
});

// --- ÓRÁK LISTÁZÁSA SZABAD HELYEKKEL ---
router.get('/lessons', async (req, res) => {
  try {
    const userId = Number(req.query.userId) || 0;

    const rows = await db
      .select({
        id: lessons.id,
        subject: lessons.subject,
        teacher: lessons.teacher,
        room: lessons.room,
        startTime: lessons.startTime,
        endTime: lessons.endTime,
        capacity: lessons.capacity,
        bookedCount: sql`CAST(count(${registrations.id}) AS UNSIGNED)`,
      })
      .from(lessons)
      .leftJoin(registrations, eq(lessons.id, registrations.lessonId))
      .groupBy(lessons.id)
      .orderBy(lessons.startTime);

    let myLessonIds = new Set();
    if (userId > 0) {
      const myRegs = await db
        .select({ lessonId: registrations.lessonId })
        .from(registrations)
        .where(eq(registrations.userId, userId));
      myLessonIds = new Set(myRegs.map((r) => r.lessonId));
    }

    const data = rows.map((row) => {
      const booked = Number(row.bookedCount) || 0;
      return {
        ...row,
        bookedCount: booked,
        freeSpots: Math.max(0, row.capacity - booked),
        isRegistered: myLessonIds.has(row.id),
      };
    });

    return res.json(data);
  } catch (err) {
    console.error('Get lessons error:', err);
    return res.status(500).json({ message: 'Nem sikerült betölteni az órákat.' });
  }
});

// --- ADMIN: ÚJ ÓRA LÉTREHOZÁSA TEREMÜTKÖZÉS-VALIDÁCIÓVAL ---
router.post('/lessons', async (req, res) => {
  try {
    const { subject, teacher, room, startTime, endTime, capacity } = req.body;
    const start = new Date(startTime);
    const end = new Date(endTime);
    const cap = Number(capacity);

    if (
      !subject ||
      !teacher ||
      !room ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      !Number.isInteger(cap) ||
      cap < 1
    ) {
      return res.status(400).json({ message: 'Kérjük, tölts ki minden mezőt érvényes adatokkal.' });
    }

    if (end <= start) {
      return res.status(400).json({ message: 'A befejezés időpontjának a kezdés után kell lennie.' });
    }

    const cleanRoom = String(room).trim();
    const startFormatted = toMySqlDateTime(start);
    const endFormatted = toMySqlDateTime(end);

    const conflicts = await db
      .select()
      .from(lessons)
      .where(
        and(
          eq(lessons.room, cleanRoom),
          lt(lessons.startTime, endFormatted),
          gt(lessons.endTime, startFormatted)
        )
      );

    if (conflicts.length > 0) {
      return res.status(409).json({
        message: `Teremütközés! A(z) "${cleanRoom}" terem ebben az időszakban már foglalt (${conflicts[0].subject}).`,
      });
    }

    const [created] = await db
      .insert(lessons)
      .values({
        subject: String(subject).trim(),
        teacher: String(teacher).trim(),
        room: cleanRoom,
        startTime: startFormatted,
        endTime: endFormatted,
        capacity: cap,
      })
      .$returningId();

    return res.status(201).json({ id: created.id });
  } catch (err) {
    console.error('Create lesson error:', err);
    return res.status(500).json({ message: 'Hiba történt az óra létrehozásakor.' });
  }
});

// --- ADMIN: ÓRA TÖRLÉSE ---
router.delete('/lessons/:id', async (req, res) => {
  try {
    const lessonId = Number(req.params.id);
    if (!Number.isInteger(lessonId) || lessonId <= 0) {
      return res.status(400).json({ message: 'Érvénytelen óra azonosító.' });
    }

    const existing = await db.select().from(lessons).where(eq(lessons.id, lessonId));
    if (existing.length === 0) {
      return res.status(404).json({ message: 'A megadott óra nem található.' });
    }

    await db.delete(lessons).where(eq(lessons.id, lessonId));
    return res.json({ message: 'Az óra és a hozzá tartozó jelentkezések törölve lettek.' });
  } catch (err) {
    console.error('Delete lesson error:', err);
    return res.status(500).json({ message: 'Hiba történt az óra törlésekor.' });
  }
});

// --- LÁTOGATÓ: JELENTKEZÉS ÓRÁRA ---
router.post('/registrations', async (req, res) => {
  try {
    const userId = Number(req.body.userId);
    const lessonId = Number(req.body.lessonId);

    if (!Number.isInteger(userId) || userId <= 0 || !Number.isInteger(lessonId) || lessonId <= 0) {
      return res.status(400).json({ message: 'Érvénytelen jelentkezési adatok.' });
    }

    const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
    if (!lesson) {
      return res.status(404).json({ message: 'Az óra nem található.' });
    }

    const [{ count }] = await db
      .select({ count: sql`CAST(count(*) AS UNSIGNED)` })
      .from(registrations)
      .where(eq(registrations.lessonId, lessonId));

    if (Number(count) >= lesson.capacity) {
      return res.status(400).json({ message: 'Erre az órára már elfogytak a szabad helyek.' });
    }

    const existing = await db
      .select()
      .from(registrations)
      .where(and(eq(registrations.userId, userId), eq(registrations.lessonId, lessonId)));

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Erre az órára már jelentkeztél.' });
    }

    const [created] = await db
      .insert(registrations)
      .values({ userId, lessonId })
      .$returningId();

    return res.status(201).json({ id: created.id, userId, lessonId });
  } catch (err) {
    console.error('Register lesson error:', err);
    return res.status(500).json({ message: 'Nem sikerült a jelentkezés.' });
  }
});

// --- LÁTOGATÓ: SAJÁT MENETREND ---
router.get('/registrations/my', async (req, res) => {
  try {
    const userId = Number(req.query.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ message: 'Hiányzó vagy érvénytelen felhasználó azonosító.' });
    }

    const rows = await db
      .select({
        registrationId: registrations.id,
        lessonId: lessons.id,
        subject: lessons.subject,
        teacher: lessons.teacher,
        room: lessons.room,
        startTime: lessons.startTime,
        endTime: lessons.endTime,
      })
      .from(registrations)
      .innerJoin(lessons, eq(registrations.lessonId, lessons.id))
      .where(eq(registrations.userId, userId))
      .orderBy(lessons.startTime);

    return res.json(rows);
  } catch (err) {
    console.error('My schedule error:', err);
    return res.status(500).json({ message: 'Nem sikerült betölteni a saját menetrendet.' });
  }
});

// --- LÁTOGATÓ: JELENTKEZÉS VISSZAMONDÁSA ---
router.delete('/registrations/:id', async (req, res) => {
  try {
    const regId = Number(req.params.id);
    if (!Number.isInteger(regId) || regId <= 0) {
      return res.status(400).json({ message: 'Érvénytelen jelentkezés azonosító.' });
    }

    const existing = await db.select().from(registrations).where(eq(registrations.id, regId));
    if (existing.length === 0) {
      return res.status(404).json({ message: 'A jelentkezés nem található.' });
    }

    await db.delete(registrations).where(eq(registrations.id, regId));
    return res.json({ message: 'Jelentkezés sikeresen visszamondva, a hely felszabadult.' });
  } catch (err) {
    console.error('Cancel registration error:', err);
    return res.status(500).json({ message: 'Hiba történt a visszamondás során.' });
  }
});

export default router;