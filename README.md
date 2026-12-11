# Сервіс інвентаризації (ЛР7)

Express 5 + PostgreSQL, запуск через Docker Compose.

## Вимоги

- Docker та Docker Compose v2
- Node.js 22.12+ (лише для запуску тестів поза контейнером)

## Запуск

```bash
cp .env.sample .env      # за потреби змініть значення
docker compose up
```

Сервер буде доступний на `http://localhost:8080` (порт задається змінною `PORT` у `.env`):

- форма реєстрації: `http://localhost:8080/RegisterForm.html`
- форма пошуку: `http://localhost:8080/SearchForm.html`
- Swagger UI: `http://localhost:8080/api-docs/`

Таблицю БД створює скрипт `db/init.sql` при першому старті контейнера з PostgreSQL.
Дані (БД і фото) зберігаються в томах `pg_data` та `photos_data` і переживають `docker compose down` -> `up`.

Зміна файлів у `src/`, `public/` або `openapi.yaml` автоматично перезапускає сервер через nodemon без перезбирання образу.

## Відлагодження

Node-інспектор працює разом із nodemon та проброшений на `127.0.0.1:9229`.
Відкрийте `chrome://inspect`, натисніть **Configure...**, додайте `localhost:9229` і оберіть **inspect** біля `src/server.js`.

## Тести

```bash
npm install
npm test
```

## Зміна залежностей

Каталог `/app/node_modules` у контейнері є анонімним томом, тому після зміни залежностей
потрібно перезібрати образ і створити том заново:

```bash
docker compose up --build -V
```

## API

Усі відповіді сервера JSON, крім форм (`/RegisterForm.html`, `/SearchForm.html`), документації (`/api-docs`) і самого фото.

### Операції

| Операція | Метод і шлях | Тіло запиту | Успіх | Помилки |
|---|---|---|---|---|
| Форма реєстрації | `GET /RegisterForm.html` | — | 200 `text/html` | 405 |
| Форма пошуку | `GET /SearchForm.html` | — | 200 `text/html` | 405 |
| Зареєструвати | `POST /inventory` | `multipart/form-data`: `name`* (1–100), `description` (≤1000), `photo` (файл, необов'язковий) | 201 JSON Item + `Location: /inventory/{id}` | 400, 413 |
| Перелік | `GET /inventory` | — | 200 JSON `Item[]` | — |
| Одна річ | `GET /inventory/{id}` | — | 200 JSON Item | 400, 404 |
| Змінити назву/опис | `PATCH /inventory/{id}` | `application/json` `{ name?, description? }`, хоча б одне поле | 200 JSON Item | 400, 404, 413 |
| Отримати фото | `GET /inventory/{id}/photo` | — | 200 `image/*` | 400, 404 |
| Замінити фото | `PUT /inventory/{id}/photo` | `multipart/form-data`: `photo`* | 200 JSON Item | 400, 404, 413 |
| Видалити | `DELETE /inventory/{id}` | — | 204, без тіла | 400, 404 |
| Пошук | `GET /search?id={id}&includePhoto=on` | query string | 200 JSON Item (без `photoUrl`, якщо прапорця немає) | 400, 404 |
| Документація | `GET /api-docs/` | — | 200 `text/html` | 405 |

Item: `{ id: integer, name: string, description: string, photoUrl: string|null, createdAt: date-time, updatedAt: date-time }`. Сервер формує `id`, `photoUrl`, `createdAt`, `updatedAt`, клієнт передає лише `name`, `description`, `photo`.

- `photoUrl` має вигляд `http://<host>/inventory/{id}/photo` або `null`, якщо фото немає
- `name` зберігається без пробілів на початку й у кінці
- `description` за замовчуванням порожній рядок `""`

Інший метод на існуючому шляху (включно з `/api-docs/`) дає 405 + `Allow`, невідомий шлях дає 404. `GET /api-docs` без кінцевого `/` перенаправляє (301) на `/api-docs/`. Будь-яка операція може повернути 500 `INTERNAL_ERROR` при неочікуваній помилці сервера.

### Формат помилки

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }
```

Коди `error.code`:

- `VALIDATION_ERROR` (400)
- `NOT_FOUND` (404)
- `PHOTO_NOT_FOUND` (404)
- `METHOD_NOT_ALLOWED` (405)
- `PAYLOAD_TOO_LARGE` (413)
- `INTERNAL_ERROR` (500)

### Помилки 400 (`VALIDATION_ERROR`)

- немає назви: у `POST /inventory` не передано `name`
- порожній або задовгий рядок: `name` порожній або довший за 100 символів, `description` довший за 1000 символів
- `POST /inventory` не є `multipart/form-data` (наприклад, JSON або urlencoded)
- пошкоджене тіло `multipart/form-data`
- `PUT /inventory/{id}/photo` без файлу `photo`
- `GET /search` без `id`, з некоректним `id` або з повторюваним `id` (`?id=1&id=2`)
- `name` або `description` містять символ NUL (`\0`)
- не зображення: файл `photo` не є JPEG, PNG, GIF або WebP за сигнатурою байтів
- невалідний id: `{id}` не є додатним цілим числом не більше 2147483647 (тож `0`, від'ємні, дробові та завеликі значення дають 400)
- PATCH без полів: тіло без `name` і без `description`
- PATCH з полями `id`, `photoUrl` або `createdAt`: ці поля сервер формує сам
- тіло PATCH не JSON
- неочікуване поле файлу: файл передано в полі, яке сервер не очікує (очікується `photo`)

### Помилки 404

- `NOT_FOUND`: речі з таким `id` немає
- `PHOTO_NOT_FOUND`: річ існує, але фото до неї не додано або файл фото зник з диска

### Формати запитів

- `multipart/form-data`: реєстрація (`POST /inventory`), заміна фото (`PUT /inventory/{id}/photo`)
- query string: пошук (`GET /search`). Знятий прапорець браузер не надсилає взагалі, тож наявність `includePhoto` означає «увімкнено», відсутність означає «вимкнено»
- `application/json`: зміна назви та опису (`PATCH /inventory/{id}`)

### Фото

- Приймаються JPEG, PNG, GIF і WebP. Формат визначається за сигнатурою байтів, а не за `Content-Type` чи розширенням від клієнта
- Максимальний розмір 5 МБ (більший файл дає 413 `PAYLOAD_TOO_LARGE`)
- JSON-тіло більше за 100 КБ (`PATCH`) також дає 413 `PAYLOAD_TOO_LARGE`. Інші помилки клієнта від фреймворку (наприклад, невідоме кодування `charset`) дають 400 `VALIDATION_ERROR`, а недосяжний `Range` для фото дає 416 з кодом `VALIDATION_ERROR`
- При реєстрації фото необов'язкове. Річ без фото має `photoUrl: null`

## Тестування в Postman

Колекція `collection.json` (Postman v2.1) покриває кожну операцію з таблиці API і кожен код відповіді, описаний для неї (200, 201, 204, 400, 404, 405, 413, 416). Адреса сервера задана змінною колекції `baseUrl` (`http://localhost:8080`), id створених речей зберігаються у змінних `itemId` і `noPhotoItemId`. Наприкінці колекція видаляє все, що створила.

1. Запустіть сервер: `docker compose up`.
2. У Postman: **Import** і виберіть `collection.json`.
3. Задайте **Settings → Working directory** на корінь репозиторію, щоб Postman знайшов файли `tests/fixtures/*` у запитах із `formdata`.
4. Запустіть колекцію через **Collection Runner** (запити виконуються по черзі, порядок важливий).

Те саме з командного рядка (з кореня репозиторію):

```bash
npx newman run collection.json --working-dir .
```

У підсумковій таблиці очікується `failed: 0` для запитів і перевірок.
