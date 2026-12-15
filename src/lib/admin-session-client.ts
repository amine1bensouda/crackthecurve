export const ADMIN_SESSION_EXPIRED_MESSAGE =
  'Votre session admin a expiré ou n’est plus valide. Connectez-vous dans un nouvel onglet, puis revenez ici et réessayez. Vos modifications sont encore sur cette page.';

export class AdminSessionExpiredError extends Error {
  constructor() {
    super(ADMIN_SESSION_EXPIRED_MESSAGE);
    this.name = 'AdminSessionExpiredError';
  }
}

export function checkAdminResponse(response: Response): void {
  if (response.status === 401) throw new AdminSessionExpiredError();
}

export async function ensureAdminSession(): Promise<void> {
  const response = await fetch('/api/admin/auth/status', {
    credentials: 'include',
    cache: 'no-store',
  });
  checkAdminResponse(response);
  if (!response.ok) throw new Error('Impossible de vérifier la session admin. Réessayez.');
  const data = await response.json();
  if (!data.authenticated) throw new AdminSessionExpiredError();
}
