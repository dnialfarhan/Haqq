// Curated, self-contained ayahs that read well on their own.
// One is shown per local calendar day, cycling through the list.
export const VERSE_OF_DAY_KEYS: string[] = [
  '1:5', '2:45', '2:152', '2:153', '2:155', '2:186', '2:201', '2:216',
  '2:255', '2:256', '2:261', '2:286', '3:8', '3:26', '3:92', '3:133',
  '3:134', '3:139', '3:159', '3:173', '3:185', '3:190', '3:200', '4:36',
  '4:135', '5:2', '5:8', '6:59', '6:162', '7:23', '7:56', '7:199',
  '8:46', '9:51', '10:57', '11:88', '12:87', '13:11', '13:28', '14:7',
  '14:41', '16:90', '16:97', '16:125', '16:128', '17:23', '17:24', '17:80',
  '18:10', '18:46', '20:25', '20:114', '21:87', '23:1', '24:35', '25:63',
  '25:74', '28:24', '28:77', '29:45', '29:69', '31:18', '33:41', '33:70',
  '35:15', '39:10', '39:53', '40:60', '41:34', '42:30', '49:10', '49:13',
  '50:16', '51:56', '55:13', '57:4', '59:18', '64:11', '65:2', '65:3',
  '67:2', '93:5', '94:5', '94:6', '103:3', '112:1',
]

/** Days since the Unix epoch for the viewer's *local* calendar date. */
function localDayNumber(date: Date): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000,
  )
}

export function getVerseOfDayKey(date: Date = new Date()): string {
  const idx = localDayNumber(date) % VERSE_OF_DAY_KEYS.length
  return VERSE_OF_DAY_KEYS[idx]
}
