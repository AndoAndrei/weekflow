import { useTheme } from '../theme';

export default function FeedSetting({ showHolidays, setShowHolidays, failed, updatedAt, wasteDay, setWasteDay, wasteFailed, binRemind, setBinRemind }) {
  const theme = useTheme();
  const status = failed
    ? (updatedAt ? 'Could not refresh, showing the saved copy' : 'Could not load')
    : 'England and Wales';
  const card = { backgroundColor: theme.surface, border: `0.5px solid ${theme.borderStrong}`, color: theme.textPrimary };
  return (
    <>
    <label className="flex items-center justify-between gap-3 text-sm px-4 py-3 rounded-2xl" style={{ backgroundColor: theme.surface, border: `0.5px solid ${theme.borderStrong}`, color: theme.textPrimary }}>
      <span>Bank holidays<br /><span className="text-xs" style={{ color: theme.textSecondary }}>{status}</span></span>
      <input type="checkbox" checked={showHolidays} onChange={(e) => setShowHolidays(e.target.checked)} style={{ width: 22, height: 22 }} />
    </label>
    <label className="flex items-center justify-between gap-3 text-sm px-4 py-3 rounded-2xl" style={card}>
      <span>Bin collections<br /><span className="text-xs" style={{ color: theme.textSecondary }}>{wasteFailed ? 'Could not refresh' : 'Thame, calendar S1'}</span></span>
      <select value={wasteDay} onChange={(e) => setWasteDay(e.target.value)} style={{ backgroundColor: theme.surface, color: theme.textPrimary, fontSize: 16 }}>
        <option value="">Off</option>
        <option value="mon">Monday</option>
        <option value="tue">Tuesday</option>
        <option value="wed">Wednesday</option>
        <option value="thu">Thursday</option>
        <option value="fri">Friday</option>
      </select>
    </label>
    {wasteDay && (
      <label className="flex items-center justify-between gap-3 text-sm px-4 py-3 rounded-2xl" style={card}>
        <span>Bin reminder<br /><span className="text-xs" style={{ color: theme.textSecondary }}>19:00 the evening before</span></span>
        <input type="checkbox" checked={binRemind} onChange={(e) => setBinRemind(e.target.checked)} style={{ width: 22, height: 22 }} />
      </label>
    )}
    </>
  );
}
