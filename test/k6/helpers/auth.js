import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL } from '../config/env.js';

/**
 * Monta os cabeçalhos padrão JSON, incluindo o token Bearer quando informado.
 */
export function buildHeaders(token) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

/**
 * Autentica um usuário (admin ou aluno) via POST /api/auth/login
 * e retorna o token JWT e os dados do usuário para reaproveitamento em outras requests.
 */
export function autenticar(email, senha, tagEndpoint = 'auth_login') {
  const payload = JSON.stringify({ email, senha });

  const res = http.post(`${BASE_URL}/api/auth/login`, payload, {
    headers: buildHeaders(),
    tags: { endpoint: tagEndpoint },
  });

  const body = res.status === 200 ? res.json() : null;

  check(res, {
    'login: status é 200': (r) => r.status === 200,
    'login: retornou token JWT': () => Boolean(body && body.token),
  });

  return {
    res,
    token: body ? body.token : null,
    usuario: body ? body.usuario : null,
  };
}

