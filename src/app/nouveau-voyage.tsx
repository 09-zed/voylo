import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CoverPicker } from '@/components/CoverPicker';
import { FormScreen } from '@/components/FormScreen';
import { TextField } from '@/components/TextField';
import { t } from '@/i18n';
import { daysUntil, maskDateInput, parseDateInput } from '@/lib/dates';
import { reportError } from '@/lib/report';
import { createTrip, type CoverKey } from '@/lib/trips';
import { colors } from '@/theme';

export default function NewTripScreen() {
  const [name, setName] = useState('');
  const [cover, setCover] = useState<CoverKey>('ville');
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isoDate = date.length === 10 ? parseDateInput(date) : null;
  const dateError =
    date.length === 10 && !isoDate
      ? t('create.dateInvalid')
      : isoDate && daysUntil(isoDate) < 0
        ? t('create.datePast')
        : null;
  const dateOk = date.length === 0 || (isoDate !== null && dateError === null);
  const valid = name.trim().length > 0 && dateOk;

  const submit = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const id = await createTrip({
        name: name.trim(),
        cover,
        startDate: isoDate,
        periodLabel: isoDate ? null : period.trim() || null,
      });
      router.replace({ pathname: '/voyage/[id]/inviter', params: { id } });
    } catch (e) {
      reportError('create trip', e);
      setError(t('errors.generic'));
      setSaving(false);
    }
  };

  return (
    <FormScreen
      title={t('create.title')}
      subtitle={t('create.subtitle')}
      footer={
        <>
          {error && (
            <AppText variant="caption" color={colors.error} accessibilityRole="alert">
              {error}
            </AppText>
          )}
          <Button label={t('create.submit')} disabled={!valid} loading={saving} onPress={submit} />
        </>
      }
    >
      <TextField
        label={t('create.nameLabel')}
        placeholder={t('create.namePlaceholder')}
        value={name}
        onChangeText={setName}
        maxLength={60}
        autoCapitalize="sentences"
        autoFocus
      />

      <CoverPicker value={cover} onChange={setCover} />

      <TextField
        label={t('create.dateLabel')}
        placeholder={t('create.datePlaceholder')}
        value={date}
        onChangeText={(value) => setDate(maskDateInput(value))}
        keyboardType="number-pad"
        maxLength={10}
        error={dateError}
      />

      {date.length === 0 && (
        <TextField
          label={t('create.periodLabel')}
          placeholder={t('create.periodPlaceholder')}
          value={period}
          onChangeText={setPeriod}
          maxLength={60}
        />
      )}
    </FormScreen>
  );
}
