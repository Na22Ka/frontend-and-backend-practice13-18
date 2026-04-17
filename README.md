# Заметки — PWA-приложение (Контрольная работа №3)

Прогрессивное веб-приложение для управления заметками с напоминаниями.  
Охватывает практические занятия **13–17** по дисциплине «Фронтенд и бэкенд разработка».

## Реализованный функционал

| Практика | Технология | Что реализовано |
|----------|-----------|----------------|
| 13 | Service Worker | Кэширование статики, офлайн-режим |
| 14 | Web App Manifest | Установка PWA, иконки, тема |
| 15 | HTTPS + App Shell | Структура App Shell, динамический контент |
| 16 | WebSocket + Push | Socket.IO, push-уведомления, VAPID |
| 17 | Детализация Push | Напоминания, откладывание (snooze) |

## Структура проекта

```
notes-app/
├── content/
│   ├── home.html       — форма + список заметок
│   └── about.html      — страница «О приложении»
├── icons/              — иконки разных размеров (PNG)
├── index.html          — App Shell
├── app.js              — клиентская логика
├── sw.js               — Service Worker
├── manifest.json       — Web App Manifest
├── server.js           — Node.js сервер (Express + Socket.IO + web-push)
└── package.json
```

## Установка и запуск

### 1. Установить зависимости
```bash
npm install
```

### 2. Сгенерировать VAPID-ключи
```bash
npm run generate-vapid
```
Вставить **публичный ключ** в `app.js` (константа `VAPID_PUBLIC_KEY`)  
и **оба ключа** в `server.js` (объект `vapidKeys`).

### 3. Добавить иконки
Поместить PNG-иконки в папку `icons/`:
`favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`,
`favicon-64x64.png`, `favicon-128x128.png`, `favicon-256x256.png`, `favicon-512x512.png`

Сгенерировать можно на [ConvertICO](https://convertico.com) или [Favicon.io](https://favicon.io).

### 4. Запустить сервер
```bash
npm start
```
Открыть: [http://localhost:3001](http://localhost:3001)

### 5. (Опционально) Локальный HTTPS
```bash
# macOS
brew install mkcert && mkcert -install && mkcert localhost 127.0.0.1

# Windows (Chocolatey)
choco install mkcert && mkcert -install && mkcert localhost 127.0.0.1

# Запуск с HTTPS
npm install -g http-server
http-server --ssl --cert localhost.pem --key localhost-key.pem -p 3000
```

## Проверка функционала

- **Офлайн**: DevTools → Application → Service Workers → Offline → обновить страницу
- **Кэш**: DevTools → Application → Cache Storage
- **Установка**: кнопка «Установить» в адресной строке Chrome
- **Push**: нажать «Включить уведомления», добавить заметку
- **Напоминания**: создать заметку с датой/временем, дождаться уведомления, нажать «Отложить на 5 минут»
- **WebSocket**: открыть две вкладки, добавить задачу в одной — всплывёт в другой

## Технологии

- Vanilla JS, HTML, CSS ([chota](https://jenil.github.io/chota/))
- Service Worker API, Cache API
- Web App Manifest
- Socket.IO 4.x
- Web Push (VAPID)
- Node.js + Express
