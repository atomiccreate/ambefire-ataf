import { AccountMode, AppLanguage } from './types';

export interface LanguageOption {
  code: AppLanguage;
  nativeLabel: string;
  locale: string;
  aiLanguageName: string;
  dir?: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeLabel: 'English', locale: 'en-US', aiLanguageName: 'English', dir: 'ltr' },
  { code: 'es', nativeLabel: 'Español', locale: 'es-ES', aiLanguageName: 'Spanish', dir: 'ltr' },
  { code: 'fr', nativeLabel: 'Français', locale: 'fr-FR', aiLanguageName: 'French', dir: 'ltr' },
  { code: 'de', nativeLabel: 'Deutsch', locale: 'de-DE', aiLanguageName: 'German', dir: 'ltr' },
  { code: 'pt', nativeLabel: 'Português', locale: 'pt-BR', aiLanguageName: 'Portuguese', dir: 'ltr' },
  { code: 'it', nativeLabel: 'Italiano', locale: 'it-IT', aiLanguageName: 'Italian', dir: 'ltr' },
  { code: 'hi', nativeLabel: 'हिन्दी', locale: 'hi-IN', aiLanguageName: 'Hindi', dir: 'ltr' },
  { code: 'ja', nativeLabel: '日本語', locale: 'ja-JP', aiLanguageName: 'Japanese', dir: 'ltr' },
  { code: 'ko', nativeLabel: '한국어', locale: 'ko-KR', aiLanguageName: 'Korean', dir: 'ltr' },
  { code: 'zh', nativeLabel: '中文', locale: 'zh-CN', aiLanguageName: 'Chinese (Simplified)', dir: 'ltr' },
  { code: 'ar', nativeLabel: 'العربية', locale: 'ar-SA', aiLanguageName: 'Arabic', dir: 'rtl' },
];

export function getLanguageOption(code: AppLanguage): LanguageOption {
  return LANGUAGE_OPTIONS.find((l) => l.code === code) ?? LANGUAGE_OPTIONS[0];
}

export interface UiTranslations {
  nav: {
    chat: string;
    code: string;
    roasts: string;
    games: string;
    work: string;
    connect: string;
    family: string;
    themes: string;
    signInAccounts: string;
    switchTo: string;
    age: string;
    mode: string;
    language: string;
  };
  chat: {
    childSubtitle: string;
    workSubtitle: string;
    adultSubtitle: string;
    webSearchOn: string;
    webSearchOff: string;
    clear: string;
    heyUser: (name: string) => string;
    childEmptyDesc: (themeName: string) => string;
    workEmptyDesc: string;
    adultEmptyDesc: string;
    webSources: string;
    searchingThinking: string;
    thinking: string;
    childPlaceholder: (themeName: string) => string;
    workPlaceholder: string;
    adultPlaceholder: string;
    send: string;
    prompts: Record<AccountMode, string[]>;
  };
  roast: {
    title: string;
    childSub: string;
    workSub: string;
    adultSub: string;
    targetLabel: string;
    contextLabel: string;
    spiceLabel: string;
    generate: string;
    generating: string;
    savedTitle: string;
    savedCount: (count: number) => string;
    emptySaved: string;
  };
  work: {
    title: string;
    subtitle: string;
    outputSuffix: string;
    emptyOutput: string;
    drafting: string;
  };
  themes: {
    title: string;
  };
  code: {
    title: string;
    subtitle: string;
    generate: string;
    generating: string;
    copyCode: string;
    copied: string;
    download: string;
    preview: string;
    codeTab: string;
    historyTitle: string;
    emptyOutput: string;
  };
}

const EN_TRANSLATIONS: UiTranslations = {
  nav: {
    chat: 'AI Chat',
    code: 'Code',
    roasts: 'Roasts',
    games: 'Games',
    work: 'Work',
    connect: 'ATAF Connect',
    family: 'Family',
    themes: 'Themes',
    signInAccounts: 'Sign In / Accounts',
    switchTo: 'Switch to',
    age: 'Age',
    mode: 'MODE',
    language: 'Language',
  },
  chat: {
    childSubtitle: 'Kid-safe friendly companion with live web search',
    workSubtitle: 'Structured executive answers with live web search',
    adultSubtitle: 'Adaptive AI companion with live Google Search',
    webSearchOn: 'Web Search On',
    webSearchOff: 'Web Search Off',
    clear: 'Clear',
    heyUser: (name) => `Hey ${name}, I'm VEXEL AI`,
    childEmptyDesc: (themeName) =>
      `Hanging out in ${themeName} theme! Ask for stories, math help, or search the web safely.`,
    workEmptyDesc: 'Ready for executive summaries, drafts, math checks, and live web research.',
    adultEmptyDesc: 'Ask anything, solve math, search live web topics, or switch to Roast Studio and Games.',
    webSources: 'Web Sources',
    searchingThinking: 'Checking & searching the web...',
    thinking: 'VEXEL is thinking...',
    childPlaceholder: (themeName) => `Ask ${themeName}, try a math problem, or search the web...`,
    workPlaceholder: 'Ask VEXEL Work Assistant or search live info...',
    adultPlaceholder: 'Message VEXEL AI, ask math, or search the web...',
    send: 'Send',
    prompts: {
      child: [
        'Search the web for 3 amazing space discoveries this year!',
        'Tell me a funny 3-sentence story about a space burrito!',
        'What is 24 * 18 + 150?',
      ],
      adult: [
        'Search the web for today’s top technology and AI headlines.',
        'If I buy 4 tickets at $38.50 each with 8.5% tax, what is the total?',
        'Explain quantum computing like a sharp late-night host.',
      ],
      work: [
        'Search the web for the latest frontend & TypeScript ecosystem news.',
        'Draft a crisp 4-bullet executive status update.',
        'What is 18.5% growth on $245,000?',
      ],
    },
  },
  roast: {
    title: 'VEXEL Roast Studio',
    childSub: 'Kid-Safe Silly Mode active — goofy, G-rated jokes only.',
    workSub: 'Workplace-safe office humor and light standup banter.',
    adultSub: 'Generate sharp, custom comedy roasts tuned to your spice level.',
    targetLabel: 'Who or what should VEXEL roast?',
    contextLabel: 'Fun detail or context (optional)',
    spiceLabel: 'Spice Level',
    generate: 'Generate Roast',
    generating: 'Cooking up roast...',
    savedTitle: 'Saved Roasts',
    savedCount: (n) => `${n} saved`,
    emptySaved: 'Your generated roasts will appear here for quick replay.',
  },
  work: {
    title: 'VEXEL Work Mode',
    subtitle: 'Focused productivity tools with structured executive outputs.',
    outputSuffix: 'Output',
    emptyOutput: 'Select a Work tool, paste your notes or task, and generate a crisp output.',
    drafting: 'Drafting...',
  },
  themes: {
    title: 'Themes & Age-Adaptive Experience',
  },
  code: {
    title: 'VEXEL Code Studio',
    subtitle: 'Ultra-fast streaming code generation, bug fixes, and live HTML preview.',
    generate: 'Generate Code',
    generating: 'Streaming code...',
    copyCode: 'Copy Code',
    copied: 'Copied',
    download: 'Download',
    preview: 'Live Preview',
    codeTab: 'Code',
    historyTitle: 'Recent Snippets',
    emptyOutput: 'Describe what you want to build, pick a language, and stream clean code in seconds.',
  },
};

const TRANSLATIONS: Record<AppLanguage, UiTranslations> = {
  en: EN_TRANSLATIONS,
  es: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'Chat IA',
      code: 'Código',
      roasts: 'Burla IA',
      games: 'Juegos',
      work: 'Trabajo',
      connect: 'Conectar ATAF',
      family: 'Familia',
      themes: 'Temas',
      signInAccounts: 'Iniciar sesión / Cuentas',
      switchTo: 'Cambiar a',
      age: 'Edad',
      mode: 'MODO',
      language: 'Idioma',
    },
    chat: {
      childSubtitle: 'Compañero seguro para niños con búsqueda web en vivo',
      workSubtitle: 'Respuestas ejecutivas estructuradas con búsqueda web',
      adultSubtitle: 'IA adaptable con búsqueda web en tiempo real',
      webSearchOn: 'Búsqueda Web Activa',
      webSearchOff: 'Búsqueda Web Apagada',
      clear: 'Limpiar',
      heyUser: (name) => `Hola ${name}, soy VEXEL AI`,
      childEmptyDesc: (themeName) =>
        `¡Pasando el rato con el tema ${themeName}! Pide historias, ayuda con matemáticas o busca en la web.`,
      workEmptyDesc: 'Listo para resúmenes ejecutivos, cálculos y búsqueda web en vivo.',
      adultEmptyDesc: 'Pregunta lo que quieras, resuelve matemáticas, busca en la web o juega.',
      webSources: 'Fuentes Web',
      searchingThinking: 'Comprobando y buscando en la web...',
      thinking: 'VEXEL está pensando...',
      childPlaceholder: (themeName) => `Pregunta a ${themeName}, haz cálculos o busca en la web...`,
      workPlaceholder: 'Pregunta al Asistente de Trabajo o busca información en vivo...',
      adultPlaceholder: 'Escribe a VEXEL AI, haz cálculos o busca en la web...',
      send: 'Enviar',
      prompts: {
        child: [
          '¡Busca en la web 3 descubrimientos espaciales increíbles de este año!',
          '¡Cuéntame una historia graciosa de 3 frases sobre un burrito espacial!',
          '¿Cuánto es 24 * 18 + 150?',
        ],
        adult: [
          'Busca en la web los titulares de tecnología e IA de hoy.',
          'Si compro 4 entradas a $38.50 cada una con 8.5% de impuesto, ¿cuál es el total?',
          'Explica la computación cuántica de forma divertida.',
        ],
        work: [
          'Busca en la web las últimas noticias de TypeScript y desarrollo web.',
          'Redacta una actualización ejecutiva breve de 4 puntos.',
          '¿Cuánto es un crecimiento del 18.5% sobre $245,000?',
        ],
      },
    },
    roast: {
      title: 'Estudio de Bromas VEXEL',
      childSub: 'Modo infantil seguro activo: solo chistes divertidos para todo público.',
      workSub: 'Humor ligero y seguro para la oficina.',
      adultSub: 'Genera bromas ingeniosas personalizadas según el nivel de picante.',
      targetLabel: '¿A quién o qué debería bromear VEXEL?',
      contextLabel: 'Detalle divertido o contexto (opcional)',
      spiceLabel: 'Nivel de Picante',
      generate: 'Generar Broma',
      generating: 'Preparando broma...',
      savedTitle: 'Bromas Guardadas',
      savedCount: (n) => `${n} guardadas`,
      emptySaved: 'Tus bromas generadas aparecerán aquí para verlas de nuevo.',
    },
    work: {
      title: 'Modo Trabajo VEXEL',
      subtitle: 'Herramientas de productividad con resultados ejecutivos claros.',
      outputSuffix: 'Resultado',
      emptyOutput: 'Elige una herramienta, pega tus notas y genera una respuesta clara.',
      drafting: 'Redactando...',
    },
    themes: {
      title: 'Temas y Experiencia por Edad',
    },
    code: {
      title: 'Estudio de Código VEXEL',
      subtitle: 'Generación ultrarrápida de código en tiempo real y vista previa HTML.',
      generate: 'Generar Código',
      generating: 'Generando código...',
      copyCode: 'Copiar Código',
      copied: 'Copiado',
      download: 'Descargar',
      preview: 'Vista Previa',
      codeTab: 'Código',
      historyTitle: 'Fragmentos Recientes',
      emptyOutput: 'Describe lo que quieres crear, elige un lenguaje y genera código al instante.',
    },
  },
  fr: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'Chat IA',
      code: 'Code',
      roasts: 'Clashs',
      games: 'Jeux',
      work: 'Travail',
      connect: 'ATAF Connect',
      family: 'Famille',
      themes: 'Thèmes',
      signInAccounts: 'Connexion / Comptes',
      switchTo: 'Passer à',
      age: 'Âge',
      mode: 'MODE',
      language: 'Langue',
    },
    chat: {
      childSubtitle: 'Compagnon adapté aux enfants avec recherche web en direct',
      workSubtitle: 'Réponses structurées pour le travail avec recherche web',
      adultSubtitle: 'IA adaptative avec recherche web en direct',
      webSearchOn: 'Recherche Web Activée',
      webSearchOff: 'Recherche Web Désactivée',
      clear: 'Effacer',
      heyUser: (name) => `Salut ${name}, je suis VEXEL AI`,
      childEmptyDesc: (themeName) =>
        `En mode ${themeName} ! Demande des histoires, des maths ou cherche sur le web en sécurité.`,
      workEmptyDesc: 'Prêt pour vos synthèses, calculs et recherches web en direct.',
      adultEmptyDesc: 'Posez vos questions, faites des maths, cherchez sur le web ou jouez.',
      webSources: 'Sources Web',
      searchingThinking: 'Vérification et recherche web...',
      thinking: 'VEXEL réfléchit...',
      childPlaceholder: (themeName) => `Demande à ${themeName}, calcule ou cherche sur le web...`,
      workPlaceholder: 'Demandez à l’Assistant Travail ou recherchez en direct...',
      adultPlaceholder: 'Écrivez à VEXEL AI, posez un calcul ou cherchez...',
      send: 'Envoyer',
      prompts: {
        child: [
          'Cherche sur le web 3 découvertes spatiales incroyables cette année !',
          'Raconte-moi une histoire drôle de 3 phrases sur un burrito spatial !',
          'Combien font 24 * 18 + 150 ?',
        ],
        adult: [
          'Cherche sur le web les actualités tech et IA d’aujourd’hui.',
          'Si j’achète 4 billets à 38,50 € avec 8,5 % de taxe, quel est le total ?',
          'Explique l’informatique quantique avec humour.',
        ],
        work: [
          'Cherche sur le web les dernières actualités TypeScript et frontend.',
          'Rédige un point exécutif clair en 4 puces.',
          'Combien fait une hausse de 18,5 % sur 245 000 € ?',
        ],
      },
    },
    roast: {
      title: 'Studio Clash VEXEL',
      childSub: 'Mode enfant sûr actif — blagues gentilles uniquement.',
      workSub: 'Humour de bureau léger et adapté au travail.',
      adultSub: 'Générez des vannes percutantes selon votre niveau.',
      targetLabel: 'Qui ou quoi VEXEL doit-il taquiner ?',
      contextLabel: 'Détail amusant ou contexte (facultatif)',
      spiceLabel: 'Intensité',
      generate: 'Générer',
      generating: 'Préparation...',
      savedTitle: 'Enregistrés',
      savedCount: (n) => `${n} enregistrés`,
      emptySaved: 'Vos vannes générées apparaîtront ici.',
    },
    work: {
      title: 'Mode Travail VEXEL',
      subtitle: 'Outils de productivité avec synthèses structurées.',
      outputSuffix: 'Résultat',
      emptyOutput: 'Choisissez un outil, collez vos notes et lancez la génération.',
      drafting: 'Rédaction...',
    },
    themes: {
      title: 'Thèmes et Expérience par Âge',
    },
    code: {
      title: 'Studio Code VEXEL',
      subtitle: 'Génération de code en streaming ultra-rapide et aperçu HTML en direct.',
      generate: 'Générer le Code',
      generating: 'Génération en cours...',
      copyCode: 'Copier le Code',
      copied: 'Copié',
      download: 'Télécharger',
      preview: 'Aperçu',
      codeTab: 'Code',
      historyTitle: 'Extraits Récents',
      emptyOutput: 'Décrivez ce que vous voulez coder et regardez le code apparaître en direct.',
    },
  },
  de: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'KI-Chat',
      code: 'Code',
      roasts: 'Roasts',
      games: 'Spiele',
      work: 'Arbeit',
      connect: 'ATAF Connect',
      family: 'Familie',
      themes: 'Themen',
      signInAccounts: 'Anmelden / Konten',
      switchTo: 'Wechseln zu',
      age: 'Alter',
      mode: 'MODUS',
      language: 'Sprache',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: 'Websuche An',
      webSearchOff: 'Websuche Aus',
      clear: 'Leeren',
      heyUser: (name) => `Hallo ${name}, ich bin VEXEL AI`,
      webSources: 'Webquellen',
      searchingThinking: 'Prüfe und suche im Web...',
      thinking: 'VEXEL denkt nach...',
      send: 'Senden',
    },
  },
  pt: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'Chat IA',
      code: 'Código',
      roasts: 'Zoeira IA',
      games: 'Jogos',
      work: 'Trabalho',
      connect: 'ATAF Connect',
      family: 'Família',
      themes: 'Temas',
      signInAccounts: 'Entrar / Contas',
      switchTo: 'Trocar para',
      age: 'Idade',
      mode: 'MODO',
      language: 'Idioma',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: 'Busca Web Ativa',
      webSearchOff: 'Busca Web Desativada',
      clear: 'Limpar',
      heyUser: (name) => `Olá ${name}, eu sou o VEXEL AI`,
      webSources: 'Fontes da Web',
      searchingThinking: 'Verificando e buscando na web...',
      thinking: 'VEXEL está pensando...',
      send: 'Enviar',
    },
  },
  it: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'Chat IA',
      code: 'Codice',
      roasts: 'Battute',
      games: 'Giochi',
      work: 'Lavoro',
      connect: 'ATAF Connect',
      family: 'Famiglia',
      themes: 'Temi',
      signInAccounts: 'Accedi / Account',
      switchTo: 'Passa a',
      age: 'Età',
      mode: 'MODALITÀ',
      language: 'Lingua',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: 'Ricerca Web Attiva',
      webSearchOff: 'Ricerca Web Disattiva',
      clear: 'Cancella',
      heyUser: (name) => `Ciao ${name}, sono VEXEL AI`,
      webSources: 'Fonti Web',
      searchingThinking: 'Controllo e cerco sul web...',
      thinking: 'VEXEL sta pensando...',
      send: 'Invia',
    },
  },
  hi: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'AI चैट',
      code: 'कोड',
      roasts: 'मज़ाक',
      games: 'गेम्स',
      work: 'वर्क',
      connect: 'ATAF कनेक्ट',
      family: 'फ़ैमिली',
      themes: 'थीम्स',
      signInAccounts: 'साइन इन / अकाउंट्स',
      switchTo: 'बदलें:',
      age: 'उम्र',
      mode: 'मोड',
      language: 'भाषा',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: 'वेब खोज चालू',
      webSearchOff: 'वेब खोज बंद',
      clear: 'साफ़ करें',
      heyUser: (name) => `नमस्ते ${name}, मैं VEXEL AI हूँ`,
      webSources: 'वेब स्रोत',
      searchingThinking: 'जांच और वेब खोज जारी है...',
      thinking: 'VEXEL सोच रहा है...',
      send: 'भेजें',
    },
  },
  ja: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'AIチャット',
      code: 'コード',
      roasts: 'ロースト',
      games: 'ゲーム',
      work: '仕事',
      connect: 'ATAF接続',
      family: 'ファミリー',
      themes: 'テーマ',
      signInAccounts: 'ログイン / アカウント',
      switchTo: '切り替え:',
      age: '年齢',
      mode: 'モード',
      language: '言語',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: 'Web検索 オン',
      webSearchOff: 'Web検索 オフ',
      clear: 'クリア',
      heyUser: (name) => `こんにちは ${name}さん、VEXEL AIです`,
      webSources: 'Webソース',
      searchingThinking: '確認・Web検索中...',
      thinking: 'VEXELが考えています...',
      send: '送信',
    },
  },
  ko: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'AI 채팅',
      code: '코드',
      roasts: '로스트',
      games: '게임',
      work: '업무',
      connect: 'ATAF 연결',
      family: '가족',
      themes: '테마',
      signInAccounts: '로그인 / 계정',
      switchTo: '전환:',
      age: '나이',
      mode: '모드',
      language: '언어',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: '웹 검색 켜짐',
      webSearchOff: '웹 검색 꺼짐',
      clear: '지우기',
      heyUser: (name) => `안녕하세요 ${name}님, VEXEL AI입니다`,
      webSources: '웹 출처',
      searchingThinking: '확인 및 웹 검색 중...',
      thinking: 'VEXEL이 생각 중입니다...',
      send: '보내기',
    },
  },
  zh: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'AI 对话',
      code: '代码',
      roasts: '吐槽',
      games: '游戏',
      work: '工作',
      connect: 'ATAF 互联',
      family: '家庭',
      themes: '主题',
      signInAccounts: '登录 / 账户',
      switchTo: '切换至',
      age: '年龄',
      mode: '模式',
      language: '语言',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: '联网搜索已开启',
      webSearchOff: '联网搜索已关闭',
      clear: '清空',
      heyUser: (name) => `你好 ${name}，我是 VEXEL AI`,
      webSources: '网页来源',
      searchingThinking: '正在判断并联网搜索...',
      thinking: 'VEXEL 正在思考...',
      send: '发送',
    },
  },
  ar: {
    ...EN_TRANSLATIONS,
    nav: {
      chat: 'دردشة الذكاء',
      code: 'البرمجة',
      roasts: 'دعابة',
      games: 'ألعاب',
      work: 'العمل',
      connect: 'ربط ATAF',
      family: 'العائلة',
      themes: 'السمات',
      signInAccounts: 'تسجيل الدخول / الحسابات',
      switchTo: 'التبديل إلى',
      age: 'العمر',
      mode: 'الوضع',
      language: 'اللغة',
    },
    chat: {
      ...EN_TRANSLATIONS.chat,
      webSearchOn: 'بحث الويب مفعّل',
      webSearchOff: 'بحث الويب متوقف',
      clear: 'مسح',
      heyUser: (name) => `مرحباً ${name}، أنا VEXEL AI`,
      webSources: 'مصادر الويب',
      searchingThinking: 'جارٍ التحقق والبحث على الويب...',
      thinking: 'VEXEL يفكر...',
      send: 'إرسال',
    },
  },
};

export function getTranslations(code: AppLanguage): UiTranslations {
  return TRANSLATIONS[code] ?? EN_TRANSLATIONS;
}
