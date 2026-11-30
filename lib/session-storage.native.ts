// Android and iOS have no localStorage. This adds one backed by SQLite,
// so Supabase can keep the user logged in between app launches.
import 'expo-sqlite/localStorage/install';
