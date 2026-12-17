import { useId, useState } from 'react';
import { evaluatePassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, type PasswordContext } from '../../../shared/password';
import { Icon } from './Icons';

type PasswordFieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (next: string) => void;
  autoComplete: string;
  context?: PasswordContext;
  showRules?: boolean;
  placeholder?: string;
  required?: boolean;
};

export function PasswordField({
  label,
  name,
  value,
  onChange,
  autoComplete,
  context,
  showRules = false,
  placeholder,
  required = true,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const inputId = useId();
  const evaluation = evaluatePassword(value, context);

  const ruleItems = [
    { key: 'minLength', ok: evaluation.checks.minLength, text: `${PASSWORD_MIN_LENGTH} caractères minimum` },
    { key: 'hasLetter', ok: evaluation.checks.hasLetter, text: 'Au moins une lettre (pas uniquement des chiffres)' },
    { key: 'hasDigit', ok: evaluation.checks.hasDigit, text: 'Au moins un chiffre (0–9)' },
    { key: 'hasSpecial', ok: evaluation.checks.hasSpecial, text: 'Au moins un caractère spécial (! @ # ? …)' },
  ];

  return (
    <div className="password-field">
      <label className="field-label" htmlFor={inputId}>
        <span>{label}</span>
        <div className="input-with-action">
          <input
            id={inputId}
            name={name}
            type={visible ? 'text' : 'password'}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            required={required}
            minLength={showRules ? PASSWORD_MIN_LENGTH : 1}
            maxLength={PASSWORD_MAX_LENGTH}
            autoComplete={autoComplete}
            placeholder={placeholder}
          />
          <button
            type="button"
            className="visibility-toggle"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            <Icon name={visible ? 'eyeOff' : 'eye'} />
          </button>
        </div>
      </label>

      {showRules && (
        <div className="password-guidance" aria-live="polite">
          <div className="strength-header">
            <span>Robustesse</span>
            <strong className={`strength-text strength-${evaluation.score}`}>{evaluation.label}</strong>
          </div>
          <div className="strength-bars" aria-hidden="true">
            {[1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className={evaluation.score >= level ? `strength-bar active strength-${evaluation.score}` : 'strength-bar'}
              />
            ))}
          </div>
          <ul className="password-rules">
            {ruleItems.map((rule) => (
              <li key={rule.key} className={rule.ok ? 'rule-ok' : 'rule-pending'}>
                <span className="rule-dot" aria-hidden="true">
                  {rule.ok ? '✓' : '•'}
                </span>
                <span>{rule.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
