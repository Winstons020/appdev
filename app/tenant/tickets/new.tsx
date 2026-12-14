import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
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
import { CATEGORIES, PRIORITIES, createTicket, listTickets, uploadTicketPhoto, type TicketWithPeople } from '@/lib/tickets';
import { listInWords, useFieldJump } from '@/lib/use-field-jump';
import { Card } from '@/components/Card';
import { spacing } from '@/theme';
import type { IssueCategory, Priority } from '@/types/database';

type Field = 'category' | 'title' | 'location' | 'description';
type Errors = Partial<Record<Field, string>>;

const FIELD_ORDER: Field[] = ['category', 'title', 'location', 'description'];
const fieldName: Record<Field, string> = {
  category: 'Issue category',
  title: 'Short title',
  location: 'Where in the store',
  description: 'Describe the problem',
};

export default function NewTicketScreen() {
  const profile = useProfile();
  const draftKey = 'tenantcare-draft-v1-' + profile.user_id;
  const [restoreDraft] = useState(() => {
    try {
      const raw = (Platform.OS === 'web' ? globalThis.sessionStorage : globalThis.localStorage)?.getItem(draftKey);
      return raw ? JSON.parse(raw) as { category: IssueCategory | null; title: string; location: string; description: string; priority: Priority; requestKey: string } : null;
    } catch { return null; }
  });
  const [category, setCategory] = useState<IssueCategory | null>(restoreDraft?.category ?? null);
  const [title, setTitle] = useState(restoreDraft?.title ?? '');
  const [location, setLocation] = useState(restoreDraft?.location ?? '');
  const [description, setDescription] = useState(restoreDraft?.description ?? '');
  const [priority, setPriority] = useState<Priority>(restoreDraft?.priority ?? 'Medium');
  const [existing, setExisting] = useState<TicketWithPeople[]>([]);
  useEffect(() => { let active = true; listTickets().then(rows => { if (active) setExisting(rows); }).catch(() => {}); return () => { active = false; }; }, []);
  const similar = existing.filter(t => t.issue_category === category && !['closed','cancelled'].includes(t.status) && location.trim().length >= 2 && t.location.trim().toLowerCase() === location.trim().toLowerCase()).slice(0,3);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  // Remember the uploaded photo, so a retry after a failed save does not upload it twice.
  const [uploaded, setUploaded] = useState<{ uri: string; path: string } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const requestKey = useRef(restoreDraft?.requestKey ?? (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2)));
  const { scrollRef, track, jumpTo } = useFieldJump<Field>();
  const missing = FIELD_ORDER.filter((field) => errors[field]);
  useEffect(() => {
    try {
      globalThis.sessionStorage?.setItem(draftKey, JSON.stringify({ category, title, location, description, priority, requestKey: requestKey.current }));
    } catch { /* Browser storage may be unavailable; the in-memory form still works. */ }
  }, [draftKey, category, title, location, description, priority]);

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
    if (submitting.current) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    const firstProblem = FIELD_ORDER.find((field) => nextErrors[field]);
    if (firstProblem) {
      // The errors are shown next to each field, which may be off screen. Take the user there.
      jumpTo(firstProblem);
      return;
    }
    if (!category || !profile.store_id) {
      setFormError('Your account is not linked to a store. Contact Tenant Relations before submitting.');
      return;
    }
    submitting.current = true;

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
      submitting.current = false;
      setSaving(false);
      return;
    }

    try {
      const reportId = await createTicket(
        { issue_category: category, title, location, description, priority },
        photoPath,
        requestKey.current,
      );
      try { globalThis.sessionStorage?.removeItem(draftKey); } catch { /* optional storage */ }
      router.replace(`/tenant/tickets/${reportId}`);
    } catch (error) {
      setFormError(`${friendlyError(error)} Your answers are kept. You can retry this submission safely; it uses the same request reference.`);
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <Screen scrollRef={scrollRef}>
      <ScreenHeader title="New maintenance report" backTo="/tenant/tickets" />

      <AppText variant="caption">For fire, smoke, electrical danger, flooding or an immediate safety risk, alert mall security or Tenant Relations immediately. Do not wait for this maintenance report to be answered.</AppText>
      {restoreDraft ? <AppText variant="caption">Draft restored on this device. Please add your photo again if needed.</AppText> : null}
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
      {similar.length > 0 ? <Card>
        <AppText variant="bodyStrong">Similar reports in your store</AppText>
        <AppText variant="caption">Check whether the issue is already reported. You can still submit if it is a different problem.</AppText>
        {similar.map(t => <Button key={t.report_id} variant="secondary" label={t.ticket_number + ' · ' + t.title} onPress={() => router.push(`/tenant/tickets/${t.report_id}`)} />)}
      </Card> : null}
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
      <SegmentedControl label="Priority" options={PRIORITIES} value={priority} onChange={setPriority} />
      <AppText variant="caption">High: urgent operational disruption (target 4 hours). Medium: normal repair (24 hours). Low: minor issue (72 hours). Targets are not guaranteed response times.</AppText>
      <PhotoPicker value={photo} onChange={setPhoto} />
      <AppText variant="caption">Photos are optional. Avoid including customers, payment details or other personal information.</AppText>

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
  submit: { marginTop: spacing.sm },
});
