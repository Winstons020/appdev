import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { ErrorMessage } from '@/components/ErrorMessage';
import { PhotoPicker } from '@/components/PhotoPicker';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { useProfile } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import type { PickedPhoto } from '@/lib/photo';
import { CATEGORIES, PRIORITIES, createTicket, uploadTicketPhoto } from '@/lib/tickets';
import { spacing } from '@/theme';
import type { IssueCategory, Priority } from '@/types/database';

type Errors = Partial<Record<'category' | 'title' | 'location' | 'description', string>>;

export default function NewTicketScreen() {
  const profile = useProfile();
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  // Remember the uploaded photo, so a retry after a failed save does not upload it twice.
  const [uploaded, setUploaded] = useState<{ uri: string; path: string } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const change =
    <T,>(field: keyof Errors, setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setErrors((current) => ({ ...current, [field]: undefined }));
    };

  const validate = (): Errors => ({
    category: category ? undefined : 'Choose what kind of problem it is.',
    title: title.trim().length < 5 ? 'Write a short title (at least 5 characters).' : undefined,
    location: location.trim().length < 2 ? 'Tell us where in the store.' : undefined,
    description: description.trim().length < 10 ? 'Describe the problem in at least 10 characters.' : undefined,
  });

  const handleSubmit = async () => {
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    if (Object.values(nextErrors).some(Boolean) || !category || !profile.store_id) return;

    setSaving(true);
    let photoPath: string | null = null;
    try {
      if (photo) {
        photoPath =
          uploaded?.uri === photo.uri ? uploaded.path : await uploadTicketPhoto(profile.store_id, photo.base64);
        setUploaded({ uri: photo.uri, path: photoPath });
      }
    } catch (error) {
      setFormError(
        `The photo could not be uploaded, so the report was not sent yet. ${friendlyError(error)} Tap Submit report to try again, or remove the photo.`,
      );
      setSaving(false);
      return;
    }

    try {
      const reportId = await createTicket(
        { issue_category: category, title, location, description, priority },
        photoPath,
      );
      router.replace(`/tenant/tickets/${reportId}`);
    } catch (error) {
      setFormError(`${friendlyError(error)} Your answers are kept. Tap Submit report to try again.`);
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="New maintenance report" backTo="/tenant/tickets" />

      <ChoiceChips
        label="Issue category"
        options={CATEGORIES}
        value={category}
        onChange={change('category', setCategory)}
        error={errors.category}
      />
      <TextField
        label="Short title"
        placeholder="For example: AC not cooling in fitting room 2"
        value={title}
        onChangeText={change('title', setTitle)}
        error={errors.title}
        maxLength={80}
      />
      <TextField
        label="Where in the store?"
        placeholder="For example: Fitting room 2"
        value={location}
        onChangeText={change('location', setLocation)}
        error={errors.location}
        maxLength={80}
      />
      <TextField
        label="Describe the problem"
        placeholder="What is wrong, since when, and how it affects your store."
        value={description}
        onChangeText={change('description', setDescription)}
        error={errors.description}
        multiline
        maxLength={1000}
      />
      <SegmentedControl label="Priority" options={PRIORITIES} value={priority} onChange={setPriority} />
      <PhotoPicker value={photo} onChange={setPhoto} />

      {formError ? <ErrorMessage message={formError} /> : null}

      <View style={styles.submit}>
        <Button label="Submit report" onPress={handleSubmit} loading={saving} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: spacing.sm },
});
