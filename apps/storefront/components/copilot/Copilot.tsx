'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, getToolName, isToolUIPart } from 'ai';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { CopilotUiAction } from '@ish/copilot';

import { storeCheckoutProfile } from '@/lib/checkout-profile';

import styles from './Copilot.module.scss';

/**
 * Der Einkaufsassistent — als Widget im Root-Layout, also auf jeder Seite.
 *
 * Die Fachlogik liegt serverseitig in /api/copilot; dieses Component macht drei
 * Dinge: Chat anzeigen, Nachrichten senden und die UI-Aktionen ausführen, die
 * die Tools zurückgeben (navigieren, neu laden, Checkout vorbefüllen).
 */

const TOOL_LABELS: Record<string, string> = {
  search_products: 'Sucht Produkte',
  get_product: 'Liest Produktdetails',
  view_cart: 'Sieht in den Warenkorb',
  update_cart: 'Aktualisiert den Warenkorb',
  navigate: 'Öffnet eine Seite',
  prepare_checkout: 'Bereitet die Kasse vor',
};

export function Copilot({ shopName }: { shopName: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** Bereits ausgeführte UI-Aktionen — jede Tool-Antwort wirkt genau einmal. */
  const handled = useRef(new Set<string>());

  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: '/api/copilot' }),
  });

  const busy = status === 'submitted' || status === 'streaming';

  // Tool-Ergebnisse in Browser-Aktionen übersetzen.
  useEffect(() => {
    for (const message of messages) {
      for (const part of message.parts) {
        if (!isToolUIPart(part) || part.state !== 'output-available' || handled.current.has(part.toolCallId)) {
          continue;
        }

        handled.current.add(part.toolCallId);

        const ui = (part.output as { ui?: CopilotUiAction } | undefined)?.ui;

        if (!ui) {
          continue;
        }

        if (ui.checkoutProfile) {
          storeCheckoutProfile(ui.checkoutProfile);
        }

        if (ui.navigate) {
          router.push(ui.navigate);
        }

        // Nach der Navigation: erneuert auch das gemeinsame Layout (Warenkorb-Badge),
        // das bei einer reinen Client-Navigation aus dem Cache käme.
        if (ui.refresh) {
          router.refresh();
        }
      }
    }
  }, [messages, router]);

  // Immer die neueste Nachricht im Blick behalten.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  function submit(event: React.FormEvent) {
    event.preventDefault();

    const text = input.trim();

    if (!text || busy) {
      return;
    }

    setInput('');
    sendMessage({ text });
  }

  return (
    <div className={styles.root} onKeyDown={event => event.key === 'Escape' && setOpen(false)}>
      {open && (
        <section className={styles.panel} role="dialog" aria-label={`Einkaufsassistent von ${shopName}`}>
          <header className={styles.header}>
            <span className={styles.title}>Einkaufsassistent</span>
            <button type="button" onClick={() => setOpen(false)} className={styles.close} aria-label="Chat schließen">
              ×
            </button>
          </header>

          <div className={styles.messages} ref={scrollRef}>
            {messages.length === 0 && (
              <p className={styles.welcome}>
                Hallo! Ich suche Produkte für dich, lege sie in den Warenkorb und bereite die Kasse vor. Kaufen musst du
                selbst — probier’s mit „Zeig mir Laptops unter 1000“.
              </p>
            )}

            {messages.map(message => (
              <div key={message.id} className={message.role === 'user' ? styles.user : styles.assistant}>
                {message.parts.map((part, index) => {
                  if (part.type === 'text') {
                    return <p key={index}>{part.text}</p>;
                  }

                  if (isToolUIPart(part)) {
                    const label = TOOL_LABELS[getToolName(part)] ?? 'Arbeitet';
                    const done = part.state === 'output-available';

                    return (
                      <p key={index} className={styles.tool}>
                        {done ? '✓' : '…'} {label}
                      </p>
                    );
                  }

                  return null;
                })}
              </div>
            ))}

            {busy && <p className={styles.thinking}>denkt nach …</p>}
            {error && <p className={styles.error}>Der Assistent ist gerade nicht erreichbar.</p>}
          </div>

          <form onSubmit={submit} className={styles.form}>
            <input
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value)}
              placeholder="Wonach suchst du?"
              aria-label="Nachricht an den Einkaufsassistenten"
              maxLength={500}
            />
            <button type="submit" disabled={busy || !input.trim()}>
              Senden
            </button>
          </form>

          <p className={styles.disclaimer}>KI-generiert. Bestellungen schließt du immer selbst ab.</p>
        </section>
      )}

      <button
        type="button"
        className={styles.launcher}
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        aria-label={open ? 'Einkaufsassistent schließen' : 'Einkaufsassistent öffnen'}
      >
        {open ? '×' : 'Chat'}
      </button>
    </div>
  );
}
