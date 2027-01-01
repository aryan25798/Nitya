export interface VerifiedPujaStepSeed {
  stepNumber: number;
  title: string;
  instruction: string;
  mantraText?: string;
  mantraTransliteration?: string;
  mantraMeaning?: string;
  durationMinutes: number;
}

export interface VerifiedPujaSeed {
  slug: string;
  title: string;
  deity: string;
  durationMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'traditional';
  overview: string;
  preparation: string;
  samagri: string[];
  regionalVariations: string;
  completionChecklist: string[];
  sourceInfo: string;
  steps: VerifiedPujaStepSeed[];
}

export const VERIFIED_PUJAS: VerifiedPujaSeed[] = [
  {
    slug: 'satyanarayan-puja',
    title: 'Satyanarayan Puja',
    deity: 'Vishnu (Satyanarayan)',
    durationMinutes: 60,
    difficulty: 'intermediate',
    overview: 'A traditional thanksgiving worship dedicated to Lord Vishnu as the embodiment of eternal truth (Satya), performed on Purnima, Ekadashi, or auspicious family milestones.',
    preparation: 'Clean the worship space, spread a yellow or red cloth over a low wooden chowki, and prepare Panchamrit and Panjiri/Sooji Halwa prasad beforehand.',
    samagri: ['Kalash (copper or brass)', 'Mango leaves', 'Coconut', 'Yellow flowers & garlands', 'Tulsi leaves', 'Roli & Akshat', 'Ghee diya & incense', 'Panchamrit (milk, curd, ghee, honey, sugar)', 'Sooji Halwa / Panjiri prasad', 'Betel leaves & nuts'],
    regionalVariations: 'In Maharashtra and Karnataka, this puja is commonly performed on Purnima with community recitation; in North India, whole-wheat panjiri or sooji halwa is traditionally offered as prasad.',
    completionChecklist: ['Sankalpa taken with family names', 'Five chapters of Katha recited or heard', 'Aarti performed with diya', 'Prasad distributed to everyone present', 'Kalash water sprinkled respectfully'],
    sourceInfo: 'Skanda Purana — Reva Khanda Tradition',
    steps: [
      {
        stepNumber: 1,
        title: 'Achaman & Purification',
        instruction: 'Sit facing East or North. Sip water thrice from the right palm to purify body and mind.',
        mantraText: 'ॐ अपवित्रः पवित्रो वा सर्वावस्थां गतोऽपि वा। यः स्मरेत्पुण्डरीकाक्षं स बाह्याभ्यन्तरः शुचिः॥',
        mantraTransliteration: 'oṁ apavitraḥ pavitro vā sarvāvasthāṁ gato\'pi vā | yaḥ smaret puṇḍarīkākṣaṁ sa bāhyābhyantaraḥ śuciḥ ||',
        mantraMeaning: 'Remembering the Lotus-Eyed Lord purifies one both within and without.',
        durationMinutes: 5,
      },
      {
        stepNumber: 2,
        title: 'Dhyanam & Ganesh Invocation',
        instruction: 'Light the ghee diya and offer flowers to Lord Ganesha first to remove obstacles.',
        mantraText: 'ॐ गं गणपतये नमः॥',
        mantraTransliteration: 'oṁ gaṁ gaṇapataye namaḥ ||',
        mantraMeaning: 'Salutations to Lord Ganesha.',
        durationMinutes: 5,
      },
      {
        stepNumber: 3,
        title: 'Kalash Sthapana',
        instruction: 'Place the water-filled kalash with mango leaves and coconut atop rice grains on the chowki.',
        mantraText: 'कलशस्य मुखे विष्णुः कण्ठे रुद्रः समाश्रितः।',
        mantraTransliteration: 'kalaśasya mukhe viṣṇuḥ kaṇṭhe rudraḥ samāśritaḥ |',
        mantraMeaning: 'Vishnu abides in the mouth of the sacred vessel, and Rudra at its neck.',
        durationMinutes: 8,
      },
      {
        stepNumber: 4,
        title: 'Satyanarayan Katha & Offering',
        instruction: 'Offer Tulsi leaves, yellow flowers, Panchamrit, and prasad while reflecting on truthfulness and gratitude.',
        mantraText: 'ॐ नमो भगवते वासुदेवाय॥',
        mantraTransliteration: 'oṁ namo bhagavate vāsudevāya ||',
        mantraMeaning: 'Salutations to the indwelling Lord Vasudeva.',
        durationMinutes: 30,
      },
      {
        stepNumber: 5,
        title: 'Aarti & Kshama Prarthana',
        instruction: 'Perform Om Jai Jagdish Hare Aarti and offer a humble prayer seeking forgiveness for any oversight.',
        durationMinutes: 12,
      },
    ],
  },
  {
    slug: 'lakshmi-puja',
    title: 'Lakshmi Puja',
    deity: 'Lakshmi',
    durationMinutes: 40,
    difficulty: 'beginner',
    overview: 'Evening worship invoking Goddess Lakshmi and Lord Ganesha for auspiciousness, ethical prosperity, gratitude, and serenity in the home.',
    preparation: 'Clean and illuminate the home threshold and puja altar. Keep fresh lotus or marigold flowers, coins/ledgers if applicable, and sweet offerings ready.',
    samagri: ['Lotus or marigold flowers', 'Ghee diyas', 'Kumkum & Haldi', 'Akshat', 'Sweets (kheer or peda)', 'Camphor', 'Silver/clean coin'],
    regionalVariations: 'Performed on Fridays in many homes and elaborately during Diwali Amavasya (Pradosh Kaal) across India.',
    completionChecklist: ['Ganesha worshipped before Lakshmi', 'Threshold and altar diyas lit', 'Shri Lakshmi Aarti sung', 'Prasad shared with gratitude'],
    sourceInfo: 'Traditional Smarta Grihya Vidhi',
    steps: [
      {
        stepNumber: 1,
        title: 'Lighting the Diya',
        instruction: 'Light a clean ghee lamp and invite serene auspicious light into the home.',
        mantraText: 'शुभं करोति कल्याणमारोग्यं धनसंपदा। शत्रुबुद्धिविनाशाय दीपज्योतिर्नमोऽस्तु ते॥',
        mantraTransliteration: 'śubhaṁ karoti kalyāṇam ārogyaṁ dhanasaṁpadā |',
        mantraMeaning: 'Salutations to the lamp flame that brings auspiciousness, health, and inner clarity.',
        durationMinutes: 5,
      },
      {
        stepNumber: 2,
        title: 'Ganesha-Lakshmi Sankalpa',
        instruction: 'Apply tilak and offer flowers to Lord Ganesha and Mother Lakshmi together.',
        mantraText: 'ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद॥',
        mantraTransliteration: 'oṁ śrīṁ hrīṁ śrīṁ kamale kamalālaye prasīda prasīda ||',
        mantraMeaning: 'O Mother residing in the lotus, be gracious unto us.',
        durationMinutes: 15,
      },
      {
        stepNumber: 3,
        title: 'Naivedya & Aarti',
        instruction: 'Offer sweets, recite Shri Suktam or Lakshmi Aarti, and bow in gratitude.',
        durationMinutes: 20,
      },
    ],
  },
  {
    slug: 'ganesh-puja',
    title: 'Ganesh Puja',
    deity: 'Ganesha',
    durationMinutes: 30,
    difficulty: 'beginner',
    overview: 'A serene, accessible worship of Lord Ganesha performed before starting a new venture, study, journey, or daily morning sadhana.',
    preparation: 'Set a clean idol or framed image of Lord Ganesha, place fresh durva grass and red flowers if available, and arrange modak or jaggery offering.',
    samagri: ['Durva grass', 'Red flowers / hibiscus', 'Modak or jaggery', 'Kumkum & Chandan', 'Incense & Ghee Diya'],
    regionalVariations: 'Durva grass and modak offerings are universal; hibiscus is especially favored in Maharashtra and Kerala traditions.',
    completionChecklist: ['Sankata Nashana Ganesh Stotram recited', 'Durva offered', 'Modak/sweet naivedya presented'],
    sourceInfo: 'Traditional Ganapatya / Smarta Vidhi',
    steps: [
      {
        stepNumber: 1,
        title: 'Invocation (Avahana)',
        instruction: 'Meditate on Lord Ganesha with folded hands.',
        mantraText: 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ। निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥',
        mantraTransliteration: 'vakratuṇḍa mahākāya sūryakoṭi samaprabha | nirvighnaṁ kuru me deva sarvakāryeṣu sarvadā ||',
        mantraMeaning: 'O Lord of radiant form, remove all obstacles from every noble endeavor.',
        durationMinutes: 10,
      },
      {
        stepNumber: 2,
        title: 'Offerings & Stotram',
        instruction: 'Offer red flowers, durva grass, incense, and sweet prasad while reciting Ganesh Stotram.',
        durationMinutes: 15,
      },
      {
        stepNumber: 3,
        title: 'Closing Aarti',
        instruction: 'Perform Aarti and seek blessings for wisdom and clarity.',
        durationMinutes: 5,
      },
    ],
  },
  {
    slug: 'rudrabhishek',
    title: 'Rudrabhishek (Home Simplified Vidhi)',
    deity: 'Shiva',
    durationMinutes: 45,
    difficulty: 'traditional',
    overview: 'Sacred bathing ritual of the Shiva Lingam with pure water, milk, and Panchamrit, accompanied by Om Namah Shivaya and Lingashtakam.',
    preparation: 'Place the Shiva Lingam in a copper or brass thali to collect abhishekam water. Keep Bilva leaves and white flowers ready.',
    samagri: ['Pure water', 'Raw milk', 'Curd & honey', 'Bilva (Bel) leaves', 'White flowers', 'Bhasma / Vibhuti', 'Copper kalash & spoon'],
    regionalVariations: 'Performed on Mondays, Pradosh, Shravan Somvar, and Mahashivratri.',
    completionChecklist: ['Lingam bathed respectfully', 'Bilva leaves offered with stalk facing devotee', 'Lingashtakam recited', 'Vibhuti applied'],
    sourceInfo: 'Shiva Purana / Traditional Home Vidhi',
    steps: [
      {
        stepNumber: 1,
        title: 'Jalabhishek & Panchamrit Snan',
        instruction: 'Pour a steady stream of pure water followed by milk and Panchamrit over the Shiva Lingam.',
        mantraText: 'ॐ नमः शिवाय॥',
        mantraTransliteration: 'oṁ namaḥ śivāya ||',
        mantraMeaning: 'Salutations to the auspicious Lord Shiva.',
        durationMinutes: 25,
      },
      {
        stepNumber: 2,
        title: 'Alankar & Bilva Offering',
        instruction: 'Wipe gently, apply Chandan or Vibhuti, and offer fresh Bilva leaves and white flowers.',
        durationMinutes: 10,
      },
      {
        stepNumber: 3,
        title: 'Lingashtakam & Mahamrityunjaya',
        instruction: 'Recite Lingashtakam and chant Mahamrityunjaya Mantra 11 times.',
        durationMinutes: 10,
      },
    ],
  },
  {
    slug: 'griha-pravesh',
    title: 'Griha Pravesh Puja',
    deity: 'Vastu Purusha & Ganesha',
    durationMinutes: 75,
    difficulty: 'traditional',
    overview: 'Traditional housewarming ritual invoking harmony, protection, and gratitude when entering a new home.',
    preparation: 'Perform during an auspicious muhurat. Decorate the main entrance with mango-leaf toran and prepare a clean brass vessel for boiling milk.',
    samagri: ['Kalash & Coconut', 'Mango-leaf toran', 'Fresh milk & new pot', 'Turmeric & Kumkum', 'Camphor', 'Navadhanya', 'Sweets & fruits'],
    regionalVariations: 'Boiling milk in the new kitchen until it gently overflows symbolizes abundance across South and North India.',
    completionChecklist: ['Entrance toran hung', 'Milk boiled auspiciously', 'Ganesha & Lakshmi worshipped', 'Family prasad shared'],
    sourceInfo: 'Traditional Grihya Sutra / Vastu Vidhi',
    steps: [
      {
        stepNumber: 1,
        title: 'Dwar Puja & First Entry',
        instruction: 'Worship the main threshold, carry the kalash respectfully, and enter with the right foot first.',
        durationMinutes: 20,
      },
      {
        stepNumber: 2,
        title: 'Boiling Milk & Kitchen Blessing',
        instruction: 'Gently boil fresh milk in the kitchen offering gratitude for nourishment and warmth.',
        durationMinutes: 15,
      },
      {
        stepNumber: 3,
        title: 'Ganesha-Vastu Invocation & Aarti',
        instruction: 'Offer prayers to Lord Ganesha, Mother Lakshmi, and Vastu Purusha for peace in the dwelling.',
        durationMinutes: 40,
      },
    ],
  },
  {
    slug: 'diwali-puja',
    title: 'Diwali Lakshmi-Ganesha Puja',
    deity: 'Lakshmi & Ganesha',
    durationMinutes: 50,
    difficulty: 'beginner',
    overview: 'The festival-of-lights worship celebrating light over darkness, wisdom over ignorance, and grateful stewardship.',
    preparation: 'Clean the home, draw a welcoming rangoli at the entrance, and arrange earthen diyas alongside the puja thali before sunset.',
    samagri: ['Earthen diyas & oil/ghee', 'Lotus flowers', 'Kheel & Batasha', 'Coins & account books', 'Kumkum & Akshat', 'Sweets'],
    regionalVariations: 'Known as Deepavali Lakshmi Pujan in North/West India and Chopda Pujan among merchant families.',
    completionChecklist: ['Diyas placed around home', 'Kheel-Batasha offered', 'Lakshmi Aarti sung', 'Elders’ blessings received'],
    sourceInfo: 'Traditional Kartik Amavasya Vidhi',
    steps: [
      {
        stepNumber: 1,
        title: 'Pradosh Kaal Illumination',
        instruction: 'Light the primary ghee diya at dusk and distribute smaller diyas across the doorway and windows.',
        durationMinutes: 15,
      },
      {
        stepNumber: 2,
        title: 'Lakshmi-Ganesha Archana',
        instruction: 'Worship Ganesha, Lakshmi, and Kuber with flowers, coins, kheel-batasha, and sweets.',
        durationMinutes: 25,
      },
      {
        stepNumber: 3,
        title: 'Aarti & Shanti Path',
        instruction: 'Sing Shri Lakshmi Aarti and offer prayers for the wellbeing of all beings.',
        durationMinutes: 10,
      },
    ],
  },
  {
    slug: 'navratri-puja',
    title: 'Navratri Devi Puja',
    deity: 'Durga / Navadurga',
    durationMinutes: 40,
    difficulty: 'intermediate',
    overview: 'Nine-night devotional worship celebrating the nine sacred forms of Maa Durga with serenity, fasting, and sacred hymns.',
    preparation: 'On Pratipada, set up the Kalash/Ghatasthapana with clean soil and barley seeds if observing the full tradition.',
    samagri: ['Red chunri', 'Hibiscus or red flowers', 'Kalash & barley seeds', 'Cloves & cardamom', 'Camphor', 'Fruits & Halwa prasad'],
    regionalVariations: 'Observed as Durga Puja in Bengal/East India, Golu in Tamil Nadu, Garba in Gujarat, and Kanya Pujan in North India.',
    completionChecklist: ['Akhand or daily diya lit', 'Devi mantra chanted', 'Daily bhog offered', 'Evening Aarti performed'],
    sourceInfo: 'Devi Mahatmya / Traditional Shakta Vidhi',
    steps: [
      {
        stepNumber: 1,
        title: 'Ghatasthapana & Diya',
        instruction: 'Prepare the kalash on Day 1 and light the morning and evening lamp.',
        durationMinutes: 10,
      },
      {
        stepNumber: 2,
        title: 'Devi Invocation & Chanting',
        instruction: 'Offer red flowers and recite Devi stotras or Durga mantras.',
        mantraText: 'या देवी सर्वभूतेषु शक्तिरूपेण संस्थिता। नमस्तस्यै नमस्तस्यै नमस्तस्यै नमो नमः॥',
        mantraTransliteration: 'yā devī sarvabhūteṣu śaktirūpeṇa saṁsthitā | namastasyai namastasyai namastasyai namo namaḥ ||',
        mantraMeaning: 'Salutations again and again to the Divine Mother who abides in all beings as sacred strength.',
        durationMinutes: 20,
      },
      {
        stepNumber: 3,
        title: 'Naivedya & Aarti',
        instruction: 'Present satvik prasad and close with evening Aarti.',
        durationMinutes: 10,
      },
    ],
  },
];
