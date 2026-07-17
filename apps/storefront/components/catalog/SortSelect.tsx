import styles from './SortSelect.module.scss';

/** Sortier-Optionen, verifiziert gegen die sortKeys der Demo-Channels. */
const SORT_OPTIONS = [
  { key: '', label: 'Relevanz' },
  { key: 'name-asc', label: 'Name A–Z' },
  { key: 'name-desc', label: 'Name Z–A' },
  { key: 'ProductSalePriceGross-asc', label: 'Preis aufsteigend' },
  { key: 'ProductSalePriceGross-desc', label: 'Preis absteigend' },
  { key: 'AverageRating-desc', label: 'Beste Bewertung' },
  { key: 'ArrivalDate-desc', label: 'Neuheiten' },
];

/** Progressive Enhancement: GET-Formular, funktioniert ohne Client-JS. */
export function SortSelect({ current }: { current?: string }) {
  return (
    <form method="get" className={styles.form}>
      <label className={styles.label}>
        Sortierung
        <select name="sort" defaultValue={current ?? ''} className={styles.select}>
          {SORT_OPTIONS.map(option => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={styles.apply}>
        Anwenden
      </button>
    </form>
  );
}
