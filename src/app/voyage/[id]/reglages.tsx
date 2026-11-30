import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CoverPicker } from '@/components/CoverPicker';
import { FormScreen } from '@/components/FormScreen';
import { TextField } from '@/components/TextField';
import { t } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { isoToInput, maskDateInput, parseDateInput } from '@/lib/dates';
import { reportError } from '@/lib/report';
import { deleteTrip, fetchTrip, leaveTrip, updateTrip, useLoad, type Trip } from '@/lib/trips';
import { colors, space } from '@/theme';

/** Organizers edit the trip here; everyone can leave it. */
export default function TripSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const me = session?.user.id ?? '';
  const { data: trip, error, refresh } = useLoad(() => fetchTrip(id));

  if (!trip) {
    return (
      <FormScreen
        title={t('manage.viewTitle')}
        subtitle={error ? t('errors.generic') : ''}
        footer={error ? <Button label={t('common.retry')} variant="small" onPress={refresh} /> : null}
      >
        {null}
      </FormScreen>
    );
  }

  // Mounted once the trip is loaded, so the fields start from its current details.
  return <Settings trip={trip} me={me} />;
}

/** Back to "Mes voyages" with a clean history: the trip no longer exists for this person. */
function goToTrips() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/voyages');
}

function Settings({ trip, me }: { trip: Trip; me: string }) {
  const isOrganizer = trip.members.some((m) => m.userId === me && m.role === 'organisateur');
  const [name, setName] = useState(trip.name);
  const [cover, setCover] = useState(trip.cover ?? 'ville');
  const [start, setStart] = useState(trip.startDate ? isoToInput(trip.startDate) : '');
  const [end, setEnd] = useState(trip.endDate && trip.endDate !== trip.startDate ? isoToInput(trip.endDate) : '');
  const [period, setPeriod] = useState(trip.periodLabel ?? '');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const startIso = start.length === 10 ? parseDateInput(start) : null;
  const endIso = end.length === 10 ? parseDateInput(end) : null;
  const startError = start.length === 10 && !startIso ? t('create.dateInvalid') : null;
  const endError =
    end.length === 10 && !endIso
      ? t('create.dateInvalid')
      : endIso && !startIso
        ? t('manage.endNeedsStart')
        : endIso && startIso && endIso < startIso
          ? t('manage.endBeforeStart')
          : null;
  const startOk = start.length === 0 || (startIso !== null && !startError);
  const endOk = end.length === 0 || (endIso !== null && !endError);
  const valid = name.trim().length > 0 && startOk && endOk;

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateTrip({
        id: trip.id,
        name: name.trim(),
        cover,
        startDate: startIso,
        // A single known day is stored as a one-day trip.
        endDate: startIso ? (endIso ?? startIso) : null,
        periodLabel: startIso ? null : period.trim() || null,
      });
      router.back();
    } catch (e) {
      reportError('update trip', e);
      setSaveError(t('errors.generic'));
      setSaving(false);
    }
  };

  const others = trip.members.filter((m) => m.userId !== me);
  const otherOrganizers = others.filter((m) => m.role === 'organisateur');
  const leaveText =
    others.length === 0
      ? t('manage.leaveLastText')
      : isOrganizer && otherOrganizers.length === 0
        ? `${t('manage.leaveText')}\n\n${t('manage.leaveOrganizerText', { name: others[0].firstName })}`
        : t('manage.leaveText');

  const run = async (action: () => Promise<void>, label: string) => {
    setBusy(true);
    try {
      await action();
      goToTrips();
    } catch (e) {
      reportError(label, e);
      Alert.alert(t('errors.generic'));
      setBusy(false);
    }
  };

  const confirmLeave = () =>
    Alert.alert(t('manage.leaveTitle', { name: trip.name }), leaveText, [
      { text: t('manage.cancel'), style: 'cancel' },
      {
        text: t('manage.confirmLeave'),
        style: 'destructive',
        onPress: () => run(() => leaveTrip(trip.id), 'leave trip'),
      },
    ]);

  const confirmDelete = () =>
    Alert.alert(t('manage.deleteTitle', { name: trip.name }), t('manage.deleteText'), [
      { text: t('manage.cancel'), style: 'cancel' },
      {
        text: t('manage.confirmDelete'),
        style: 'destructive',
        onPress: () => run(() => deleteTrip(trip.id), 'delete trip'),
      },
    ]);

  const dangerZone = (
    <View style={styles.danger}>
      <Button label={t('manage.leave')} variant="link" onPress={confirmLeave} disabled={busy} />
      {isOrganizer && <Button label={t('manage.delete')} variant="link" onPress={confirmDelete} disabled={busy} />}
    </View>
  );

  if (!isOrganizer) {
    return (
      <FormScreen title={t('manage.viewTitle')} subtitle={t('manage.viewSubtitle')} footer={dangerZone}>
        <View style={styles.summary}>
          <AppText variant="title">{trip.name}</AppText>
        </View>
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={t('manage.editTitle')}
      subtitle={t('manage.editSubtitle')}
      footer={
        <>
          {saveError && (
            <AppText variant="caption" color={colors.error} accessibilityRole="alert">
              {saveError}
            </AppText>
          )}
          <Button label={t('manage.save')} disabled={!valid || busy} loading={saving} onPress={save} />
          {dangerZone}
        </>
      }
    >
      <TextField label={t('create.nameLabel')} value={name} onChangeText={setName} maxLength={60} autoCapitalize="sentences" />

      <CoverPicker value={cover} onChange={setCover} />

      <TextField
        label={t('manage.startLabel')}
        placeholder={t('create.datePlaceholder')}
        value={start}
        onChangeText={(value) => setStart(maskDateInput(value))}
        keyboardType="number-pad"
        maxLength={10}
        error={startError}
      />
      <TextField
        label={t('manage.endLabel')}
        placeholder={t('create.datePlaceholder')}
        value={end}
        onChangeText={(value) => setEnd(maskDateInput(value))}
        keyboardType="number-pad"
        maxLength={10}
        error={endError}
      />

      {start.length === 0 && (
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

const styles = StyleSheet.create({
  summary: {
    padding: space.l,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  danger: { marginTop: space.l, alignItems: 'center' },
});
