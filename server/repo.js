'use strict';
const crypto = require('node:crypto');
const { HttpError } = require('./http-utils');
const { tx } = require('./db');
const { nowInTz, parseIso, addDays, weekday, SLOTS, isPast } = require('./time');
const auth = require('./auth');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const APPT_STATUSES = ['confirmed', 'cancelled', 'completed'];
const TICKET_STATUSES = ['open', 'answered', 'closed'];
const j = (s) => JSON.parse(s);

function newCode() {
  let s = 'MH-';
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return s;
}

/** Telefonni +998XXXXXXXXX ko'rinishiga keltiradi; noto'g'ri bo'lsa null. */
function normalizePhone(v) {
  if (typeof v !== 'string') return null;
  let d = v.replace(/\D/g, '');
  if (d.length === 9) d = '998' + d;
  if (d.length !== 12 || !d.startsWith('998')) return null;
  return '+' + d;
}

function cleanName(v) {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  if (s.length < 3 || s.length > 80) return null;
  if (!/^[\p{L}\p{M}'‘’ʻʼ`.\- ]+$/u.test(s) || !/\p{L}/u.test(s)) return null;
  return s;
}

/** Ko'p qatorli matn: boshqaruv belgilarini olib tashlaydi, uzunlikni tekshiradi. null = yaroqsiz. */
function cleanText(v, min, max) {
  if (typeof v !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  return s.length < min || s.length > max ? null : s;
}

function cleanNote(v) {
  if (v === undefined || v === null || v === '') return '';
  return cleanText(v, 0, 500);
}

function checkPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 128 || !/\p{L}/u.test(pw) || !/\d/.test(pw)) {
    throw new HttpError(400, 'bad_password', 'Parol kamida 8 belgi bo‘lishi, harf va raqam qatnashishi kerak.', { field: 'password' });
  }
}

function createRepo(db, config) {
  const APPT_SQL = `SELECT a.*, d.name AS d_name, d.spec AS d_spec, d.price AS d_price, d.city AS d_city,
                           u.name AS u_name, u.phone AS u_phone
                    FROM appointments a JOIN doctors d ON d.id = a.doctor_id LEFT JOIN users u ON u.id = a.user_id`;
  const TICKET_SQL = `SELECT t.*, u.name AS u_name, u.phone AS u_phone,
      (SELECT body FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_body,
      (SELECT role FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_role,
      (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS n
    FROM tickets t JOIN users u ON u.id = t.user_id`;

  const q = {
    doctors: db.prepare('SELECT * FROM doctors ORDER BY rowid'),
    doctor: db.prepare('SELECT * FROM doctors WHERE id = ?'),
    medicines: db.prepare('SELECT * FROM medicines ORDER BY rowid'),
    tests: db.prepare('SELECT * FROM tests ORDER BY rowid'),
    diseases: db.prepare('SELECT * FROM diseases ORDER BY rowid'),
    articles: db.prepare('SELECT * FROM articles ORDER BY rowid'),
    symptoms: db.prepare('SELECT * FROM symptoms ORDER BY rowid'),
    // foydalanuvchilar va sessiyalar
    insUser: db.prepare('INSERT INTO users(name, phone, password_hash, role, created_at) VALUES (?,?,?,?,?)'),
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    userByPhone: db.prepare('SELECT * FROM users WHERE phone = ?'),
    setRole: db.prepare('UPDATE users SET role = ? WHERE id = ?'),
    setHash: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
    insSession: db.prepare('INSERT INTO sessions(token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)'),
    sessionUser: db.prepare('SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'),
    delSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    delAllSessions: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
    anyAdmin: db.prepare("SELECT 1 AS x FROM users WHERE role = 'admin' LIMIT 1"),
    delOtherSessions: db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?'),
    purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    unreadUser: db.prepare('SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND user_unread = 1'),
    unreadAdmin: db.prepare('SELECT COUNT(*) AS n FROM tickets WHERE admin_unread = 1 AND status != \'closed\''),
    // yozilishlar
    booked: db.prepare(`SELECT date, time FROM appointments
                        WHERE doctor_id = ? AND date BETWEEN ? AND ? AND status IN ('confirmed','completed')`),
    insertAppt: db.prepare(`INSERT INTO appointments(code, doctor_id, user_id, date, time, name, phone, note, status, created_at)
                            VALUES (?,?,?,?,?,?,?,?,'confirmed',?)`),
    activeByUser: db.prepare(`SELECT COUNT(*) AS n FROM appointments WHERE user_id = ? AND status = 'confirmed' AND date >= ?`),
    userAtTime: db.prepare(`SELECT 1 FROM appointments WHERE user_id = ? AND date = ? AND time = ? AND status = 'confirmed'`),
    apptByCode: db.prepare(`${APPT_SQL} WHERE a.code = ?`),
    apptsByUser: db.prepare(`${APPT_SQL} WHERE a.user_id = ? ORDER BY a.date, a.time`),
    setApptStatus: db.prepare('UPDATE appointments SET status = ? WHERE code = ?'),
    // murojaatlar
    insTicket: db.prepare(`INSERT INTO tickets(user_id, subject, status, user_unread, admin_unread, created_at, updated_at)
                           VALUES (?,?,'open',0,1,?,?)`),
    insMsg: db.prepare('INSERT INTO ticket_messages(ticket_id, author_id, role, body, created_at) VALUES (?,?,?,?,?)'),
    ticketById: db.prepare(`${TICKET_SQL} WHERE t.id = ?`),
    ticketsByUser: db.prepare(`${TICKET_SQL} WHERE t.user_id = ? ORDER BY t.updated_at DESC, t.id DESC`),
    messages: db.prepare('SELECT m.*, u.name AS author_name FROM ticket_messages m JOIN users u ON u.id = m.author_id WHERE m.ticket_id = ? ORDER BY m.id'),
    openCount: db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ? AND status != 'closed'"),
    touchTicket: db.prepare('UPDATE tickets SET status = ?, user_unread = ?, admin_unread = ?, updated_at = ? WHERE id = ?'),
    readUser: db.prepare('UPDATE tickets SET user_unread = 0 WHERE id = ?'),
    readAdmin: db.prepare('UPDATE tickets SET admin_unread = 0 WHERE id = ?'),
    // admin
    stats: {
      byStatus: db.prepare('SELECT status, COUNT(*) AS n FROM appointments GROUP BY status'),
      count: db.prepare('SELECT COUNT(*) AS n FROM appointments WHERE status = ? AND date >= ? AND date <= ?'),
      users: db.prepare('SELECT COUNT(*) AS n FROM users'),
      ticketsBy: db.prepare('SELECT status, COUNT(*) AS n FROM tickets GROUP BY status'),
    },
    adminUsers: db.prepare(`SELECT u.id, u.name, u.phone, u.role, u.created_at,
      (SELECT COUNT(*) FROM appointments a WHERE a.user_id = u.id) AS appts,
      (SELECT COUNT(*) FROM tickets t WHERE t.user_id = u.id) AS tix
      FROM users u ORDER BY u.id DESC LIMIT 500`),
  };

  const dto = {
    doctor: (d) => ({ id: d.id, name: d.name, spec: d.spec, city: d.city, exp: d.exp, price: d.price, rating: d.rating }),
    medicine: (m) => ({ id: m.id, name: m.name, form: m.form, group: m.grp, rx: !!m.rx, info: m.info, an: j(m.analogs) }),
    test: (t) => ({ id: t.id, name: t.name, prep: t.prep, time: t.time, price: t.price }),
    disease: (k) => ({ id: k.id, name: k.name, spec: k.spec, about: k.about, sym: j(k.symptoms), prev: j(k.prevention), when: k.when_text }),
    article: (a) => ({ id: a.id, title: a.title, tag: a.tag, min: a.minutes, body: j(a.body) }),
    symptom: (s) => ({ id: s.id, t: s.title, w: j(s.weights), red: !!s.red }),
    user: (u) => ({
      id: u.id, name: u.name, phone: u.phone, role: u.role,
      unread: (u.role === 'admin' ? q.unreadAdmin.get() : q.unreadUser.get(u.id)).n,
    }),
    appt: (r, withUser) => ({
      code: r.code, date: r.date, time: r.time, status: r.status, name: r.name, phone: r.phone, note: r.note, createdAt: r.created_at,
      doctor: { id: r.doctor_id, name: r.d_name, spec: r.d_spec, price: r.d_price, city: r.d_city },
      ...(withUser ? { user: r.user_id ? { id: r.user_id, name: r.u_name, phone: r.u_phone } : null } : {}),
    }),
    ticket: (t, withUser) => ({
      id: t.id, subject: t.subject, status: t.status, messageCount: t.n, createdAt: t.created_at, updatedAt: t.updated_at,
      unread: !!(withUser ? t.admin_unread : t.user_unread),
      last: t.last_body === null || t.last_body === undefined ? null : { role: t.last_role, body: t.last_body.length > 140 ? t.last_body.slice(0, 140) + '…' : t.last_body },
      ...(withUser ? { user: { id: t.user_id, name: t.u_name, phone: t.u_phone } } : {}),
    }),
    message: (m) => ({ id: m.id, role: m.role, author: m.author_name, body: m.body, createdAt: m.created_at }),
  };

  const now = () => nowInTz(config.tz);

  // ---------------- katalog ----------------
  function catalog() {
    const doctors = q.doctors.all().map(dto.doctor);
    return {
      specs: [...new Set(doctors.map((d) => d.spec))].sort((a, b) => a.localeCompare(b, 'uz')),
      cities: [...new Set(doctors.map((d) => d.city))],
      doctors,
      medicines: q.medicines.all().map(dto.medicine),
      tests: q.tests.all().map(dto.test),
      diseases: q.diseases.all().map(dto.disease),
      articles: q.articles.all().map(dto.article),
      symptoms: q.symptoms.all().map(dto.symptom),
    };
  }

  function listDoctors({ spec, city, q: text, sort } = {}) {
    const n = (text || '').toLowerCase().trim();
    const list = q.doctors.all().map(dto.doctor).filter((d) =>
      (!spec || d.spec === spec) && (!city || d.city === city) &&
      (!n || `${d.name} ${d.spec} ${d.city}`.toLowerCase().includes(n)));
    if (sort === 'price') list.sort((a, b) => a.price - b.price);
    else if (sort === 'exp') list.sort((a, b) => b.exp - a.exp);
    else list.sort((a, b) => b.rating - a.rating);
    return list;
  }

  function getDoctor(id) {
    const d = q.doctor.get(id);
    return d ? dto.doctor(d) : null;
  }

  function availability(doctorId, days) {
    const t = now();
    const last = addDays(t.date, config.horizonDays);
    const booked = new Set(q.booked.all(doctorId, t.date, last).map((r) => `${r.date} ${r.time}`));
    const out = [];
    for (let d = t.date; d <= last && out.length < days; d = addDays(d, 1)) {
      if (weekday(d) === 0) continue; // yakshanba dam olish kuni
      const slots = SLOTS.map((time) => ({ time, free: !booked.has(`${d} ${time}`) && !isPast(d, time, t) }));
      if (d === t.date && !slots.some((s) => s.free)) continue; // bugun qabul tugagan bo'lsa ko'rsatmaymiz
      out.push({ date: d, weekday: weekday(d), slots });
    }
    return { doctorId, today: t.date, days: out };
  }

  // ---------------- hisoblar ----------------
  async function createUser({ name, phone, password, role = 'user' }) {
    const n = cleanName(name);
    if (!n) throw new HttpError(400, 'bad_name', 'Ism-familiyani to‘g‘ri kiriting (3–80 harf).', { field: 'name' });
    const p = normalizePhone(phone);
    if (!p) throw new HttpError(400, 'bad_phone', 'Telefon raqamini to‘liq kiriting, masalan: +998 90 123 45 67.', { field: 'phone' });
    checkPassword(password);
    const hash = await auth.hashPassword(password);
    try {
      const r = q.insUser.run(n, p, hash, role, new Date().toISOString());
      return q.userById.get(Number(r.lastInsertRowid));
    } catch (e) {
      if (/UNIQUE/i.test(String(e && e.message))) {
        throw new HttpError(409, 'phone_taken', 'Bu telefon raqami bilan hisob allaqachon bor. “Kirish” bo‘limidan foydalaning.', { field: 'phone' });
      }
      throw e;
    }
  }

  async function register(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'bad_body', 'So‘rov ma’lumotlari noto‘g‘ri.');
    return createUser({ name: body.name, phone: body.phone, password: body.password, role: 'user' });
  }

  /** Telefon va parol to'g'ri bo'lsa foydalanuvchi qatorini, aks holda null qaytaradi. */
  async function authenticate(phoneRaw, password) {
    const phone = normalizePhone(phoneRaw);
    const pw = typeof password === 'string' && password.length <= 128 ? password : '';
    const row = phone ? q.userByPhone.get(phone) : null;
    if (!row) { await auth.fakeVerify(pw); return null; }
    return (await auth.verifyPassword(pw, row.password_hash)) ? row : null;
  }

  function createSession(userId) {
    const token = auth.newToken();
    const t = new Date();
    q.purgeSessions.run(t.toISOString());
    q.insSession.run(auth.sha256(token), userId, t.toISOString(), new Date(t.getTime() + config.sessionDays * 86_400_000).toISOString());
    return token;
  }

  function userBySession(token) {
    if (!token || typeof token !== 'string' || token.length > 100) return null;
    const h = auth.sha256(token);
    const r = q.sessionUser.get(h);
    if (!r) return null;
    if (r.expires_at <= new Date().toISOString()) { q.delSession.run(h); return null; }
    return r;
  }

  const destroySession = (token) => { if (token) q.delSession.run(auth.sha256(token)); };

  async function changePassword(user, current, next, token) {
    const row = q.userById.get(user.id);
    if (typeof current !== 'string' || !(await auth.verifyPassword(current, row.password_hash))) {
      throw new HttpError(403, 'wrong_password', 'Joriy parol noto‘g‘ri.', { field: 'current' });
    }
    checkPassword(next);
    if (next === current) throw new HttpError(400, 'same_password', 'Yangi parol joriy paroldan farq qilishi kerak.', { field: 'next' });
    q.setHash.run(await auth.hashPassword(next), user.id);
    q.delOtherSessions.run(user.id, auth.sha256(token));
  }

  /** Admin hisobini yaratadi yoki mavjud foydalanuvchini admin qiladi. Parolni o'zgartirmaydi. */
  async function ensureAdmin({ phone, name, password }) {
    const p = normalizePhone(phone);
    if (!p) throw new Error('ADMIN_PHONE noto‘g‘ri: +998901234567 ko‘rinishida bo‘lishi kerak.');
    const existing = q.userByPhone.get(p);
    if (existing) {
      if (existing.role === 'admin') return 'exists';
      q.setRole.run('admin', existing.id);
      return 'promoted';
    }
    await createUser({ name, phone: p, password, role: 'admin' });
    return 'created';
  }

  const hasAdmin = () => !!q.anyAdmin.get();

  /** Mavjud foydalanuvchi parolini tiklaydi (CLI uchun); barcha seanslar tugatiladi. */
  async function resetPassword(phone, password) {
    const p = normalizePhone(phone);
    const u = p && q.userByPhone.get(p);
    if (!u) throw new Error('Bunday telefon raqamli foydalanuvchi topilmadi.');
    checkPassword(password);
    q.setHash.run(await auth.hashPassword(password), u.id);
    q.delAllSessions.run(u.id);
  }

  // ---------------- yozilishlar ----------------
  function validateBooking(body, user) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'bad_body', 'So‘rov ma’lumotlari noto‘g‘ri.');
    const name = body.name === undefined || body.name === '' ? user.name : cleanName(body.name);
    if (!name) throw new HttpError(400, 'bad_name', 'Ism-familiyani to‘g‘ri kiriting (3–80 harf).', { field: 'name' });
    const phone = body.phone === undefined || body.phone === '' ? user.phone : normalizePhone(body.phone);
    if (!phone) throw new HttpError(400, 'bad_phone', 'Telefon raqamini to‘liq kiriting, masalan: +998 90 123 45 67.', { field: 'phone' });
    const note = cleanNote(body.note);
    if (note === null) throw new HttpError(400, 'bad_note', 'Shikoyat matni 500 belgidan oshmasligi kerak.', { field: 'note' });
    if (typeof body.doctorId !== 'string' || !body.doctorId) throw new HttpError(400, 'bad_doctor', 'Shifokor tanlanmagan.');
    if (!parseIso(body.date)) throw new HttpError(400, 'bad_date', 'Sana noto‘g‘ri.', { field: 'date' });
    if (typeof body.time !== 'string' || !SLOTS.includes(body.time)) throw new HttpError(400, 'bad_time', 'Vaqt noto‘g‘ri.', { field: 'time' });
    return { name, phone, note, doctorId: body.doctorId, date: body.date, time: body.time };
  }

  function createAppointment(user, body) {
    const v = validateBooking(body, user);
    const t = now();
    return tx(db, () => {
      if (!q.doctor.get(v.doctorId)) throw new HttpError(404, 'doctor_not_found', 'Shifokor topilmadi.');
      if (weekday(v.date) === 0) throw new HttpError(400, 'bad_date', 'Yakshanba kuni qabul yo‘q.', { field: 'date' });
      if (v.date < t.date || v.date > addDays(t.date, config.horizonDays)) {
        throw new HttpError(400, 'bad_date', `Faqat bugundan boshlab ${config.horizonDays} kun ichida yozilish mumkin.`, { field: 'date' });
      }
      if (isPast(v.date, v.time, t)) throw new HttpError(409, 'slot_past', 'Bu vaqt o‘tib ketgan yoki juda yaqin. Boshqa vaqtni tanlang.');
      if (q.activeByUser.get(user.id, t.date).n >= config.maxActivePerUser) {
        throw new HttpError(409, 'too_many', `Bir vaqtning o‘zida ${config.maxActivePerUser} tadan ortiq faol yozilish mumkin emas.`);
      }
      if (q.userAtTime.get(user.id, v.date, v.time)) {
        throw new HttpError(409, 'user_busy', 'Shu vaqtga boshqa shifokorga yozilgansiz.');
      }
      for (let attempt = 0; attempt < 6; attempt++) {
        const code = newCode();
        try {
          q.insertAppt.run(code, v.doctorId, user.id, v.date, v.time, v.name, v.phone, v.note, new Date().toISOString());
          return dto.appt(q.apptByCode.get(code));
        } catch (e) {
          const msg = String(e && e.message);
          if (/UNIQUE/i.test(msg) && /doctor_id/.test(msg)) throw new HttpError(409, 'slot_taken', 'Bu vaqt band bo‘lib qoldi. Boshqa vaqtni tanlang.');
          if (/UNIQUE/i.test(msg) && /code/.test(msg)) continue; // kod to'qnashuvi: qayta uriniladi
          throw e;
        }
      }
      throw new HttpError(500, 'code_failed', 'Yozilish kodini yaratib bo‘lmadi. Qayta urinib ko‘ring.');
    });
  }

  const myAppointments = (user) => q.apptsByUser.all(user.id).map((r) => dto.appt(r));

  function cancelMine(user, code) {
    return tx(db, () => {
      const r = typeof code === 'string' ? q.apptByCode.get(code.trim().toUpperCase()) : null;
      if (!r || r.user_id !== user.id) throw new HttpError(404, 'not_found', 'Yozilish topilmadi.');
      if (r.status !== 'confirmed') throw new HttpError(409, 'not_cancellable', 'Bu yozilishni bekor qilib bo‘lmaydi.');
      if (isPast(r.date, r.time, now())) {
        throw new HttpError(409, 'too_late', 'Qabulga 30 daqiqadan kam qolgan yoki vaqt o‘tgan. Shifokorga qo‘ng‘iroq qiling.');
      }
      q.setApptStatus.run('cancelled', r.code);
      return dto.appt(q.apptByCode.get(r.code));
    });
  }

  // ---------------- murojaatlar ----------------
  function threadOf(row, withUser) {
    return { ticket: dto.ticket(row, withUser), messages: q.messages.all(row.id).map(dto.message) };
  }

  function ownTicket(user, id) {
    const row = q.ticketById.get(Number(id));
    if (!row || row.user_id !== user.id) throw new HttpError(404, 'not_found', 'Murojaat topilmadi.');
    return row;
  }

  const listTickets = (user) => q.ticketsByUser.all(user.id).map((t) => dto.ticket(t, false));

  function createTicket(user, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'bad_body', 'So‘rov ma’lumotlari noto‘g‘ri.');
    const subject = cleanText(body.subject, 3, 120);
    if (!subject || subject.includes('\n')) throw new HttpError(400, 'bad_subject', 'Mavzu 3–120 belgi bo‘lishi kerak.', { field: 'subject' });
    const text = cleanText(body.body, 5, 2000);
    if (!text) throw new HttpError(400, 'bad_body_text', 'Xabar 5–2000 belgi bo‘lishi kerak.', { field: 'body' });
    return tx(db, () => {
      if (q.openCount.get(user.id).n >= config.maxOpenTickets) {
        throw new HttpError(409, 'too_many', `Ochiq murojaatlar soni ${config.maxOpenTickets} tadan oshmasligi kerak. Avval eskilarini yoping.`);
      }
      const ts = new Date().toISOString();
      const id = Number(q.insTicket.run(user.id, subject, ts, ts).lastInsertRowid);
      q.insMsg.run(id, user.id, 'user', text, ts);
      return threadOf(q.ticketById.get(id), false);
    });
  }

  function getTicket(user, id) {
    const row = ownTicket(user, id);
    if (row.user_unread) q.readUser.run(row.id);
    return threadOf(q.ticketById.get(row.id), false);
  }

  function addMessage(user, id, body) {
    const text = cleanText(body && body.body, 2, 2000);
    if (!text) throw new HttpError(400, 'bad_body_text', 'Xabar 2–2000 belgi bo‘lishi kerak.', { field: 'body' });
    return tx(db, () => {
      const row = ownTicket(user, id);
      if (row.status === 'closed') throw new HttpError(409, 'ticket_closed', 'Murojaat yopilgan. Yangi murojaat yozing.');
      const ts = new Date().toISOString();
      q.insMsg.run(row.id, user.id, 'user', text, ts);
      q.touchTicket.run('open', 0, 1, ts, row.id);
      return threadOf(q.ticketById.get(row.id), false);
    });
  }

  function adminListTickets({ status } = {}) {
    if (status && !TICKET_STATUSES.includes(status)) throw new HttpError(400, 'bad_status', 'Holat noto‘g‘ri.');
    const sql = `${TICKET_SQL} ${status ? 'WHERE t.status = ?' : ''} ORDER BY t.admin_unread DESC, t.updated_at DESC, t.id DESC LIMIT 300`;
    return db.prepare(sql).all(...(status ? [status] : [])).map((t) => dto.ticket(t, true));
  }

  function adminGetTicket(id) {
    const row = q.ticketById.get(Number(id));
    if (!row) throw new HttpError(404, 'not_found', 'Murojaat topilmadi.');
    if (row.admin_unread) q.readAdmin.run(row.id);
    return threadOf(q.ticketById.get(row.id), true);
  }

  function adminReply(admin, id, body) {
    const text = cleanText(body && body.body, 2, 2000);
    if (!text) throw new HttpError(400, 'bad_body_text', 'Javob 2–2000 belgi bo‘lishi kerak.', { field: 'body' });
    return tx(db, () => {
      const row = q.ticketById.get(Number(id));
      if (!row) throw new HttpError(404, 'not_found', 'Murojaat topilmadi.');
      const ts = new Date().toISOString();
      q.insMsg.run(row.id, admin.id, 'admin', text, ts);
      q.touchTicket.run(body.close ? 'closed' : 'answered', 1, 0, ts, row.id);
      return threadOf(q.ticketById.get(row.id), true);
    });
  }

  function adminSetTicketStatus(id, status) {
    if (!['open', 'closed'].includes(status)) throw new HttpError(400, 'bad_status', 'Holat “open” yoki “closed” bo‘lishi kerak.');
    return tx(db, () => {
      const row = q.ticketById.get(Number(id));
      if (!row) throw new HttpError(404, 'not_found', 'Murojaat topilmadi.');
      q.touchTicket.run(status, row.user_unread, status === 'open' ? 1 : 0, new Date().toISOString(), row.id);
      return threadOf(q.ticketById.get(row.id), true);
    });
  }

  // ---------------- admin: yozilishlar, foydalanuvchilar, hisobot ----------------
  function adminListAppointments({ date, status, doctorId } = {}) {
    const where = [];
    const args = [];
    if (date) { where.push('a.date = ?'); args.push(date); }
    if (status) { where.push('a.status = ?'); args.push(status); }
    if (doctorId) { where.push('a.doctor_id = ?'); args.push(doctorId); }
    const sql = `${APPT_SQL} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY a.date, a.time LIMIT 500`;
    return db.prepare(sql).all(...args).map((r) => dto.appt(r, true));
  }

  function adminSetAppointmentStatus(code, status) {
    if (!APPT_STATUSES.includes(status)) throw new HttpError(400, 'bad_status', 'Holat noto‘g‘ri.');
    const r = q.apptByCode.get(String(code).toUpperCase());
    if (!r) throw new HttpError(404, 'not_found', 'Yozilish topilmadi.');
    try { q.setApptStatus.run(status, r.code); } catch (e) {
      if (/UNIQUE/i.test(String(e.message))) throw new HttpError(409, 'slot_taken', 'Bu vaqt boshqa yozilish bilan band, qayta faollashtirib bo‘lmaydi.');
      throw e;
    }
    return dto.appt(q.apptByCode.get(r.code), true);
  }

  function adminUsers() {
    return q.adminUsers.all().map((u) => ({ id: u.id, name: u.name, phone: u.phone, role: u.role, createdAt: u.created_at, appointments: u.appts, tickets: u.tix }));
  }

  function adminStats() {
    const t = now();
    const appt = Object.fromEntries(APPT_STATUSES.map((s) => [s, 0]));
    for (const r of q.stats.byStatus.all()) appt[r.status] = r.n;
    const tix = Object.fromEntries(TICKET_STATUSES.map((s) => [s, 0]));
    for (const r of q.stats.ticketsBy.all()) tix[r.status] = r.n;
    return {
      today: t.date,
      todayConfirmed: q.stats.count.get('confirmed', t.date, t.date).n,
      upcomingConfirmed: q.stats.count.get('confirmed', t.date, '9999-12-31').n,
      appointments: appt,
      tickets: tix,
      unreadTickets: q.unreadAdmin.get().n,
      users: q.stats.users.get().n,
    };
  }

  return {
    catalog, listDoctors, getDoctor, availability,
    register, authenticate, createSession, userBySession, destroySession, changePassword, ensureAdmin, createUser, hasAdmin, resetPassword,
    userDto: dto.user,
    createAppointment, myAppointments, cancelMine,
    listTickets, createTicket, getTicket, addMessage,
    adminListTickets, adminGetTicket, adminReply, adminSetTicketStatus,
    adminListAppointments, adminSetAppointmentStatus, adminUsers, adminStats,
  };
}

module.exports = { createRepo, normalizePhone };
