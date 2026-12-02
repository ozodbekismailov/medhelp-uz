# MedHelp Uz

Tibbiy portal: shifokorlar, dorilar haqida ma'lumot, tahlillar, kasalliklar, maqolalar, simptom tekshiruvi,
**onlayn yozilish**, **hisob (ro'yxatdan o'tish / kirish)** va **murojaatlar** (foydalanuvchi yozadi, admin javob beradi).

- **Frontend:** `public/` (oddiy HTML/CSS/JS, framework yo'q)
- **Backend:** `server/` (Node.js, **tashqi paketsiz**; SQLite — `node:sqlite`)

## Ishga tushirish

Talab: **Node.js 22.13 yoki yangiroq**. `npm install` shart emas.

```bash
cp .env.example .env     # ADMIN_PHONE va ADMIN_PASSWORD ni to'ldiring
npm start                # http://127.0.0.1:3000
```

Server ishga tushganda `ADMIN_PHONE` / `ADMIN_PASSWORD` bo'yicha admin hisobi yaratiladi
(shu raqamli foydalanuvchi bor bo'lsa, u admin qilinadi; parol o'zgarmaydi). Admin panel: **/admin**.

Admin'ni qo'lda yaratish yoki parolni tiklash:
```bash
ADMIN_PASSWORD='Kuchli12345' npm run create-admin -- +998901234567 "Ism Familiya"
ADMIN_PASSWORD='Yangi12345'  npm run create-admin -- +998901234567 --reset
```

| Buyruq | Vazifasi |
|---|---|
| `npm start` | Serverni ishga tushiradi |
| `npm run dev` | O'zgarishda qayta ishga tushadi |
| `npm test` | Testlar (20 ta) |
| `npm run seed` | Bazani o'chirib, namunaviy ma'lumotlar bilan qayta yaratadi |
| `npm run create-admin` | Admin yaratish / parolni tiklash |

### Docker
```bash
ADMIN_PHONE=+998901234567 ADMIN_PASSWORD='Kuchli12345' docker compose up -d --build
```

## Sozlamalar (`.env`)

| O'zgaruvchi | Izoh |
|---|---|
| `PORT`, `HOST`, `DB_PATH` | Port (3000), manzil (127.0.0.1), SQLite fayl |
| `ADMIN_PHONE`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Birinchi admin |
| `COOKIE_SECURE` | HTTPS bo'lsa `1` (cookie `Secure`) |
| `TRUST_PROXY` | Nginx/Caddy ortida `1` |
| `APP_TZ` | `Asia/Tashkent` |
| `QUIET` | `1` bo'lsa so'rovlar loglanmaydi |

## Foydalanuvchi oqimi
1. **Hisob yaratish:** ism, telefon (+998…), parol (8+ belgi, harf va raqam).
2. **Yozilish** va **murojaat** faqat kirgandan keyin.
3. **Murojaatlar:** mavzu + xabar yuboriladi, admin javobi shu yerda ko'rinadi (o'qilmagan belgisi bilan), yozishmani davom ettirish mumkin.
4. **Admin** (`/admin`): murojaatlar qutisi (javob berish, javob berib yopish, qayta ochish), yozilishlar (holatni o'zgartirish), foydalanuvchilar, statistika.

## API

Javoblar JSON; xato: `{"error":{"code","message"}}`. Seans — `mh_sid` cookie (HttpOnly, SameSite=Lax).

| Manzil | Vazifasi |
|---|---|
| `GET /api/health`, `GET /api/catalog` | Holat; shifokorlar, dorilar, tahlillar, kasalliklar, maqolalar |
| `GET /api/doctors[?spec&city&q&sort]`, `/api/doctors/:id`, `/api/doctors/:id/availability` | Shifokorlar va bo'sh vaqtlar |
| `POST /api/auth/register`, `/login`, `/logout`; `GET /api/auth/me`; `PUT /api/auth/password` | Hisob |
| `POST /api/appointments`, `GET /api/appointments/mine`, `POST /api/appointments/cancel` | Yozilish (kirish talab qilinadi) |
| `GET/POST /api/tickets`, `GET /api/tickets/:id`, `POST /api/tickets/:id/messages` | Murojaatlar (o'zining) |
| `GET /api/admin/stats`, `/users`, `/appointments`, `/tickets`, `/tickets/:id` | Admin o'qish |
| `POST /api/admin/appointments/status`, `/tickets/:id/reply` (`close:true` ixtiyoriy), `/tickets/:id/status` | Admin amallar |

## Xavfsizlik
Parollar scrypt bilan xeshlanadi; seans tokenlari bazada faqat sha256 ko'rinishida; kirishda urinishlar cheklanadi (IP va telefon bo'yicha);
boshqa sayt Origin'idan kelgan o'zgartiruvchi so'rovlar rad etiladi; CSP yoqilgan. Production'da **HTTPS** va `COOKIE_SECURE=1` ishlating.

## Cheklovlar
- Telefon raqami SMS orqali **tasdiqlanmaydi** (u faqat kirish identifikatori).
- Parolni unutganda tiklash faqat admin orqali (`create-admin --reset`); email/SMS yo'q.
- Shifokorlar va ma'lumotlar namunaviy; haqiqiy shaxslarga ulanmagan. "Dorilar" bo'limi faqat ma'lumot (narx va dorixona yo'q).
- Rozilik belgisi faqat brauzerda tekshiriladi.
- Eski (klinika/dorixonali) baza avtomatik yangilanadi: klinika/dorixona jadvallari o'chadi; eski yozilishlar saqlanadi, faqat adminga ko'rinadi.

## Biznes qoidalari
Qabul 09:00–16:30 (30 daqiqa), yakshanba dam; 14 kun oldindan; 30 daqiqadan kam qolgan vaqt yopiq; bir shifokor vaqtiga bitta faol yozilish (unique indeks);
bir foydalanuvchida 5 tagacha faol yozilish va 10 tagacha ochiq murojaat.
