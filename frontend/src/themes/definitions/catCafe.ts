import { ThemeDefinition } from '../types';

export const catCafeTheme: ThemeDefinition = {
  id: 'cat-cafe',
  name: 'Cozy Cat Café',
  category: 'cute_cozy',
  description: 'Warm peach & cream with dashed pink borders, floating pawprints, meows & purrs',
  badge: '🐾',
  palette: {
    bg: '#fbf4eb',
    cardBg: '#fffbf7',
    accent: '#f43f5e',
    text: '#431407',
    border: '#fbcfe8'
  },
  supportsSounds: true,
  supportsAnimations: true,
  cssClass: 'theme-cat-cafe',
  previewStyle: {
    fontFamily: "'Fredoka', sans-serif",
    borderRadius: '20px',
    borderStyle: 'dashed',
    borderWidth: '2px',
    borderColor: '#f472b6',
    headerBg: 'linear-gradient(135deg, #fbcfe8 0%, #ffe4e6 100%)',
    cardBg: '#fffbf7',
    badge: '🐾',
    decorIcons: ['🐾', '🐱', '☕']
  },
  scene: 'cat-cafe-cozy',
  cursor: {
    preset: 'cat-paw',
    trail: 'botanical-motes',
    trailColor: 'rgba(244, 114, 182, 0.55)',
    trailSecondaryColor: 'rgba(251, 146, 60, 0.4)',
    trailDensity: 'low'
  },
  clickBurst: {
    style: 'paw-stamp',
    color: '#f43f5e',
    secondaryColor: '#fbcfe8',
    icon: '🐾'
  },
  sound: {
    click: { kind: 'preset', presetName: 'catClick' },
    guestbook: { kind: 'preset', presetName: 'catPurr' },
    easterEgg: { kind: 'preset', presetName: 'catTrill' },
    clickRareEvent: {
      chance: 0.25,
      eventName: 'meow',
      synth: { kind: 'preset', presetName: 'catMeow' }
    }
  },
  easterEgg: {
    charm: '🐈',
    hint: 'Pspsps! Call the resident kitty',
    messages: ['Prrr~ a calico strolled across the desk! 🐈', 'Catpuccino foam art poured just for you ☕', 'Slow blink of friendship received 🐾'],
    burstIcons: ['🐾', '🐱', '🧶', '☕'],
    special: 'cat_walk'
  },
  defaultCardTitles: {
    bio: 'Meow About Me',
    music: 'Purrfect Lo-Fi Mix',
    friends: 'Café Regulars',
    hobbies: 'Yarn & Naps',
    movies: 'Cozy Watchlist',
    books: 'Cat Café Bookshop',
    steam: 'Cozy Games Shelf'
  }
};
