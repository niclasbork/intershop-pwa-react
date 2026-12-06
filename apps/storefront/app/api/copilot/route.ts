import { convertToModelMessages, stepCountIs, streamText, UIMessage } from 'ai';

import {
  buildCopilotSystemPrompt,
  createCopilotTools,
  defaultCopilotRoutes,
  isCopilotConfigured,
  resolveCopilotModel,
} from '@ish/copilot';

import { ensureCartToken } from '@/lib/cart';
import { createIcmCopilotBackend } from '@/lib/copilot-backend';
import { getTenant, hasFeature } from '@/lib/tenant';

export const maxDuration = 30;

/** Nur die letzten Nachrichten mitschicken — begrenzt Kosten und Kontextlänge. */
const MAX_MESSAGES = 24;

export async function POST(request: Request) {
  const tenant = await getTenant();

  if (!hasFeature(tenant, 'copilot') || !isCopilotConfigured()) {
    return Response.json({ error: 'Der Copilot ist in diesem Shop nicht aktiviert.' }, { status: 404 });
  }

  const body = (await request.json()) as { messages?: UIMessage[] };
  const messages = body.messages?.slice(-MAX_MESSAGES);

  if (!messages?.length) {
    return Response.json({ error: 'Keine Nachrichten übergeben.' }, { status: 400 });
  }

  // Der Copilot arbeitet auf demselben Warenkorb wie der Rest des Shops:
  // vorhandene (anonyme oder eingeloggte) Session nutzen, sonst eine anlegen.
  const apiToken = await ensureCartToken(tenant);
  const backend = createIcmCopilotBackend(tenant, apiToken);

  const result = streamText({
    model: resolveCopilotModel(),
    system: buildCopilotSystemPrompt({ name: tenant.name, locale: tenant.locale, currency: tenant.currency }),
    messages: await convertToModelMessages(messages),
    // Routen explizit: Das Paket kennt keine URLs, dieses Storefront liefert sie.
    tools: createCopilotTools({ backend, routes: defaultCopilotRoutes }),
    // Erlaubt Ketten wie "suchen → in den Warenkorb legen → Warenkorb zeigen".
    stopWhen: stepCountIs(8),
  });

  return result.toUIMessageStreamResponse();
}
