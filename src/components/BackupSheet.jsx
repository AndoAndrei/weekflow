// BackupSheet.jsx
// WeekFlow
// Author: Andrei Ando

import React, { useRef, useState } from 'react';
import { exportBackup, readBackup, getLastBackupMeta } from '../utils/storage';
import { useTheme } from '../theme';
import { useConfirm } from './ConfirmDialog';

export default function BackupSheet({ tasks, events, eventsReady, onRestore, onClose }) {
  const theme = useTheme();
  const confirm = useConfirm();
  const fileInputRef = useRef(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const lastBackup = getLastBackupMeta();

  const eventCount = Array.isArray(events) ? events.length : 0;

  const handleExport = () => exportBackup(tasks, events);

  const handleImportClick = () => {
    setImportError(null);
    setImportSuccess(false);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportError(null);
    try {
      const imported = await readBackup(file);
      const withEvents = imported.events !== null && Array.isArray(events);
      if (withEvents && eventsReady === false) {
        setImportError('Events are still loading. Try again in a moment.');
        return;
      }
      const message = withEvents
        ? `This will replace your current ${tasks.length} task(s) and ${eventCount} event(s) with ${imported.tasks.length} task(s) and ${imported.events.length} event(s) from the backup.`
        : `This will replace your current ${tasks.length} task(s) with ${imported.tasks.length} task(s) from the backup.${imported.events === null ? ' This backup has no events, so your events stay as they are.' : ''}`;
      const ok = await confirm({
        title: 'Restore this backup?', message, confirmLabel: 'Replace', destructive: true,
      });
      if (ok) {
        onRestore(imported.tasks, withEvents ? imported.events : null);
        setImportSuccess(true);
      }
    } catch (err) {
      setImportError('Invalid backup file. Please choose a WeekFlow backup JSON.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleBackdrop = (e) => { if (e.target === e.currentTarget) onClose(); };

  const fmtDate = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end backdrop-enter"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
      onClick={handleBackdrop}
    >
      <div
        className="w-full sheet-enter rounded-t-3xl px-5 pt-5"
        style={{
          backgroundColor: theme.bg,
          paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))',
          maxWidth: 680,
          margin: '0 auto',
          borderTop: `1px solid ${theme.borderStrong}`,
        }}
      >
        <div className="w-10 h-1 rounded-full mx-auto mb-5" style={{ backgroundColor: theme.textTertiary }} />

        <h2 className="text-xl font-bold mb-1" style={{ color: theme.textPrimary }}>Backup & Restore</h2>
        <p className="text-sm mb-5" style={{ color: theme.textSecondary }}>
          Export your tasks and events as a JSON file you can save to iCloud Drive via the Files app.
        </p>

        {/* Last backup info */}
        <div
          className="rounded-2xl px-4 py-3 mb-4 flex items-center justify-between"
          style={{ backgroundColor: theme.surfaceAlt }}
        >
          <div>
            <p className="text-xs font-medium" style={{ color: theme.textSecondary }}>Last backup</p>
            <p className="text-sm font-semibold mt-0.5" style={{ color: theme.textPrimary }}>
              {lastBackup ? fmtDate(lastBackup.timestamp) : 'Never'}
            </p>
            {lastBackup && (
              <p className="text-xs mt-0.5" style={{ color: theme.textSecondary }}>
                {lastBackup.taskCount} task{lastBackup.taskCount !== 1 ? 's' : ''}
                {lastBackup.eventCount != null && `, ${lastBackup.eventCount} event${lastBackup.eventCount !== 1 ? 's' : ''}`}
              </p>
            )}
          </div>
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{ backgroundColor: lastBackup ? theme.success : theme.textTertiary }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M3 10v4a1 1 0 001 1h10a1 1 0 001-1v-4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M9 3v8M6 8l3 3 3-3" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        <p className="text-xs mb-4 text-center" style={{ color: theme.textSecondary }}>
          {tasks.length} task{tasks.length !== 1 ? 's' : ''}
          {Array.isArray(events) && `, ${eventCount} event${eventCount !== 1 ? 's' : ''}`} currently in WeekFlow
        </p>

        <button
          onClick={handleExport}
          className="w-full py-4 rounded-2xl text-base font-semibold mb-3"
          style={{ backgroundColor: theme.accent, color: '#000' }}
        >
          Export Backup
        </button>

        <button
          onClick={handleImportClick}
          disabled={importing}
          className="w-full py-4 rounded-2xl text-base font-semibold mb-3"
          style={{ backgroundColor: theme.surfaceAlt, color: importing ? theme.textTertiary : theme.textPrimary }}
        >
          {importing ? 'Importing...' : 'Restore from Backup'}
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />

        {importError && (
          <p className="text-sm text-center mt-1" style={{ color: theme.delete }}>{importError}</p>
        )}
        {importSuccess && (
          <p className="text-sm text-center mt-1" style={{ color: theme.success }}>Restored successfully.</p>
        )}

        <p className="text-xs text-center mt-4" style={{ color: theme.textTertiary }}>
          On iPhone: tap Export, then tap the share icon and choose Save to Files to store in iCloud Drive.
        </p>
      </div>
    </div>
  );
}
