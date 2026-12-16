# Вход в кабинет через Telegram Gateway

Supabase создаёт и проверяет одноразовый код. Подписанный Send SMS Hook передаёт код в Telegram Gateway. Вход по email остаётся доступен. Аккаунты по email и телефону автоматически не объединяются.

## Проверка в Preview

1. Выберите отдельный тестовый проект Supabase. Проверьте текущие миграции и определения `save_property_submission` и `submit_property_comment`, затем примените `migrations/202612160005_phone_auth.sql` к тестовой базе.
2. Разверните `telegram-sms-hook` из каталога `site` командой `supabase functions deploy telegram-sms-hook --project-ref <TEST_PROJECT_REF>`. В `config.toml` отключена проверка JWT только для этой функции. Функция проверяет подпись запроса Supabase Auth.
3. В Edge Function Secrets добавьте `TELEGRAM_GATEWAY_TOKEN` и `TELEGRAM_SMS_HOOK_SECRET`. Первый берётся из настроек Telegram Gateway. Второй должен содержать секрет HTTP Auth Hook в формате `v1,whsec_<base64>`. Используйте случайный секрет и одно и то же значение в настройках Hook и Edge Function. Префикс `SUPABASE_` зарезервирован.
4. В Authentication включите Phone provider, оставьте автоматическое подтверждение телефона выключенным. В Hooks подключите Send SMS к `https://<TEST_PROJECT_REF>.supabase.co/functions/v1/telegram-sms-hook` и задайте тот же секрет.
5. В Vercel задайте `NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED=true` для Preview, использующего тестовый Supabase, и выполните новый деплой. Проверьте регистрацию, повторный вход, неверный и просроченный код, сохранение объявления и комментарий.

## Production

После проверки Preview сделайте резервную копию и сравните определения функций в production с миграциями репозитория. Повторите шаги для production Supabase с его собственным URL и секретом Hook, затем подключите production-переменную Vercel и пересоберите сайт. До открытия доступа проверьте лимиты Auth и расходы Gateway. На номере владельца Gateway тестовые сообщения бесплатны. Отправка другим пользователям может списывать средства.

Для отката выключите `NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED` и выполните новый деплой Vercel. При необходимости отключите Send SMS Hook и восстановите прежние настройки Phone Auth в Supabase. Миграцию функций базы данных откатывайте по сохранённым определениям после проверки существующих пользователей с телефонными аккаунтами.

Токены, коды и секреты не должны попадать в Git, клиентские переменные или журналы.
