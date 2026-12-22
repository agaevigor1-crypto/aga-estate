// RLS может отфильтровать строку: update без ошибки, но ничего не изменено.
export const NOT_SAVED =
  "База не изменила объявление. Проверьте вход под модератором и права на изменение (RLS), затем обновите страницу.";

export function requireSaved<E extends { message: string }>(result: {
  data: unknown[] | null;
  error: E | null;
}): E | { message: string } | null {
  if (result.error) return result.error;
  return result.data?.length ? null : { message: NOT_SAVED };
}
