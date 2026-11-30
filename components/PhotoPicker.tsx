import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { pickPhoto, type PickedPhoto } from '@/lib/photo';
import { colors, radius, spacing } from '@/theme';

type Props = {
  value: PickedPhoto | null;
  onChange: (photo: PickedPhoto | null) => void;
};

export function PhotoPicker({ value, onChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async (source: 'camera' | 'library') => {
    setError(null);
    setBusy(true);
    try {
      const photo = await pickPhoto(source);
      if (photo) onChange(photo);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(message.startsWith('Camera access') ? message : 'Could not use this photo. Please try another one.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">Photo (optional)</AppText>

      {value ? (
        <View style={styles.preview}>
          <Image
            source={{ uri: value.uri }}
            style={styles.image}
            accessibilityLabel="Selected photo"
            resizeMode="cover"
          />
          <Button label="Remove photo" variant="secondary" onPress={() => onChange(null)} />
        </View>
      ) : (
        <View style={styles.row}>
          {/* Phone browsers offer the camera from the same upload button. */}
          {Platform.OS !== 'web' ? (
            <PickBox icon="camera" label="Take a photo" onPress={() => choose('camera')} disabled={busy} />
          ) : null}
          <PickBox
            icon={Platform.OS === 'web' ? 'camera' : 'image'}
            label={Platform.OS === 'web' ? 'Take or upload a photo' : 'Choose from gallery'}
            onPress={() => choose('library')}
            disabled={busy}
          />
        </View>
      )}

      {error ? (
        <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

function PickBox({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: 'camera' | 'image';
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.box, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Feather name={icon} size={20} color={colors.textSecondary} />
      <AppText variant="caption">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  box: {
    flex: 1,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.background },
  disabled: { opacity: 0.55 },
  preview: { gap: spacing.sm },
  image: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.border },
});
