// Every Meet-specific label/text the bot relies on, in one place.
// Meet's CSS class names are generated and change often, so we match on
// accessible names and visible text instead. If Meet changes its UI, fix it here.

export const sel = {
  // Pre-join screen
  nameInput: 'input[aria-label="Your name"], input[placeholder="Your name"]',
  dismissButtons: /^(got it|dismiss|close)$/i,
  micOff: /turn off microphone/i,
  camOff: /turn off camera/i,
  joinButton: /^(ask to join|join now|join anyway)$/i,

  // In the call
  leaveButton: 'button[aria-label="Leave call"]',
  captionsOn: /turn on captions/i,
  captionsOff: /turn off captions/i,
  captionsRegion: 'div[role="region"][aria-label="Captions"]',

  // Texts that mean we're not getting in / we're out
  rejected: /(you can't join this video call|someone in the call denied your request|you've been removed from the meeting|no one responded to your request)/i,
  ended: /(you left the meeting|you've left the meeting|the call has ended|you've been removed from the meeting|meeting has ended)/i,
} as const
