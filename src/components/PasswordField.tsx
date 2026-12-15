import { useState } from 'react';

const inputClass =
  'w-full rounded-xl border border-rule bg-paper/60 px-4 py-3 pr-20 transition focus:border-settled focus:bg-white focus:outline-none focus:ring-2 focus:ring-settled/30';

export function PasswordField({
  id,
  label = 'Password',
  value,
  onChange,
  required = true,
  minLength,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  const action = visible ? 'Hide password' : 'Show password';
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          className={inputClass}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={action}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full px-3 py-1 text-sm font-semibold text-settled transition hover:bg-settled/10"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}
