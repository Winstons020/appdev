import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { ANNOUNCEMENT_TYPES, postAnnouncement } from '@/lib/announcements';
import { friendlyError } from '@/lib/errors';
import { colors, radius, spacing } from '@/theme';
import type { AnnouncementType } from '@/types/database';

export default function NewAnnouncementScreen() {
  const [type, setType] = useState<AnnouncementType>('Important');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handlePublish = async () => {
    const nextErrors = {
      title: title.trim().length < 3 ? 'Write a title (at least 3 characters).' : undefined,
      content: content.trim().length < 3 ? 'Write the message for tenants.' : undefined,
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.title || nextErrors.content) return;

    setSaving(true);
    try {
      await postAnnouncement({ type, title, content });
      if (router.canGoBack()) router.back();
      else router.replace('/admin/announcements');
    } catch (error) {
      setFormError(friendlyError(error));
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="New announcement" backTo="/admin/announcements" />
      <SegmentedControl label="Type" options={ANNOUNCEMENT_TYPES} value={type} onChange={setType} />
      <TextField
        label="Title"
        placeholder="For example: Water supply stop on Thursday"
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          setErrors((e) => ({ ...e, title: undefined }));
        }}
        error={errors.title}
        maxLength={120}
      />
      <TextField
        label="Message"
        placeholder="What tenants need to know and do."
        value={content}
        onChangeText={(text) => {
          setContent(text);
          setErrors((e) => ({ ...e, content: undefined }));
        }}
        error={errors.content}
        multiline
        maxLength={2000}
      />
      {/* Only "All tenants" for now. The database column is ready for more groups later. */}
      <SelectField
        label="Send to"
        options={[{ value: 'all', label: 'All tenants' }]}
        value="all"
        onChange={() => undefined}
        disabled
      />
      <View style={styles.info}>
        <Feather name="info" size={16} color={colors.textSecondary} />
        <AppText variant="caption" style={styles.flex}>
          Every selected tenant gets a notification when you publish.
        </AppText>
      </View>

      {formError ? <ErrorMessage message={formError} /> : null}
      <Button label="Publish announcement" onPress={handlePublish} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: '#EDEDF0',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  flex: { flex: 1 },
});
