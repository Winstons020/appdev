import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export const MAX_PHOTO_WIDTH = 1280;

export type PickedPhoto = { uri: string; base64: string };

// Opens the camera or the photo library, then shrinks the photo to at most
// 1280 px wide at 80% JPEG quality so uploads stay small on mobile data.
// Returns null if the user cancels.
export async function pickPhoto(source: 'camera' | 'library'): Promise<PickedPhoto | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera access was not allowed. You can allow it in your phone settings.');
  }

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  const longestSide = Math.max(asset.width, asset.height);
  if (longestSide > MAX_PHOTO_WIDTH) {
    // Both sides are given because the web version cannot work out the height by itself.
    context.resize({
      width: Math.max(1, Math.round(asset.width * MAX_PHOTO_WIDTH / longestSide)),
      height: Math.max(1, Math.round(asset.height * MAX_PHOTO_WIDTH / longestSide)),
    });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new Error('Could not read the photo. Please try another one.');
  return { uri: saved.uri, base64: saved.base64 };
}
