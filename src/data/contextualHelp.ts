export type HelpComplexityLevel = 1 | 2 | 3;

export interface ContextualHelpEntry {
  id: string;
  englishLabel: string;
  level: HelpComplexityLevel;
  displayMode: 'tooltip' | 'popover';
  whatItIs: string;
  whatItDoes?: string;
  whyItMatters?: string;
  example?: string;
  relatedIds?: string[];
}

export const CONTEXTUAL_HELP_REGISTRY: Record<string, ContextualHelpEntry> = {
  // =========================================================================
  // LEVEL 1 – ESSENTIAL GUIDANCE
  // =========================================================================
  design_system: {
    id: 'design_system',
    englishLabel: 'Design System',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Design System waa xeerarka guud ee naqshadda (midabbada, geesaha, hooska, iyo farta) ee isku xira dhammaan bogagga app-ka.',
    whatItDoes: 'Marka aad doorato nidaam sida Material 3 ama Apple HIG, dhammaan qaybaha bogga waxay si toos ah u qaataan muuqaal isku mid ah.',
    whyItMatters: 'Waxay ka hortagtaa in bogaggu kala duwanaadaan, waxayna app-ka siisaa tayo caalami ah oo la aqoonsan karo.',
    example: 'Haddii aad doorato IBM Carbon, badhammada iyo kaararka waxay qaataan geeso fiiqan (2px) iyo xog isku dhow.',
    relatedIds: ['design_tokens', 'visual_styles'],
  },
  design_tokens: {
    id: 'design_tokens',
    englishLabel: 'Design Tokens',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Design Tokens waa qiimayaasha rasmiga ah ee kaydiya midabbada, cabbirrada farta, wareegga geesaha (Radius), iyo masaafada.',
    whatItDoes: 'Beddel hal token sida Primary Color ama Global Radius, waxaana isbeddelku ku dhacayaa app-ka oo dhan hal mar.',
    whyItMatters: 'Waxay fududaysaa in naqshadda la ballaariyo laguna beddelo koodh sax ah (CSS Variables) xilliga Development Handoff.',
    example: 'Beddel Global Radius ilaa 12px si dhammaan kaararka iyo badhammadu u yeeshaan geeso jilicsan.',
    relatedIds: ['design_system', 'border_radius', 'shadow_elevation'],
  },
  visual_styles: {
    id: 'visual_styles',
    englishLabel: 'Visual Style Modifiers',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Visual Style waa qaab-muuqaalka guud ee dusha sare (sida Minimalism, Glassmorphism, ama Dark UI).',
    whatItDoes: 'Waxay beddeshaa hufnaanta dusha, hooska, iyo farqiga midabbada iyadoo aan la beddelin qaab-dhismeedka bogga.',
    example: 'Glassmorphism wuxuu kaararka u yeelaa muuqaal muraayad ah (blur) oo ka dhex muuqda gadaal.',
    relatedIds: ['design_system', 'shadow_elevation'],
  },
  flexbox: {
    id: 'flexbox',
    englishLabel: 'Flexbox Layout',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Flexbox waa hab waxyaabaha gudaha qaybta loogu habeeyo hal saf (Row) ama hal tiir (Column).',
    whatItDoes: 'Wuxuu maamulaa jihooyinka, isku-simidda (Alignment), iyo bannaanida u dhaxaysa walxaha ku jira sanduuqa.',
    whyItMatters: 'Waa habka ugu muhiimsan ee loo dhiso bar-menu, kaarar is garab yaalla, iyo qaybo isku miisaaman.',
    example: 'U dooro Flex Direction = Row iyo Justify = Space Between si looga kala fogeeyo labada dhinac ee Header-ka.',
    relatedIds: ['css_grid', 'alignment', 'gap'],
  },
  css_grid: {
    id: 'css_grid',
    englishLabel: 'CSS Grid',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'CSS Grid waa nidaam laba-geesood ah oo qaybaha u qaybiya tiirar (Columns) iyo safaf (Rows) isku xiran.',
    whatItDoes: 'Wuxuu kuu oggolaanayaa inaad xaddiddo inta tiir ee kaararka ama xogtu ku fadhiisanayaan hal mar.',
    whyItMatters: 'Wuxuu muhiim u yahay qaybaha leh kaarar badan sida Dashboard-ka, Qiimaha (Pricing), ama Liiska Alaabta.',
    example: 'Geli Grid Columns = 3 Desktop-ka, kadibna Mobile-ka ka dhig 1 si kaararku isu hoos maraan.',
    relatedIds: ['flexbox', 'responsive_breakpoints', 'gap'],
  },
  positioning: {
    id: 'positioning',
    englishLabel: 'Positioning (Canvas Free vs Auto Flow)',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Positioning wuxuu go’aamiyaa haddii qaybtu si xor ah loogu dhaqaajin karo meel kasta (Canvas Free) ama ay raacdo qulqulka bogga (Auto Flow).',
    whatItDoes: 'Canvas Free wuxuu adeegsadaa X iyo Y sax ah; Auto Flow wuxuu qaybaha u habeeyaa isku xigxig toos ah.',
    whyItMatters: 'Auto Flow wuxuu ka caawiyaa in qaybuhu is dul saarin marka cabbirka shaashaddu isbeddelo.',
    relatedIds: ['auto_layout', 'z_index', 'constraints'],
  },
  auto_layout: {
    id: 'auto_layout',
    englishLabel: 'Auto Layout & Flow',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Auto Layout waa qaab qaybaha gudaha si toos ah isku xigaan iyagoo leh masaafo isku mid ah.',
    whatItDoes: 'Marka qoraal ama walax cusub lagu daro, qaybaha kale si toos ah ayay u dhaqaaqaan iyagoon isku dhicin.',
    relatedIds: ['flexbox', 'gap', 'padding'],
  },
  z_index: {
    id: 'z_index',
    englishLabel: 'Layer Ordering (Z-index)',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Z-index (Layers) waa kala sarraynta qaybaha is dul saaran ee shaashadda.',
    whatItDoes: 'Qaybta leh tiro Z-index sareysa waxay ka dul muuqataa qaybaha leh tiro ka hooseysa.',
    whyItMatters: 'Waxay lagama maarmaan u tahay marka Dropdown, Modal, ama Header sabbaynaya ay tahay inay ka sarreeyaan bogga.',
    example: 'Haddii kaar daboolo badhan, kor u qaad Layer-ka badhanka si uu uga soo hormaro.',
    relatedIds: ['positioning'],
  },
  responsive_breakpoints: {
    id: 'responsive_breakpoints',
    englishLabel: 'Responsive Breakpoints',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Breakpoints waa cabbirrada shaashadda ee naqshaddu isku beddesho si ay ugu habboonaato Mobile, Tablet iyo Desktop.',
    whatItDoes: 'Waxay u oggolaanayaan in hal bog uu yeesho 3 tiir Desktop-ka (1024px+), 2 tiir Tablet-ka (768px), iyo 1 tiir Mobile-ka (375px).',
    whyItMatters: 'La’aantood, bogagga ku quruxda badan kombiyuutarka waxay ku jabaan ama ku qalloocdaan taleefannada.',
    example: 'Mobile-ka ka dhig Padding = 14px iyo Grid Cols = 1 si wax walba si nadiif ah loogu akhriyo.',
    relatedIds: ['responsive_visibility', 'css_grid', 'workflow_responsive_testing'],
  },
  constraints: {
    id: 'constraints',
    englishLabel: 'Dimensions & Constraints (X, Y, Width, Height)',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Cabbirrada (Width, Height) iyo goobta (X, Y) waxay xaddidaan xajmiga iyo meesha qaybtu kaga taal Canvas-ka.',
    whatItDoes: 'Waxay ilaaliyaan in qaybtu aanay ka bixin xadka bogga ama cabbirka shaashadda.',
    example: 'Ballaca Header-ka ka dhig 1072px si uu u buuxiyo inta badan ballaca Artboard-ka (1120px).',
    relatedIds: ['positioning', 'responsive_breakpoints'],
  },
  reusable_components: {
    id: 'reusable_components',
    englishLabel: 'Reusable Components & Variants',
    level: 1,
    displayMode: 'popover',
    whatItIs: 'Reusable Components waa qaybo diyaarsan (sida Header, Card, ama Form) oo aad marar badan ku soo celin karto bogag kala duwan.',
    whatItDoes: 'Halkii aad kaar cusub ka dhisi lahayd bog kasta, mar keliya kaydi kadibna meel kasta geli.',
    whyItMatters: 'Waxay ilaalisaa isku-midnimada naqshadda waxayna badbaadisaa waqti badan.',
    relatedIds: ['workflow_reusable_components', 'design_system'],
  },

  // =========================================================================
  // LEVEL 2 – CONFIGURATION GUIDANCE
  // =========================================================================
  padding: {
    id: 'padding',
    englishLabel: 'Padding',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Padding waa bannaanida gudaha qaybta. Waxay kala fogaysaa qoraalka ama waxyaabaha gudaha ku jira iyo xuduudda qaybta.',
    example: 'Haddii aad Padding-ka ka dhigto 20px, waxa gudaha ku jira waxay xuduudda uga fogaanayaan 20px.',
    relatedIds: ['margin', 'gap'],
  },
  margin: {
    id: 'margin',
    englishLabel: 'Margin',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Margin waa bannaanida bannaanka qaybta. Waxay kala fogaysaa qaybtan iyo qaybaha kale ee ku hareeraysan.',
    example: 'Margin 16px wuxuu abuurayaa masaafo nadiif ah oo u dhaxaysa laba qaybood oo is xiga.',
    relatedIds: ['padding', 'gap'],
  },
  gap: {
    id: 'gap',
    englishLabel: 'Gap',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Gap waa masaafada u dhaxaysa walxaha ku jira gudaha Flexbox ama CSS Grid.',
    example: 'Haddii kaararka gudaha Grid-ka isku dhegaan, kordhi Gap ilaa 16px ama 24px.',
    relatedIds: ['flexbox', 'css_grid', 'padding'],
  },
  border_radius: {
    id: 'border_radius',
    englishLabel: 'Border Radius',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Border Radius wuxuu xaddidaa sida geesaha sanduuqa ama badhanku u wareegsan yihiin.',
    example: '0px waa geeso fiiqan, 12px waa geeso casri ah oo jilicsan, 24px+ waa qaab wareegsan.',
    relatedIds: ['design_tokens'],
  },
  shadow_elevation: {
    id: 'shadow_elevation',
    englishLabel: 'Shadow Elevation',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Shadow Elevation waa hooska ka hooseeya qaybta si loogu muujiyo inay ka soo kacday bogga.',
    example: 'Subtle wuxuu ku fiican yahay kaararka caadiga ah; Elevated wuxuu muujiyaa daaqadaha muhiimka ah sida Modal-ka.',
    relatedIds: ['design_tokens', 'visual_styles'],
  },
  typography_scale: {
    id: 'typography_scale',
    englishLabel: 'Typography Scale',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Typography wuxuu maamulaa nooca farta (Font), cabbirka (Font Size), miisaanka (Weight), iyo toosinta qoraalka.',
    example: 'Cinwaannada waaweyn u isticmaal 24px–32px iyo Bold 700 si isha akhristuhu u kala saarto xogta.',
    relatedIds: ['design_tokens'],
  },
  opacity: {
    id: 'opacity',
    englishLabel: 'Opacity',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Opacity waa heerka muuqashada qaybta: 100% waa buuxda, 50% waa nus-muuqasho.',
    example: 'Hoos u dhig Opacity haddii aad rabto in qayb gadaal ka muuqato ama u muuqato mid aan firfircoonayn.',
  },
  alignment: {
    id: 'alignment',
    englishLabel: 'Alignment (Justify & Align)',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Alignment wuxuu isku simaa walxaha dhinac ahaan (bidix, bartamaha, midig) ama joog ahaan (kor, dhexda, hoos).',
    example: 'Justify = Space Between wuxuu walxaha ku kala fidiyaa labada gees ee qaybta.',
    relatedIds: ['flexbox'],
  },
  image_fit: {
    id: 'image_fit',
    englishLabel: 'Image Fit & Overflow',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Image Fit wuxuu xakameeyaa sida sawirku u buuxiyo sanduuqiisa iyadoon qaabkiisu xumaan ama bannaanka u dhaafin.',
    example: 'Cover wuxuu buuxiyaa sanduuqa oo dhan; Contain wuxuu muujiyaa sawirka oo dhammaystiran isagoon la jarin.',
  },
  responsive_visibility: {
    id: 'responsive_visibility',
    englishLabel: 'Responsive Visibility',
    level: 2,
    displayMode: 'tooltip',
    whatItIs: 'Waxay kuu oggolaanaysaa inaad qayb gaar ah ka qariso shaashadaha qaarkood sida Mobile ama Tablet.',
    example: 'Qari Sidebar-ka ballaaran ee Mobile-ka (Hide on Mobile) si shaashadda yar u yeelato meel bannaan oo nadiif ah.',
    relatedIds: ['responsive_breakpoints'],
  },
  interactive_states: {
    id: 'interactive_states',
    englishLabel: 'Interactive States (Hover / Active / Focus)',
    level: 2,
    displayMode: 'popover',
    whatItIs: 'States waa falcelinta muuqaalka marka isticmaaluhu dul-istaago (Hover), gujiyo (Active), ama Keyboard ku doorto (Focus).',
    whatItDoes: 'Waxay isticmaalaha u xaqiijiyaan in badhan ama kaar uu shaqaynayo oo la taaban karo.',
    whyItMatters: 'Focus Ring wuxuu si gaar ah muhiim ugu yahay dadka adeegsada Keyboard-ka iyo helitaanka (Accessibility).',
    example: 'Hover Effect = Lift wuxuu kaarka kor u qaadaa waxyar marka mouse-ka la dul dhigo.',
    relatedIds: ['prototype_interaction'],
  },
  prototype_interaction: {
    id: 'prototype_interaction',
    englishLabel: 'Component Interaction',
    level: 2,
    displayMode: 'popover',
    whatItIs: 'Interaction Trigger wuxuu go’aamiyaa waxa dhacaya marka la gujiyo qaybta inta lagu jiro Prototype Mode.',
    whatItDoes: 'Wuxuu u beddeli karaa bog kale (Navigate), wuxuu furi karaa Modal, ama wuxuu muujin karaa fariin Toast ah.',
    example: 'U dhig badhanka Hero-ga "Navigate to Page" si uu isticmaalaha ugu raro bogga Dashboard-ka.',
    relatedIds: ['workflow_prototype_mode', 'interactive_states'],
  },

  // =========================================================================
  // LEVEL 3 – WORKFLOW GUIDANCE
  // =========================================================================
  workflow_project_plan: {
    id: 'workflow_project_plan',
    englishLabel: 'Project Planning & Strategy',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Tallaabadan waxay dejisaa yoolalka app-ka, cidda isticmaalaysa (User Roles), bogagga loo baahan yahay, iyo istaraatiijiyadda shaashadaha.',
    whatItDoes: 'Marka aad dhammayso, guji "Sync Required Pages to Sitemap" si bogaggaagu si toos ah ugu abuumaan qaab-dhismeedka.',
    relatedIds: ['workflow_sitemap', 'responsive_breakpoints'],
  },
  workflow_sitemap: {
    id: 'workflow_sitemap',
    englishLabel: 'Sitemap & User Flow',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Sitemap waa khariidadda bogagga iyo sida isticmaaluhu bog uga guuro bog kale.',
    whatItDoes: 'Jiid kaararka bogagga si aad u habayso, ama guji "Link Flow" si aad u muujiso socodka isticmaalaha. Bogagga leh "Show in Nav" waxay si toos ah uga soo muuqdaan Navbar-ka.',
    relatedIds: ['workflow_wireframe', 'workflow_prototype_mode'],
  },
  workflow_wireframe: {
    id: 'workflow_wireframe',
    englishLabel: 'Structural Wireframe',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Wireframe waa qorshe fudud oo aan midab iyo hoos lahayn, kaasoo diiradda saara meesha qaybaha waaweyn yaalliin.',
    whatItDoes: 'Dooro Template diyaar ah ama ku dar blocks (Header, Hero, Grid, Footer) si aad u hubiso qaab-dhismeedka ka hor intaadan naqshadayn.',
    whyItMatters: 'Waxay kaa caawisaa inaad saxdo qaabka bogga ka hor intaadan waqti ku bixin midabbada iyo faahfaahinta.',
    relatedIds: ['workflow_sitemap'],
  },
  workflow_reusable_components: {
    id: 'workflow_reusable_components',
    englishLabel: 'Saving & Reusing Components',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Library-gu wuxuu kuu oggolaanayaa inaad hal qayb ka dhigto Reusable Component oo bog kasta la gelin karo.',
    whatItDoes: 'Dooro hal qayb oo Canvas-ka ku taal, furo tab-ka Library, kadibna guji "Save Selected" si aad u kaydiso.',
    relatedIds: ['reusable_components'],
  },
  workflow_responsive_testing: {
    id: 'workflow_responsive_testing',
    englishLabel: 'Multi-Viewport Responsive Testing',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Halkan waxaad si isku mar ah ugu arki kartaa sida boggaagu ugu muuqdo Mobile (375px), Tablet (768px), iyo Desktop (1024px).',
    whatItDoes: 'Guji qayb kasta oo dhex taal shaashadda si aad u qarisid ama u beddesho Padding-ka iyo Grid Columns-ka Mobile-ka.',
    relatedIds: ['responsive_breakpoints', 'responsive_visibility'],
  },
  workflow_prototype_mode: {
    id: 'workflow_prototype_mode',
    englishLabel: 'Interactive Prototype Mode',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Prototype Mode wuxuu naqshaddaada u beddelaa tijaabo nool oo la gujin karo ka hor intaan koodh la qorin.',
    whatItDoes: 'Waxaad tijaabin kartaa u kala guurista bogagga, furitaanka Modal-ka, Dropdowns, Tabs, raadinta (Search), iyo hubinta Form-ka.',
    relatedIds: ['prototype_interaction', 'workflow_approval_handoff'],
  },
  workflow_approval_handoff: {
    id: 'workflow_approval_handoff',
    englishLabel: 'Design Approval & Development Handoff',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Development Handoff waa tallaabada ugu dambeysa ee naqshadda lagu ansixiyo ka hor intaan la soo saarin faylasha HTML, CSS, React, iyo Design Tokens.',
    whatItDoes: 'Si faylasha rasmiga ah u furmaan, sax afarta shardi ee Checklist-ka kadibna guji "Approve Design & Unlock Deliverables". Haddii aad wax ka beddesho naqshadda, dib u ansixin ayaa loo baahan yahay.',
    relatedIds: ['design_tokens', 'workflow_prototype_mode'],
  },
  workflow_ai_assistant: {
    id: 'workflow_ai_assistant',
    englishLabel: 'AI Design Assistant (Somali & English)',
    level: 3,
    displayMode: 'popover',
    whatItIs: 'Kaaliyaha AI wuxuu fahmaa tilmaamo Af-Soomaali ama Ingiriisi ah wuxuuna si toos ah u beddelaa Canvas-ka iyo Design Tokens-ka.',
    whatItDoes: 'Dooro qayb haddii aad rabto inaad wax gaar ah beddesho (sida "Card-kan dhinaca midig dhig"), ama qor codsi guud sida "Mobile-ka hagaaji". Haddii amarku caddayn waayo, wuxuu ku weydiinayaa hal su’aal oo kooban.',
    relatedIds: ['workflow_responsive_testing', 'design_system'],
  },

  // =========================================================================
  // SOMALI CONTEXTUAL HELP – WORKSPACE AREAS
  // =========================================================================
  layers_panel: {
    id: 'layers_panel', englishLabel: 'Layers & Pages', level: 1, displayMode: 'popover',
    whatItIs: 'Halkan waxaad ku maamushaa bogagga mashruuca iyo lakabyada (Layers) ku jira bogga aad hadda naqshadaynayso.',
    whatItDoes: 'Dooro lakab si aad u aragto ama u beddesho; jiid si aad u kala hormariso, halka Pages aad ku darto ama ku kala beddesho bogagga.',
    whyItMatters: 'Kala habaynta saxda ahi waxay fududaysaa maaraynta naqshadaha waaweyn.',
    relatedIds: ['z_index', 'workflow_sitemap'],
  },
  inspector_panel: {
    id: 'inspector_panel', englishLabel: 'Properties Inspector', level: 1, displayMode: 'popover',
    whatItIs: 'Inspector-ku wuxuu muujinayaa dejimaha iyo sifooyinka qaybta aad dooratay ama shaashadda hadda furan.',
    whatItDoes: 'Waxaad ka beddeli kartaa cabbirka, booska, midabka, qoraalka, qaabka, iyo xiriirrada Prototype-ka iyadoo ku xiran qaybta la doortay.',
    whyItMatters: 'Isbeddellada halkan lagu sameeyo waxay si toos ah uga muuqdaan Canvas-ka.',
    relatedIds: ['constraints', 'design_tokens', 'prototype_interaction'],
  },
  variables_panel: {
    id: 'variables_panel', englishLabel: 'Variables & Design Tokens', level: 1, displayMode: 'popover',
    whatItIs: 'Variables waa qiimayaal dhexe oo aad u adeegsan karto midabbo, cabbirro, qoraallo iyo sifooyin kale oo naqshadda ah.',
    whatItDoes: 'Samee Collection iyo Variable, dooro Mode, kadibna ku xidh qaybaha Canvas-ka si qiimayaasha hal meel looga maamulo.',
    whyItMatters: 'Waxay kaa caawisaa in naqshaddu isku mid ahaato, isla markaana isbeddel ballaaran lagu sameeyo waqti yar.',
    relatedIds: ['design_tokens', 'design_system'],
  },
  components_panel: {
    id: 'components_panel', englishLabel: 'Components & Libraries', level: 1, displayMode: 'popover',
    whatItIs: 'Qaybtani waxay kaydisaa qaybaha naqshadda ee dib loo isticmaali karo, sida Buttons, Cards, Headers iyo Forms.',
    whatItDoes: 'Samee Component, geli bogag kale, maamul Variants, ama isticmaal Libraries si aad qaybaha mashruucyada ugu wadaagto.',
    whyItMatters: 'Waxay yaraysaa shaqada soo noqnoqota waxayna ilaalisaa isku ekaanshaha naqshadda.',
    relatedIds: ['reusable_components', 'workflow_reusable_components'],
  },
  canvas_workspace: {
    id: 'canvas_workspace', englishLabel: 'Design Canvas', level: 1, displayMode: 'popover',
    whatItIs: 'Canvas-ku waa goobta weyn ee aad ku dhisto kuna habayso shaashadaha app-ka adigoo adeegsanaya jiidid iyo dhigista qaybaha.',
    whatItDoes: 'Dooro qalab, ku dar Frame, Text, Shape ama Image, kadibna dhaqaaji, cabbir ama habee qaybaha adigoo adeegsanaya Inspector-ka.',
    whyItMatters: 'Waa meesha ugu weyn ee fikraddaada loogu beddelo naqshad muuqata oo la tijaabin karo.',
    relatedIds: ['positioning', 'constraints', 'workflow_wireframe'],
  },
  gis_workspace: {
    id: 'gis_workspace', englishLabel: 'GIS & Map Workspace', level: 1, displayMode: 'popover',
    whatItIs: 'GIS Workspace waa goobta lagu dhiso laguna falanqeeyo khariidado, xog juqraafiyeed iyo lakabyo xogeed.',
    whatItDoes: 'Waxaad dooran kartaa lakab, ku dari kartaa xog, sawiri kartaa dhibco, xariiqyo iyo polygons, cabbiri kartaa masaafad ama bed, sidoo kalena isticmaali kartaa GPS haddii qalabku oggolaado.',
    whyItMatters: 'Waxay xogta goobaha u beddeshaa khariidad la fahmi karo oo la falanqayn karo.',
    relatedIds: ['layers_panel', 'workflow_responsive_testing'],
  },

  prototype_mode: {
    id: 'prototype_mode', englishLabel: 'Prototype Mode', level: 1, displayMode: 'popover',
    whatItIs: 'Prototype Mode waa tijaabada tooska ah ee naqshaddaada; waxaad u adeegsan kartaa sidii app shaqaynaya.',
    whatItDoes: 'Guji badhannada iyo qaybaha isdhexgalka, tijaabi u kala guurka bogagga, cabbirrada shaashadaha iyo overlays-ka.',
    whyItMatters: 'Waxay kuu oggolaanaysaa inaad ogaato khaladaadka socodka isticmaalaha ka hor inta aan naqshadda loo gudbin horumarinta.',
    relatedIds: ['workflow_prototype_mode', 'prototype_interaction'],
  },
  settings_modal: {
    id: 'settings_modal', englishLabel: 'Settings', level: 1, displayMode: 'popover',
    whatItIs: 'Settings waa dejimaha guud ee Forma Design Studio iyo maamulka xogta mashruuca.',
    whatItDoes: 'Waxaad ka maamuli kartaa habdhaqanka app-ka, cusboonaysiinta, kaydinta iyo xogta ku saabsan nooca rakiban.',
    whyItMatters: 'Waxay kaa caawisaa ilaalinta mashruuca iyo hubinta in app-ku yahay noocii ugu dambeeyay.',
    relatedIds: ['workflow_approval_handoff'],
  },
  export_dialog: {
    id: 'export_dialog', englishLabel: 'Export', level: 1, displayMode: 'popover',
    whatItIs: 'Export waa habka aad naqshadda, bogagga, sawirrada ama Design Tokens uga soo saarto faylal la adeegsan karo.',
    whatItDoes: 'Dooro waxa aad dhoofinayso, qaabka faylka iyo cabbirka, kadibna bilow Export si faylka loo diyaariyo.',
    whyItMatters: 'Waxay kuu sahlaysaa inaad naqshadda la wadaagto ama u gudbiso marxaladda horumarinta.',
    relatedIds: ['design_tokens', 'workflow_approval_handoff'],
  },
  project_hub: {
    id: 'project_hub', englishLabel: 'Projects Hub', level: 1, displayMode: 'popover',
    whatItIs: 'Projects Hub waa meesha laga bilaabo mashruuc cusub ama laga furo mashruuc hore.',
    whatItDoes: 'Dooro template, platform, Design System iyo bilowga mashruuca; sidoo kale waxaad ka furi kartaa, nuqulan kartaa ama soo gelin kartaa mashruuc kaydsan.',
    whyItMatters: 'Waxay kuu habaysaa bilowga shaqada si aad u doorato qaab ku habboon mashruucaaga.',
    relatedIds: ['workflow_project_plan', 'workflow_sitemap', 'design_system'],
  },

  code_studio: {
    id: 'code_studio', englishLabel: 'Code Studio', level: 1, displayMode: 'popover',
    whatItIs: 'Code Studio waa goobta lagu eego laguna maamulo koodhka mashruuca, laguna tijaabiyo muuqaalka app-ka.',
    whatItDoes: 'Dooro Design Mode, Code Mode ama Live Preview; isticmaal File Explorer si aad u hesho faylasha, Console si aad u aragto fariimaha, iyo Rebuild si aad u cusboonaysiiso tijaabada.',
    whyItMatters: 'Waxay isku xirtaa naqshadda iyo koodhka si aad u hubiso natiijada ka hor inta aan mashruuca la soo saarin.',
    relatedIds: ['workflow_approval_handoff', 'canvas_workspace'],
  },

  workspace_bottom_panel: {
    id: 'workspace_bottom_panel', englishLabel: 'Workspace Bottom Panel', level: 1, displayMode: 'popover',
    whatItIs: 'Qaybtan hoose waxay maamushaa Pages, Wireframes iyo User Flow ee mashruuca.',
    whatItDoes: 'U beddel tab-yada si aad bogag u abuurto, wireframe u habayso, ama xiriirka iyo socodka bogagga u qorshayso.',
    whyItMatters: 'Waxay kuu sahlaysaa inaad qaab-dhismeedka app-ka iyo xiriirka bogaggiisa meel keliya ka maamusho.',
    relatedIds: ['workflow_sitemap', 'workflow_wireframe'],
  },
  code_bottom_panel: {
    id: 'code_bottom_panel', englishLabel: 'Code Runtime Panel', level: 1, displayMode: 'popover',
    whatItIs: 'Qaybtan hoose ee Code Studio waxay soo bandhigtaa natiijada dhismaha, Console, Terminal iyo tijaabooyinka muuqaalka.',
    whatItDoes: 'Dooro tab si aad u aragto khaladaadka, fariimaha Console-ka, amarrada Terminal-ka ama isbarbardhigga muuqaalka.',
    whyItMatters: 'Waxay kaa caawisaa inaad ogaato khaladaadka oo aad hubiso sida koodhku u shaqaynayo.',
    relatedIds: ['code_studio', 'workflow_approval_handoff'],
  },
  gis_bottom_panel: {
    id: 'gis_bottom_panel', englishLabel: 'GIS Data Panel', level: 1, displayMode: 'popover',
    whatItIs: 'Qaybtan hoose ee GIS waxay soo bandhigtaa xogta lakabyada iyo hubinta saxnaanta khariidadda.',
    whatItDoes: 'Isticmaal Attribute Table, Coordinates, Layer Information, Validation iyo User Flow si aad xogta u baadho.',
    whyItMatters: 'Waxay kuu sahlaysaa inaad hubiso xogta juqraafiyeed ka hor intaadan dhoofin ama la wadaagin.',
    relatedIds: ['gis_workspace', 'canvas_workspace'],
  },

  canvas_minimap: {
    id: 'canvas_minimap', englishLabel: 'Minimap', level: 1, displayMode: 'popover',
    whatItIs: 'Minimap waa sawir yar oo muujinaya guud ahaan Canvas-ka, walxaha ku jira iyo meesha shaashaddu hadda eegayso.',
    whatItDoes: 'Taabo ama jiid meel ka mid ah Minimap-ka si aad Canvas-ka ugu wareegto goobtaas.',
    whyItMatters: 'Waxay kuu sahlaysaa inaad si degdeg ah u hesho qaybaha kala fog ee naqshad weyn.',
    relatedIds: ['canvas_workspace', 'constraints', 'layers_panel'],
  },
  canvas_context_menu: {
    id: 'canvas_context_menu', englishLabel: 'Canvas Context Menu', level: 1, displayMode: 'popover',
    whatItIs: 'Context Menu waa liiska amarrada soo baxa marka aad gujiso walaxda adigoo adeegsanaya badhanka midig ama habka u dhigma.',
    whatItDoes: 'Waxaad ka samayn kartaa nuqul, kooxayn, kala hormarin, qufulid, qarin, tirtirid ama dejinta Component iyo Interaction.',
    whyItMatters: 'Waxay kuu soo dhowaynaysaa amarrada la xiriira walaxda aad dooratay adigoon ka raadin menus kale.',
    relatedIds: ['layers_panel', 'reusable_components', 'canvas_workspace'],
  },

  canvas_rulers: {
    id: 'canvas_rulers', englishLabel: 'Canvas Rulers', level: 1, displayMode: 'popover',
    whatItIs: 'Rulers waa miisaanno ku yaal dusha iyo dhinaca Canvas-ka oo muujinaya masaafada iyo isku-duwidda walxaha.',
    whatItDoes: 'Waxay ku tusaan qiimayaasha X iyo Y iyo cabbirka goobta si aad walxaha ugu dhigto meel sax ah.',
    whyItMatters: 'Waxay kordhiyaan saxnaanta cabbirka iyo isku-aaddinta qaybaha naqshadda.',
    relatedIds: ['constraints', 'canvas_workspace', 'alignment'],
  },

  canvas_selection_bar: {
    id: 'canvas_selection_bar', englishLabel: 'Selection Toolbar', level: 1, displayMode: 'popover',
    whatItIs: 'Selection Toolbar waa bar-ka amarrada degdegga ah ee soo baxa marka aad doorato hal walax ama dhowr walxood oo Canvas-ka ku jira.',
    whatItDoes: 'Waxaad ku waafajin kartaa walxaha, kala fogayn kartaa, kooxayn kartaa, nuqul ka samayn kartaa, wareejin kartaa, qufuli kartaa ama tirtiri kartaa xulashada.',
    whyItMatters: 'Waxay dedejisaa habaynta walxaha adigoon mar kasta furin Properties Inspector.',
    relatedIds: ['alignment', 'layers_panel', 'inspector_panel', 'canvas_workspace'],
  },


  canvas_view_aids: {
    id: 'canvas_view_aids', englishLabel: 'Canvas Aids', level: 1, displayMode: 'popover',
    whatItIs: 'Canvas Aids waa qalab kaa caawiya inaad si sax ah u aragto, u cabbirto una waafajiso walxaha naqshadda.',
    whatItDoes: 'Grid wuxuu muujiyaa shabag hagaya; Snap & Guides waxay walxaha ku qabtaan meelaha isku-aaddinta si ay si habaysan isugu safmaan.',
    whyItMatters: 'Waxay hagaajiyaan saxnaanta iyo joogtaynta naqshadda, gaar ahaan marka walxo badan la habeeynayo.',
    relatedIds: ['canvas_rulers', 'alignment', 'canvas_workspace'],
  },


  canvas_background: {
    id: 'canvas_background', englishLabel: 'Canvas Background', level: 1, displayMode: 'popover',
    whatItIs: 'Canvas Background waa midabka aagga shaqada ee ka dambeeya naqshaddaada.',
    whatItDoes: 'Dooro midab ka mid ah muunadaha si aad u beddesho muuqaalka aagga Canvas-ka; tani ma beddelayso midabada walxaha naqshadda.',
    whyItMatters: 'Midab ku habboon wuxuu kaa caawin karaa inaad si cad u aragto walxaha iyo kala duwanaanshahooda.',
    relatedIds: ['canvas_workspace', 'canvas_view_aids'],
  },
  canvas_panels: {
    id: 'canvas_panels', englishLabel: 'Canvas Panels', level: 1, displayMode: 'popover',
    whatItIs: 'Panels waa qaybaha dhinacyada iyo hoose ee Canvas-ka ee lagu maamulo lakabyada, sifooyinka iyo bogagga.',
    whatItDoes: 'Layers & Assets wuxuu furaa qaybta bidix, Inspector qaybta midig, Pages & Flow qaybta hoose; Focus Canvas wuxuu qariyaa panels-ka si aagga naqshaddu u ballaadho.',
    whyItMatters: 'Waxay kuu oggolaanayaan inaad habayso goobta shaqada iyadoo ku xiran hawsha aad qabanayso.',
    relatedIds: ['layers_panel', 'inspector_panel', 'workspace_bottom_panel', 'canvas_workspace'],
  },

};

export function getContextualHelp(id: string): ContextualHelpEntry | undefined {
  return CONTEXTUAL_HELP_REGISTRY[id];
}
