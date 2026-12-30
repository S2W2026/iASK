import { useState, useEffect } from 'react';
import { Modal } from './Modal';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
  inputLabel?: string;
  inputPlaceholder?: string;
  requiredMatch?: string;
}

interface ConfirmDialogProps {
  options: ConfirmOptions | null;
  onCancel: () => void;
  onConfirm: (inputValue: string) => void;
  busy?: boolean;
}

export function ConfirmDialog({ options, onCancel, onConfirm, busy = false }: ConfirmDialogProps) {
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    setInputValue('');
  }, [options]);

  if (!options) return null;

  const disabled =
    busy || Boolean(options.requiredMatch && inputValue.trim() !== options.requiredMatch);

  const btnClass =
    options.tone === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : options.tone === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 text-white'
        : 'bg-indigo-600 hover:bg-indigo-700 text-white';

  return (
    <Modal
      open={Boolean(options)}
      onClose={onCancel}
      title={options.title}
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            {options.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(inputValue)}
            disabled={disabled}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${btnClass}`}
          >
            {busy ? 'Working...' : options.confirmLabel || 'Confirm'}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
        {options.message}
      </p>
      {options.inputLabel && (
        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
            {options.inputLabel}
          </label>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={options.inputPlaceholder}
            autoFocus
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      )}
    </Modal>
  );
}
