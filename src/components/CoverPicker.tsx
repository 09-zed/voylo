import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { t } from '@/i18n';
import { COVERS, coverLabel } from '@/lib/covers';
import type { CoverKey } from '@/lib/trips';
import { colors, radius, space, touchTarget } from '@/theme';
import { AppText } from './AppText';

/** The trip's "Ambiance": one photo per kind of trip. */
export function CoverPicker({ value, onChange }: { value: CoverKey; onChange: (cover: CoverKey) => void }) {
  return (
    <View style={styles.group}>
      <AppText variant="caption">{t('create.coverLabel')}</AppText>
      <View style={styles.covers} accessibilityRole="radiogroup">
        {COVERS.map((c) => {
          const selected = c.key === value;
          return (
            <Pressable
              key={c.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(c.key)}
              style={({ pressed }) => [styles.cover, selected && styles.coverSelected, pressed && styles.pressed]}
            >
              {c.photo !== undefined ? (
                <Image source={c.photo} style={styles.thumb} contentFit="cover" />
              ) : (
                <View style={[styles.thumb, { backgroundColor: c.color }]} />
              )}
              <AppText variant="bodyStrong" color={selected ? colors.lime : colors.black} style={styles.coverText}>
                {coverLabel(c.key)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s },
  covers: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  cover: {
    minHeight: touchTarget,
    paddingLeft: 6,
    paddingRight: space.l,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  coverSelected: { backgroundColor: colors.black },
  thumb: { width: 32, height: 32, borderRadius: 16 },
  coverText: { fontSize: 15 },
  pressed: { transform: [{ scale: 0.97 }] },
});
