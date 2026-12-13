// Leitura centralizada de variáveis de ambiente do K6 (__ENV) com valores padrão.
const rawBaseUrl = __ENV.BASE_URL || 'http://localhost:3000';

export const BASE_URL = rawBaseUrl.replace(/\/+$/, '');
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@escola.com';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || 'admin123';
export const THINK_TIME = Number(__ENV.THINK_TIME || 1);

