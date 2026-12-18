# Вход через Google

Кнопка использует Supabase Auth. Перед включением входа нужно настроить Google OAuth для нужного проекта Supabase.

1. В Google Auth Platform создайте OAuth client типа Web application. В Authorized JavaScript origins укажите адреса сайта, которые реально используются.
2. В Authorized redirect URIs добавьте точный callback из Supabase Dashboard → Authentication → Providers → Google. Обычно это `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Включите Google в Supabase и внесите Client ID и Client Secret. Секрет храните только в настройках провайдера.
4. В Authentication → URL Configuration добавьте точные адреса возврата `https://agaestate.uz/account` и `https://www.agaestate.uz/account`, если используются оба домена. Для проверки добавьте также адрес конкретного предпросмотра с `/account`.
5. Проверьте вход новым и существующим пользователем, затем выход и повторный вход. Права администратора по-прежнему определяются существующими правилами доступа.

Документация Supabase: https://supabase.com/docs/guides/auth/social-sign-in/auth-google
