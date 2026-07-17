import { headers } from 'next/headers';

import { USER_HEADER } from './session';

/** E-Mail des eingeloggten Nutzers oder undefined (anonyme Session). */
export async function getSessionUser(): Promise<string | undefined> {
  const headerList = await headers();

  return headerList.get(USER_HEADER) ?? undefined;
}
