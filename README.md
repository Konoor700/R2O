
# HTTP/HTTPS Request & Redirect Inspector

CLI-утиліта на Node.js для перевірки DNS-записів, проходження редиректів (`301`, `302`, `303`, `307`, `308`) із захистом від циклів та лімітом переходів, виведення базових HTTP-заголовків і заміру таймінгів кожного запиту з вимкненим пулом з'єднань (`agent: false`).

## Встановлення

### Вимоги
* **Node.js** версії 18 або новіше (використовуються вбудовані модулі `node:dns/promises`, `node:http`, `node:https`, `node:perf_hooks`).

### Кроки запуску
1. Перейди до директорії проєкту:
   cd path/to/r2o

2. Переконайся, що у `package.json` налаштовано скрипт запуску (за потреби)
{
  "scripts": {
    "start": "node src/index.js"
  }
}




3. Запусти утиліту, передавши цільовий URL (та за потреби `--timeout` у мілісекундах):

node index.js [https://example.com](https://example.com) --timeout 5000


Або через `npm`:

npm run start -- [https://example.com](https://example.com) --timeout 5000



## Приклад виводу

DNS: example.com
IPv4 172.66.147.243
Response [https://example.com/](https://example.com/)
 HTTP/1.1 200 OK
 content-type text/html; charset=utf-8
 cache-control undefined
 server cloudflare
 set-cookie 0
 content-length undefined
 ---------------
 Timings
   DNS lookup      8 ms
  TCP connect     11 ms
  TLS handshake   19 ms
  TTFB            56 ms
  Total           57 ms
[
  { step: 1, url: '[https://example.com/](https://example.com/)', status: 200, location: null }
]


> Для звичайного `http://` замість `TLS handshake` виводиться `null`, оскільки TLS-рукостискання для незахищеного HTTP не відбувається.

## Пояснення фаз таймінгу

Усі заміри виконуються через `performance.now()` із параметром `agent: false`, щоб кожен запит відкривав нове з'єднання без повторного використання сокетів із кешу:

* **DNS lookup** — час від старту запиту до завершення події `lookup` на сокеті (перетворення доменного імені на IP-адресу).
* **TCP connect** — тривалість встановлення TCP-з'єднання (`connectTime - dnsTime`, або `connectTime`, якщо подія `lookup` не відбувалася).
* **TLS handshake** — тривалість узгодження TLS/SSL-з'єднання (`secureConnectTime - connectTime`) для `https://`-запитів. Для `http://` залишається `null`.
* **TTFB (Time To First Byte)** — час від старту запиту до отримання першого байта тіла відповіді (подія `data` на потоці відповіді `res`).
* **Total** — повний час від старту запиту до повного завершення читання відповіді (подія `end` на `res`).

## Обробка редиректів і помилок

* **Ліміт редиректів:** максимум `10` переходів для статусів `301`, `302`, `303`, `307`, `308`.
* **Захист від циклів:** відстежує відвідані URL через `Set` і зупиняється з помилкою, якщо сервер повертає вже бачений URL.
* **Таймаут запиту:** підтримує прапор `--timeout <ms>` або `--timeout=<ms>` та обриває запит при перевищенні ліміту (`ETIMEDOUT`).
* **Мапа помилок:** переводить системні коди помилок (наприклад `ENOTFOUND`, `ECONNREFUSED`, `ETIMEDOUT`, `ECONNRESET`) у зрозумілі повідомлення та виводить їх у `stderr`.

## Як вирішував мердж конфлікт
1.Спочатку змінив файли в мейн гілці.
2.Закомітив їх, далі створив з поточного стану нову гілку.
3.В тій гілці також змінив один рядок файлу й закомітив.
4.В мейні змінив той самий рядок, який змінив в гілці для конфлікту.
5.Далі коли захотів замерджити зміни в мейн з тієї гілки для конфлікту, отримав конфлікт.
6.Подивився на файл де був конфлікт, натиснув кнопку Accept current changes.
7.git add file
8.git commit - m
9.git merge

Посилання на коміт з вирішенням : https://github.com/Konoor700/R2O/commit/9ca3e0219b3a2b0d1cec804e3b31b57a42041afd

## Git log after rebase

PS D:\R2O\R2O> git log --oneline
76eb0f1 (HEAD -> structure) refactor:Take out a fetchPages function from main file
48f14ae (main) refactor:Take out a parseArgs function from main file
884aed0 (origin/main, origin/HEAD) docs:update the README.md, add info about conflict
9ca3e02 test(refactor):resolve merge conflict
9b2d643 test(refactor):make the merge conflict from the main file
9ebb3d5 (merge/conf/test) test(refactor):make the merge conflict from the another branch
01d8806 test(refactor):make the merge conflict
72fbabe Merge pull request #3 from Konoor700/structure
e676f04 (origin/structure) feat(structure):take out from the index.js a setup file
9fff161 Merge pull request #2 from Konoor700/structure
245e552 feat(structure):change the structure of the repo
bab9424 Merge pull request #1 from Konoor700/change/to/module
fb6a17f (origin/change/to/module) fix(module):change the type of app to module
44d2675 The fourth  attempt first boss