// The app's visual styles. The colors themselves live in src/styles/base.css (dark, light) and src/styles/themes.css (the fun ones);
// this list is just names for the Settings screen. 'system' follows the device's light/dark setting.
export const BASIC_THEMES = [['dark', '🌙 Dark'], ['light', '☀ Light'], ['system', '🖥 System']]
export const FUN_THEMES = [
  { id: 'terminal', name: 'Terminal', emoji: '💾', note: 'green on black' },
  { id: 'sunset', name: 'Sunset', emoji: '🌇', note: 'purple and orange' },
  { id: 'ocean', name: 'Ocean', emoji: '🌊', note: 'deep teal' },
  { id: 'forest', name: 'Forest', emoji: '🌲', note: 'mossy green' },
  { id: 'candy', name: 'Candy', emoji: '🍬', note: 'pastel pink, rounded' },
  { id: 'paper', name: 'Paper', emoji: '📜', note: 'cream and ink' },
  { id: 'synthwave', name: 'Synthwave', emoji: '🌆', note: 'neon glow' },
  { id: 'citrus', name: 'Citrus', emoji: '🍊', note: 'light, orange highlights' },
  { id: 'ember', name: 'Ember', emoji: '🔥', note: 'dark, red highlights' },
  { id: 'npr', name: 'NPR', emoji: '📻', note: 'white, blue and red' },
  { id: 'blueprint', name: 'Blueprint', emoji: '📐', note: 'white on blue' },
]
export const isKnownTheme = id => BASIC_THEMES.some(([k]) => k === id) || FUN_THEMES.some(t => t.id === id)
