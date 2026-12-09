import { useTheme } from '../theme';

export default function FeedSetting({ showHolidays, setShowHolidays, failed, updatedAt }) {
  const theme = useTheme();
  const status = failed
    ? (updatedAt ? 'Could not refresh, showing the saved copy' : 'Could not load')
    : 'England and Wales';
  return (
    <label className="flex items-center justify-between gap-3 text-sm px-4 py-3 rounded-2xl" style={{ backgroundColor: theme.surface, border: `0.5px solid ${theme.borderStrong}`, color: theme.textPrimary }}>
      <span>Bank holidays<br /><span className="text-xs" style={{ color: theme.textSecondary }}>{status}</span></span>
      <input type="checkbox" checked={showHolidays} onChange={(e) => setShowHolidays(e.target.checked)} style={{ width: 22, height: 22 }} />
    </label>
  );
}
