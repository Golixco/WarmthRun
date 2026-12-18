import type { NpcDefinition } from '../types';

export const NPCS: Record<string, NpcDefinition> = {
  kavita_depot: {
    id: 'kavita_depot',
    name: 'Kavita',
    role: 'Seva Kendra Coordinator',
    districtId: 'old_bazaar',
    spriteRow: 7,
    portraitFrame: 15,
    isVendor: true,
    vendorKind: 'depot',
    greetingLines: [
      'The frost dropped four degrees since midnight, Aarav. Restock your satchel whenever you need.',
      'Old Bazaar needs blankets first—and check Fogline by the canal bridges once you are ready.',
    ],
    waitingHint: 'Press [E] to pack or swap supplies in your volunteer satchel.',
    postDeliveryLines: [
      'The lights along the bazaar lane are already glowing back to life. Keep going!',
    ],
    reactionToast: 'Satchel restocked at Seva Kendra Depot.',
  },
  raju_chai: {
    id: 'raju_chai',
    name: 'Raju',
    role: 'Night Chai Stall Vendor',
    districtId: 'old_bazaar',
    spriteRow: 6,
    portraitFrame: 14,
    isVendor: true,
    vendorKind: 'chai',
    greetingLines: [
      'Fresh ginger and cardamom boiling right here, bhai! Volunteers never pay at my kettle.',
      'Take a hot flask if your satchel has room—and sip a cup for extra speed in the fog!',
    ],
    waitingHint: 'Press [E] for a free Ginger Chai refill & Stamina Boost.',
    postDeliveryLines: [
      'You can smell the warmth drifting down the cobbles now. Stay steady out there!',
    ],
    reactionToast: 'Hot Ginger Chai poured! Movement speed boosted.',
  },
  dadi_kamla: {
    id: 'dadi_kamla',
    name: 'Dadi Kamla',
    role: 'Jasmine Flower Seller',
    districtId: 'old_bazaar',
    spriteRow: 0,
    portraitFrame: 8,
    greetingLines: [
      'My hands are too stiff to tie up the last marigold baskets before the wind picks up.',
      'If you have a wool blanket and a cup of ginger chai, I can finally pack up safe.',
    ],
    waitingHint: 'Needs: 1x Thermal Blanket, 1x Ginger Chai Flask',
    postDeliveryLines: [
      'Bless you, beta. Look—even the upper shop windows are lighting up from the warmth!',
    ],
    reactionToast: 'Dadi Kamla warmed! Old Bazaar lanes brighten.',
  },
  imran_bhai: {
    id: 'imran_bhai',
    name: 'Imran Bhai',
    role: 'Bazaar Clock-Arch Watchman',
    districtId: 'old_bazaar',
    spriteRow: 1,
    portraitFrame: 9,
    greetingLines: [
      'I have been watching the Fogline archway since dusk. My brass pocket embers died an hour ago.',
      'A hot meal dabba and a charcoal warmer would keep me alert through the watch.',
    ],
    waitingHint: 'Needs: 1x Hot Khichdi Dabba, 1x Charcoal Handwarmer',
    postDeliveryLines: [
      'That khichdi smells like home. Mind the mist beyond the arch—the canal steps are slick!',
    ],
    reactionToast: 'Imran Bhai warmed! Bazaar Clock-Arch lamps glow.',
  },
  meera_kabir: {
    id: 'meera_kabir',
    name: 'Meera & Kabir',
    role: 'Stranded Ferry Commuters',
    districtId: 'fogline',
    spriteRow: 2,
    portraitFrame: 10,
    greetingLines: [
      'The last canal boat moored early when the river mist swallowed the lamps.',
      'Little Kabir is shivering beside the ferry stone. Could you spare a blanket and hot khichdi?',
    ],
    waitingHint: 'Needs: 1x Thermal Blanket, 1x Hot Khichdi Dabba',
    postDeliveryLines: [
      'Look, Kabir—the fog is thinning along the water! Thank you for finding us in this mist.',
    ],
    reactionToast: 'Meera & Kabir warmed! Fogline canal mist retreats.',
  },
  harish: {
    id: 'harish',
    name: 'Harish',
    role: 'Cycle-Rickshaw Puller',
    districtId: 'fogline',
    spriteRow: 3,
    portraitFrame: 11,
    greetingLines: [
      'My handcart wheel snapped near the north gate, blocking the fast lane into Last Shelter.',
      'Get me a hot meal and ginger chai, and I will help haul this overturned cart clear of the arch!',
    ],
    waitingHint: 'Needs: 1x Hot Khichdi Dabba, 1x Ginger Chai Flask (Unlocks North Shortcut!)',
    postDeliveryLines: [
      'There—hauled both the North Gate cart and the bridge barrier clear! Last Shelter routes are wide open now!',
    ],
    reactionToast: 'Harish warmed! North Gate & Central Bridge cleared!',
  },
  masterji_dev: {
    id: 'masterji_dev',
    name: 'Masterji Dev',
    role: 'Retired Schoolteacher',
    districtId: 'last_shelter',
    spriteRow: 4,
    portraitFrame: 12,
    greetingLines: [
      'My old radiator gave out before sunset, and I refused to leave my library notebooks damp.',
      'A thermal blanket and a charcoal handwarmer would turn these cold stone steps gentle again.',
    ],
    waitingHint: 'Needs: 1x Thermal Blanket, 1x Charcoal Handwarmer',
    postDeliveryLines: [
      'How quiet and golden the terrace looks now. Head south to Sister Asha at the shelter courtyard.',
    ],
    reactionToast: 'Masterji Dev warmed! East Terrace glows amber.',
  },
  sister_asha: {
    id: 'sister_asha',
    name: 'Sister Asha',
    role: 'Nayi Roshni Shelter Lead',
    districtId: 'last_shelter',
    spriteRow: 5,
    portraitFrame: 13,
    greetingLines: [
      'Twelve neighbours are huddled inside the courtyard hall waiting for the final supply run.',
      'Bring us a thermal blanket, hot khichdi, and an emergency warmth kit—and we will light the community bonfire!',
    ],
    waitingHint: 'Needs: 1x Thermal Blanket, 1x Hot Khichdi Dabba, 1x Emergency Kit',
    postDeliveryLines: [
      'Look at that hearth fire! From Old Bazaar to the shelter, Suryanagar breathes warmth tonight.',
    ],
    reactionToast: 'Grand Shelter Bonfire ignited! Suryanagar warmed!',
  },
};
