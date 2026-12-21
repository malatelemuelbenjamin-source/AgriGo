import type {
  CalendarEventType,
  CropCategory,
  CropPlanStatus,
  CropRoleType,
  FarmActivityType,
  FarmExpenseCategory,
  HarvestRecordStatus,
} from './types';

export const COCONUT_NURSERY_IMAGE = '/src/assets/images/coconut_seedling_nursery_1797830824295.jpg';
export const COCONUT_HARVEST_IMAGE = '/src/assets/images/coconut_harvest_management_1797830825284.jpg';
export const DIVERSIFIED_BEDS_IMAGE = '/src/assets/images/diversified_farm_beds_1797830823066.jpg';

export const CROP_CATEGORIES: { id: CropCategory; label: string; filLabel: string }[] = [
  { id: 'coconut', label: 'Coconut', filLabel: 'Niyog' },
  { id: 'banana', label: 'Banana', filLabel: 'Saging' },
  { id: 'pineapple', label: 'Pineapple', filLabel: 'Pinya' },
  { id: 'root_crops', label: 'Root Crops', filLabel: 'Halamang-Ugat' },
  { id: 'vegetables', label: 'Vegetables', filLabel: 'Gulay' },
  { id: 'legumes', label: 'Legumes', filLabel: 'Butil / Munggo / Sitao' },
  { id: 'fruit_trees', label: 'Fruit Trees', filLabel: 'Punong Namumunga' },
  { id: 'corn', label: 'Corn', filLabel: 'Mais' },
  { id: 'rice', label: 'Rice', filLabel: 'Palay' },
  { id: 'other', label: 'Other Agricultural Crops', filLabel: 'Ibang Pananim' },
];

export const CROP_STATUS_META: Record<
  CropPlanStatus,
  { label: string; filLabel: string; tone: string }
> = {
  planned: { label: 'Planned', filLabel: 'Pinaplano', tone: 'text-[#4E5D53]' },
  land_preparation: { label: 'Land Preparation', filLabel: 'Paghahanda ng Lupa', tone: 'text-[#795548]' },
  planted: { label: 'Planted', filLabel: 'Naitanim', tone: 'text-[#14532D]' },
  growing: { label: 'Growing', filLabel: 'Lumalaki', tone: 'text-[#14532D]' },
  flowering: { label: 'Flowering', filLabel: 'Namumulaklak', tone: 'text-[#713F12]' },
  fruiting: { label: 'Fruiting', filLabel: 'Namumunga', tone: 'text-[#713F12]' },
  ready_for_harvest: { label: 'Ready for Harvest', filLabel: 'Handang Anihin', tone: 'text-[#15803D]' },
  harvested: { label: 'Harvested', filLabel: 'Naani Na', tone: 'text-[#14532D]' },
  completed: { label: 'Completed', filLabel: 'Tapos Na', tone: 'text-[#14532D]' },
  cancelled: { label: 'Cancelled', filLabel: 'Kinansela', tone: 'text-[#9B2C2C]' },
};

export const CROP_ROLE_OPTIONS: { id: CropRoleType; label: string }[] = [
  { id: 'primary', label: 'Primary Crop' },
  { id: 'secondary', label: 'Secondary Crop' },
  { id: 'seasonal', label: 'Seasonal Crop' },
  { id: 'short_term', label: 'Short-Term Crop' },
  { id: 'long_term', label: 'Long-Term Crop' },
];

export const PLANTING_METHODS = [
  'Direct Seeding',
  'Transplanting',
  'Stem Cuttings',
  'Suckers / Offshoots',
  'Seedlings (Polybag)',
  'Intercropping Rows',
  'Raised Beds',
  'Other',
] as const;

export const EXPENSE_CATEGORIES: { id: FarmExpenseCategory; label: string }[] = [
  { id: 'seeds', label: 'Seeds and Seedlings' },
  { id: 'fertilizer', label: 'Fertilizers' },
  { id: 'soil_preparation', label: 'Soil Preparation' },
  { id: 'labor', label: 'Labor' },
  { id: 'transport', label: 'Transportation' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'tools', label: 'Hand Tools' },
  { id: 'irrigation', label: 'Irrigation' },
  { id: 'pest_management', label: 'Pest Management' },
  { id: 'harvesting', label: 'Harvesting' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'other', label: 'Other Expenses' },
];

export const HARVEST_STATUS_OPTIONS: { id: HarvestRecordStatus; label: string }[] = [
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'harvesting', label: 'Harvesting' },
  { id: 'harvested', label: 'Harvested' },
  { id: 'partially_harvested', label: 'Partially Harvested' },
  { id: 'completed', label: 'Completed' },
];

export const CALENDAR_EVENT_TYPES: { id: CalendarEventType; label: string; color: string }[] = [
  { id: 'planting', label: 'Planting Schedule', color: '#14532D' },
  { id: 'fertilizer', label: 'Fertilizer Reminder', color: '#795548' },
  { id: 'maintenance', label: 'Farm Maintenance', color: '#15803D' },
  { id: 'harvest', label: 'Expected Harvest', color: '#B45309' },
  { id: 'custom', label: 'Custom Reminder', color: '#4E5D53' },
];

export const ACTIVITY_TYPES: { id: FarmActivityType; label: string }[] = [
  { id: 'land_preparation', label: 'Land preparation' },
  { id: 'planting', label: 'Planting' },
  { id: 'watering', label: 'Watering' },
  { id: 'fertilizer_application', label: 'Fertilizer application' },
  { id: 'pruning', label: 'Pruning' },
  { id: 'weed_management', label: 'Weed management' },
  { id: 'crop_monitoring', label: 'Crop monitoring' },
  { id: 'pest_observation', label: 'Pest observation' },
  { id: 'disease_observation', label: 'Disease observation' },
  { id: 'harvesting', label: 'Harvesting' },
  { id: 'farm_maintenance', label: 'Farm maintenance' },
  { id: 'other', label: 'Other activity' },
];

export interface IntercropCombo {
  id: string;
  title: string;
  filTitle: string;
  primaryCrop: string;
  companionCrop: string;
  category: 'intercropping' | 'diversification';
  canopyLevel: string;
  sunlight: string;
  water: string;
  spacing: string;
  nutrientCompetition: string;
  rootSystem: string;
  whySuitable: string;
  challenges: string;
  limitations: string;
  suggestedSharePrimaryPct: number;
  suggestedShareCompanionPct: number;
}

export const INTERCROP_COMBINATIONS: IntercropCombo[] = [
  {
    id: 'coconut-banana',
    title: 'Coconut + Banana (Saba / Lakatan)',
    filTitle: 'Niyog + Saging (Saba o Lakatan)',
    primaryCrop: 'Coconut',
    companionCrop: 'Banana',
    category: 'intercropping',
    canopyLevel: 'Upper canopy + mid-story',
    sunlight: 'Requires partial-to-open gaps between mature coconut crowns (8+ years old).',
    water: 'High moisture demand; consistent rainfall or dry-season mulching is important.',
    spacing: 'Keep at least 2.5–3 m away from coconut trunks; plant single or double rows in the middle of 8–10 m palm alleys.',
    nutrientCompetition: 'Both are heavy potassium (K) feeders. Balanced organic matter and site-specific nutrition are essential.',
    rootSystem: 'Coconut feeder roots spread laterally near the surface; banana roots are fibrous and shallow. Avoid deep plowing near either base.',
    whySuitable: 'Adds steadier mid-cycle harvest cash flow between 45–60 day coconut harvests and helps shade soil against heavy weed growth.',
    challenges: 'Prone to wind damage during typhoons; requires clean disease-free suckers and regular leaf pruning for airflow.',
    limitations: 'Not suitable under young coconut groves (under 6 years) or tightly spaced palms with heavy shade. Local soil moisture and terrain affect yield.',
    suggestedSharePrimaryPct: 60,
    suggestedShareCompanionPct: 40,
  },
  {
    id: 'coconut-pineapple',
    title: 'Coconut + Pineapple',
    filTitle: 'Niyog + Pinya',
    primaryCrop: 'Coconut',
    companionCrop: 'Pineapple',
    category: 'intercropping',
    canopyLevel: 'Upper canopy + low ground stratum',
    sunlight: 'Tolerates moderate filtered sunlight, though fruit sweetness improves with clearer canopy light.',
    water: 'Prefers well-drained, slightly acidic loam; avoid waterlogged lowlands or stagnant puddles.',
    spacing: 'Maintain a 1.5–2 m ring around coconut trunks for access; plant pineapples in raised double-row strips along alleys.',
    nutrientCompetition: 'Low direct competition when mulched properly; shallow fibrous roots occupy upper soil layer.',
    rootSystem: 'Very shallow root system minimizes physical disturbance to coconut feeder roots.',
    whySuitable: 'Efficiently uses low vertical space under mature palms and helps reduce erosion on gentle slopes when contoured properly.',
    challenges: 'Manual weeding around spiny leaves takes labor; fruiting cycles take 12–18 months depending on cultivar and care.',
    limitations: 'Poor performance in heavy clay or poorly drained soils. Always evaluate local slope, soil pH, coconut age, and shade density.',
    suggestedSharePrimaryPct: 65,
    suggestedShareCompanionPct: 35,
  },
  {
    id: 'coconut-legumes',
    title: 'Coconut + Legumes (Munggo / Sitao / Peanut)',
    filTitle: 'Niyog + Munggo, Sitao, o Mani',
    primaryCrop: 'Coconut',
    companionCrop: 'Legumes',
    category: 'intercropping',
    canopyLevel: 'Upper canopy + short-term ground layer',
    sunlight: 'Needs brighter filtered light; select wider palm spacing or younger-to-mature groves with open alleys.',
    water: 'Moderate water; avoid planting right before peak flooding or prolonged dry spells without irrigation.',
    spacing: 'Stay 1.5 m clear of palm bases. Sow in neat rows leaving foot paths for harvest and nut collection.',
    nutrientCompetition: 'Minimal competition; legume root nodules fix atmospheric nitrogen that benefits soil health over time.',
    rootSystem: 'Shallow tap/lateral roots improve topsoil aeration when crop residues are left as mulch.',
    whySuitable: 'Quick 60–90 day return helps cover farm maintenance costs while naturally supporting soil organic matter.',
    challenges: 'Pod borers, fungal leaf spots during wet months, and post-harvest drying needs for munggo/peanut.',
    limitations: 'Sensitive to dense canopy shade and heavy rains at flowering. Site suitability depends on season and drainage.',
    suggestedSharePrimaryPct: 65,
    suggestedShareCompanionPct: 35,
  },
  {
    id: 'coconut-vegetables',
    title: 'Coconut + Selected Vegetables & Spices',
    filTitle: 'Niyog + Gulay at Luya',
    primaryCrop: 'Coconut',
    companionCrop: 'Ginger / Eggplant / Leafy Greens',
    category: 'intercropping',
    canopyLevel: 'Upper canopy + raised bed understory',
    sunlight: 'Match shade tolerance: ginger and turmeric handle heavier shade; okra, eggplant, and sitao need brighter spots.',
    water: 'Requires reliable watering during dry season (Dec–May in Marinduque) and raised beds during heavy rains.',
    spacing: 'Keep 2 m clear ring around palms. Build raised beds running across slopes to limit runoff.',
    nutrientCompetition: 'Moderate nutrient demand; apply composted manure or leaf mulch to replenish organic matter.',
    rootSystem: 'Shallow, localized beds protect coconut roots when tilled lightly by hand.',
    whySuitable: 'Provides frequent weekly or bi-weekly harvests for household nutrition and local market days.',
    challenges: 'Needs consistent monitoring for pests, dry-season watering labor, and careful timing to match local buyer demand.',
    limitations: 'Not suitable without reliable water access or when fallen fronds frequently damage delicate seedlings.',
    suggestedSharePrimaryPct: 70,
    suggestedShareCompanionPct: 30,
  },
  {
    id: 'coconut-root-crops',
    title: 'Coconut + Root Crops (Kamote / Gabi / Ube)',
    filTitle: 'Niyog + Kamote, Gabi, o Ube',
    primaryCrop: 'Coconut',
    companionCrop: 'Kamote / Gabi / Ube',
    category: 'intercropping',
    canopyLevel: 'Upper canopy + ground cover',
    sunlight: 'Gabi tolerates deeper shade; kamote and ube perform better in moderately open coconut rows.',
    water: 'Gabi suits wetter pockets; kamote and ube prefer well-drained loose soil to avoid tuber rot.',
    spacing: 'Leave 1.5–2 m ring clear around palms; build mounds or ridges carefully without slicing thick palm roots.',
    nutrientCompetition: 'Potassium demand increases with tuber crops; rotate after harvest with munggo or sitao.',
    rootSystem: 'Tuber digging during harvest can disturb shallow coconut feeder roots if planted too close to the trunk.',
    whySuitable: 'Strong food security crop, good ground cover suppressing weeds, and resilient local demand in Marinduque.',
    challenges: 'Sweet potato weevil risk during dry spells; heavy labor during mounding and harvesting.',
    limitations: 'Avoid heavy soil disturbance near young palms or on steep slopes vulnerable to erosion.',
    suggestedSharePrimaryPct: 60,
    suggestedShareCompanionPct: 40,
  },
  {
    id: 'diversified-short-long',
    title: 'Layered Farm Diversification (Long + Seasonal + Short)',
    filTitle: 'Pinaghalong Pangmatagalan at Pana-panahong Pananim',
    primaryCrop: 'Coconut / Fruit Trees',
    companionCrop: 'Banana + Seasonal Corn/Veg',
    category: 'diversification',
    canopyLevel: 'Three-tier diversified layout',
    sunlight: 'Assign sun-loving crops to open perimeter plots and shade-tolerant species beneath tree canopies.',
    water: 'Group water-intensive crops closer to water sources or cisterns to save labor.',
    spacing: 'Separate long-term trees (8–10 m) from annual beds with clear access paths for hauling.',
    nutrientCompetition: 'Managed through plot rotation, composting crop residues, and staggered planting.',
    rootSystem: 'Mixed depths stabilize soil structure and lower single-crop risk from storms or pests.',
    whySuitable: 'Reduces dependence on a single commodity price by pairing long-term tree crops with seasonal and short-term earners.',
    challenges: 'Higher planning effort; requires keeping a simple crop calendar and expense log per block.',
    limitations: 'Always tailor plot layouts to parcel slope, wind exposure, soil test results, and family labor capacity.',
    suggestedSharePrimaryPct: 50,
    suggestedShareCompanionPct: 50,
  },
];

export interface CoconutQuizQuestion {
  question: string;
  questionFil: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  explanationFil: string;
}

export interface CoconutModule {
  id: string;
  number: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  readTime: string;
  image: string;
  titleEn: string;
  titleFil: string;
  summaryEn: string;
  summaryFil: string;
  stepsEn: string[];
  stepsFil: string[];
  safetyNoteEn: string;
  safetyNoteFil: string;
  quiz: CoconutQuizQuestion;
}

export const COCONUT_MODULES: CoconutModule[] = [
  {
    id: 'coco-01-management',
    number: '01',
    level: 'beginner',
    readTime: '5 min',
    image: COCONUT_HARVEST_IMAGE,
    titleEn: 'Coconut Farm Management',
    titleFil: 'Pamamahala ng Niyugan',
    summaryEn: 'Understand how block records, palm age tracking, sanitation, and regular harvest cycles support healthier, more dependable coconut farms.',
    summaryFil: 'Alamin kung paano nakakatulong ang pagtatala ng bawat bahagi ng niyugan, edad ng puno, kalinisan, at regular na pag-aani sa mas maayos na produksiyon.',
    stepsEn: [
      'Divide your land into simple named blocks (e.g., North Grove, Slope Block) and note approximate palm age and spacing.',
      'Keep simple records of harvest counts, fallen fronds, weeding dates, and costs per cycle.',
      'Maintain clean drainage paths to avoid standing water around trunks during heavy rain months.',
      'Consult local agricultural technicians or accredited extension specialists when evaluating soil fertility or replanting plans.',
    ],
    stepsFil: [
      'Hatiin ang sakahan sa malinaw na bahagi o block (hal. Hilagang Niyugan) at itala ang tinatayang edad at agwat ng mga puno.',
      'Magtala ng bilang ng naaning niyog, petsa ng paglilinis, at gastos sa bawat siklo.',
      'Panatilihing bukas ang mga kanal upang hindi matigilan ng tubig ang puno tuwing tag-ulan.',
      'Kumunsulta sa Municipal Agriculture Office o lisensyadong technician para sa pagsusuri ng lupa at planong pagpapalit ng lumang puno.',
    ],
    safetyNoteEn: 'AgriGo learning guides are educational references only and do not represent official government endorsements.',
    safetyNoteFil: 'Ang gabay na ito ay pang-edukasyon lamang at hindi opisyal na pag-endorso ng anumang ahensiya ng pamahalaan.',
    quiz: {
      question: 'Why is dividing a coconut farm into named blocks useful?',
      questionFil: 'Bakit nakakatulong ang paghahati ng niyugan sa mga pinangalanang block?',
      options: [
        'It makes tracking harvests, palm age, and expenses per area easier',
        'It guarantees doubled copra prices',
        'It removes the need for drainage',
      ],
      correctIndex: 0,
      explanation: 'Clear block records help farmers compare productivity, spot problems early, and budget accurately.',
      explanationFil: 'Mas madaling masubaybayan ang ani, gastos, at kondisyon ng bawat bahagi ng lupa kapag naka-block ito.',
    },
  },
  {
    id: 'coco-02-seedlings',
    number: '02',
    level: 'beginner',
    readTime: '6 min',
    image: COCONUT_NURSERY_IMAGE,
    titleEn: 'Coconut Seedling Selection',
    titleFil: 'Pagpili ng Magandang Punla ng Niyog',
    summaryEn: 'Learn visual traits to look for when choosing vigorous, clean coconut seedlings suited to your farm goals (fresh buko, copra, or oil).',
    summaryFil: 'Matutunan ang mga katangian ng malusog at malinis na punla ng niyog na angkop sa iyong layunin (buko, kopra, o langis).',
    stepsEn: [
      'Select seedlings from healthy, high-yielding mother palms known locally and free from visible disease.',
      'Choose seedlings with sturdy girth, short strong stems, balanced dark green leaves, and early leaf splitting.',
      'Inspect polybags and roots carefully to avoid damaged shoots or root-bound, overly old seedlings.',
      'Ask qualified local nurseries or your Municipal Agriculture Office about varieties suited to Marinduque climate and typhoons.',
    ],
    stepsFil: [
      'Pumili ng punla mula sa malulusog at regular na namumungang inahing puno na walang nakikitang sakit.',
      'Hanapin ang punlang mataba ang punong-tangkay, maikli at matibay, matingkad na berde ang dahon, at maagang bumubuka ang mga dahon.',
      'Suriin ang ugat at polybag upang maiwasan ang sira o sobrang tandang punla.',
      'Magtanong sa mapagkakatiwalaang nursery o Municipal Agriculture Office tungkol sa barayting angkop sa klima ng Marinduque.',
    ],
    safetyNoteEn: 'Avoid transporting uninspected planting materials from areas with known pest outbreaks.',
    safetyNoteFil: 'Iwasang maglipat ng hindi nasusuring punla mula sa mga lugar na may napaulat na peste o sakit.',
    quiz: {
      question: 'Which trait best signals a vigorous coconut seedling?',
      questionFil: 'Aling katangian ang nagpapakita ng masiglang punla ng niyog?',
      options: [
        'Long, thin, yellowish stem',
        'Sturdy base girth and balanced dark green leaves',
        'Damaged polybag with dry roots',
      ],
      correctIndex: 1,
      explanation: 'A thick base collar and healthy green leaves generally indicate strong early vigor.',
      explanationFil: 'Ang matabang puno ng tangkay at matingkad na berdeng dahon ay senyales ng malusog na punla.',
    },
  },
  {
    id: 'coco-03-land-prep',
    number: '03',
    level: 'beginner',
    readTime: '5 min',
    image: DIVERSIFIED_BEDS_IMAGE,
    titleEn: 'Land Preparation',
    titleFil: 'Paghahanda ng Lupa',
    summaryEn: 'Prepare planting sites carefully to encourage drainage, protect topsoil, and reduce erosion on sloped terrain.',
    summaryFil: 'Ihanda nang maayos ang pagtataniman upang mapanatili ang daluyan ng tubig, taba ng lupa, at maiwasan ang pagguho sa dalisdis.',
    stepsEn: [
      'Clear heavy weeds and brush around proposed planting lines without burning organic matter that can be composted or mulched.',
      'On sloped land, lay out planting lines along the contour to slow rainwater runoff.',
      'Check drainage conditions; dig shallow diversion channels in low-lying spots that hold water.',
      'Mark planting stakes accurately before digging holes to preserve consistent spacing.',
    ],
    stepsFil: [
      'Linisin ang damuhan sa linyang pagtataniman nang hindi sinusunog ang mga tuyong dahon na puwedeng gawing mulch o compost.',
      'Sa dalisdis na lupa, itapat ang mga linya sa tabas o contour ng lupa upang bumagal ang agos ng ulan.',
      'Lagyan ng mababaw na kanal ang mabababang bahagi na madalas bahain.',
      'Maglagay ng tulos o pananda bago maghukay upang pantay ang pagitan ng mga puno.',
    ],
    safetyNoteEn: 'Wear sturdy footwear, gloves, and eye protection during brush clearing.',
    safetyNoteFil: 'Magsuot ng matibay na sapatos, guwantes, at proteksyon sa mata kapag naglilinis ng taniman.',
    quiz: {
      question: 'What is the main benefit of contour layout on sloped farms?',
      questionFil: 'Ano ang pangunahing pakinabang ng contour layout sa dalisdis na lupa?',
      options: [
        'It speeds up rainwater runoff',
        'It helps slow runoff and limit soil erosion',
        'It eliminates sunlight needs',
      ],
      correctIndex: 1,
      explanation: 'Contour lines help slow water flow and protect valuable topsoil.',
      explanationFil: 'Pinababagal ng contour layout ang agos ng tubig-ulan kaya nababawasan ang pagguho ng matabang lupa.',
    },
  },
  {
    id: 'coco-04-planting',
    number: '04',
    level: 'beginner',
    readTime: '5 min',
    image: COCONUT_NURSERY_IMAGE,
    titleEn: 'Coconut Planting',
    titleFil: 'Pagtatanim ng Niyog',
    summaryEn: 'Time planting with the start of the rainy season and place seedlings at the right depth so roots establish firmly.',
    summaryFil: 'Itugma ang pagtatanim sa simula ng tag-ulan at ilagay ang punla sa tamang lalim upang matibay ang pagkapit ng ugat.',
    stepsEn: [
      'Ideally transplant at the onset of regular rains to reduce early watering stress.',
      'Dig planting holes wide enough for roots and loosen the surrounding wall soil; mix in decomposed organic compost where available.',
      'Remove polybags gently without breaking the root ball, keeping the nut collar roughly level with the ground.',
      'Firm the soil around the base, apply light organic mulch (away from touching the stem), and guard against grazing animals.',
    ],
    stepsFil: [
      'Mas mainam magtanim sa simula ng tag-ulan upang hindi agad matuyo ang punla.',
      'Maghukay nang may sapat na lapad at paluwagin ang gilid ng lupa; puwedeng ihalo ang nabubulok na compost.',
      'Maingat na tanggalin ang polybag nang hindi nasisira ang lupa sa ugat at ilagay nang pantay sa lupa ang bahagi ng bao.',
      'Diinan nang bahagya ang lupa sa paligid, lagyan ng mulch na hindi dumidikit sa tangkay, at bakuran laban sa mga hayop.',
    ],
    safetyNoteEn: 'Adjust hole depth and drainage for your specific soil type; sandy vs. heavy clay soils respond differently.',
    safetyNoteFil: 'Ibagay ang lalim ng hukay at kanal sa uri ng lupa tulad ng mabuhangin o malagkit na luwad.',
    quiz: {
      question: 'When is generally the safest window to transplant coconut seedlings?',
      questionFil: 'Kailan karaniwang pinakamainam ilipat-tanim ang punla ng niyog?',
      options: [
        'Peak drought without irrigation',
        'Onset of regular rainy season',
        'During an active typhoon',
      ],
      correctIndex: 1,
      explanation: 'Consistent early rainfall reduces transplant shock while roots establish.',
      explanationFil: 'Nababawasan ang pagkabigla ng punla kapag may regular na ulan sa unang mga linggo nito.',
    },
  },
  {
    id: 'coco-05-spacing',
    number: '05',
    level: 'intermediate',
    readTime: '5 min',
    image: DIVERSIFIED_BEDS_IMAGE,
    titleEn: 'Coconut Spacing',
    titleFil: 'Tamang Agwat ng mga Puno ng Niyog',
    summaryEn: 'Understand how triangular vs. square spacing impacts canopy light, palm density, and future intercropping options.',
    summaryFil: 'Unawain kung paano nakakaapekto ang agwat ng puno sa sikat ng araw, dami ng puno, at posibilidad ng intercropping.',
    stepsEn: [
      'Avoid overcrowding: tight planting limits airflow, sunlight penetration, and future intercrop productivity.',
      'Square spacing (commonly 8–10 m for tall types depending on cultivar and site) leaves straight alleys suited to intercropping.',
      'Triangular spacing fits slightly more palms per hectare for monocrop groves, with tighter shaded alleys.',
      'Verify ideal spacing for your chosen tall, dwarf, or hybrid cultivar with local extension specialists.',
    ],
    stepsFil: [
      'Iwasan ang sobrang siksikang tanim dahil nababawasan nito ang hangin, araw, at pagkakataong mag-intercrop.',
      'Ang parisukat o square spacing (karaniwang 8–10 m para sa matataas na uri) ay nag-iiwan ng tuwid na pagitan para sa ibang pananim.',
      'Ang triangular spacing ay nakakapaglagay ng bahagyang mas maraming puno kada ektarya ngunit mas lilim ang gitna.',
      'I-kumpirma ang tamang agwat para sa napiling uri ng niyog sa lokal na eksperto sa agrikultura.',
    ],
    safetyNoteEn: 'Exact planting distances depend on whether you plant dwarf, tall, or hybrid varieties and local wind conditions.',
    safetyNoteFil: 'Nakasalalay ang eksaktong agwat sa uri ng niyog (pandak, matangkad, o hybrid) at sa lakas ng hangin sa lugar.',
    quiz: {
      question: 'Which spacing layout usually offers straighter alleys for intercropping?',
      questionFil: 'Aling layout ng agwat ang karaniwang nag-iiwan ng tuwid na pagitan para sa intercropping?',
      options: [
        'Very tight random planting',
        'Square spacing (e.g., 8–10 m for tall palms)',
        'Single crowded cluster',
      ],
      correctIndex: 1,
      explanation: 'Straight square alleys improve sunlight access and walking paths for intercrops.',
      explanationFil: 'Mas madali ang sikat ng araw at pag-aalaga ng dagdag na pananim sa tuwid na square spacing.',
    },
  },
  {
    id: 'coco-06-nutrition',
    number: '06',
    level: 'intermediate',
    readTime: '6 min',
    image: COCONUT_NURSERY_IMAGE,
    titleEn: 'Coconut Nutrition',
    titleFil: 'Sustansya at Pagpapataba ng Niyog',
    summaryEn: 'Learn why organic matter, moisture retention, and soil-test-guided nutrition keep coconut palms productive over decades.',
    summaryFil: 'Alamin kung bakit mahalaga ang compost, mulch, at gabay ng soil test para sa pangmatagalang pamumunga ng niyog.',
    stepsEn: [
      'Prioritize soil testing before purchasing commercial fertilizers to avoid overspending or nutrient imbalance.',
      'Recycle fallen fronds, dried husks, and composted farm wastes as organic mulch placed in a ring away from the trunk bark.',
      'Note that potassium, nitrogen, and micronutrients matter differently by palm age and coastal vs. inland soils.',
      'Split applications around moist soil conditions rather than dry drought periods or heavy washout rains.',
    ],
    stepsFil: [
      'Umiwas sa hulaan: magpa-soil test muna bago bumili ng komersyal na pataba upang hindi masayang ang gastos.',
      'I-recycle ang mga tuyong palapa, bunot, at compost bilang mulch sa paligid ng puno (hindi nakadikit sa katawan).',
      'Nag-iiba ang pangangailangan sa sustansya ayon sa edad ng puno at kung malapit sa dagat o kabundukan.',
      'Ilapat ang pataba kapag mamasa-masa ang lupa, hindi kapag sobrang tagtuyot o malakas ang pagbuhos ng ulan.',
    ],
    safetyNoteEn: 'Never invent chemical fertilizer or salt dosages; follow soil-test recommendations and product labels carefully.',
    safetyNoteFil: 'Huwag manghula ng dosis ng kemikal na pataba o asin; sundin ang resulta ng soil test at label ng produkto.',
    quiz: {
      question: 'What is the most reliable step before deciding on commercial fertilizer purchases?',
      questionFil: 'Ano ang pinaka-maaasahang hakbang bago bumili ng komersyal na pataba?',
      options: [
        'Copy whatever neighbor buys without checking soil',
        'Get a soil test or technician assessment first',
        'Double the label amount to grow faster',
      ],
      correctIndex: 1,
      explanation: 'Soil testing prevents unnecessary cost and targets genuine nutrient needs.',
      explanationFil: 'Sa tulong ng soil test, nakakaiwas sa sobrang gastos at naibibigay ang tunay na kulang na sustansya.',
    },
  },
  {
    id: 'coco-07-maintenance',
    number: '07',
    level: 'beginner',
    readTime: '4 min',
    image: COCONUT_HARVEST_IMAGE,
    titleEn: 'Coconut Farm Maintenance',
    titleFil: 'Pagpapanatili at Kalinisan ng Niyugan',
    summaryEn: 'Simple ring-weeding, frond management, and regular inspections keep farms safe and productive.',
    summaryFil: 'Ang regular na ring-weeding, paglilinis ng palapa, at pag-inspeksiyon ay nagpapanatiling ligtas at masigla ng niyugan.',
    stepsEn: [
      'Keep a clear ring around each palm trunk to reduce weed competition and spot fallen pests early.',
      'Stack fallen fronds neatly between alleys for slow decomposition and erosion control instead of burning.',
      'Inspect trunks and crowns after strong winds or typhoons for broken limbs, water pooling, or storm injury.',
      'Schedule regular pruning only of fully dried fronds to preserve green leaf area needed for nut filling.',
    ],
    stepsFil: [
      'Panatilihing malinis ang bilog sa paligid ng puno upang hindi maagawan ng sustansya at madaling makita ang peste.',
      'Salansanin ang tuyong palapa sa gitna ng hanay upang unti-unting mabulok at makatulong laban sa pagguho ng lupa.',
      'Suriin ang puno pagkatapos ng malakas na hangin o bagyo kung may bali o pinsalang dapat linisin.',
      'Alisin lamang ang tuyong palapa; iwasang putulin ang berdeng dahon na gumagawa ng pagkain ng puno.',
    ],
    safetyNoteEn: 'Stand clear of falling nuts and dead fronds during windy conditions and when clearing tall crowns.',
    safetyNoteFil: 'Mag-ingat sa nahuhulog na niyog at tuyong palapa lalo na kapag mahangin o naglilinis ng matataas na puno.',
    quiz: {
      question: 'Why should farmers avoid burning fallen dry coconut fronds?',
      questionFil: 'Bakit dapat iwasan ang pagsusunog ng tuyong palapa ng niyog?',
      options: [
        'Composting or mulching returns organic matter and holds soil moisture',
        'Fronds cannot burn when dry',
        'Burning increases soil moisture',
      ],
      correctIndex: 0,
      explanation: 'Mulching fronds enriches topsoil and protects roots against drying out.',
      explanationFil: 'Ang pagpapabulok o paggamit nito bilang mulch ay nagpapanatili ng halumigmig at taba ng lupa.',
    },
  },
  {
    id: 'coco-08-intercropping',
    number: '08',
    level: 'intermediate',
    readTime: '6 min',
    image: DIVERSIFIED_BEDS_IMAGE,
    titleEn: 'Coconut Intercropping',
    titleFil: 'Intercropping sa Ilalim ng Niyog',
    summaryEn: 'Pair mature coconut palms with suitable understory crops to diversify income and improve land productivity.',
    summaryFil: 'Pagsamahin ang matandang niyugan at angkop na pananim sa ilalim upang madagdagan ang mapagkukunan ng kita at ani.',
    stepsEn: [
      'Confirm shade level first: mature palms (8+ years) with wide alleys allow better light for companions.',
      'Start on a small test strip before converting an entire hectare to verify water, labor, and local buyer demand.',
      'Match crop traits: legumes enrich soil nitrogen; ginger tolerates shade; banana adds mid-story income.',
      'Track each crop’s expenses and harvest revenue separately inside AgriGo Farm Management.',
    ],
    stepsFil: [
      'Tiyakin muna ang tindi ng lilim: mas maganda ang intercropping sa matandang niyugan na may malawak na pagitan.',
      'Magsimula sa maliit na subok na bahagi bago palawakin upang masuri ang tubig, trabaho, at benta sa merkado.',
      'Piliin ang tamang katuwang: munggo/sitao para sa lupa; luya sa lilim; saging para sa karagdagang kita.',
      'Itala nang hiwalay ang gastos at kita ng bawat pananim sa AgriGo Farm Management.',
    ],
    safetyNoteEn: 'Intercropping results depend heavily on soil type, canopy density, rainfall, and market access.',
    safetyNoteFil: 'Nakadepende ang resulta ng intercropping sa uri ng lupa, kapal ng dahon ng niyog, ulan, at demand sa merkado.',
    quiz: {
      question: 'What is the safest way to test a new intercrop inside a coconut grove?',
      questionFil: 'Ano ang pinakaligtas na paraan para subukan ang bagong intercrop sa niyugan?',
      options: [
        'Plant the entire farm immediately on borrowed money',
        'Start with a small test strip and track expenses and harvests',
        'Plant directly against coconut trunks',
      ],
      correctIndex: 1,
      explanation: 'Small pilot strips limit financial risk while revealing how well a companion performs on your exact site.',
      explanationFil: 'Sa maliit na subok na bahagi, nalilimitahan ang panganib habang nakikita ang tunay na takbo ng tanim.',
    },
  },
  {
    id: 'coco-09-pests',
    number: '09',
    level: 'intermediate',
    readTime: '6 min',
    image: COCONUT_NURSERY_IMAGE,
    titleEn: 'Coconut Pest and Disease Awareness',
    titleFil: 'Pagkilala sa Peste at Sakit ng Niyog',
    summaryEn: 'Practice early visual monitoring, field sanitation, and Integrated Pest Management (IPM) before taking treatment steps.',
    summaryFil: 'Ugaliin ang maagang pag-obserba, kalinisan ng taniman, at ligtas na pamamaraan bago gumawa ng hakbang sa peste o sakit.',
    stepsEn: [
      'Watch routinely for notched fronds, bore holes, wilting leaves, sticky residue, or unusual discoloration (record photos in Farm Activity Logbook).',
      'Remove rotting logs and stagnant debris piles that harbor breeding insects such as rhinoceros beetle larvae.',
      'Never apply improvised chemical mixtures or copy unverified dosages from social media.',
      'For suspected serious pest or disease outbreaks, contact your Municipal Agriculture Office or qualified agricultural technician immediately.',
    ],
    stepsFil: [
      'Regular na bantayan kung may kagat sa dahon, butas sa puno, pagkalanta, o kakaibang kulay (kunan ng litrato at itala sa Activity Logbook).',
      'Alisin ang mga nabubulok na troso o tambak na dumi na pinamumugaran ng mga insekto.',
      'Huwag gumamit ng imbento o hindi rehistradong timplang kemikal at huwag manghula ng dosis.',
      'Kung may hinala ng malubhang peste o sakit, agad kumunsulta sa Municipal Agriculture Office o lisensyadong technician.',
    ],
    safetyNoteEn: 'SAFETY CRITICAL: AgriGo never prescribes chemical pesticide mixtures or dosages. Always follow registered product labels, wear proper PPE, and consult licensed agricultural professionals.',
    safetyNoteFil: 'MAHALAGANG PAALALA: Hindi nagbibigay ang AgriGo ng timpla o dosis ng pestisidyo. Laging sundin ang label ng rehistradong produkto, gumamit ng tamang PPE, at kumunsulta sa eksperto.',
    quiz: {
      question: 'What should a farmer do first after noticing unusual leaf yellowing or boring holes?',
      questionFil: 'Ano ang unang dapat gawin kapag may napansing kakaibang paninilaw o butas sa niyog?',
      options: [
        'Mix random household chemicals and spray immediately',
        'Document observations with photos, check sanitation, and consult a qualified technician',
        'Ignore the trees until harvest',
      ],
      correctIndex: 1,
      explanation: 'Accurate observation and professional guidance ensure safe, effective management.',
      explanationFil: 'Ang maayos na dokumentasyon at gabay ng technician ay susi sa ligtas at tamang aksyon.',
    },
  },
  {
    id: 'coco-10-harvest',
    number: '10',
    level: 'beginner',
    readTime: '5 min',
    image: COCONUT_HARVEST_IMAGE,
    titleEn: 'Coconut Harvest Management',
    titleFil: 'Wastong Pag-aani ng Niyog',
    summaryEn: 'Match harvest maturity to your buyer market (fresh buko vs. mature nuts/copra) and track actual counts cleanly.',
    summaryFil: 'Itugma ang gulang ng aanihing niyog sa merkado (buko laban sa magulang na niyog/kopra) at itala nang tama ang dami.',
    stepsEn: [
      'Confirm target maturity with buyers before picking: younger nuts for drinking water (buko) vs. fully mature brown nuts for copra, oil, or desiccated goods.',
      'Keep standard harvest intervals (commonly 45–60 days for mature nuts depending on palm conditions).',
      'Separate cracked, sprouted, or low-grade nuts during sorting to maintain buyer trust.',
      'Record estimated vs. actual harvested quantity in the AgriGo Harvest Management tab.',
    ],
    stepsFil: [
      'Tiyakin ang nais na gulang ng mamimili bago pumitas: murang buko o magulang na niyog para sa kopra at langis.',
      'Sundin ang regular na pagitan ng ani (karaniwang 45–60 araw para sa magulang na niyog depende sa puno).',
      'Ibukod ang basag, tumutubo, o mababang kalidad na niyog upang mapanatili ang tiwala ng mamimili.',
      'Itala ang tinantiya at aktwal na bilang ng ani sa AgriGo Harvest Management.',
    ],
    safetyNoteEn: 'Use trained harvesters and proper safety gear; avoid harvesting during lightning, heavy rain, or slippery climbs.',
    safetyNoteFil: 'Gumamit ng sanay na mang-aani at kagamitang pangkaligtasan; huwag umakyat tuwing maulan, madulas, o may kidlat.',
    quiz: {
      question: 'Why sort cracked or sprouted nuts away from top-grade lots?',
      questionFil: 'Bakit ibinubukod ang mga basag o tumutubong niyog?',
      options: [
        'Sorting maintains consistent lot quality and buyer trust',
        'Sprouted nuts increase copra moisture',
        'Buyers prefer mixed ungraded loads',
      ],
      correctIndex: 0,
      explanation: 'Clear grading helps protect farm reputation and pricing fairness.',
      explanationFil: 'Pinoprotektahan ng tamang pagbubukod ang kalidad ng ani at tiwala ng mamimili.',
    },
  },
  {
    id: 'coco-11-products',
    number: '11',
    level: 'advanced',
    readTime: '6 min',
    image: COCONUT_HARVEST_IMAGE,
    titleEn: 'Coconut Product Opportunities',
    titleFil: 'Mga Produkto at Dagdag-Kita sa Niyog',
    summaryEn: 'Compare whole-nut selling against value-added options such as coco vinegar, charcoal, husks, and small-batch food goods.',
    summaryFil: 'Ikumpara ang pagbebenta ng buong niyog sa ibang produkto tulad ng sukang niyog, uling mula sa bao, bunot, at iba pa.',
    stepsEn: [
      'Evaluate real demand in your municipality before investing in drying or processing equipment.',
      'Compare net return after extra labor, fuel, sanitation, packaging, and hauling—not just the higher selling price.',
      'Explore zero-waste byproducts: coconut shell charcoal, coir/husks for mulch, and quality-graded buko.',
      'Confirm food-safety, hygiene, and local permitting requirements before scaling processed food products.',
    ],
    stepsFil: [
      'Suriin muna ang tunay na demand sa iyong bayan bago bumili ng makina o gamit sa pagproseso.',
      'Ikumpara ang netong kita matapos ibawas ang dagdag na trabaho, gatong, packaging, at transportasyon.',
      'Pakinabangan ang mga tira: bao para sa uling, bunot para sa mulch, at maayos na buko.',
      'Tiyakin ang mga patakaran sa kalinisan at permit bago palawakin ang bentahan ng naprosesong pagkain.',
    ],
    safetyNoteEn: 'Food processing businesses require proper sanitation and applicable local food safety permits.',
    safetyNoteFil: 'Ang negosyo ng naprosesong pagkain ay nangangailangan ng wastong kalinisan at kaukulang lokal na permit.',
    quiz: {
      question: 'Before shifting from fresh nuts to processed products, what must you calculate?',
      questionFil: 'Bago lumipat mula sa buong niyog tungo sa processed product, ano ang dapat kuwentahin?',
      options: [
        'Only the retail selling price',
        'Extra labor, packaging, equipment, permits, and net margin',
        'Nothing—processed always makes more money',
      ],
      correctIndex: 1,
      explanation: 'Value-adding improves income only when net returns exceed all processing costs.',
      explanationFil: 'Kikita lamang sa pagproseso kung mas mataas ang netong kita kaysa sa lahat ng dagdag na gastos.',
    },
  },
  {
    id: 'coco-12-business',
    number: '12',
    level: 'advanced',
    readTime: '6 min',
    image: DIVERSIFIED_BEDS_IMAGE,
    titleEn: 'Coconut Farm Business Planning',
    titleFil: 'Pagpaplano ng Negosyong Niyugan',
    summaryEn: 'Bring records, break-even pricing, cash flow calendars, and buyer diversification together into a sustainable farm plan.',
    summaryFil: 'Pagsamahin ang pagtatala, break-even price, kalendaryo ng kita, at iba’t ibang mamimili sa iisang planong pansakahan.',
    stepsEn: [
      'Separate farm expenses from household spending so true profitability stays visible.',
      'Compute your break-even farm-gate price each cycle using the AgriGo Income & Profit Calculator.',
      'Pair long-term coconut harvests with shorter-cycle intercrops so cash arrives across more months.',
      'Review completed AgriGo orders and offline sales each quarter to focus on reliable crops and buyers.',
    ],
    stepsFil: [
      'Ihiwalay ang gastos ng sakahan sa gastos ng bahay upang malinaw ang totoong kita.',
      'Kuwentahin ang break-even price bawat siklo gamit ang AgriGo Income & Profit Calculator.',
      'Pagsabayin ang niyog at maiikling pananim upang mas regular ang pasok ng pera buwan-buwan.',
      'Suriin ang mga nakumpletong benta bawat quarter upang mapagbuti ang mga pananim at ugnayan sa mamimili.',
    ],
    safetyNoteEn: 'Historical figures and calculators are decision-support tools—never guaranteed future earnings.',
    safetyNoteFil: 'Ang mga nakaraang tala at calculator ay gabay lamang sa pagdedesisyon—hindi garantiya ng tiyak na kita.',
    quiz: {
      question: 'Why separate farm expenses from household spending?',
      questionFil: 'Bakit mahalagang ihiwalay ang gastos sa sakahan sa gastos sa bahay?',
      options: [
        'So you can see the farm’s true break-even cost and net income',
        'To stop paying for seeds',
        'To hide prices from buyers',
      ],
      correctIndex: 0,
      explanation: 'Clear separation prevents overestimating profit and improves future budgeting.',
      explanationFil: 'Nagiging malinaw ang totoong puhunan at kita kapag hiwalay ang tala ng sakahan at ng bahay.',
    },
  },
];

export interface KnowledgeLesson {
  id: string;
  category:
    | 'Coconut Farming'
    | 'Crop Diversification'
    | 'Multi-Cropping'
    | 'Soil Management'
    | 'Sustainable Agriculture'
    | 'Organic Agriculture'
    | 'Farm Entrepreneurship'
    | 'Harvest Management'
    | 'Agricultural Marketing'
    | 'Farm Financial Literacy';
  level: 'beginner' | 'intermediate' | 'advanced';
  readTime: string;
  titleEn: string;
  titleFil: string;
  summaryEn: string;
  summaryFil: string;
  pointsEn: string[];
  pointsFil: string[];
  quiz?: CoconutQuizQuestion;
}

export const KNOWLEDGE_CENTER_CATEGORIES = [
  'All',
  'Coconut Farming',
  'Crop Diversification',
  'Multi-Cropping',
  'Soil Management',
  'Sustainable Agriculture',
  'Organic Agriculture',
  'Farm Entrepreneurship',
  'Harvest Management',
  'Agricultural Marketing',
  'Farm Financial Literacy',
] as const;

export const KNOWLEDGE_LESSONS: KnowledgeLesson[] = [
  {
    id: 'kb-soil-organic',
    category: 'Soil Management',
    level: 'beginner',
    readTime: '4 min',
    titleEn: 'Building soil organic matter with local farm waste',
    titleFil: 'Pagpapayaman ng lupa gamit ang likas na yaman ng sakahan',
    summaryEn: 'Turn dried leaves, coconut husks, and crop residues into moisture-holding mulch and compost.',
    summaryFil: 'Gawing mulch at compost ang tuyong dahon, bunot ng niyog, at tirang halaman upang manatiling malambot at mamasa-masa ang lupa.',
    pointsEn: [
      'Avoid burning crop residues; surface mulching reduces weed pressure and heat stress.',
      'Compost manure thoroughly before applying near vegetable beds.',
      'Rotate legumes (munggo, sitao) between heavy-feeding crops to protect soil structure.',
    ],
    pointsFil: [
      'Iwasang sunugin ang tirang halaman; mas nakakatulong ito bilang pantakip sa lupa.',
      'Pabulukin muna nang husto ang dumi ng hayop bago ilagay sa taniman ng gulay.',
      'Magpalit-palit ng pananim at isama ang munggo o sitao upang mapangalagaan ang taba ng lupa.',
    ],
  },
  {
    id: 'kb-diversification-risk',
    category: 'Crop Diversification',
    level: 'beginner',
    readTime: '4 min',
    titleEn: 'Balancing short-term and long-term crops',
    titleFil: 'Pagbabalanse ng mabilis at pangmatagalang pananim',
    summaryEn: 'Reduce dependence on a single harvest price by pairing fast leafy/legume crops with perennial trees.',
    summaryFil: 'Bawasan ang panganib sa pabago-bagong presyo sa pamamagitan ng pagsasama ng mabilis anihin at pangmatagalang puno.',
    pointsEn: [
      'Track cash flow timing: short crops (45–90 days) fund upkeep of long-term crops.',
      'Limit new trials to 10–20% of available land while verifying local buyer demand.',
      'Review rainfall patterns before assigning water-sensitive vegetables.',
    ],
    pointsFil: [
      'Ang mabilis anihing pananim (45–90 araw) ay makakatulong sa gastos ng pangmatagalang puno.',
      'Subukan muna ang bagong tanim sa maliit na bahagi ng lupa.',
      'Itugma sa panahon ng ulan at patubig ang pagpili ng gulay.',
    ],
  },
  {
    id: 'kb-organic-ipm',
    category: 'Organic Agriculture',
    level: 'intermediate',
    readTime: '5 min',
    titleEn: 'Sanitation-first organic pest prevention',
    titleFil: 'Kalinisan bago ang lunas: organikong pag-iwas sa peste',
    summaryEn: 'Healthy soil, airflow, and early scouting form the foundation of low-input farming.',
    summaryFil: 'Ang malusog na lupa, maayos na daloy ng hangin, at maagang pag-obserba ang pundasyon ng likas na pagsasaka.',
    pointsEn: [
      'Remove infected leaf matter carefully instead of tossing it into compost piles.',
      'Encourage beneficial insects by keeping small flowering border strips.',
      'Always seek licensed technician guidance for severe infestations—never mix unsafe sprays.',
    ],
    pointsFil: [
      'Ihiwalay ang may sakit na dahon at huwag isama sa compost.',
      'Panatilihin ang maayos na agwat upang makadaloy ang hangin.',
      'Kumunsulta sa technician kapag malala na ang peste; huwag gumawa ng mapanganib na timpla.',
    ],
  },
  {
    id: 'kb-multicrop-shade',
    category: 'Multi-Cropping',
    level: 'intermediate',
    readTime: '5 min',
    titleEn: 'Matching companion crops to canopy shade',
    titleFil: 'Pagpili ng pananim ayon sa tindi ng lilim',
    summaryEn: 'Not every vegetable tolerates canopy shade—learn how to read light windows in tree groves.',
    summaryFil: 'Hindi lahat ng gulay ay nabubuhay sa lilim—alamin kung paano pumili ng tanim ayon sa sikat ng araw.',
    pointsEn: [
      'Observe your grove at 9 AM, 12 PM, and 3 PM to map sunny vs. shaded alleys.',
      'Place shade-tolerant ginger, turmeric, and gabi inside tighter strips.',
      'Reserve sun-loving okra, sili, corn, and tomatoes for open edges.',
    ],
    pointsFil: [
      'Obserbahan ang niyugan sa umaga, tanghali, at hapon upang makita ang maaraw at malilim na bahagi.',
      'Ilagay ang luya, luyang dilaw, at gabi sa mas malilim na hanay.',
      'Ilagay ang okra, sili, mais, at kamatis sa mas maaraw na gilid.',
    ],
  },
  {
    id: 'kb-sustainable-water',
    category: 'Sustainable Agriculture',
    level: 'beginner',
    readTime: '4 min',
    titleEn: 'Dry-season water conservation for small farms',
    titleFil: 'Pagtitipid at pangangalaga ng tubig sa tag-init',
    summaryEn: 'Simple rainwater capture, early-morning watering, and mulching protect crops during dry months.',
    summaryFil: 'Ang pag-ipon ng tubig-ulan, pagdidilig nang maaga, at mulching ay nagpapanatili ng buhay ng pananim sa tag-init.',
    pointsEn: [
      'Water at soil level early in the morning or late afternoon to reduce evaporation.',
      'Collect roof runoff in covered drums for seedling nurseries and vegetable beds.',
      'Maintain 3–5 cm organic mulch away from stems to keep roots cooler.',
    ],
    pointsFil: [
      'Magdilig nang maaga sa umaga o hapon upang hindi agad matuyo ang tubig.',
      'Mag-ipon ng tubig-ulan sa may takip na drum para sa mga punla at gulay.',
      'Panatilihin ang mulch sa paligid ng tanim upang mapanatiling malamig ang ugat.',
    ],
  },
  {
    id: 'kb-harvest-handling',
    category: 'Harvest Management',
    level: 'beginner',
    readTime: '4 min',
    titleEn: 'Reducing post-harvest bruising and spoilage',
    titleFil: 'Pagbawas sa pagkabulok at pagkasira pagkatapos ng ani',
    summaryEn: 'Proper picking hours, shade staging, and clean crates preserve market value from farm to buyer.',
    summaryFil: 'Ang tamang oras ng pag-ani, lilim, at malinis na lalagyan ay nagpapanatili ng kalidad ng ani.',
    pointsEn: [
      'Harvest leafy greens and soft fruits during cool morning hours whenever possible.',
      'Keep freshly harvested produce out of direct midday sun and off bare muddy ground.',
      'Grade clearly by size and maturity before packing to avoid bruising.',
    ],
    pointsFil: [
      'Anihin ang mga gulay at malalambot na prutas tuwing malamig pa ang umaga.',
      'Ilagay agad sa lilim at sa malinis na lalagyan ang bagong aning produkto.',
      'Ibukod ayon sa laki at hinog bago isilid upang hindi mapisa.',
    ],
  },
  {
    id: 'kb-marketing-direct',
    category: 'Agricultural Marketing',
    level: 'intermediate',
    readTime: '5 min',
    titleEn: 'Selling directly with honest harvest statuses',
    titleFil: 'Direktang pagbebenta na may tapat na impormasyon ng ani',
    summaryEn: 'Clear photos, realistic stock counts, and pre-harvest communication build repeat buyers.',
    summaryFil: 'Ang malinaw na larawan, totoong dami ng stock, at maagang abiso sa ani ay nagdadala ng suki.',
    pointsEn: [
      'Distinguish clearly between Available Now (confirmed) and Pre-Harvest (estimated) listings.',
      'Share real farm photos taken in natural daylight rather than edited stock images.',
      'Confirm pickup points, packaging, and weighing terms clearly before dispatch.',
    ],
    pointsFil: [
      'Malinaw na paghiwalayin ang Available Now (sigurado) at Pre-Harvest (tantiyang dami).',
      'Gumamit ng totoong larawan ng iyong ani sa natural na liwanag.',
      'Kumpirmahin nang malinaw ang pickup point, lalagyan, at timbangan bago magpadala.',
    ],
  },
  {
    id: 'kb-entrepreneurship-records',
    category: 'Farm Entrepreneurship',
    level: 'intermediate',
    readTime: '5 min',
    titleEn: 'Treating a smallholder farm as a real enterprise',
    titleFil: 'Pagtrato sa maliit na sakahan bilang tunay na negosyo',
    summaryEn: 'Small written habits—cost logs, crop plans, and customer notes—transform farm decision-making.',
    summaryFil: 'Ang simpleng pagtatala ng gastos, plano ng pananim, at suki ay malaking tulong sa tamang desisyon.',
    pointsEn: [
      'Include your family labor as an honest cost item when estimating crop margins.',
      'Save receipts for seeds, sacks, transport, and tools in AgriGo Farm Expenses.',
      'Review which crops gave the steadier return per square meter—not just total cash.',
    ],
    pointsFil: [
      'Isama ang halaga ng trabaho ng pamilya kapag kinukuwenta ang totoong gastos.',
      'Itago o kuhanan ng litrato ang resibo ng binhi, sako, at transportasyon.',
      'Suriin kung aling pananim ang mas sulit kada metro kuwadrado.',
    ],
  },
  {
    id: 'kb-financial-breakeven',
    category: 'Farm Financial Literacy',
    level: 'beginner',
    readTime: '4 min',
    titleEn: 'Understanding break-even price in simple terms',
    titleFil: 'Simpleng pag-unawa sa break-even price',
    summaryEn: 'Know the lowest selling price needed to recover every peso spent on a crop cycle.',
    summaryFil: 'Alamin ang pinakamababang presyo ng benta na kailangan upang mabawi ang lahat ng gastos.',
    pointsEn: [
      'Break-even price per kg = Total cycle expenses divided by actual marketable kilograms.',
      'Include hauling, sacks, and platform fees so net income is never overestimated.',
      'Use conservative yield estimates—weather and spoilage can reduce final output.',
    ],
    pointsFil: [
      'Break-even price kada kg = Kabuuang gastos na hinati sa aktwal na maibebentang kilo.',
      'Isama ang bayad sa hauling, sako, at fee upang hindi magkamali sa kuwenta.',
      'Gumamit ng maingat na tantiya ng ani dahil maaaring magbago ito sa panahon.',
    ],
  },
  {
    id: 'kb-coconut-ref',
    category: 'Coconut Farming',
    level: 'beginner',
    readTime: '5 min',
    titleEn: 'Quick overview of the 12-module Coconut Guide',
    titleFil: 'Maikling gabay sa 12 aralin ng Niyugan',
    summaryEn: 'Explore seedling selection, spacing, nutrition, intercropping, safe pest awareness, and farm business planning in Filipino and English.',
    summaryFil: 'Buksan ang 12 aralin tungkol sa punla, agwat, pataba, intercropping, ligtas na pamamahala ng peste, at negosyo ng niyog.',
    pointsEn: [
      'Includes step-by-step checklists and knowledge checks saved to your account.',
      'Supports Filipino (Tagalog) and English switching anytime.',
      'Provides printable lesson summaries for offline reading at the farm.',
    ],
    pointsFil: [
      'May mga step-by-step na gabay at maikling pagsusulit na naka-save sa iyong account.',
      'Puwedeng ilipat sa Filipino o English anumang oras.',
      'May printable na buod upang mabasa kahit walang internet sa sakahan.',
    ],
  },
];
