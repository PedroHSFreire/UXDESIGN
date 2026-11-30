export function getJwtSecret(): string {
  const secret =
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "medguide-local-development-jwt-secret-32chars-minimum"
      : undefined);
  if (!secret || secret.length < 32) {
    throw new Error(
      "JWT_SECRET precisa estar configurado com pelo menos 32 caracteres fora do desenvolvimento"
    );
  }
  return secret;
}
