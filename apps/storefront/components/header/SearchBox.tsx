import styles from './SearchBox.module.scss';

/** Progressive Enhancement: reines GET-Formular, funktioniert ohne Client-JS. */
export function SearchBox({ defaultValue }: { defaultValue?: string }) {
  return (
    <form action="/search" className={styles.form} role="search">
      <input
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder="Produkte suchen …"
        className={styles.input}
        aria-label="Produktsuche"
      />
      <button type="submit" className={styles.button}>
        Suchen
      </button>
    </form>
  );
}
