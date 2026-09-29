// Static, trusted SVG markup only — never pass user input through here.
export const icons = {
  leaf: '<path d="M5 18.5C5 11.5 8.2 8 15.4 5.2c1.5-.6 2.9-1.1 3.6-1.1-3 1.5-4.9 4.5-6.2 8-1.6 4.3-3.3 6.7-7.8 7.5z"/><path d="M4.5 19.5C8.9 18.6 11 16.3 12.9 11c1.4-3.8 3.8-6.5 7-7.8"/>',
  dashboard: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  users: '<path d="M16 19c0-2.2-2-4-4.5-4S7 16.8 7 19"/><circle cx="11.5" cy="8.5" r="3.5"/><path d="M19 18.2c0-1.8-1.2-3.3-2.9-3.9"/><path d="M14.5 5.7c1.5.5 2.5 1.9 2.5 3.6s-1 3.1-2.5 3.6"/>',
  income: '<path d="M5 17l6-6 4 4 4-7"/><path d="M14 8h5v5"/>',
  expense: '<path d="M5 7l6 6 4-4 4 7"/><path d="M14 16h5v-5"/>',
  calendar: '<path d="M8 3v3M16 3v3M4.5 9.5h15"/><rect x="4.5" y="5.5" width="15" height="15" rx="2.5"/>',
  wallet: '<path d="M4.5 7.5A2.5 2.5 0 0 1 7 5h10.5v3"/><rect x="4.5" y="8" width="15" height="11" rx="2.5"/><path d="M15.5 13.5h1"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16.5 14.5 12 10 7.5"/><path d="M14.5 12H4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5V5M12 19v2.5M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M2.5 12H5M19 12h2.5M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8"/>',
  moon: '<path d="M18 15.3A7.2 7.2 0 0 1 8.7 6a8 8 0 1 0 9.3 9.3Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  download: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/>',
  alert: '<path d="M12 9v4"/><path d="M12 16.5h.01"/><path d="M10.3 4.3 2.8 17.5A2 2 0 0 0 4.5 20.5h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  arrowUp: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m6 13 6 6 6-6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M4 4l16 16"/><path d="M9.9 5.8A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7M6.2 7.4A16.6 16.6 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.3-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'
} as const

export type IconName = keyof typeof icons
