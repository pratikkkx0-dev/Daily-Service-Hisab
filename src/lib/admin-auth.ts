export function isConfiguredAdmin(
  userEmail: string | null | undefined,
  configuredAdminEmail: string | undefined,
): boolean {
  const normalizedUserEmail = userEmail?.trim().toLowerCase();
  const normalizedAdminEmail = configuredAdminEmail?.trim().toLowerCase();

  return Boolean(normalizedUserEmail && normalizedAdminEmail && normalizedUserEmail === normalizedAdminEmail);
}