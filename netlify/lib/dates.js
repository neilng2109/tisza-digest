const format = (locale, options) => new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Budapest', ...options });

const isoDay = format('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });
const clock = format('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const long = format('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const budapestDate = date => isoDay.format(date); // 2027-01-02
export const budapestTime = date => clock.format(date); // 17:45
export const longDate = day => long.format(new Date(`${day}T12:00:00Z`)); // Saturday 2 January 2027
export const isDay = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '');
