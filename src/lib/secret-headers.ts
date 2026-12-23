const SECRET_NAME =
    /auth|cookie|token|secret|password|passwd|api[-_]?key|access[-_]?key|session|signature|credential|csrf|xsrf/i;

export const isSecretName = (name: string) =>
    SECRET_NAME.test(name) && !/^access-control-/i.test(name);

console.assert(
    ['Authorization', 'X-Api-Key', 'Cookie', 'X-Auth-Token', 'api_key'].every(isSecretName) &&
        !['Accept', 'Access-Control-Allow-Credentials', 'Content-Type', 'ETag', 'page'].some(
            isSecretName,
        ),
    'header and parameter names that carry secrets are found',
);
