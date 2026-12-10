import { useTheme } from '../theme';

// Stays mounted while hidden, so the notification card still refreshes this
// device's registration every time the app opens.
export default function SettingsSheet({ open, onClose, children }) {
  const theme = useTheme();
  return (
    <div
      className="fixed inset-0 z-50 flex items-end backdrop-enter"
      style={{ display: open ? 'flex' : 'none', backgroundColor: 'rgba(0,0,0,0.45)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full sheet-enter rounded-t-3xl px-5 pt-5 flex flex-col gap-3 overflow-y-auto"
        style={{ backgroundColor: theme.surfaceAlt, maxHeight: '85dvh', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}
        role="dialog"
        aria-label="Settings"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold" style={{ color: theme.textPrimary }}>Settings</h2>
          <button onClick={onClose} className="text-sm font-semibold px-2 py-1" style={{ color: theme.textPrimary }}>Done</button>
        </div>
        {children}
      </div>
    </div>
  );
}
