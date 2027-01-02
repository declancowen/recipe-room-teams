// Native desktop controls use the same English labels as the application menu.
export const DESKTOP = {
  notificationsOff: 'Get desktop notifications while Recipe Room is running.',
  notificationsOn: 'Notifications are on for this app.',
  probeSent:
    'Test notification sent. If it did not appear, check notification settings for Recipe Room and any Focus or Do Not Disturb settings.',
  badge: 'Unread count on Dock',
}

/** Updates of the desktop app — `ui/DesktopUpdate.tsx`. */
export const UPDATES = {
  checking: 'Checking for updates…',
  checkingSays: 'This usually takes a few seconds.',
  current: 'Recipe Room is up to date',
  currentSays: (version: string) => `You have the latest version, ${version}.`,
  available: (version: string) => `Version ${version} is available`,
  availableSays: 'The download is starting. You can keep working.',
  downloading: (version: string) => `Downloading version ${version}`,
  downloadingSays: 'You can keep working. Nothing changes until you restart.',
  ready: (version: string) => `Version ${version} is ready`,
  readySays: 'Restart Recipe Room to finish updating. Text you haven’t sent is kept on this device, under File → Copy Recovered Text.',
  stayed: 'Recipe Room didn’t restart',
  stayedSays: 'It stayed open because it couldn’t confirm that your unsent text is saved. Save your work, then restart to update.',
  verifying: (version: string) => `Preparing version ${version}`,
  verifyingSays: 'The update is being checked. Recipe Room restarts when it passes.',
  restarting: 'Restarting Recipe Room…',
  restartingSays: 'Your unsent text is being saved first.',
  unsigned: 'This copy can’t update itself',
  unsignedSays: 'Automatic updates need the signed Recipe Room app. Install it once by hand and it keeps itself up to date.',
  failed: {
    check: 'Couldn’t check for updates',
    download: 'Couldn’t download the update',
    install: 'Couldn’t install the update',
  },
  failedSays: {
    check: 'Check your internet connection, then try again.',
    download: 'Check your internet connection, then try again. Recipe Room keeps working as it is.',
    install: 'Nothing was changed, and your text is where you left it. You can try again.',
  },
  background: 'Continue in background',
  later: 'Later',
  close: 'Close',
  again: 'Try again',
  restart: 'Restart to update',
}
