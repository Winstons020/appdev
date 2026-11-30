import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { ErrorMessage } from '@/components/ErrorMessage';
import { PhotoPicker } from '@/components/PhotoPicker';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { useProfile } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import type { PickedPhoto } from '@/lib/photo';
import {
  CATEGORIES,
  DEADLINE_OPTIONS,
  createTicket,
  deadlineDate,
  uploadTicketPhoto,
  type DeadlineOption,
} from '@/lib/tickets';
import { listInWords, useFieldJump } from '@/lib/use-field-jump';
import { spacing } from '@/theme';
import type { IssueCategory } from '@/types/database';

type Field = 'category' | 'title' | 'location' | 'description' | 'deadline';
type Errors = Partial<Record<Field, string>>;

const FIELD_ORDER: Field[] = ['category', 'title', 'location', 'description', 'deadline'];
const fieldName: Record<Field, string> = {
  category: 'Issue category',
  title: 'Short title',
  location: 'Where in the store',
  description: 'Describe the problem',
  deadline: 'When do you need it fixed',
};

export default function NewTicketScreen() {
  const profile = useProfile();
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  // Stores give a suggested deadline. Tenant Relations sets the priority when approving.
  const [deadline, setDeadline] = useState<DeadlineOption | null>(null);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  // Remember the uploaded photo, so a retry after a failed save does not upload it twice.
  const [uploaded, setUploaded] = useState<{ uri: string; path: string } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { scrollRef, track, jumpTo } = useFieldJump<Field>();
  const missing = FIELD_ORDER.filter((field) => errors[field]);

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
    deadline: deadline ? undefined : 'Choose when you need it fixed.',
  });

  const handleSubmit = async () => {
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    const firstProblem = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstProblem) {
      // The errors are shown next to each field, which may be off screen. Take the user there.
      jumpTo(firstProblem);
      return;
    }
    if (!category || !deadline || !profile.store_id) return;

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
        { issue_category: category, title, location, description, suggested_deadline: deadlineDate(deadline) },
        photoPath,
      );
      router.replace(`/tenant/tickets/${reportId}`);
    } catch (error) {
      setFormError(`${friendlyError(error)} Your answers are kept. Tap Submit report to try again.`);
      setSaving(false);
    }
  };

  return (
    <Screen scrollRef={scrollRef}>
      <ScreenHeader title="New maintenance report" backTo="/tenant/tickets" />

      <View {...track('category')}>
        <ChoiceChips
          label="Issue category"
          options={CATEGORIES}
          value={category}
          onChange={change('category', setCategory)}
          error={errors.category}
        />
      </View>
      <View {...track('title')}>
        <TextField
          label="Short title"
          placeholder="For example: AC not cooling in fitting room 2"
          value={title}
          onChangeText={change('title', setTitle)}
          error={errors.title}
          maxLength={80}
        />
      </View>
      <View {...track('location')}>
        <TextField
          label="Where in the store?"
          placeholder="For example: Fitting room 2"
          value={location}
          onChangeText={change('location', setLocation)}
          error={errors.location}
          maxLength={80}
        />
      </View>
      <View {...track('description')}>
        <TextField
          label="Describe the problem"
          placeholder="What is wrong, since when, and how it affects your store."
          value={description}
          onChangeText={change('description', setDescription)}
          error={errors.description}
          multiline
          maxLength={1000}
        />
      </View>
      <View {...track('deadline')}>
        <ChoiceChips
          label="When do you need it fixed?"
          options={DEADLINE_OPTIONS}
          value={deadline}
          onChange={change('deadline', setDeadline)}
          error={errors.deadline}
        />
        <AppText variant="caption" style={styles.hint}>
          This is your suggestion. Tenant Relations checks every report and sets the final priority.
        </AppText>
      </View>
      <PhotoPicker value={photo} onChange={setPhoto} />

      {missing.length > 0 ? (
        <ErrorMessage
          message={`Please fill in ${missing.length === 1 ? '1 thing' : `${missing.length} things`} before sending: ${listInWords(missing.map((f) => fieldName[f]))}. They are marked in red above.`}
        />
      ) : null}
      {formError ? <ErrorMessage message={formError} /> : null}

      <View style={styles.submit}>
        <Button label="Submit report" onPress={handleSubmit} loading={saving} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: spacing.xs },
  submit: { marginTop: spacing.sm },
});
