import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { todayISO } from '../../lib/format';
import { createId } from '../../lib/id';
import {
  signDoseAttestation,
  type IssuerKeyPair,
  type SignedDoseAttestation,
} from '../../lib/issuerSigning';
import type { Profile } from '../../types';

interface VerifyDoseModalProps {
  open: boolean;
  keyPair: IssuerKeyPair | null;
  profiles: readonly Profile[];
  onClose: () => void;
  onSigned: (attestation: SignedDoseAttestation) => void;
}

export function VerifyDoseModal({
  open,
  keyPair,
  profiles,
  onClose,
  onSigned,
}: VerifyDoseModalProps) {
  const { t, language } = useI18n();
  const isBangla = language === 'bn';

  const [childRef, setChildRef] = useState(profiles[0]?.id ?? 'ext-child-ref');
  const [vaccineId, setVaccineId] = useState('bcg');
  const [doseNumber, setDoseNumber] = useState('1');
  const [administeredDate, setAdministeredDate] = useState(todayISO());
  const [batchNumber, setBatchNumber] = useState('');
  const [signerLabel, setSignerLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!keyPair) {
      setError(t('partner.org.keyMissing'));
      return;
    }
    if (!signerLabel.trim()) {
      setError('Clinician label is required.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const signed = await signDoseAttestation(keyPair, {
        id: createId('att'),
        issuerId: keyPair.issuerId,
        organizationName: keyPair.organizationName,
        childRef: childRef.trim() || 'ext-child-ref',
        vaccineId: vaccineId.trim().toLowerCase(),
        doseNumber: doseNumber ? Number(doseNumber) : null,
        administeredDate,
        batchNumber: batchNumber.trim() || undefined,
        signerLabel: signerLabel.trim().slice(0, 80),
        signedAt: new Date().toISOString(),
      });
      onSigned(signed);
      setBatchNumber('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sign attestation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-dose-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[var(--tt-border)] bg-[var(--tt-card)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="verify-dose-title"
            className={`flex items-center gap-2 text-lg font-bold text-[var(--tt-ink)] ${
              isBangla ? 'font-bangla' : ''
            }`}
          >
            <ShieldCheck className="h-5 w-5 text-[var(--tt-accent)]" aria-hidden="true" />
            <span>{t('partner.attest.heading')}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('outreach.actions.cancel')}
            className="rounded-lg p-1 text-[var(--tt-ink-muted)] hover:bg-[var(--tt-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {profiles.length > 0 ? (
              <label className="block text-xs font-medium text-[var(--tt-ink-muted)] sm:col-span-2">
                {t('partner.attest.childLabel')}
                <select
                  value={childRef}
                  onChange={(e) => setChildRef(e.target.value)}
                  className="input mt-1 w-full"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block text-xs font-medium text-[var(--tt-ink-muted)] sm:col-span-2">
                {t('partner.attest.childLabel')}
                <input
                  type="text"
                  value={childRef}
                  onChange={(e) => setChildRef(e.target.value)}
                  className="input mt-1 w-full"
                />
              </label>
            )}

            <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
              {t('partner.attest.vaccineLabel')}
              <input
                type="text"
                required
                value={vaccineId}
                onChange={(e) => setVaccineId(e.target.value)}
                className="input mt-1 w-full"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
              {t('partner.attest.doseNumberLabel')}
              <input
                type="number"
                min={1}
                max={10}
                value={doseNumber}
                onChange={(e) => setDoseNumber(e.target.value)}
                className="input mt-1 w-full"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
              {t('partner.attest.dateLabel')}
              <input
                type="date"
                required
                value={administeredDate}
                onChange={(e) => setAdministeredDate(e.target.value)}
                className="input mt-1 w-full"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--tt-ink-muted)]">
              {t('partner.attest.batchLabel')}
              <input
                type="text"
                maxLength={64}
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="input mt-1 w-full"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--tt-ink-muted)] sm:col-span-2">
              {t('partner.attest.signerLabel')}
              <input
                type="text"
                required
                maxLength={80}
                value={signerLabel}
                onChange={(e) => setSignerLabel(e.target.value)}
                placeholder="e.g. Nurse / Dr. ID"
                className="input mt-1 w-full"
              />
            </label>
          </div>

          {error && (
            <p className="text-sm font-medium text-rose-700 dark:text-rose-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost btn-sm">
              {t('outreach.actions.cancel')}
            </button>
            <button type="submit" disabled={busy || !keyPair} className="btn-primary btn-sm">
              {t('partner.attest.signBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
