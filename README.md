# intershop-pwa-react

Ein **Open-Source React/Next.js Storefront** für [Intershop Commerce Management (ICM)](https://www.intershop.com) — gebaut als moderne, community-freundliche Alternative zur offiziellen Angular-basierten Intershop PWA. Kernidee: **Multi-Tenancy in einem einzigen Build** — ein Tenant (Land/Marke/Shop) ist ein Config-Eintrag, kein eigenes Build-Artefakt.

> **Status:** Funktionsfähiger B2C-Kern-Flow, E2E-getestet gegen den öffentlichen Intershop-Demo-Server: Katalog → Suche → Warenkorb → Registrierung/Login → Checkout → Bestellung.
> Der [Einkaufsassistent](#einkaufsassistent-copilot) ist **experimentell** — funktionsfähig, aber bislang nur gegen ein lokales Modell erprobt.
>
> **Live-Demo:** [intershop-pwa-react.vercel.app](https://intershop-pwa-react.vercel.app) — ohne Assistenten, dort ist kein Modell-Zugang hinterlegt.

---

## Inhaltsverzeichnis

1. [Hintergrund & Referenzprojekt](#hintergrund--referenzprojekt)
2. [Woher kommen die Daten?](#woher-kommen-die-daten)
3. [Architektur](#architektur)
4. [Multi-Tenancy-Konzept](#multi-tenancy-konzept)
5. [Auth & Sessions](#auth--sessions)
6. [Einkaufsassistent (Copilot)](#einkaufsassistent-copilot)
7. [Tech-Stack](#tech-stack)
8. [Loslegen](#loslegen)
9. [Testen](#testen)
10. [Eigenes Backend statt Demo-Server](#eigenes-backend-statt-demo-server)
11. [Roadmap](#roadmap)

---

## Hintergrund & Referenzprojekt

Dieses Projekt ist **kein Fork und keine Portierung**, sondern eine von Grund auf neue Implementierung. Als **fachliche Referenz** dient die offizielle Intershop PWA:

| | |
| --- | --- |
| **Referenzprojekt** | [intershop/intershop-pwa](https://github.com/intershop/intershop-pwa) (Angular 19, NgRx, Bootstrap) |
| **Referenzstand** | Version 11.2.0 |
| **Rolle** | Nur lesende Referenz — es wurde kein Code übernommen |

Die Angular PWA ist die offizielle, von Intershop gepflegte Storefront. Sie diente hier als **lebende API-Dokumentation**: Die ICM-REST-API ist umfangreich und teils schwach dokumentiert; wie Endpunkte wirklich benutzt werden (Header, Token-Handling, Request-Bodies, Attribut-Listen), wurde aus deren Services abgeleitet, insbesondere:

- `src/app/core/services/categories/categories.service.ts` → Kategoriebaum
- `src/app/core/services/products/products.service.ts` + `products-list-attributes.ts` → Produktlisten/-details
- `src/app/core/services/basket/basket.service.ts` + `basket-items/` → Warenkorb (Basket API v1)
- `src/app/core/services/token/token.service.ts` → OAuth-Flows (anonymous, password, refresh)
- `src/app/core/services/user/user.service.ts` → Registrierung, Kundendaten
- `src/app/core/services/payment/payment.service.ts` + `order/order.service.ts` → Checkout & Bestellung

**Warum neu bauen statt umbauen?** Die Angular PWA löst Theming/Channel-Varianten zur Build-Zeit (Webpack-Datei-Ersetzung, ein Build pro Theme). Dieses Projekt verlagert das in die Laufzeit (siehe [Multi-Tenancy](#multi-tenancy-konzept)) — ein Build, beliebig viele Tenants. Das UI ist komplett eigenständig in React geschrieben; nur die API-Semantik wurde übernommen.

## Woher kommen die Daten?

**Es gibt keine eigene Datenbank in diesem Projekt.** Der Storefront ist zustandslos — alle Commerce-Daten leben im ICM-Backend und werden per REST-API gelesen/geschrieben:

```
Browser ⇄ Next.js (Server Components / Server Actions / Middleware)
              ⇄ ICM REST API (https://develop.icm.intershop.de)
                    ⇄ ICM-Datenbank (Produkte, Kunden, Warenkörbe, Bestellungen)
```

Standardmäßig konfiguriert ist **Intershops öffentlicher Demo-Server**:

| | |
| --- | --- |
| **Basis-URL** | `https://develop.icm.intershop.de` (Env-Variable `ICM_BASE_URL`) |
| **B2C-Channel** | `inSPIRED-inTRONICS-Site` — Elektronik-Demoshop "inTRONICS" |
| **B2B-Channel** | `inSPIRED-inTRONICS_Business-Site` |
| **URL-Schema** | `{base}/INTERSHOP/rest/WFS/{channel}/{application};loc={locale};cur={currency}/{resource}` |

Beispiel-Request (funktioniert direkt im Browser):

```
https://develop.icm.intershop.de/INTERSHOP/rest/WFS/inSPIRED-inTRONICS-Site/rest;loc=en_US;cur=USD/categories?view=tree&limit=2
```

Besonderheiten der API, die das SDK kapselt:

- **Matrix-Parameter**: Locale/Währung stehen mit Semikolon in der URL (`;loc=en_US;cur=USD`), nicht als Query-Parameter.
- **Attribut-Arrays**: Produktlisten liefern Werte als `{name, type, value}[]`-Liste, die flachgezogen werden muss.
- **Versionierte Media-Types**: Basket API v1 (`application/vnd.intershop.basket.v1+json`) und Order API v1 verlangen eigene `Accept`-Header.
- **Relative Bild-URLs**: `/INTERSHOP/static/...` muss mit der Basis-URL aufgelöst werden.

**Wichtig zum Demo-Server:** Er ist öffentlich und kostenlos nutzbar, aber ein geteiltes System ohne Betriebsgarantie. Registrierte Testkunden und Bestellungen landen real in dessen Datenbank, auf die es **keinen Admin-Zugriff** gibt — und Intershop setzt die Daten regelmäßig zurück. Für Alternativen siehe [Eigenes Backend](#eigenes-backend-statt-demo-server).

## Architektur

npm-Workspaces-Monorepo mit strikter Trennung von API-Zugriff und UI:

```
intershop-pwa-react/
├── packages/
│   ├── icm-client/                 # @ish/icm-client — framework-agnostisches SDK
│   │   └── src/
│   │       ├── client.ts           # createIcmClient(): URL-Aufbau, Header-Merge, IcmError
│   │       ├── types.ts            # saubere Modelle (Category, Product, Money, …)
│   │       │                       #   + rohe API-Formate (Icm*-Präfix, intern)
│   │       ├── client.test.ts      # Vitest-Unit-Tests
│   │       └── services/
│   │           ├── categories.ts   # getCategoryTree, getCategory (inkl. Breadcrumb-Pfad)
│   │           ├── products.ts     # getCategoryProducts, getProduct, searchProducts (sortKey)
│   │           ├── basket.ts       # Warenkorb + Checkout (Adressen, Versand, Zahlung, Merge)
│   │           ├── token.ts        # OAuth: anonymous / password / refresh_token
│   │           ├── auth.ts         # Registrierung, Kundendaten, Logout
│   │           ├── orders.ts       # createOrder, getOrders
│   │           └── services.test.ts
│   └── copilot/                    # @ish/copilot — Einkaufsassistent, shop- und anbieterneutral
│       └── src/
│           ├── types.ts            # CopilotBackend + CopilotRoutes (Austauschpunkte 1 und 2)
│           ├── model.ts            # Modell/Provider aus Env (Austauschpunkt 3)
│           ├── prompt.ts           # System-Prompt inkl. „bestellt niemals selbst"
│           ├── tools.ts            # Tool-Definitionen (AI SDK + zod), defaultCopilotRoutes
│           └── tools.test.ts       # Vitest gegen ein Fake-Backend
└── apps/
    └── storefront/                 # Next.js 15 App Router
        ├── config/tenants.ts       # ⭐ Tenant-Definitionen (theme, features, channel)
        ├── middleware.ts           # Hostname→Tenant + Token-Refresh pro Request
        ├── lib/                    # tenant.ts, icm.ts, cart.ts, auth.ts, session.ts, format.ts
        │                           #   + copilot-backend.ts (ICM-Adapter), checkout-profile.ts
        ├── app/
        │   ├── api/copilot/        # Route Handler: streamt Modell-Antworten + Tool-Calls
        │   ├── layout.tsx          # setzt data-theme, lädt Navigation + Cart-Badge
        │   ├── themes.scss         # alle Themes als CSS-Variablen-Sätze
        │   ├── page.tsx            # Home (Kategorie-Kacheln)
        │   ├── category/[...slug]/ # Produktlisten: Sortierung, Pagination, Breadcrumbs
        │   ├── product/[sku]/      # Produktdetail + Add-to-Cart
        │   ├── search/             # Suche
        │   ├── cart/               # Warenkorb (Menge ändern, entfernen)
        │   ├── checkout/           # Adresse → Versand → Zahlung → Bestellung
        │   ├── login/ register/    # Auth-Formulare (useActionState)
        │   ├── account/            # Profil + Bestellhistorie
        │   ├── quotes/             # Beispiel für Feature-Gating (nur B2B)
        │   ├── actions/            # Server Actions: cart.ts, auth.ts, checkout.ts
        │   └── manifest.ts         # PWA-Manifest
        ├── public/sw.js            # Service Worker (cached nur statische Assets)
        └── components/             # Header, ProductCard, Breadcrumbs, … (je .tsx + .module.scss)
```

**Design-Prinzipien:**

- **SDK ist framework-frei** — kein React/Next-Import; Next-Spezifika (Caching) werden per `fetchInit` von außen injiziert. Das SDK wäre auch in Vue/Svelte/Node nutzbar.
- **Server Components als Default** — Daten-Fetching passiert serverseitig; Client-Komponenten (`'use client'`) nur für Interaktivität (Formulare mit Fehleranzeige).
- **Server Actions statt API-Routes** — Warenkorb, Auth und Checkout sind `<form action={…}>`-basiert und funktionieren auch ohne JavaScript (Progressive Enhancement).
- **Zwei Client-Profile**: Katalog-Requests werden 5 Minuten gecacht (Next.js Data Cache), Basket-/User-Requests laufen immer mit `cache: 'no-store'`.

## Multi-Tenancy-Konzept

Das zentrale Alleinstellungsmerkmal gegenüber der Angular PWA. Ein **Tenant** = eine Domain/ein Land/eine Marke, definiert in `apps/storefront/config/tenants.ts` mit drei **unabhängigen** Stellschrauben:

```ts
b2b: {
  domains: ['b2b.localhost'],                    // Hostname → Tenant-Auflösung
  theme: 'business',                             // 1) Optik   (CSS-Variablen)
  features: ['quotes', 'ratings'],               // 2) Umfang  (Module/Routen)
  channel: 'inSPIRED-inTRONICS_Business-Site',   // 3) Daten   (ICM-Channel, Locale, Währung)
  locale: 'en_US', currency: 'USD',
}
```

1. **`theme`** — reine Optik. Ein Theme ist ein CSS-Variablen-Satz in `app/themes.scss`, aktiviert über `data-theme` auf `<html>`. Komponenten nutzen ausschließlich `var(--color-*)`.
2. **`features`** — Funktionsumfang. Navigation rendert Links konditional; Routen prüfen das Flag serverseitig und liefern sonst 404 (Beispiel: `/quotes` → B2C 404, B2B 200).
3. **`channel`** — Datenquelle. Sortiment, Preise und Kunden trennt das ICM-Backend pro Channel; das Frontend entscheidet nur, was wie gezeigt wird.

Der Ablauf pro Request: `middleware.ts` liest den `Host`-Header → `resolveTenantByHost()` → Tenant-ID als `x-tenant`-Header an Server Components. **Ein neues Land = ein Config-Eintrag + DNS. Kein Build, kein Deployment.**

Lokal testbar ohne Konfiguration: `localhost:3000` (B2C, orange) vs. `b2b.localhost:3000` (B2B, blau, mit "Angebote").

## Auth & Sessions

ICM 11 nutzt OAuth über den Token-Endpoint `/INTERSHOP/rest/WFS/{channel}/-/token`:

| Grant | Zweck | Lebensdauer |
| --- | --- | --- |
| `anonymous` | Gast-Session (Warenkorb) | access ~10 min |
| `password` | Login | access ~10 min |
| `refresh_token` | Token-Erneuerung | refresh ~60 min |

- Die Session (access + refresh_token, optional User-E-Mail) liegt JSON-serialisiert im **httpOnly-Cookie** `icm-session-<tenantId>` — pro Tenant getrennt, da Tokens channel-gebunden sind.
- Die **Middleware** hält die Session am Leben: Ist der access_token abgelaufen, wird er transparent per refresh_token erneuert; Server Components erhalten immer einen gültigen Token über den Request-Header `x-cart-token`.
- **Login-Flow**: password-Grant → vorhandener anonymer Warenkorb wird per `POST baskets/{target}/merges` in den User-Warenkorb übernommen.
- **Registrierung** (`POST /privatecustomers`) verlangt einen Captcha-Nachweis-Header; der Demo-Server nutzt ReCaptcha-Test-Keys und akzeptiert das Test-Token `null`.
- Nach ~60 min Inaktivität läuft der refresh_token ab → anonymer Warenkorb ist weg (ICM-Design, in der Angular PWA identisch). Eingeloggte Warenkörbe persistieren im Backend.

## Einkaufsassistent (Copilot)

Ein Chat-Widget, das auf **jeder Seite** läuft (eingehängt im Root-Layout): Es sucht Produkte, füllt den Warenkorb, navigiert durch den Shop und bereitet die Kasse vor. Fachliches Vorbild ist die [Intershop Copilot for Buyers](https://github.com/intershop/intershop-pwa/blob/develop/docs/guides/copilot.md)-Integration der Angular PWA — dort liegt die Agent-Logik allerdings in einem extern gehosteten Flowise-Chatflow, hier im Repo.

**Die harte Grenze:** Der Assistent bestellt nie. Es gibt schlicht kein Werkzeug, das eine Bestellung auslösen könnte — der letzte Klick auf „Jetzt kaufen" gehört immer dem Menschen.

> **Experimenteller Stand.** Der Ablauf funktioniert Ende-zu-Ende gegen das echte ICM, aber das Feature ist jung und in Teilen ungetestet — die offenen Punkte stehen [weiter unten](#stand-und-offene-punkte).

### Ablauf

```
Chat-Eingabe → /api/copilot (Route Handler)
                 → Modell (AI SDK, streamText + Tools)
                 → Tool-Call → CopilotBackend → ICM REST API
                 → Tool-Ergebnis + UI-Aktion zurück in den Stream
                      ↳ Browser: navigieren · Seite neu laden · Checkout vorbefüllen
```

Der Assistent arbeitet auf **derselben Session** wie der Rest des Shops (dasselbe `icm-session`-Cookie): Was er in den Warenkorb legt, liegt auch dort, wenn man das Chat-Fenster schließt.

| Tool | Wirkung |
| --- | --- |
| `search_products` | Suche im ICM, zeigt die Treffer zusätzlich auf `/search` |
| `get_product` | Details, Preis, Verfügbarkeit zu einer SKU |
| `view_cart` / `update_cart` | Warenkorb lesen · hinzufügen, Menge setzen, entfernen, leeren |
| `navigate` | Seitenwechsel (Home, Produkt, Kategorie, Warenkorb, Konto, Login, …) |
| `prepare_checkout` | Öffnet die Kasse mit vorausgefüllter Adresse — **ohne** zu bestellen |

### Checkout-Vorbefüllung

Nennt der Nutzer im Chat Name und Adresse, füllt `prepare_checkout` das Kassenformular vor; darüber steht ein Hinweis „vom Einkaufsassistenten vorausgefüllt — bitte prüfen" samt „Felder leeren". Nennt er nichts, kommt der Assistent nur bis zur Kasse und das Formular bleibt leer — Adressdaten preiszugeben ist eine Entscheidung des Nutzers, keine Voraussetzung.

Die Daten liegen dabei **nur im `sessionStorage` des Browsers** (`lib/checkout-profile.ts`): kein Cookie, das bei jedem Request mitwandert, nichts serverseitig gespeichert, weg beim Schließen des Tabs. Ins ICM gelangen sie erst mit dem manuell abgeschickten Formular.

### Drei Austauschpunkte

Das Paket `@ish/copilot` kennt weder ICM noch React noch einen LLM-Anbieter — es lässt sich deshalb auch vor anderen Storefronts betreiben (etwa der Angular PWA):

1. **Commerce-Backend** — die Tools sprechen ausschließlich gegen das Interface `CopilotBackend` (`searchProducts`, `getCart`, `addToCart`, …). Die ICM-Implementierung ist eine einzige Datei (`apps/storefront/lib/copilot-backend.ts`, ~160 Zeilen). Ein anderes Commerce-System heißt: dieses Interface neu implementieren — Tools, Prompt und Chat-UI bleiben unverändert.
2. **Routen** — `createCopilotTools({ backend, routes })` bekommt das URL-Schema der jeweiligen Storefront übergeben. `defaultCopilotRoutes` ist das dieses Repos; ein Frontend mit anderen URLs reicht sein eigenes `CopilotRoutes`-Objekt herein.
3. **Modell/Anbieter** — `packages/copilot/src/model.ts` ist die einzige Stelle mit Anbieterbezug. Zwei Modi, umgeschaltet über eine einzige Env-Zeile:

```bash
# Lokal, kostenlos (Ollama, LM Studio, vLLM) — gewinnt, sobald gesetzt
COPILOT_BASE_URL=http://localhost:11434/v1
COPILOT_LOCAL_MODEL=qwen3

# Vercel AI Gateway, Abrechnung pro Token — greift, wenn COPILOT_BASE_URL leer ist
AI_GATEWAY_API_KEY=...
COPILOT_MODEL=anthropic/claude-sonnet-5     # oder openai/gpt-5, google/gemini-…
```

Beide Blöcke dürfen dauerhaft in der `.env.local` stehen; `COPILOT_BASE_URL` ein- oder auskommentieren entscheidet, welcher greift. Für lokale Server nutzt der Code `@ai-sdk/openai-compatible` (`/chat/completions`) statt `@ai-sdk/openai` — Letzteres spricht die Responses-API, die Ollama & Co. nicht anbieten. Das lokale Modell muss Tool-Calling beherrschen (qwen3, llama3.1+, mistral-nemo).

Ohne konfigurierten Zugang wird das Widget **gar nicht erst ausgeliefert** und `/api/copilot` antwortet mit 404 — der Shop läuft unverändert weiter. Zusätzlich hängt der Assistent am Feature-Flag `copilot` pro Tenant, ist also z.B. nur im B2B-Shop aktivierbar.

### Wiederverwendung in einem anderen Projekt

`@ish/copilot` wird als kompiliertes Paket ausgeliefert (`npm run build:packages` → `dist/`), hat `ai` und `zod` als `peerDependencies` und ist damit auch außerhalb dieses Monorepos konsumierbar. Für ein Frontend mit anderem Framework bleibt die Serverhälfte — dieses Paket plus `@ish/icm-client` — unverändert nutzbar; neu zu schreiben sind nur der HTTP-Endpunkt und das Chat-Widget.

Für einen Express-basierten SSR-Server (z.B. die Angular PWA) tritt `result.pipeUIMessageStreamToResponse(res)` an die Stelle von `toUIMessageStreamResponse()`; auf Client-Seite gibt es `@ai-sdk/angular` als Gegenstück zu `@ai-sdk/react`.

### Stand und offene Punkte

Was **verifiziert** ist: Suche, Warenkorb-Änderungen, Kategorie-Navigation und Checkout-Vorbefüllung laufen Ende-zu-Ende gegen den echten ICM-Demo-Server — im Browser durchgeklickt und zusätzlich deterministisch über einen lokalen Fake-Endpunkt geprüft. Die Tool-Schicht deckt Vitest gegen ein Fake-Backend ab.

Was **noch aussteht**:

- **Kein Test mit einem Cloud-Modell.** Erprobt wurde bisher nur ein lokales Modell (Ollama). Der Weg über das AI Gateway ist konfiguriert, aber nie mit einem echten Key gelaufen.
- **Qualität hängt stark am Modell.** Kleine lokale Modelle greifen bei Ketten wie „such X und leg's in den Warenkorb" spürbar öfter daneben als ein großes Cloud-Modell. Der Sicherheitsrahmen bleibt davon unberührt — es gibt kein Werkzeug zum Bestellen.
- **Prompt und Tool-Beschreibungen sind deutsch fest verdrahtet**, der Demo-Katalog dagegen englisch. Der Assistent übersetzt Suchbegriffe zwar selbst, für einen mehrsprachigen Einsatz gehört das aber an die [i18n-Umstellung](#roadmap) gekoppelt.
- **Keine automatisierten E2E-Tests** für den Chat-Ablauf; die Browser-Durchläufe waren manuell.
- **Kein Rate-Limiting.** Begrenzt sind bisher nur Kontextlänge (24 Nachrichten), Tool-Schritte (8) und Eingabelänge (500 Zeichen) — pro Anfrage, nicht pro Nutzer. Vor einem öffentlichen Betrieb mit hinterlegtem Key sollte da eine Schranke hin.
- **Die Wiederverwendung in einem zweiten Projekt ist vorbereitet, aber unbewiesen** — es gibt bislang nur diesen einen Consumer.

## Tech-Stack

| Baustein | Technologie | Anmerkung |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) | Server Components, Server Actions, Middleware |
| UI | React 19 | `useActionState` für Formular-Fehler |
| Sprache | TypeScript 5.9, `strict` | |
| Styling | SCSS Modules + CSS Custom Properties | kein Tailwind, kein CSS-in-JS |
| Monorepo | npm workspaces | bewusst ohne Turborepo/Nx |
| Daten | natives `fetch` | Next.js Data Cache für Katalog (300 s) |
| Assistent | Vercel AI SDK 7 | Tool-Calling serverseitig, `useChat` im Widget; Anbieter per Env |
| Tests | Vitest (SDK-Unit-Tests) | `npm test` |
| PWA | `app/manifest.ts` + eigener Service Worker | cached nur statische Assets — nie Commerce-Daten |

## Loslegen

Voraussetzung: Node.js ≥ 20.

```bash
npm install
npm run dev          # → http://localhost:3000 (B2C) / http://b2b.localhost:3000 (B2B)
```

Produktions-Build:

```bash
npm run build && npm run start
```

Konfiguration über `apps/storefront/.env.local` (Vorlage: `apps/storefront/.env.example`). Wichtig: Next liest Env-Dateien aus dem Verzeichnis der App, eine `.env` im Repo-Root bleibt wirkungslos.

| Variable | Default | Zweck |
| --- | --- | --- |
| `ICM_BASE_URL` | `https://develop.icm.intershop.de` | ICM-Instanz |
| `DEFAULT_TENANT` | `b2c` | Fallback, wenn kein Hostname matcht |
| `COPILOT_BASE_URL` | — | Lokaler OpenAI-kompatibler Server → [Assistent](#einkaufsassistent-copilot) kostenlos; hat Vorrang vors Gateway |
| `COPILOT_LOCAL_MODEL` | `qwen3` | Modell am lokalen Server |
| `AI_GATEWAY_API_KEY` | — | Aktiviert den Assistenten über das Vercel AI Gateway (kostenpflichtig) |
| `COPILOT_MODEL` | `anthropic/claude-sonnet-5` | Modell am Gateway |

**Durchklick-Szenario:** Kategorie wählen → Produkt öffnen → in den Warenkorb → registrieren (beliebige Test-E-Mail, Passwort min. 7 Zeichen mit Ziffer) → zur Kasse → Adresse eingeben → „Jetzt kaufen" → Bestellnummer auf der Bestätigungsseite, danach unter „Mein Konto" sichtbar.

## Testen

```bash
npm test             # Vitest: SDK-Unit-Tests (Mapper, URL-Aufbau, Fehlerfälle) — offline, fetch gemockt
npm run typecheck    # TypeScript strict über den Storefront
```

Die Unit-Tests mocken `fetch` komplett — sie laufen **ohne** Demo-Server. Der Kauf- und Login-Flow wurde zusätzlich per Skript E2E gegen den laufenden Server verifiziert (No-JS-Formular-POSTs, inkl. real angelegter Bestellungen auf dem Demo-System).

## Eigenes Backend statt Demo-Server

Der Demo-Server ist zum Entwickeln ideal, hat aber Grenzen: Er ist ein **geteiltes System ohne Admin-Zugriff**. Was du dort einträgst (Testkunden, Bestellungen), landet real in Intershops Demo-Datenbank — aber es gibt **kein Backoffice/Admin-UI** für dich, und Intershop setzt die Daten regelmäßig zurück. Deine eigenen Daten kannst du ausschließlich über die API selbst wieder auslesen (siehe [nächster Abschnitt](#eigene-daten-auf-dem-demo-server-einsehen)). Die drei Wege, das zu umgehen bzw. Daten zu simulieren:

### Option 1: Eigene ICM-Instanz

Die vollwertige Lösung — und die einzige mit echtem Datenzugriff. ICM ist lizenzpflichtige Enterprise-Software; Intershop-Kunden und -Partner erhalten Docker-Images und betreiben eigene Instanzen mit vollem **Backoffice-Zugriff** (Commerce Management Admin-UI): eigene Produkte und Preislisten pflegen, eingehende Bestellungen und registrierte Kunden verwalten, Channels konfigurieren. Der Storefront braucht dafür keinerlei Codeänderung:

```bash
# .env
ICM_BASE_URL=https://mein-icm.example.com
```

Zusätzlich in `config/tenants.ts` die eigenen Channel-Namen eintragen — fertig.

### Option 2: Mock-Backend („Fake-ICM") — geplant

Da das SDK ausschließlich auf nativem `fetch` basiert, lässt sich das ICM **ohne Codeänderung** simulieren: ein kleiner lokaler Server (z.B. Mini-Express oder [MSW](https://mswjs.io)), der aufgezeichnete Demo-API-Responses als JSON-Fixtures ausliefert und Warenkorb/Kunden/Bestellungen **in-memory** hält:

```bash
# .env
ICM_BASE_URL=http://localhost:4000   # zeigt auf den lokalen Fake-ICM
```

Vorteile: komplett offline entwickelbar, volle Kontrolle und Einsicht in die „Datenbank" (deine Fixtures/der In-Memory-State), unabhängig von Demo-Server-Ausfällen und -Resets, deterministisch für CI und E2E-Tests. Geplant als eigenes Workspace-Package `packages/icm-mock-server`.

### Option 3: Unit-Test-Ebene — vorhanden

Die Vitest-Tests im SDK mocken `fetch` bereits heute mit Fixtures und laufen ohne jeden Server (`npm test`). Für Mapper- und Logik-Tests ist das die richtige Ebene; ein Backend braucht es dafür nicht.

## Eigene Daten auf dem Demo-Server einsehen

Alles, was der Storefront anlegt, kannst du per API wieder auslesen — mit denselben Zugangsdaten, mit denen du dich im Shop registriert hast. Die Endpunkte verlangen einen Auth-Header, daher nicht direkt im Browser, sondern per `curl` (oder Postman/Bruno):

**Schritt 1 — Token holen** (Login per OAuth password-Grant):

```bash
TOKEN=$(curl -s -X POST "https://develop.icm.intershop.de/INTERSHOP/rest/WFS/inSPIRED-inTRONICS-Site/-/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "grant_type=password" \
  --data-urlencode "username=deine@mail.de" \
  --data-urlencode "password=DeinPasswort" | python3 -c "import json,sys; print(json.load(sys.stdin)['access_token'])")
```

**Schritt 2 — deine Daten abfragen** (`-` steht in ICM-URLs für „der eingeloggte Nutzer"):

```bash
BASE="https://develop.icm.intershop.de/INTERSHOP/rest/WFS/inSPIRED-inTRONICS-Site/rest;loc=en_US;cur=USD"

# Dein Kundenprofil (Name, E-Mail, Adressen)
curl -s "$BASE/privatecustomers/-" -H "authentication-token: $TOKEN"

# Deine Bestellungen (die du im Storefront aufgegeben hast)
curl -s "$BASE/orders?limit=10" \
  -H "authentication-token: $TOKEN" \
  -H "Accept: application/vnd.intershop.order.v1+json"

# Eine einzelne Bestellung im Detail (ID aus der Liste oben)
curl -s "$BASE/orders/<ORDER_ID>?include=lineItems" \
  -H "authentication-token: $TOKEN" \
  -H "Accept: application/vnd.intershop.order.v1+json"

# Dein aktueller Warenkorb
curl -s "$BASE/baskets/current?include=lineItems" \
  -H "authentication-token: $TOKEN" \
  -H "Accept: application/vnd.intershop.basket.v1+json"
```

Ohne Auth-Header funktionieren nur die Katalog-Endpunkte — die kannst du direkt im Browser öffnen:

```
https://develop.icm.intershop.de/INTERSHOP/rest/WFS/inSPIRED-inTRONICS-Site/rest;loc=en_US;cur=USD/categories
https://develop.icm.intershop.de/INTERSHOP/rest/WFS/inSPIRED-inTRONICS-Site/rest;loc=en_US;cur=USD/products/2934902
```

> Beachte:
>
> - Der access_token ist nur ~10 Minuten gültig — danach Schritt 1 wiederholen.
> - **Nur eingeloggt aufgegebene Bestellungen** erscheinen in deiner `/orders`-Liste. Bestellst du als Gast (anonyme Session), gehört die Bestellung der anonymen Session und ist nach deren Ablauf über die API nicht mehr auffindbar — also vor dem Testkauf im Storefront einloggen.
> - Nach einem Daten-Reset des Demo-Servers existiert dein Testkunde nicht mehr — einfach neu registrieren.
>
> Verifiziert am 17.07.2026: Registrierung → Login → Bestellung → `GET /orders` liefert die Bestellung (`00000004`, Status `New`, 268.52 USD) mit exakt den oben dokumentierten Aufrufen.

## Roadmap

- [x] SDK: Categories, Products, Search, Baskets, OAuth, Registrierung, Orders — mit Vitest-Tests
- [x] Storefront: Home, Kategorien (Sortierung, Pagination, Breadcrumbs), Produktdetail, Suche, SEO-Metadata
- [x] Multi-Tenancy: Themes, Feature-Flags, Channel pro Tenant — ein Build
- [x] Warenkorb (anonyme OAuth-Session, Token-Refresh in Middleware, Server Actions)
- [x] Login / Registrierung / Logout inkl. Basket-Merge, Account mit Bestellhistorie
- [x] Checkout bis zur Bestellung (Versand automatisch, Zahlung auf Rechnung)
- [x] PWA: Manifest, Icons, Service Worker
- [x] Einkaufsassistent (**experimentell**): Suche, Warenkorb, Navigation, Checkout-Vorbefüllung — Kaufabschluss bleibt manuell
- [ ] Assistent belastbar machen: Test mit Cloud-Modell, Rate-Limiting pro Nutzer, mehrsprachige Prompts, E2E-Tests
- [ ] Facetten-Filter (`/productfilters` ist verifiziert, UI fehlt)
- [ ] Produktvarianten (Master/Variation), Promotions
- [ ] Mock-Backend für Offline-Entwicklung (siehe oben)
- [ ] i18n (next-intl), ESLint, Playwright-E2E, CI
- [ ] CMS-Content (Pagelets) — bewusst spät, komplexester Teil der Referenz-PWA
- [x] Veröffentlichung: [GitHub-Repo](https://github.com/niclasbork/intershop-pwa-react) + [Vercel-Demo](https://intershop-pwa-react.vercel.app)

## Lizenz & Verhältnis zu Intershop

Unabhängiges Community-Projekt, nicht von Intershop gesponsert oder unterstützt. „Intershop" ist eine Marke der Intershop Communications AG. Die [Intershop PWA](https://github.com/intershop/intershop-pwa) diente ausschließlich als fachliche Referenz für die REST-API-Nutzung; es wurde kein Code aus ihr übernommen.
