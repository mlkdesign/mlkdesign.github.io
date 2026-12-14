import Lenis from 'https://unpkg.com/lenis@1.3.4/dist/lenis.mjs';

const MOBILE_BREAKPOINT = 800;
const mqMobile = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`);
const pointerFine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clearStaleInteractiveFocus = () => {
  const activeElement = document.activeElement;
  if (activeElement instanceof HTMLElement && activeElement.matches('a, button')) {
    activeElement.blur();
  }
};

let pointerInitiatedFocus = false;

document.addEventListener('pointerdown', () => {
  pointerInitiatedFocus = true;
}, { capture: true, passive: true });

document.addEventListener('keydown', () => {
  pointerInitiatedFocus = false;
}, { capture: true });

document.addEventListener('focusin', (event) => {
  if (!pointerInitiatedFocus) return;

  const interactive = event.target instanceof Element
    ? event.target.closest('a, button')
    : null;
  if (interactive instanceof HTMLElement) interactive.blur();
});

document.addEventListener('pointerup', (event) => {
  const interactive = event.target instanceof Element
    ? event.target.closest('a, button')
    : null;
  if (interactive instanceof HTMLElement) {
    requestAnimationFrame(() => {
      if (document.activeElement === interactive) interactive.blur();
    });
  }
}, { passive: true });

window.addEventListener('pageshow', () => {
  pointerInitiatedFocus = false;
  requestAnimationFrame(clearStaleInteractiveFocus);
});

const forceThemeColor = () => {
  const meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (!meta) return;
  meta.setAttribute('content', '#0b0b0c');
  requestAnimationFrame(() => meta.setAttribute('content', '#0b0b0b'));
};

forceThemeColor();

const CASE_PROJECTS = {
  "raitraff": {
  "image": "assets/raitraff/main.webp",
  "pageUrl": "case-raitraff.html",
  "visitUrl": "https://raitraff.com",
  "copy": {
    "en": {
      "pageTitle": "RAITRAFF — Website Design & Development — Jack Milka",
      "caseTitle": "RAITRAFF",
      "caseKicker": "Influencer marketing · Corporate website",
      "caseDescription": "RAITRAFF connects global brands with audiences through influencers, creators and performance marketing. We designed and developed a responsive website that brings its services, international reach and campaign cases into one clear experience, with a WordPress administration panel for managing content.",
      "tools": "Figma · WordPress",
      "skills": "UI/UX design · Responsive development · CMS",
      "imageAlt": "RAITRAFF homepage design",
      "raitraffAboutAlt": "RAITRAFF About Us page design",
      "raitraffAdvertisersAlt": "RAITRAFF For Advertisers page design"
    },
    "uk": {
      "pageTitle": "RAITRAFF — Дизайн і розробка сайту — Jack Milka",
      "caseTitle": "RAITRAFF",
      "caseKicker": "Influence-маркетинг · Корпоративний сайт",
      "caseDescription": "RAITRAFF поєднує глобальні бренди з аудиторіями через інфлюенсерів, креаторів і performance-маркетинг. Ми спроєктували та розробили адаптивний сайт, що об’єднує послуги, міжнародну присутність і кейси кампаній, з адміністративною панеллю WordPress для керування контентом.",
      "tools": "Figma · WordPress",
      "skills": "UI/UX дизайн · Адаптивна розробка · CMS",
      "imageAlt": "Дизайн головної сторінки RAITRAFF",
      "raitraffAboutAlt": "Дизайн сторінки Про нас RAITRAFF",
      "raitraffAdvertisersAlt": "Дизайн сторінки Для рекламодавців RAITRAFF"
    }
  }
},
  "scride": {
    "image": "assets/scride/presentation.jpg?v=20261201",
    "pageUrl": "case-scride.html",
    "visitUrl": "scride/",
    "copy": {
      "en": {
        "pageTitle": "SCRIDE — iGaming SaaS Platform — Jack Milka",
        "caseTitle": "SCRIDE",
        "caseKicker": "iGaming SaaS · Product design · Web platform",
        "caseDescription": "A white-label iGaming SaaS platform connecting a brandable player experience, original games and an operator back office. We created the visual direction, interface design and responsive marketing website.",
        "skills": "Product design · UI/UX · Design system · Responsive website",
        "imageAlt": "SCRIDE iGaming SaaS platform: player interfaces, branding, engagement tools and back-office features",
        "tools": "Figma · HTML · CSS · JavaScript"
      },
      "uk": {
        "pageTitle": "SCRIDE — iGaming SaaS-платформа — Jack Milka",
        "caseTitle": "SCRIDE",
        "caseKicker": "iGaming SaaS · Дизайн продукту · Вебплатформа",
        "caseDescription": "White-label iGaming SaaS-платформа, що об’єднує гнучкий брендинг, інтерфейс гравця, оригінальні ігри та адміністративну систему. Ми створили візуальний напрям, дизайн інтерфейсів і адаптивний маркетинговий сайт.",
        "skills": "Дизайн продукту · UI/UX · Дизайн-система · Адаптивний сайт",
        "imageAlt": "iGaming SaaS-платформа SCRIDE: інтерфейси гравця, брендинг, інструменти залучення та адміністративні функції",
        "tools": "Figma · HTML · CSS · JavaScript"
      }
    }
  },
  "banana-padel": {
    "image": "assets/banana-padel/cover.jpg",
    "pageUrl": "banana-padel.html",
    "visitUrl": "https://banana-padel.com",
    "copy": {
      "en": {
        "pageTitle": "Banana Padel: Tournament App — Jack Milka",
        "caseTitle": "Banana Padel",
        "caseKicker": "Mobile app · SportsTech · iOS & Android",
        "caseDescription": "We designed and developed a complete digital product for organizing padel tournaments: iOS and Android apps, an administration panel and a marketing website.",
        "projectLabel": "project",
        "projectValue": "Banana Padel: Tournament App",
        "toolsSkillsLabel": "scope & delivery",
        "delivery": "UI/UX design · iOS & Android development",
        "skills": "Administration panel · Marketing website",
        "imageAlt": "Banana Padel mobile app cover with player profiles and tournament screens",
        "visitSite": "Visit site",
        "visitWebsite": "visit this site",
        "productIndex": "01 — product design",
        "productTitle": "From tournament idea to a complete product",
        "productText": "We shaped the product around the needs of players and tournament organizers. User journeys, interface structure and a consistent visual system bring tournament setup, participation, player profiles and results into one connected experience.",
        "mobileIndex": "02 — iOS & Android",
        "mobileTitle": "The tournament in your pocket",
        "mobileText": "We designed and developed the mobile application for iOS and Android. The interface connects tournament discovery and participation with match information, scores and player ratings, keeping the experience consistent across both platforms.",
        "adminIndex": "03 — administration",
        "adminTitle": "A dedicated space to manage the product",
        "adminText": "We designed and developed an administration panel for day-to-day product management. It gives the team a dedicated interface for managing the platform and supporting tournament operations.",
        "websiteIndex": "04 — marketing website",
        "websiteTitle": "A clear introduction to Banana Padel",
        "websiteText": "We designed and developed a responsive marketing website that introduces the product, explains tournament formats and presents the key app features. Clear messaging and download paths guide visitors from discovering Banana Padel to installing the app.",
        "introAlt": "Banana Padel welcome screen and player profile",
        "tournamentAlt": "Tournament details and final player standings in Banana Padel",
        "deliveryTitle": "What we delivered",
        "deliveryText": "We designed, developed and launched the Banana Padel ecosystem — from mobile apps for players to tools for organizing and running tournaments.",
        "deliveryPlayers": "01 – iOS & Android apps",
        "deliveryAdmin": "02 – Administration panel",
        "screensAlt": "Banana Padel app screens: login, tournaments, profiles, results and settings",
        "storeAppleLabel": "Banana Padel on the App Store",
        "storeAndroidLabel": "Get Banana Padel on Google Play",
        "deliveryTv": "03 – TV version",
        "deliveryLaunch": "04 – Server setup & App Store / Google Play publication"
      },
      "uk": {
        "pageTitle": "Banana Padel: Tournament App — Jack Milka",
        "caseTitle": "Banana Padel",
        "caseKicker": "Мобільний застосунок · SportsTech · iOS та Android",
        "caseDescription": "Ми спроєктували й розробили повноцінний цифровий продукт для проведення турнірів із паделу: застосунки для iOS та Android, адміністративну панель і маркетинговий сайт.",
        "projectLabel": "проєкт",
        "projectValue": "Banana Padel: Tournament App",
        "toolsSkillsLabel": "обсяг робіт",
        "delivery": "UI/UX дизайн · Розробка для iOS та Android",
        "skills": "Адміністративна панель · Маркетинговий сайт",
        "imageAlt": "Обкладинка мобільного застосунку Banana Padel із профілями гравців та екранами турнірів",
        "visitSite": "Переглянути сайт",
        "visitWebsite": "переглянути сайт",
        "productIndex": "01 — дизайн продукту",
        "productTitle": "Від ідеї турніру до цілісного продукту",
        "productText": "Ми побудували продукт навколо потреб гравців та організаторів турнірів. Користувацькі сценарії, структура інтерфейсу й узгоджена візуальна система об’єднують створення турнірів, участь, профілі гравців і результати в єдиний досвід.",
        "mobileIndex": "02 — iOS та Android",
        "mobileTitle": "Турнір у вашій кишені",
        "mobileText": "Ми спроєктували й розробили мобільний застосунок для iOS та Android. Інтерфейс поєднує пошук турнірів і участь у них з інформацією про матчі, рахунками та рейтингами гравців, зберігаючи послідовний досвід на обох платформах.",
        "adminIndex": "03 — адміністрування",
        "adminTitle": "Окремий простір для керування продуктом",
        "adminText": "Ми спроєктували й розробили адміністративну панель для щоденного керування продуктом. Вона дає команді окремий інтерфейс для роботи з платформою та супроводу турнірних процесів.",
        "websiteIndex": "04 — маркетинговий сайт",
        "websiteTitle": "Зрозуміле знайомство з Banana Padel",
        "websiteText": "Ми спроєктували й розробили адаптивний маркетинговий сайт, який знайомить із продуктом, пояснює формати турнірів і розкриває ключові можливості застосунку. Зрозумілі тексти та переходи до завантаження ведуть від знайомства з Banana Padel до встановлення застосунку.",
        "introAlt": "Стартовий екран Banana Padel та профіль гравця",
        "tournamentAlt": "Деталі турніру та підсумковий рейтинг гравців у Banana Padel",
        "deliveryTitle": "Що ми зробили",
        "deliveryText": "Ми спроєктували, розробили й запустили екосистему Banana Padel — від мобільних застосунків для гравців до інструментів організації та проведення турнірів.",
        "deliveryPlayers": "01 – Застосунки для iOS та Android",
        "deliveryAdmin": "02 – Адміністративна панель",
        "screensAlt": "Екрани Banana Padel: вхід, турніри, профілі, результати та налаштування",
        "storeAppleLabel": "Banana Padel в App Store",
        "storeAndroidLabel": "Завантажити Banana Padel у Google Play",
        "deliveryTv": "03 – ТВ-версія",
        "deliveryLaunch": "04 – Налаштування серверів і публікація в App Store / Google Play"
      }
    }
  },
  pandawin: {
    image: 'assets/pandawin/hero.jpg',
    pageUrl: 'pandawin.html',
    visitUrl: 'https://www.behance.net/gallery/257750803/Online-Casino-Platform-UIUX-Design',
    copy: {
      en: {
        pageTitle: 'PandaWin — Online Casino Platform — Jack Milka',
        caseTitle: 'PandaWin',
        caseKicker: 'UI/UX Design · iGaming · Web & Mobile',
        caseDescription: 'PandaWin is a modern online casino platform designed to combine an engaging gaming experience with clear navigation and a distinctive visual identity.',
        skills: 'UX/UI design · Design system · User flows · Responsive layouts',
        imageAlt: 'PandaWin online casino platform — hero visual',
        altPresentation: 'PandaWin case study: desktop and mobile interfaces, design system, custom illustrations, rewards and payments',
        projectLabel: 'project',
        projectValue: 'Online Casino Platform',
        challengeIndex: '02 — the challenge',
        challengeTitle: 'The Challenge',
        challengeText: 'Casino platforms combine games, payments, rewards, and complex user flows. The challenge was to organize these features into a clear, consistent, and easy-to-use experience across desktop and mobile.',
        solutionIndex: '03 — the solution',
        solutionTitle: 'The Solution',
        solutionText: 'We developed a unified interface system with intuitive navigation, responsive layouts, streamlined user flows, and a recognizable visual language. Special attention was given to bonuses, VIP features, wallet interactions, and user engagement.',
        identityIndex: '04 — visual identity & illustrations',
        identityTitle: 'Visual Identity & Illustrations',
        identityText: 'The project was created in collaboration with an illustrator who developed custom characters, promotional artwork, and visual assets exclusively for PandaWin.',
        roleDesignLabel: 'UI/UX design',
        roleIllustrationLabel: 'illustrations',
        roleIllustrationValue: 'Custom artwork by a collaborating artist',
        scopeIndex: '05 — project scope & results',
        scopeTitle: 'Project Scope & Results',
        scopeLayouts: 'Desktop & mobile layouts',
        scopeModals: 'Modal & overlay states',
        scopeResponsiveValue: 'Responsive',
        scopeResponsive: 'Desktop & mobile experience',
        scopeCustomValue: 'Custom',
        scopeCustom: 'Illustrations & visual assets',
        finalIndex: '06 — final overview',
        finalTitle: 'Final Overview',
        finalText: 'The result is a complete, responsive design system that brings together complex casino functionality, a consistent user experience, and a unique visual identity.',
        backToWorks: 'back to projects',
        soonKicker: 'case study in progress',
        soonTitle: 'coming soon',
        soonText: 'The full PandaWin story, from the first sketches to the final screens, is being prepared. Meanwhile, have a look at the other projects below.',
        altDesktop: 'PandaWin desktop interface',
        altMobile1: 'PandaWin mobile interface, screen one',
        altMobile2: 'PandaWin mobile interface, screen two',
        altGames: 'PandaWin game lobby and gaming features',
        altIllustration1: 'Custom PandaWin character illustration',
        altIllustration2: 'PandaWin promotional artwork',
        altModals: 'PandaWin modal windows and overlay states',
        altFinal: 'PandaWin final design overview',
      },
      uk: {
        pageTitle: 'PandaWin — Online Casino Platform — Jack Milka',
        caseTitle: 'PandaWin',
        caseKicker: 'UI/UX дизайн · iGaming · Web & Mobile',
        caseDescription: 'PandaWin — сучасна платформа онлайн-казино, що поєднує захопливий ігровий досвід, зрозумілу навігацію та виразну візуальну айдентику.',
        skills: 'UX/UI дизайн · Дизайн-система · Користувацькі сценарії · Адаптивні макети',
        imageAlt: 'Платформа онлайн-казино PandaWin — головний візуал',
        altPresentation: 'Кейс PandaWin: десктопні та мобільні інтерфейси, дизайн-система, авторські ілюстрації, винагороди й платежі',
        projectLabel: 'проєкт',
        projectValue: 'Online Casino Platform',
        challengeIndex: '02 — завдання',
        challengeTitle: 'Завдання',
        challengeText: 'Платформи онлайн-казино поєднують ігри, платежі, винагороди та складні користувацькі сценарії. Завдання полягало в тому, щоб організувати ці функції у зрозумілий, послідовний і зручний досвід на десктопі та мобільних пристроях.',
        solutionIndex: '03 — рішення',
        solutionTitle: 'Рішення',
        solutionText: 'Ми створили єдину інтерфейсну систему з інтуїтивною навігацією, адаптивними макетами, спрощеними користувацькими сценаріями та впізнаваною візуальною мовою. Особливу увагу приділили бонусам, VIP-функціям, роботі з гаманцем і залученню користувачів.',
        identityIndex: '04 — айдентика та ілюстрації',
        identityTitle: 'Айдентика та ілюстрації',
        identityText: 'Проєкт створено у співпраці з ілюстратором, який розробив власних персонажів, промо-арт і візуальні матеріали спеціально для PandaWin.',
        roleDesignLabel: 'UI/UX дизайн',
        roleIllustrationLabel: 'ілюстрації',
        roleIllustrationValue: 'Авторські ілюстрації художника-партнера',
        scopeIndex: '05 — обсяг і результати',
        scopeTitle: 'Обсяг і результати',
        scopeLayouts: 'Макетів для десктопу та мобільних',
        scopeModals: 'Станів модальних вікон і оверлеїв',
        scopeResponsiveValue: 'Адаптивність',
        scopeResponsive: 'Досвід для десктопу та мобільних',
        scopeCustomValue: 'Авторські',
        scopeCustom: 'Ілюстрації та візуальні матеріали',
        finalIndex: '06 — підсумок',
        finalTitle: 'Підсумок',
        finalText: 'Результат — цілісна адаптивна дизайн-система, що поєднує складний функціонал казино, послідовний користувацький досвід і унікальну візуальну айдентику.',
        backToWorks: 'назад до проєктів',
        soonKicker: 'кейс у роботі',
        soonTitle: 'незабаром',
        soonText: 'Повна історія PandaWin, від перших ескізів до фінальних екранів, готується. А поки подивіться інші проєкти нижче.',
        altDesktop: 'Десктопний інтерфейс PandaWin',
        altMobile1: 'Мобільний інтерфейс PandaWin, екран перший',
        altMobile2: 'Мобільний інтерфейс PandaWin, екран другий',
        altGames: 'Ігрове лобі та ігрові функції PandaWin',
        altIllustration1: 'Авторська ілюстрація персонажа PandaWin',
        altIllustration2: 'Промо-арт PandaWin',
        altModals: 'Модальні вікна та оверлеї PandaWin',
        altFinal: 'Фінальний огляд дизайну PandaWin',
      },
    },
  },
  1: {
    pageUrl: 'case-mrbone.html',
    image: 'assets/case-1.avif',
    visitUrl: 'mrbone/',
    copy: {
      en: {
        pageTitle: 'MR.BONE — Jack Milka',
        caseTitle: 'MR.BONE',
        caseKicker: 'NFT collection website design & development',
        caseDescription: 'An immersive digital home for a character-led NFT collection, combining cinematic storytelling, collectible art and a bold interactive experience.',
        skills: 'Art direction · UX/UI design · 3D integration · Motion · Front-end direction',
        imageAlt: 'Full website design for MR.BONE',
      },
      uk: {
        pageTitle: 'MR.BONE — Jack Milka',
        caseTitle: 'MR.BONE',
        caseKicker: 'Дизайн і розробка сайту NFT-колекції',
        caseDescription: 'Імерсивна цифрова платформа для персонажної NFT-колекції, що поєднує кінематографічний сторітелінг, колекційне мистецтво та сміливий інтерактивний досвід.',
        skills: 'Артдирекшн · UX/UI дизайн · 3D-інтеграція · Моушн · Артдирекшн розробки',
        imageAlt: 'Повний дизайн вебсайту MR.BONE',
      },
    },
  },
  2: {
    pageUrl: 'case-storm-traffic.html',
    image: 'assets/case-2.avif',
    visitUrl: 'storm-traffic/',
    copy: {
      en: {
        pageTitle: 'Storm Traffic — Jack Milka',
        caseTitle: 'Storm Traffic',
        caseKicker: 'Affiliate platform design & development',
        caseDescription: 'A high-energy recruitment and brand platform for an international affiliate marketing team, built to communicate scale, ambition and performance.',
        skills: 'Strategy · UX/UI design · Illustration · Motion · Front-end direction',
        imageAlt: 'Full website design for Storm Traffic',
      },
      uk: {
        pageTitle: 'Storm Traffic — Jack Milka',
        caseTitle: 'Storm Traffic',
        caseKicker: 'Дизайн і розробка affiliate-платформи',
        caseDescription: 'Динамічна рекрутингова та бренд-платформа для міжнародної affiliate-команди, створена для передачі масштабу, амбіцій і результативності.',
        skills: 'Стратегія · UX/UI дизайн · Ілюстрація · Моушн · Артдирекшн розробки',
        imageAlt: 'Повний дизайн вебсайту Storm Traffic',
      },
    },
  },
  3: {
    pageUrl: 'case-black-ring.html',
    image: 'assets/case-3.avif',
    visitUrl: 'blackring/',
    copy: {
      en: {
        pageTitle: 'Black Ring — Jack Milka',
        caseTitle: 'Black Ring',
        caseKicker: 'Brand website design & development',
        caseDescription: 'A dark, high-impact corporate website for an entertainment marketing company, translating its competitive focus into a confident digital identity.',
        skills: 'Brand direction · UX/UI design · 3D integration · Motion · Front-end direction',
        imageAlt: 'Full website design for Black Ring',
      },
      uk: {
        pageTitle: 'Black Ring — Jack Milka',
        caseTitle: 'Black Ring',
        caseKicker: 'Дизайн і розробка брендового вебсайту',
        caseDescription: 'Темний виразний корпоративний сайт для маркетингової компанії у сфері розваг, що перетворює її конкурентний фокус на впевнену цифрову айдентику.',
        skills: 'Бренд-дирекшн · UX/UI дизайн · 3D-інтеграція · Моушн · Артдирекшн розробки',
        imageAlt: 'Повний дизайн вебсайту Black Ring',
      },
    },
  },
  4: {
    pageUrl: 'case-serenity.html',
    image: 'assets/serenity-case.jpg?v=20261031',
    visitUrl: 'serenity/',
    copy: {
      en: {
        pageTitle: 'Serenity — Jack Milka',
        caseTitle: 'Serenity',
        caseKicker: 'Consultancy website design & development',
        caseDescription: 'A clear, structured digital platform for an international consultancy, making complex registration and legal services easier to understand and access.',
        skills: 'Research · Information architecture · UX/UI design · Design system · Front-end direction',
        imageAlt: 'Full website design for Serenity',
      },
      uk: {
        pageTitle: 'Serenity — Jack Milka',
        caseTitle: 'Serenity',
        caseKicker: 'Дизайн і розробка сайту консалтингової компанії',
        caseDescription: 'Зрозуміла структурована цифрова платформа для міжнародної консалтингової компанії, що спрощує сприйняття та доступ до реєстраційних і юридичних послуг.',
        skills: 'Дослідження · Інформаційна архітектура · UX/UI дизайн · Дизайн-система · Артдирекшн розробки',
        imageAlt: 'Повний дизайн вебсайту Serenity',
      },
    },
  },
  5: {
    pageUrl: 'case-kowalski.html',
    image: 'assets/case-5.avif',
    visitUrl: 'Kowalski%20%26%20Partners/',
    copy: {
      en: {
        pageTitle: 'Kowalski & Partners — Jack Milka',
        caseTitle: 'Kowalski & Partners',
        caseKicker: 'Website design & development',
        caseDescription: 'A digital platform for a full-service law firm, translating authority, clarity and trust into a modern high-performance website.',
        skills: 'Research · UX/UI design · Design system · Motion · Front-end direction',
        imageAlt: 'Full website design for Kowalski & Partners',
      },
      uk: {
        pageTitle: 'Kowalski & Partners — Jack Milka',
        caseTitle: 'Kowalski & Partners',
        caseKicker: 'Дизайн і розробка вебсайту',
        caseDescription: 'Цифрова платформа для юридичної компанії повного циклу, що перетворює авторитет, ясність і довіру на сучасний високопродуктивний вебсайт.',
        skills: 'Дослідження · UX/UI дизайн · Дизайн-система · Моушн · Артдирекшн розробки',
        imageAlt: 'Повний дизайн вебсайту Kowalski & Partners',
      },
    },
  },
  6: {
    pageUrl: 'case-azerux.html',
    image: 'assets/azerux/case.jpg?v=20261031',
    visitUrl: 'azerux/',
    copy: {
      en: {
        pageTitle: 'Azerux — Jack Milka',
        caseTitle: 'Azerux',
        caseKicker: 'Cybersecurity services website design',
        caseDescription: 'A dark, technology-driven website for a cybersecurity company, presenting DDoS protection and security services with clarity, depth and confidence.',
        skills: 'Art direction · UX/UI design · Information architecture · Design system',
        imageAlt: 'Full website design for Azerux',
      },
      uk: {
        pageTitle: 'Azerux — Jack Milka',
        caseTitle: 'Azerux',
        caseKicker: 'Дизайн сайту сервісів кібербезпеки',
        caseDescription: 'Темний технологічний сайт для компанії з кібербезпеки, що чітко й упевнено представляє захист від DDoS-атак і безпекові сервіси.',
        skills: 'Артдирекшн · UX/UI дизайн · Інформаційна архітектура · Дизайн-система',
        imageAlt: 'Повний дизайн вебсайту Azerux',
      },
    },
  },
};

// Standalone case pages declare their project on <body>; case.html reads ?project=.
const requestedProject = document.body.dataset.caseProject
  || String(Number.parseInt(new URLSearchParams(window.location.search).get('project') || '', 10));
const activeProjectKey = Object.hasOwn(CASE_PROJECTS, requestedProject) ? requestedProject : '5';
const activeProject = CASE_PROJECTS[activeProjectKey];

const CASE_TRANSLATIONS = {
  "en": {
    navAwards: 'awards',
    "navAbout": "about me",
    "navWorks": 'projects',
    "navContact": "contact me",
    "navMenu": "menu",
    "back": "back",
    "toolsSkillsLabel": "tools & skills",
    "footerTitle": "Have a project in mind? Let's make it happen.",
    "offerTitle": "Like this project?",
    "offerDescription": "Let’s build something just as strong for you.",
    "startProject": "let's work together",
    "visitSite": "visit this site",
    "relatedTitle": "You may also like",
    "relatedIntro": "More projects from the portfolio, one click away.",
    "worksCta": "your project could be next",
    "formName": "name",
    "formEmail": "email",
    "formDetails": "project details",
    "formRequest": "request",
    "navSkills": "skills",
    "navExperience": "experience",
    "formSuccess": "Request sent. I'll get back to you soon.",
    "formError": "I could not send your request. Please try again or contact me via Telegram or WhatsApp.",
    "formRequired": "Please complete all three fields and enter a valid email address.",
    "formNotice": "Your information will be used to respond to your inquiry. Learn more in the <a href=\"../privacy-policy/\" target=\"_blank\" rel=\"noopener\">Privacy Policy</a>.",
    "formSending": "sending…",
    "telegramContact": "Contact Jack Milka on Telegram, @EugeneMilka",
    "whatsappContact": "Contact Jack Milka on WhatsApp, +380 73 826 53 54",
    "language": "Language",
    "primaryNavigation": "Primary navigation",
    "projectRequest": "Project request",
    "close": "Close",
    "socialMedia": "Social media",
    "privacyPolicy": "Privacy Policy",
    "legalInformation": "Legal Information",
    "cookieSettings": "Cookie Settings",
    "finalButton": "get in touch"
  },
  "uk": {
    navAwards: 'нагороди',
    "navAbout": "про мене",
    "navWorks": 'проєкти',
    "navContact": "зв’язатися",
    "navMenu": "меню",
    "back": "назад",
    "toolsSkillsLabel": "інструменти та навички",
    "footerTitle": "Маєте ідею проєкту? Нумо втілимо її разом.",
    "offerTitle": "Сподобався проєкт?",
    "offerDescription": "Давайте створимо для вас такий самий сильний продукт.",
    "startProject": "працюймо разом",
    "visitSite": "переглянути сайт",
    "relatedTitle": "Вам також може сподобатися",
    "relatedIntro": "Інші проєкти з портфоліо — в один клік.",
    "worksCta": "наступним може бути ваш проєкт",
    "formName": "ім’я",
    "formEmail": "електронна пошта",
    "formDetails": "деталі проєкту",
    "formRequest": "надіслати",
    "navSkills": "навички",
    "navExperience": "досвід",
    "formSuccess": "Заявку надіслано. Я зв’яжуся з вами найближчим часом.",
    "formError": "Не вдалося надіслати заявку. Спробуйте ще раз або напишіть мені в Telegram чи WhatsApp.",
    "formRequired": "Заповніть усі три поля та вкажіть коректну електронну адресу.",
    "formNotice": "Ваші дані будуть використані для відповіді на ваш запит. Докладніше — у <a href=\"../privacy-policy/\" target=\"_blank\" rel=\"noopener\">Політиці конфіденційності</a>.",
    "formSending": "надсилаю…",
    "telegramContact": "Написати Jack Milka в Telegram, @EugeneMilka",
    "whatsappContact": "Написати Jack Milka у WhatsApp, +380 73 826 53 54",
    "language": "Мова",
    "primaryNavigation": "Основна навігація",
    "projectRequest": "Заявка на проєкт",
    "close": "Закрити",
    "socialMedia": "Соціальні мережі",
    "privacyPolicy": "Політика конфіденційності",
    "legalInformation": "Юридична інформація",
    "cookieSettings": "Налаштування cookie",
    "finalButton": "зв’язатися"
  }
};

const languagePreferenceKey = 'jack-milka-language';
let activeLanguage = 'en';

try {
  const storedLanguage = localStorage.getItem(languagePreferenceKey);
  if (storedLanguage === 'uk' || storedLanguage === 'en') {
    activeLanguage = storedLanguage;
  } else {
    activeLanguage = 'en';
  }
} catch {
  activeLanguage = 'en';
}

const applyCaseLanguage = () => {
  const strings = {
    ...CASE_TRANSLATIONS[activeLanguage],
    ...activeProject.copy[activeLanguage],
  };
  document.documentElement.lang = activeLanguage;
  document.title = strings.pageTitle;
  const publishedUrl = new URL(activeProject.pageUrl || `case.html?project=${activeProjectKey}`, 'https://mlkdesign.github.io/milka-cv/');
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', publishedUrl.href);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content', publishedUrl.href);
  document.querySelector('meta[name="description"]')?.setAttribute('content', strings.caseDescription);
  ['og:title', 'twitter:title'].forEach((name) => document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.setAttribute('content', strings.pageTitle));
  ['og:description', 'twitter:description'].forEach((name) => document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.setAttribute('content', strings.caseDescription));
  [['.nav, .mobile-menu-modal, .mobile-menu-modal__links', 'primaryNavigation'], ['.language-switcher', 'language'], ['.form-modal', 'projectRequest'], ['.form-modal__close, .mobile-menu-modal__close, .case-offer__close', 'close'], ['.form-modal__contacts', 'socialMedia'], ['.social-link--telegram, .contact-tile--telegram', 'telegramContact'], ['.social-link--whatsapp, .contact-tile--whatsapp', 'whatsappContact']].forEach(([selector, key]) => {
    document.querySelectorAll(selector).forEach((el) => el.setAttribute('aria-label', strings[key]));
  });

  document.querySelectorAll('[data-case-i18n]').forEach((element) => {
    const value = strings[element.dataset.caseI18n];
    if (value) element.textContent = value;
  });
  document.querySelectorAll('[data-case-i18n-html]').forEach((element) => {
    const value = strings[element.dataset.caseI18nHtml];
    if (value) element.innerHTML = value;
  });
  document.querySelectorAll('[data-language]').forEach((button) => {
    const selected = button.dataset.language === activeLanguage;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });

  const caseImage = document.querySelector('[data-case-image]');
  if (caseImage) {
    caseImage.src = activeProject.image;
    caseImage.alt = strings.imageAlt;
  }
  document.querySelectorAll('[data-case-i18n-aria]').forEach((element) => {
    const label = strings[element.dataset.caseI18nAria];
    if (label) element.setAttribute('aria-label', label);
  });

  document.querySelectorAll('[data-case-i18n-alt]').forEach((image) => {
    const value = strings[image.dataset.caseI18nAlt];
    if (value) image.alt = value;
  });
  // The offer and the link beside the CTA both open the project's site in a new tab.
  document.querySelectorAll('[data-case-visit]').forEach((visitLink) => {
    if (activeProject.visitUrl === null) visitLink.remove();
    else visitLink.href = activeProject.visitUrl || activeProject.image;
  });
  renderCaseChips();
};

// Tools & skills as chips, styled like the home page service chips but standing in rows.
// The translated source lines stay in the page (hidden); every language switch rebuilds the chips.
function renderCaseChips() {
  document.querySelectorAll('.case-meta dd').forEach((dd) => {
    dd.querySelector('.case-chips-wrap')?.remove();
    const sources = Array.from(dd.querySelectorAll(':scope > span'));
    if (!sources.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'case-chips-wrap';
    const list = document.createElement('ul');
    list.className = 'case-chips';
    sources.forEach((source) => {
      source.classList.add('case-meta__source');
      source.textContent.split('·').map((item) => item.trim()).filter(Boolean).forEach((item) => {
        const chip = document.createElement('li');
        chip.className = 'case-chip';
        chip.textContent = item;
        list.append(chip);
      });
    });
    wrap.append(list);
    dd.append(wrap);
  });
}

// Near the cursor a chip glows orange from inside (the closer, the brighter) and steps
// away from it by up to 12 px.
if (pointerFine && !prefersReducedMotion) {
  const CHIP_GLOW_RADIUS = 130;
  const CHIP_PUSH_RADIUS = 110;
  const CHIP_PUSH_MAX = 12;
  let chipFrame = 0;
  let chipPointer = null;
  const updateChips = () => {
    chipFrame = 0;
    document.querySelectorAll('.case-chip').forEach((chip) => {
      let glow = 0;
      let dx = 0;
      let dy = 0;
      if (chipPointer) {
        // Layout position without the current push, so the chip does not chase itself.
        const rect = chip.getBoundingClientRect();
        const cx = rect.left + rect.width / 2 - (Number(chip.dataset.px) || 0);
        const cy = rect.top + rect.height / 2 - (Number(chip.dataset.py) || 0);
        const vx = cx - chipPointer.x;
        const vy = cy - chipPointer.y;
        // Distance to the chip's edge, not its centre, so long chips react along their length.
        const ex = Math.max(0, Math.abs(vx) - rect.width / 2);
        const ey = Math.max(0, Math.abs(vy) - rect.height / 2);
        const distance = Math.hypot(ex, ey);
        glow = Math.max(0, 1 - distance / CHIP_GLOW_RADIUS) ** 1.5;
        const push = Math.max(0, 1 - distance / CHIP_PUSH_RADIUS) * CHIP_PUSH_MAX;
        const length = Math.hypot(vx, vy) || 1;
        dx = (vx / length) * push;
        dy = (vy / length) * push;
      }
      chip.dataset.px = dx.toFixed(1);
      chip.dataset.py = dy.toFixed(1);
      chip.style.transform = dx || dy ? `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` : '';
      chip.style.setProperty('--glow', glow.toFixed(2));
    });
  };
  window.addEventListener('pointermove', (event) => {
    chipPointer = { x: event.clientX, y: event.clientY };
    if (!chipFrame) chipFrame = requestAnimationFrame(updateChips);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    chipPointer = null;
    if (!chipFrame) chipFrame = requestAnimationFrame(updateChips);
  });
}

applyCaseLanguage();

document.querySelectorAll('[data-language]').forEach((button) => {
  button.addEventListener('click', () => {
    const nextLanguage = button.dataset.language;
    if (nextLanguage === activeLanguage) return;
    try {
      localStorage.setItem(languagePreferenceKey, nextLanguage);
    } catch {
      // The language still updates for browsers with restricted storage.
    }
    window.scrollTo(0, 0);
    window.location.reload();
  });
});

const cursorDot = document.querySelector('.cursor-dot');
const cursorEllipse = document.querySelector('.cursor-ellipse');

if (pointerFine && cursorDot && cursorEllipse) {
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  let cursorFrame = 0;

  const renderCursor = () => {
    current.x += (target.x - current.x) * 0.12;
    current.y += (target.y - current.y) * 0.12;
    cursorEllipse.style.left = `${current.x}px`;
    cursorEllipse.style.top = `${current.y}px`;
    const moving = Math.abs(target.x - current.x) > 0.05
      || Math.abs(target.y - current.y) > 0.05;
    cursorFrame = moving ? requestAnimationFrame(renderCursor) : 0;
  };

  window.addEventListener('pointermove', (event) => {
    target.x = event.clientX;
    target.y = event.clientY;
    cursorDot.style.left = `${event.clientX}px`;
    cursorDot.style.top = `${event.clientY}px`;
    if (!cursorFrame) cursorFrame = requestAnimationFrame(renderCursor);
  }, { passive: true });

  document.querySelectorAll('a, button, input, textarea, select').forEach((element) => {
    element.addEventListener('mouseenter', () => {
      if (element.matches('[data-language].is-active')) return;
      document.body.classList.add('is-interactive');
    });
    element.addEventListener('mouseleave', () => document.body.classList.remove('is-interactive'));
  });
}

let lenis = null;
let lenisFrame = 0;
const renderLenis = (time) => {
  if (!lenis) {
    lenisFrame = 0;
    return;
  }
  lenis.raf(time);
  lenisFrame = requestAnimationFrame(renderLenis);
};

const setCaseScrollMode = () => {
  const shouldSmooth = !mqMobile.matches && !prefersReducedMotion;
  if (shouldSmooth && !lenis) {
    lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
      wheelMultiplier: 0.3,
      syncTouch: false,
    });
    lenisFrame = requestAnimationFrame(renderLenis);
  } else if (!shouldSmooth && lenis) {
    cancelAnimationFrame(lenisFrame);
    lenisFrame = 0;
    lenis.destroy();
    lenis = null;
  }
};

setCaseScrollMode();
mqMobile.addEventListener('change', setCaseScrollMode);

const initialTransition = document.querySelector('.page-transition');
let resolveCaseReady;
const caseReady = new Promise((resolve) => {
  resolveCaseReady = resolve;
});

const caseCopy = document.querySelector('.case-info__copy');
if (caseCopy) {
  caseCopy.classList.add('has-sequence');
  caseCopy.addEventListener('animationend', (event) => {
    if (event.target.classList.contains('case-actions')) caseCopy.classList.add('is-sequence-done');
  });
  caseReady.then(() => {
    requestAnimationFrame(() => caseCopy.classList.add('is-sequence-visible'));
  });
}

const waitForImage = (image) => new Promise((resolve) => {
  if (!image) {
    resolve();
    return;
  }
  const finish = () => {
    if (typeof image.decode === 'function') image.decode().catch(() => undefined).then(resolve);
    else resolve();
  };
  if (image.complete) finish();
  else {
    image.addEventListener('load', finish, { once: true });
    image.addEventListener('error', resolve, { once: true });
  }
});

Promise.all([
  document.fonts?.ready || Promise.resolve(),
  waitForImage(document.querySelector('.case-visual img')),
]).then(() => {
  if (!initialTransition || prefersReducedMotion) {
    initialTransition?.remove();
    forceThemeColor();
    resolveCaseReady();
    return;
  }

  initialTransition.getBoundingClientRect();
  initialTransition.classList.remove('is-covered');
  initialTransition.classList.add('is-opening');
  window.setTimeout(() => {
    initialTransition.remove();
    forceThemeColor();
    resolveCaseReady();
  }, 1160);
});

const splitReveal = (element) => {
  if (!element || element.dataset.revealReady === 'true') return;
  const fragment = document.createDocumentFragment();
  const nodes = Array.from(element.childNodes);
  const letters = Math.max(1, (element.textContent || '').replace(/\s+/g, '').length);
  const stagger = Math.min(0.03, 1.2 / letters);
  let index = 0;

  nodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      (node.textContent || '').split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/\s/.test(part)) {
          fragment.appendChild(document.createTextNode(part));
          return;
        }
        const word = document.createElement('span');
        word.className = 'word';
        [...part].forEach((character) => {
          const char = document.createElement('span');
          char.className = 'char';
          char.textContent = character;
          char.style.transitionDelay = `${index * stagger}s`;
          index += 1;
          word.appendChild(char);
        });
        fragment.appendChild(word);
      });
    } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BR') {
      fragment.appendChild(node.cloneNode(false));
    }
  });

  element.replaceChildren(fragment);
  element.dataset.revealReady = 'true';
};

document.querySelectorAll('[data-reveal]').forEach((element) => {
  splitReveal(element);
  const reveal = () => {
    if (element.dataset.revealTriggered === 'true') return;
    element.dataset.revealTriggered = 'true';
    element.classList.add('is-revealing');
    requestAnimationFrame(() => {
      element.classList.add('is-visible');
      window.setTimeout(() => {
        element.classList.remove('is-revealing');
        element.classList.add('is-revealed');
      }, 2100);
    });
  };

  if (prefersReducedMotion) {
    reveal();
  } else if (element.dataset.revealOn === 'load') {
    caseReady.then(reveal);
  } else {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      reveal();
      observer.disconnect();
    }, { threshold: 0.35 });
    observer.observe(element);
  }
});

document.querySelectorAll('[data-case-fade]').forEach((element) => {
  if (prefersReducedMotion) return;
  element.classList.add('is-fade-pending');
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    element.classList.add('is-fade-visible');
    observer.disconnect();
  }, { threshold: 0.15 });
  observer.observe(element);
});

const createPageTransition = () => {
  const transition = document.createElement('div');
  transition.className = 'page-transition';
  transition.setAttribute('aria-hidden', 'true');
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < 8; index += 1) {
    const step = document.createElement('span');
    step.className = 'page-transition__step';
    step.style.setProperty('--i', String(index));
    fragment.appendChild(step);
  }
  transition.appendChild(fragment);
  document.body.appendChild(transition);
  return transition;
};

const clearPageTransitionState = () => {
  document.body.classList.remove('is-page-transitioning');
  document.querySelectorAll('.page-transition').forEach((transition) => transition.remove());
};

window.addEventListener('pagehide', clearPageTransitionState);
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  clearPageTransitionState();
  lenis?.resize();
  lenis?.start();
});

const navigateWithTransition = (destination) => {
  if (prefersReducedMotion) {
    window.location.assign(destination);
    return;
  }
  lenis?.stop();
  const transition = createPageTransition();
  transition.getBoundingClientRect();
  transition.classList.add('is-closing');
  window.setTimeout(() => window.location.assign(destination), 1160);
};

document.querySelectorAll('[data-page-transition], a[href^="index.html"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (
      event.defaultPrevented
      || (typeof event.button === 'number' && event.button !== 0)
      || event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.altKey
    ) return;
    event.preventDefault();
    navigateWithTransition(link.href);
  });
});

const mobileMenuModal = document.querySelector('.mobile-menu-modal');
const mobileMenuToggle = document.querySelector('.site-header .nav-toggle');

if (mobileMenuModal && mobileMenuToggle) {
  const mobileMenuClose = mobileMenuModal.querySelector('.mobile-menu-modal__close');
  const mobileMenuLinks = Array.from(mobileMenuModal.querySelectorAll(
    '.mobile-menu-modal__top .brand, .mobile-menu-modal__links a',
  ));
  const MOBILE_MENU_TRANSITION_MS = prefersReducedMotion ? 0 : 780;
  let mobileMenuTimer = 0;
  let mobileMenuOpen = false;

  mobileMenuModal.inert = true;

  const finishMobileMenuClose = (restoreFocus) => {
    mobileMenuModal.classList.remove('is-mounted');
    mobileMenuModal.setAttribute('aria-hidden', 'true');
    mobileMenuModal.inert = true;
    if (restoreFocus) mobileMenuToggle.focus({ preventScroll: true });
  };

  const closeMobileMenu = ({ immediate = false, restoreFocus = true } = {}) => {
    if (!mobileMenuOpen && !mobileMenuModal.classList.contains('is-mounted')) return;
    clearTimeout(mobileMenuTimer);
    mobileMenuOpen = false;
    mobileMenuModal.classList.remove('is-open');
    document.body.classList.remove('mobile-menu-open');

    if (immediate || MOBILE_MENU_TRANSITION_MS === 0) {
      finishMobileMenuClose(restoreFocus);
    } else {
      mobileMenuTimer = window.setTimeout(
        () => finishMobileMenuClose(restoreFocus),
        MOBILE_MENU_TRANSITION_MS,
      );
    }
  };

  const openMobileMenu = () => {
    if (!mqMobile.matches || mobileMenuOpen) return;
    clearTimeout(mobileMenuTimer);
    mobileMenuOpen = true;
    mobileMenuModal.inert = false;
    mobileMenuModal.setAttribute('aria-hidden', 'false');
    mobileMenuModal.classList.add('is-mounted');
    document.body.classList.add('mobile-menu-open');
    requestAnimationFrame(() => {
      mobileMenuModal.classList.add('is-open');
      mobileMenuClose?.focus({ preventScroll: true });
    });
  };

  mobileMenuToggle.addEventListener('click', openMobileMenu);
  mobileMenuClose?.addEventListener('click', () => closeMobileMenu());
  mobileMenuLinks.forEach((link) => {
    link.addEventListener('click', () => {
      closeMobileMenu({ immediate: link.hasAttribute('data-open-form'), restoreFocus: false });
    });
  });

  document.addEventListener('keydown', (event) => {
    if (!mobileMenuOpen) return;
    if (event.key === 'Escape') {
      closeMobileMenu();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = Array.from(mobileMenuModal.querySelectorAll('a[href], button:not([disabled])'))
      .filter((element) => element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  mqMobile.addEventListener('change', (event) => {
    if (!event.matches) closeMobileMenu({ immediate: true, restoreFocus: false });
  });
}

// "You may also like": every case except the open one, scrolled sideways with the arrows like Selected works.
const relatedWorks = document.querySelector('.works--related');
if (relatedWorks) {
  relatedWorks.querySelector(`.work-card[data-case-key="${activeProjectKey}"]`)?.remove();
  const relatedViewport = relatedWorks.querySelector('.works-viewport');
  const relatedTrack = relatedWorks.querySelector('.works-track');
  const relatedTitle = relatedWorks.querySelector('.works-title');
  const relatedInner = relatedWorks.querySelector('.works-inner');
  const relatedCards = [...relatedWorks.querySelectorAll('.work-card')];
  const relatedPrev = relatedWorks.querySelector('.works-arrow--prev');
  const relatedNext = relatedWorks.querySelector('.works-arrow--next');
  const relatedStep = () => relatedCards[0].getBoundingClientRect().width + (Number.parseFloat(getComputedStyle(relatedTrack).columnGap) || 0);
  const renderRelatedControls = () => {
    const maxScroll = Math.max(0, relatedViewport.scrollWidth - relatedViewport.clientWidth);
    relatedPrev.disabled = relatedViewport.scrollLeft <= 0.5;
    relatedNext.disabled = relatedViewport.scrollLeft >= maxScroll - 0.5;
  };
  // The first card lines up with the title on desktop and with the page edge on phones.
  const measureRelated = () => {
    const start = mqMobile.matches
      ? Number.parseFloat(getComputedStyle(relatedInner).paddingLeft) || 0
      : relatedTitle.getBoundingClientRect().left;
    relatedTrack.style.setProperty('--works-start-offset', `${start}px`);
    renderRelatedControls();
  };
  const behavior = prefersReducedMotion ? 'auto' : 'smooth';
  relatedPrev.addEventListener('click', () => relatedViewport.scrollBy({ left: -relatedStep(), behavior }));
  relatedNext.addEventListener('click', () => relatedViewport.scrollBy({ left: relatedStep(), behavior }));
  relatedViewport.addEventListener('scroll', renderRelatedControls, { passive: true });
  window.addEventListener('resize', measureRelated);
  measureRelated();
  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    relatedCards.forEach((card) => card.classList.add('is-in'));
  } else {
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      relatedCards.forEach((card) => card.classList.add('is-in'));
      observer.disconnect();
    }, { threshold: 0.2 }).observe(relatedWorks);
  }
}

const caseOffer = document.querySelector('.case-offer');
const caseOfferClose = caseOffer?.querySelector('.case-offer__close');
// The offer slides in once the visitor has scrolled through 70 % of the case.
let caseOfferDismissed = false;
caseReady.then(() => {
  if (!caseOffer) return;
  let frame = 0;
  const check = () => {
    frame = 0;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    if (caseOfferDismissed || scrollable <= 0 || window.scrollY / scrollable < 0.7) return;
    caseOffer.classList.add('is-visible');
    caseOffer.setAttribute('aria-hidden', 'false');
    window.removeEventListener('scroll', onScroll);
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(check);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  check();
});
caseOfferClose?.addEventListener('click', () => {
  caseOfferDismissed = true;
  caseOffer.classList.remove('is-visible');
  caseOffer.setAttribute('aria-hidden', 'true');
});

const pixelsSection = document.querySelector('.pixels');
const pixelsCanvas = pixelsSection?.querySelector('.pixels-canvas');

if (pixelsSection && pixelsCanvas) {
  const PIXEL_SIZE = 16;
  const PIXEL_GAP = 4;
  const PIXEL_STEP = PIXEL_SIZE + PIXEL_GAP;
  const PIXEL_FADE_DURATION = 1000;
  const PIXEL_LOGO_HEIGHT = 7;
  const GLYPHS = {
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
    N: ['10001', '11001', '11001', '10101', '10011', '10011', '10001'],
    J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
    ' ': ['000', '000', '000', '000', '000', '000', '000'],
    M: ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    '.': ['00', '00', '00', '00', '00', '11', '11'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  };

  const buildLogo = (text) => {
    const cells = new Set();
    let width = 0;
    [...text].forEach((character, characterIndex) => {
      const glyph = GLYPHS[character];
      glyph.forEach((row, rowIndex) => {
        [...row].forEach((value, colIndex) => {
          if (value === '1') cells.add(`${width + colIndex},${rowIndex}`);
        });
      });
      width += glyph[0].length + (characterIndex < text.length - 1 ? 1 : 0);
    });
    return { cells, width };
  };

  const logos = {
    desktop: buildLogo('MLK.DESIGN'),
    mobile: buildLogo('MLK.DESIGN'),
  };
  const context = pixelsCanvas.getContext('2d', { alpha: true });
  const accentValue = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const accentNumber = Number.parseInt(accentValue.replace('#', ''), 16);
  const accent = {
    r: Number.isFinite(accentNumber) ? (accentNumber >> 16) & 255 : 255,
    g: Number.isFinite(accentNumber) ? (accentNumber >> 8) & 255 : 90,
    b: Number.isFinite(accentNumber) ? accentNumber & 255 : 31,
  };
  const pointer = { active: false, hasPosition: false, x: 0, y: 0, index: -1 };
  let activeLogo = logos.desktop;
  let cssWidth = 0;
  let cssHeight = 0;
  let columns = 0;
  let rows = 0;
  let offsetX = 0;
  let offsetY = 0;
  let baseAlphas = new Float32Array(0);
  let heat = new Float32Array(0);
  let pixelFrame = 0;
  let previousTime = 0;

  const isLogoCell = (col, row) => {
    const logoColumns = columns - 2;
    const logoRows = rows - 2;
    const logoCol = col - 1;
    const logoRow = row - 1;
    if (
      logoColumns <= 0
      || logoRows <= 0
      || logoCol < 0
      || logoCol >= logoColumns
      || logoRow < 0
      || logoRow >= logoRows
    ) return false;
    const sourceCol = Math.min(activeLogo.width - 1, Math.floor((logoCol / logoColumns) * activeLogo.width));
    const sourceRow = Math.min(PIXEL_LOGO_HEIGHT - 1, Math.floor((logoRow / logoRows) * PIXEL_LOGO_HEIGHT));
    return activeLogo.cells.has(`${sourceCol},${sourceRow}`);
  };

  const getCellIndex = (x, y) => {
    const localX = x - offsetX;
    const localY = y - offsetY;
    if (localX < 0 || localY < 0) return -1;
    const col = Math.floor(localX / PIXEL_STEP);
    const row = Math.floor(localY / PIXEL_STEP);
    if (col < 0 || col >= columns || row < 0 || row >= rows) return -1;
    if (localX - col * PIXEL_STEP >= PIXEL_SIZE || localY - row * PIXEL_STEP >= PIXEL_SIZE) return -1;
    return row * columns + col;
  };

  const drawPixels = (withHeat = false) => {
    if (!context) return;
    context.clearRect(0, 0, cssWidth, cssHeight);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const index = row * columns + col;
        const factor = withHeat ? heat[index] : 0;
        const baseAlpha = baseAlphas[index];
        context.fillStyle = factor > 0
          ? `rgba(${accent.r}, ${accent.g}, ${accent.b}, ${factor})`
          : `rgba(255, 255, 255, ${baseAlpha})`;
        context.fillRect(
          offsetX + col * PIXEL_STEP,
          offsetY + row * PIXEL_STEP,
          PIXEL_SIZE,
          PIXEL_SIZE,
        );
      }
    }
  };

  const heatPath = (startX, startY, endX, endY) => {
    const samples = Math.max(1, Math.ceil(Math.hypot(endX - startX, endY - startY) / 2));
    for (let sample = 0; sample <= samples; sample += 1) {
      const progress = sample / samples;
      const index = getCellIndex(
        startX + (endX - startX) * progress,
        startY + (endY - startY) * progress,
      );
      if (index >= 0) heat[index] = 1;
    }
  };

  const renderHeat = (time) => {
    pixelFrame = 0;
    const cooling = (previousTime ? Math.max(0, time - previousTime) : 0) / PIXEL_FADE_DURATION;
    previousTime = time;
    let maxHeat = 0;
    for (let index = 0; index < heat.length; index += 1) {
      if (pointer.active && index === pointer.index) heat[index] = 1;
      else if (heat[index] > 0) heat[index] = Math.max(0, heat[index] - cooling);
      maxHeat = Math.max(maxHeat, heat[index]);
    }
    drawPixels(true);
    if (pointer.active || maxHeat > 0.001) pixelFrame = requestAnimationFrame(renderHeat);
    else {
      heat.fill(0);
      previousTime = 0;
      drawPixels();
    }
  };

  const startHeat = () => {
    if (!pixelFrame) {
      previousTime = 0;
      pixelFrame = requestAnimationFrame(renderHeat);
    }
  };

  const resizePixels = () => {
    const rect = pixelsCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cssWidth = rect.width;
    cssHeight = rect.height;
    pixelsCanvas.width = Math.max(1, Math.round(cssWidth * dpr));
    pixelsCanvas.height = Math.max(1, Math.round(cssHeight * dpr));
    context?.setTransform(dpr, 0, 0, dpr, 0, 0);
    columns = Math.max(0, Math.floor((cssWidth + PIXEL_GAP) / PIXEL_STEP));
    rows = Math.max(0, Math.floor((cssHeight + PIXEL_GAP) / PIXEL_STEP));
    activeLogo = mqMobile.matches ? logos.mobile : logos.desktop;
    const gridWidth = columns ? columns * PIXEL_SIZE + (columns - 1) * PIXEL_GAP : 0;
    const gridHeight = rows ? rows * PIXEL_SIZE + (rows - 1) * PIXEL_GAP : 0;
    offsetX = (cssWidth - gridWidth) / 2;
    offsetY = (cssHeight - gridHeight) / 2;
    baseAlphas = new Float32Array(columns * rows);
    heat = new Float32Array(columns * rows);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        baseAlphas[row * columns + col] = isLogoCell(col, row) ? 0.1 : 0;
      }
    }
    pointer.index = getCellIndex(pointer.x, pointer.y);
    drawPixels(pointer.active);
  };

  if (pointerFine && !prefersReducedMotion) {
    const updatePointer = (event) => {
      const nextX = event.offsetX;
      const nextY = event.offsetY;
      if (pointer.hasPosition) heatPath(pointer.x, pointer.y, nextX, nextY);
      pointer.x = nextX;
      pointer.y = nextY;
      pointer.index = getCellIndex(nextX, nextY);
      if (pointer.index >= 0) heat[pointer.index] = 1;
      pointer.hasPosition = true;
    };
    pixelsCanvas.addEventListener('pointerenter', (event) => {
      pointer.active = true;
      pointer.hasPosition = false;
      updatePointer(event);
      startHeat();
    }, { passive: true });
    pixelsCanvas.addEventListener('pointermove', updatePointer, { passive: true });
    pixelsCanvas.addEventListener('pointerleave', () => {
      pointer.active = false;
      pointer.hasPosition = false;
      pointer.index = -1;
      startHeat();
    }, { passive: true });
  }

  new ResizeObserver(resizePixels).observe(pixelsSection);
  resizePixels();
}

const formModal = document.querySelector('.form-modal');

if (formModal) {
  const closeButton = formModal.querySelector('.form-modal__close');
  const requestForm = formModal.querySelector('.request-form');
  const firstField = requestForm?.querySelector('input, textarea');
  const transitionDuration = prefersReducedMotion ? 0 : 780;
  let open = false;
  let closeTimer = 0;
  let trigger = null;
  let lockedScrollY = 0;
  let usesFixedBodyLock = false;

  formModal.inert = true;

  const unlockScroll = () => {
    const restoreFixedBody = usesFixedBodyLock;
    if (restoreFixedBody) {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      document.body.style.overflow = '';
      window.scrollTo(0, lockedScrollY);
      usesFixedBodyLock = false;
    }
    if (lenis) {
      lenis.resize();
      if (restoreFixedBody) {
        lenis.scrollTo(lockedScrollY, { immediate: true, force: true });
      }
      lenis.start();
    }
  };

  const finishClose = () => {
    formModal.classList.remove('is-mounted');
    formModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('form-open');
    unlockScroll();
    trigger?.focus({ preventScroll: true });
    trigger = null;
  };

  const closeModal = () => {
    if (!open) return;
    open = false;
    formModal.inert = true;
    formModal.classList.remove('is-open');
    clearTimeout(closeTimer);
    if (transitionDuration) closeTimer = window.setTimeout(finishClose, transitionDuration);
    else finishClose();
  };

  const openModal = (nextTrigger) => {
    if (open) return;
    clearTimeout(closeTimer);
    open = true;
    trigger = nextTrigger;
    lockedScrollY = lenis?.scroll ?? window.scrollY;
    lenis?.stop();
    usesFixedBodyLock = mqMobile.matches;
    if (usesFixedBodyLock) {
      document.body.style.position = 'fixed';
      document.body.style.top = `-${lockedScrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
    }
    document.body.classList.add('form-open');
    formModal.inert = false;
    formModal.setAttribute('aria-hidden', 'false');
    formModal.classList.add('is-mounted');
    requestAnimationFrame(() => {
      formModal.classList.add('is-open');
      firstField?.focus({ preventScroll: true });
    });
  };

  document.querySelectorAll('[data-open-form]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      openModal(button);
    });
  });
  closeButton?.addEventListener('click', closeModal);
  const requestButton = requestForm?.querySelector('.request-btn');
  const requestStatus = requestForm?.querySelector('#request-status');
  let requestSubmitting = false;
  const setRequestButtonLabel = (text) => {
    requestButton?.querySelectorAll('.btn__line').forEach((line) => {
      line.textContent = text;
    });
  };

  const setRequestStatus = (message = '', state = '') => {
    if (!requestStatus) return;
    requestStatus.textContent = message;
    requestStatus.classList.toggle('is-success', state === 'success');
    requestStatus.classList.toggle('is-error', state === 'error');
  };

  requestForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (requestSubmitting) return;

    const strings = CASE_TRANSLATIONS[activeLanguage];
    setRequestStatus();

    if (!requestForm.checkValidity()) {
      setRequestStatus(strings.formRequired, 'error');
      requestForm.reportValidity();
      return;
    }

    window.portfolioAnalytics?.track('contact_form_submit');
    const submission = new FormData(requestForm);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);
    requestSubmitting = true;
    requestForm.setAttribute('aria-busy', 'true');
    if (requestButton) requestButton.disabled = true;
    setRequestButtonLabel(strings.formSending);

    try {
      const response = await fetch(requestForm.action, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: submission,
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      const rejected = Array.isArray(result?.errors) && result.errors.length > 0;
      if (!response.ok || rejected) throw new Error('Form submission failed');

      window.portfolioAnalytics?.track('generate_lead', { form_id: 'project_request' });
      requestForm.reset();
      setRequestStatus(strings.formSuccess, 'success');
    } catch {
      window.portfolioAnalytics?.track('contact_form_error', { form_id: 'project_request' });
      setRequestStatus(strings.formError, 'error');
    } finally {
      window.clearTimeout(timeoutId);
      requestSubmitting = false;
      requestForm.removeAttribute('aria-busy');
      if (requestButton) requestButton.disabled = false;
      setRequestButtonLabel(strings.formRequest);
    }
  });


  document.addEventListener('keydown', (event) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(formModal.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]), textarea')).filter((el) => el.getClientRects().length);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !formModal.contains(document.activeElement))) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !formModal.contains(document.activeElement))) {
      event.preventDefault(); first?.focus();
    }
  });
}

// Floating panels (case offer, cookie banner) stop above the orange closing block instead of covering it.
{
  const closingBlock = document.querySelector('.contact-cta');
  const coveringSurface = closingBlock?.previousElementSibling;
  if (closingBlock && coveringSurface) {
    // The variable is written on the panels themselves and only when it changes: written on <html>
    // it made the browser restyle the whole page on every scroll frame.
    const floatingPanels = document.querySelectorAll('.cookie-banner, .case-offer');
    let footerFrame = 0;
    let lastOverlap = -1;
    const updateFooterOverlap = () => {
      footerFrame = 0;
      const overlap = Math.round(Math.max(0, window.innerHeight - coveringSurface.getBoundingClientRect().bottom));
      if (overlap === lastOverlap) return;
      lastOverlap = overlap;
      floatingPanels.forEach((panel) => panel.style.setProperty('--footer-overlap', `${overlap}px`));
    };
    const scheduleFooterOverlap = () => {
      if (!footerFrame) footerFrame = requestAnimationFrame(updateFooterOverlap);
    };
    window.addEventListener('scroll', scheduleFooterOverlap, { passive: true });
    window.addEventListener('resize', scheduleFooterOverlap);
    // A case opened in a background tab is measured before its images load, while the page is still short;
    // measure again whenever the page changes height and when the tab comes to the front.
    window.addEventListener('load', scheduleFooterOverlap);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') updateFooterOverlap();
    });
    if ('ResizeObserver' in window) new ResizeObserver(scheduleFooterOverlap).observe(document.body);
    updateFooterOverlap();
  }
}
