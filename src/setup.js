export const DEFAULT_TIMEOUT_MS = 10000;

export const ERROR_MESSAGES = {
  ENOTFOUND: "Домен не знайдено (помилка DNS)",
  ECONNREFUSED: "З'єднання відхилено сервером",
  ETIMEDOUT: "Перевищено час очікування з'єднання",
  ECONNRESET: "З'єднання розірвано з боку сервера",
  EHOSTUNREACH: "Хост недосяжний",
  DEPTH_ZERO_SELF_SIGNED_CERT: "Самопідписаний TLS-сертифікат",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "Не вдалося перевірити TLS-сертифікат",
};
