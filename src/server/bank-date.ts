/** Today's date where the bank operates, whatever the server's time zone. */
export const bankToday = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date());
