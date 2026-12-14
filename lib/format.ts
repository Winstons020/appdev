// Date formats used in the design, for example "14 Nov" and "14 Nov, 09:12".
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

export function formatDate(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3600000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3600000);
  return `${formatDate(iso)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} WIB`;
}

// "5 min", "3 h", "2 days"
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(Math.abs(ms) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}

export function formatTimeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60000) return 'Just now';
  return `${formatDuration(ms)} ago`;
}

export function greeting(now = new Date()): string {
  const hour = new Date(now.getTime() + 7 * 3600000).getUTCHours();
  if (hour < 11) return 'Good morning';
  if (hour < 15) return 'Good afternoon';
  if (hour < 18) return 'Good evening';
  return 'Good night';
}
