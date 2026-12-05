# Активність користувачів PayTakt

PayTakt записує в Firestore \`users/{uid}.lastActiveAt\` (серверний Timestamp) під час відкриття застосунку та приблизно кожні **15 хвилин**, якщо користувач авторизований, пристрій онлайн і застосунок перебуває на передньому плані. Демо-режим не відстежується. Застосунок не збирає історію переглянутих сторінок, геолокацію, IP-адреси чи натискання.

**Важливо:** поле \`lastActiveAt\` не зберігалося у старих версіях. Без нового клієнта й нових правил Firestore воно не оновлюватиметься. Старі відвідування не відновлюються. Запис може відставати від реального останнього використання на 15 хвилин (і більше, якщо користувач офлайн або Firebase недоступний). Це **не показник «онлайн зараз»**.

## Увімкнення

1. Відкрий [Firestore Rules для PayTakt](https://github.com/viliesov-d/PayTakt_/blob/main/firestore.rules), скопіюй вміст і опублікуй у Firebase Console → Firestore Database → Rules бази \`(default)\`. Репозиторій не розгортає Rules автоматично.
2. Після публікації відкрий оновлений [сайт PayTakt](https://viliesov-d.github.io/PayTakt_/) під акаунтом. У Firestore Console → Data → \`users\` → \`{uid}\` перевір, що додалося поле \`lastActiveAt\`.
3. Для Android потрібна нова версія **0.9.24**. Коли її підписаний APK буде випущено через GitHub Actions → Android signed release APK, він теж почне надсилати активність.

## Звіт без адмінпанелі

Скрипт \`scripts/admin/activity-report.mjs\` **локально** читає Firestore-профілі й Firebase Authentication, показує:
- кількість зареєстрованих акаунтів;
- активних за останні **24 години**, **7 днів** і **30 днів**;
- email, ім’я, останнє використання PayTakt і дату останньої авторизації кожного користувача.

Потрібен Node.js 22+, Google Cloud CLI з доступом до Firebase-проєкту та Firebase Admin SDK. Найкраще авторизуватися через **Application Default Credentials**, не завантажуючи ключ сервісного акаунта у репозиторій:

\`\`\`powershell
gcloud auth application-default login
$env:FIREBASE_PROJECT_ID="paytakt"
npm install --no-save firebase-admin
node --experimental-strip-types scripts/admin/activity-report.mjs
\`\`\`

Для локального CSV-файлу (містить приватні email-адреси):

\`\`\`powershell
node --experimental-strip-types scripts/admin/activity-report.mjs --csv=activity-report.csv
\`\`\`

Скрипт не відправляє звіт у сторонні сервіси, не редагує користувачів і не виводить секрети. CSV **не публікуй у GitHub**. Для запуску потрібні відповідні IAM права на Firestore та Firebase Auth. Читання Firestore зараховуються в використання квоти.

**Останній вхід** (\`Firebase Auth metadata.lastSignInTime\`) і **останнє використання** (\`lastActiveAt\`) — різні метрики. Користувач може тижнями не виходити з акаунта, тому останній вхід не замінює показник активності.
