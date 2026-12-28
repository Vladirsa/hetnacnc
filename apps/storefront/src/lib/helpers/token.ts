export const datosDelToken = (token: string) => {
  try {
    const payload = token.split('.')[1];
    const decoded = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
    return decoded;
  } catch {
    return null;
  }
};

export const isTokenExpired = (token: string | null) => {
  if (!token) return true;

  const payload = datosDelToken(token);
  if (!payload?.exp) return true;

  return payload.exp * 1000 < Date.now();
};
