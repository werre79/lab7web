# Сервіс інвентаризації (ЛР7)

Express 5 + PostgreSQL, запуск через Docker Compose.

## Вимоги

- Docker та Docker Compose v2
- Node.js 20+ (лише для запуску тестів поза контейнером)

## Запуск

```bash
cp .env.sample .env      # за потреби змініть значення
docker compose up
```

Сервер буде доступний на `http://localhost:8080` (порт задається змінною `PORT` у `.env`).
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
