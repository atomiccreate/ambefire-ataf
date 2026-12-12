import {
  AccountMode,
  AiActStyle,
  AiMood,
  AppLanguage,
  ChatFocus,
  GameLevel,
  GameType,
  RoastSpice,
} from './types';
import { LA_TRANSLATIONS } from './i18nLatin';

export interface LanguageOption {
  code: AppLanguage;
  nativeLabel: string;
  locale: string;
  aiLanguageName: string;
  dir?: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeLabel: 'English', locale: 'en-US', aiLanguageName: 'English', dir: 'ltr' },
  { code: 'la', nativeLabel: 'Latina', locale: 'la', aiLanguageName: 'Latin', dir: 'ltr' },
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

const LATIN_WEEKDAYS = [
  'Dies Solis',
  'Dies Lunae',
  'Dies Martis',
  'Dies Mercurii',
  'Dies Iovis',
  'Dies Veneris',
  'Dies Saturni',
];

const LATIN_MONTHS_SHORT = [
  'Ian.',
  'Feb.',
  'Mar.',
  'Apr.',
  'Mai.',
  'Iun.',
  'Iul.',
  'Aug.',
  'Sep.',
  'Oct.',
  'Nov.',
  'Dec.',
];

export function formatLocalizedTime(date: Date, language: AppLanguage): string {
  if (language === 'la') {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
  const locale = getLanguageOption(language).locale;
  try {
    return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  } catch {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
}

export function formatLocalizedDate(date: Date, language: AppLanguage): string {
  if (language === 'la') {
    const weekday = LATIN_WEEKDAYS[date.getDay()] ?? '';
    const month = LATIN_MONTHS_SHORT[date.getMonth()] ?? '';
    return `${weekday}, ${date.getDate()} ${month}`;
  }
  const locale = getLanguageOption(language).locale;
  try {
    return date.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
  } catch {
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  }
}

export interface UiTranslations {
  common: {
    close: string;
    cancel: string;
    clear: string;
    copy: string;
    copied: string;
    download: string;
    save: string;
    reset: string;
    done: string;
    open: string;
    remove: string;
    send: string;
    stop: string;
    retry: string;
    on: string;
    off: string;
    muted: string;
    shown: string;
    hidden: string;
    add: string;
    back: string;
    confirmClear: string;
    test: string;
  };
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
    settings: string;
  };
  modes: Record<AccountMode, string>;
  app: {
    guest: string;
    guestSignIn: string;
    guestChatStatus: string;
    settingsTooltip: string;
    openAccounts: string;
    verifyBanner: string;
    childBannerTitle: string;
    childBannerUnder18: string;
    childBannerAdult: string;
    switchToChildMode: string;
    dismiss: string;
    gotIt: string;
    viewingAs: string;
    adultFamilyMember: string;
    parentSupervisedChild: string;
    returnOwnerAccount: string;
    by: string;
    atafFullName: string;
    copyright: string;
    kidSafeThemes: string;
    familySafetyGroups: string;
    workModeLabel: string;
    sponsorsLabel: string;
    youtubeLabel: string;
    turn18Auto: string;
    turn18Member: (name: string) => string;
    turn18Self: string;
    idleSignedOutTitle: string;
    idleSignedOutDesc: string;
    signBackIn: string;
  };
  moods: Record<AiMood, string>;
  chat: {
    childSubtitle: string;
    workSubtitle: string;
    adultSubtitle: string;
    childModeTitle: (themeName: string) => string;
    workModeTitle: string;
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
    thinkingDeep: string;
    childPlaceholder: (themeName: string) => string;
    workPlaceholder: string;
    adultPlaceholder: string;
    send: string;
    prompts: Record<AccountMode, string[]>;
    savedBtn: (count: number) => string;
    newChat: string;
    thinkingLabel: string;
    quick: string;
    thinkLong: string;
    council: string;
    quickTitle: string;
    thinkLongTitle: string;
    councilTitle: string;
    focusLabel: string;
    focuses: Record<ChatFocus, string>;
    actAs: string;
    actPrefix: string;
    memoryBtn: (count: number) => string;
    canvasBtn: string;
    howActTitle: string;
    howActDesc: string;
    customRulePlaceholder: string;
    presets: Record<AiActStyle, { label: string; hint: string }>;
    savedChatsHeader: (locationText: string) => string;
    savedCloudLocal: string;
    savedLocalOnly: string;
    savedEmpty: string;
    msgsCount: (count: number) => string;
    deleteSavedChat: string;
    memoryTitle: string;
    memoryDesc: string;
    memoryPlaceholder: string;
    memoryAdd: string;
    memoryClearAll: string;
    memoryEmpty: string;
    reasoningTrace: string;
    councilTitleBadge: string;
    councilSpecialists: (count: number) => string;
    listen: string;
    stopAudio: string;
    remember: string;
    remembered: string;
    simpler: string;
    goDeeper: string;
    makeTableCode: string;
    simplerPrompt: string;
    goDeeperPrompt: string;
    makeTableCodePrompt: string;
    attachTooltip: string;
    micTooltip: string;
    micStopTooltip: string;
    transcribing: string;
    enhanceTooltip: string;
    enhancing: string;
    slashCommandsTitle: string;
    slashHint: string;
    imageAttachedFallback: string;
    fileAttachedFallback: (name: string) => string;
    rememberedInline: (fact: string) => string;
    sentLive: string;
    readyToSend: string;
    synced: string;
    needsSync: string;
    fromLabel: string;
    toLabel: string;
    openApp: (appName: string) => string;
    copyText: string;
    atafConnect: string;
    removeFile: string;
    removeImage: string;
    errorFileTooLarge: string;
    errorEmptyFile: string;
    errorReadFile: string;
    errorImageTooLarge: string;
    errorMicDenied: string;
    errorTranscribe: string;
    errorEnhance: string;
    errorSpeech: string;
  };
  canvas: {
    title: string;
    livePreview: string;
    editCode: string;
    openCanvas: string;
    refinePlaceholder: string;
    refineBtn: string;
    refining: string;
    emptyCode: string;
    defaultTitle: string;
  };
  settings: {
    title: string;
    subtitle: string;
    closeAria: string;
    tabs: {
      ai: string;
      display: string;
      data: string;
    };
    defaultThinkingSpeed: string;
    quickTitle: string;
    quickDesc: string;
    thinkLongTitle: string;
    thinkLongDesc: string;
    councilTitle: string;
    councilDesc: string;
    aiExpression: string;
    exprAuto: string;
    exprAutoDesc: string;
    exprExpressive: string;
    exprExpressiveDesc: string;
    exprMinimal: string;
    exprMinimalDesc: string;
    howVenexActs: string;
    customInstructionPlaceholder: string;
    liveWebSearchTitle: string;
    liveWebSearchDesc: string;
    appAiLanguageTitle: string;
    appAiLanguageDesc: string;
    selectLanguageAria: string;
    activeThemeLabel: (name: string) => string;
    browseThemes: string;
    showLiveClockTitle: string;
    showLiveClockDesc: string;
    dingTitle: string;
    dingDesc: string;
    gameSoundsTitle: string;
    gameSoundsDesc: string;
    reduceMotionTitle: string;
    reduceMotionDesc: string;
    guestSession: string;
    signedInLabel: (userName: string, email: string) => string;
    signedInDesc: string;
    guestDesc: string;
    manageAccount: string;
    signInUp: string;
    clearSavedChatsTitle: string;
    clearSavedChatsDescAccount: string;
    clearSavedChatsDescGuest: string;
    clearChatsBtn: string;
    clearedChatsFeedback: string;
    clearCodeHistoryTitle: string;
    clearCodeHistoryDesc: string;
    clearCodeBtn: string;
    clearedCodeFeedback: string;
    resetDefaultsTitle: string;
    resetDefaultsDesc: string;
    resetDefaultsBtn: string;
    resetFeedback: string;
  };
  auth: {
    title: string;
    subtitle: string;
    closeAria: string;
    guestActiveTitle: string;
    guestActiveDesc: string;
    slotsTitle: string;
    signOut: string;
    slotLabel: string;
    account1: string;
    emptyAccount2: string;
    addSlot2Hint: string;
    useBtn: string;
    replaceBtn: string;
    editingBtn: string;
    switchBtn: string;
    setBtn: string;
    addingBtn: string;
    ageCheck: string;
    forSlot: (slot: number) => string;
    childUnder18: string;
    adult18Plus: string;
    birthDate: string;
    startInWorkMode: string;
    detectedAge: string;
    childAgeDesc: string;
    adultAgeDesc: string;
    tabGoogle: string;
    tabCreate: string;
    tabSignIn: string;
    connectingGoogle: string;
    continueGoogleSlot: (slot: number) => string;
    continueGoogle: string;
    slot2QuickHint: string;
    slot2Placeholder: string;
    addSlot2Btn: string;
    displayName: string;
    yourNamePlaceholder: string;
    email: string;
    password: string;
    passwordPlaceholder: string;
    processing: string;
    createInSlot: (slot: number) => string;
    createAccount: string;
    signInToSlot: (slot: number) => string;
    signInBtn: string;
    errMissingCreds: string;
    errGoogleFailed: string;
    errAuthFailed: string;
    errEmailDisabled: string;
    enableGuide1: string;
    enableGuide2: string;
    enableGuide3: string;
    playerTwoDefault: string;
  };
  preview: {
    signInRequired: string;
    guestGoodNews: string;
    signInCreateBtn: string;
    openSettingsBtn: string;
    backToChatBtn: string;
    interactivePreview: string;
    exploreHint: string;
    titles: {
      code: string;
      roasts: string;
      games: string;
      work: string;
      family: string;
      connect: string;
      chat: string;
      themes: string;
    };
    descs: {
      code: string;
      roasts: string;
      games: string;
      work: string;
      family: string;
      connect: string;
      chat: string;
      themes: string;
    };
    codeLangLabel: string;
    codeLangVal: string;
    codeFilesLabel: string;
    codeFilesVal: string;
    codeStyleLabel: string;
    signInGenCode: string;
    sampleRoastBadge: string;
    signInRoast: string;
    gamesBubble: string;
    gameTitles: {
      battleship: string;
      tictactoe: string;
      chess: string;
      connect4: string;
    };
    gamesExtraDesc: string;
    signInPlay: string;
    workToolsTitle: string;
    workBullets: string[];
    sampleBriefTitle: string;
    sampleBriefBody: string;
    signInWork: string;
    childProfileExample: string;
    childModeActive: string;
    childProfileDesc: string;
    dailyScreenLimit: string;
    screenLimitSample: string;
    signInFamily: string;
  };
  roast: {
    title: string;
    childSub: string;
    workSub: string;
    adultSub: string;
    targetLabel: string;
    targetChildPlaceholder: string;
    targetAdultPlaceholder: string;
    contextLabel: string;
    contextPlaceholder: string;
    spiceLabel: string;
    spices: Record<RoastSpice, string> & { 'playful-work'?: string };
    generate: string;
    generating: string;
    savedTitle: string;
    savedCount: (count: number) => string;
    emptySaved: string;
    pausedTitle: string;
    pausedDesc: string;
  };
  work: {
    title: string;
    subtitle: string;
    outputSuffix: string;
    emptyOutput: string;
    drafting: string;
    quick: string;
    thinkLong: string;
    council: string;
    runPrefix: string;
    verifiedSources: string;
    templates: Record<
      'summary' | 'email' | 'review' | 'priority',
      { label: string; placeholder: string }
    >;
  };
  themes: {
    title: string;
    ageCheckSummary: (age: number) => string;
    minorDesc: string;
    adultDesc: string;
    testTurn18: string;
    kidSectionTitle: string;
    kidSectionDesc: string;
    adultSectionTitle: string;
    adultSectionDesc: string;
    workSectionTitle: string;
    workSectionDesc: string;
    yearsOld: string;
  };
  themeTaglines: Record<string, string>;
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
    quick: string;
    thinkLong: string;
    council: string;
    tasks: Record<'generate' | 'fix' | 'explain' | 'tests', string>;
    langStackLabel: string;
    langStackPlaceholder: string;
    fileCountLabel: string;
    fileCountPlaceholder: string;
    promptInstrLabel: string;
    loadFile: string;
    stopStreaming: string;
    placeholders: Record<'generate' | 'fix' | 'explain' | 'tests', string>;
    errFileSize: string;
  };
  games: {
    names: Record<GameType, string>;
    levelLabel: string;
    levels: Record<GameLevel, string>;
    muteSounds: string;
    enableSounds: string;
    blockedTitle: string;
    blockedLimit: (mins: number) => string;
    blockedParent: string;
    tttTitle: string;
    tttSub: (lvl: string) => string;
    playAgain: string;
    tttWin: string;
    tttLoss: string;
    tttDraw: string;
    chessTitle: string;
    chessCalculating: string;
    chessCheck: string;
    chessTurnYour: (lvl: string) => string;
    chessTurnAi: (lvl: string) => string;
    timeOff: string;
    drawBtn: string;
    resignBtn: string;
    flipBtn: string;
    newMatchBtn: string;
    youWhite: string;
    choosePromo: string;
    chessWin: string;
    chessLoss: string;
    chessDraw: string;
    chessResigned: string;
    chessDrawAgreed: string;
    chessDrawPrompt: string;
    chessDrawAccepted: string;
    chessDrawDeclined: string;
    chessStartBanter: (lvl: string) => string;
    c4Title: string;
    c4Sub: (lvl: string) => string;
    dropBtn: string;
    c4Win: string;
    c4Loss: string;
    c4Draw: string;
    c4StartBanter: (lvl: string) => string;
    venexCorner: string;
    opponentCommentary: string;
    scoreSheet: string;
    movesCount: (n: number) => string;
    noMovesYet: string;
    recentMatches: string;
    noMatchesYet: string;
    results: {
      win: string;
      loss: string;
      draw: string;
    };
    battleship: {
      title: string;
      setupDesc: (count: number) => string;
      aiLocking: string;
      yourSalvo: (acc: number, hits: number, total: number, lvl: string) => string;
      winDesc: (shots: number) => string;
      lossDesc: string;
      horizontal: string;
      vertical: string;
      randomize: string;
      clear: string;
      launchBattle: string;
      newBattle: string;
      enemyWaters: string;
      sunkCount: (sunk: number) => string;
      yourSetupGrid: string;
      yourWaters: string;
      shipsPlaced: (count: number) => string;
      intactCount: (intact: number) => string;
      radarFeed: string;
      winBanner: (shots: number, acc: number) => string;
      lossBanner: string;
      playAgain: string;
      initLog: string;
      resetLog: string;
      battleStartLog: string;
      readyStatus: (lvl: string) => string;
      deployedStatus: (lvl: string) => string;
      ships: {
        carrier: string;
        battleship: string;
        cruiser: string;
        submarine: string;
        destroyer: string;
      };
      youFiredHit: (coord: string) => string;
      youFiredMiss: (coord: string) => string;
      youFiredSunk: (coord: string, ship: string) => string;
      aiFiredHit: (coord: string) => string;
      aiFiredMiss: (coord: string) => string;
      aiFiredSunk: (coord: string, ship: string) => string;
    };
    checkers: {
      title: string;
      aiPlanning: string;
      multiJump: string;
      forcedJump: string;
      scoreLine: (p: number, ai: number, lvl: string) => string;
      newMatch: string;
      winBanner: string;
      lossBanner: string;
      playAgain: string;
      readyStatus: (lvl: string) => string;
      doubleJumpStatus: string;
      forcedJumpStatus: string;
    };
    reversi: {
      title: string;
      aiFlanking: string;
      scoreLine: (p: number, ai: number, legal: number) => string;
      newMatch: string;
      you: string;
      venexAi: string;
      winBanner: (p: number, ai: number) => string;
      lossBanner: (ai: number, p: number) => string;
      drawBanner: (p: number) => string;
      playAgain: string;
      readyStatus: (lvl: string) => string;
      aiPassedStatus: string;
      youPassedStatus: string;
      aiNoMovesStatus: string;
    };
  };
  connect: {
    title: string;
    subtitle: string;
    cloudSynced: string;
    savedLocally: string;
    addWebsite: string;
    tryInChat: string;
    quickCmds: {
      chatterchap: (target: string) => string;
      janisland: string;
      typing: string;
      readJanisland: string;
    };
    addFormTitle: string;
    siteName: string;
    siteUrl: string;
    category: string;
    categories: {
      custom: string;
      chat: string;
      game: string;
      typing: string;
    };
    contactsOpt: string;
    bridgeOpt: string;
    connectBtn: string;
    connected: string;
    paused: string;
    handleLabel: string;
    contactsLabel: string;
    none: string;
    rankStatsLabel: string;
    typingStatsLabel: string;
    profileNoteLabel: string;
    notSyncedYet: string;
    ready: string;
    bridgeUrlLabel: string;
    syncedLabel: string;
    notSet: string;
    yourUsernameLabel: string;
    yourHandleLabel: string;
    textersLabel: string;
    contactsFieldLabel: string;
    syncedRankLabel: string;
    syncedWpmLabel: string;
    syncedNoteLabel: string;
    liveBridgeLabel: string;
    useDefaultBridge: string;
    saveSync: string;
    syncing: string;
    syncedBtn: string;
    doneBtn: string;
    syncContactsBtn: string;
    testLinkBtn: string;
    openBtn: string;
    outboxTitle: (count: number) => string;
    hideBridgeSpec: string;
    showBridgeSpec: string;
    bridgeSpecDesc: string;
    emptyActions: string;
    fromLabel: string;
    toLabel: string;
    openApp: (name: string) => string;
    builtInDescs: Record<'chatterchap' | 'janisland' | 'atomic-typing', string>;
  };
  family: {
    childActiveTitle: string;
    childActiveDesc: string;
    test18Title: string;
    test18Desc: string;
    simulate18Btn: string;
    headerTitle: string;
    headerDesc: string;
    googleSyncBtn: string;
    createTitle: string;
    createDesc: string;
    groupNameLabel: string;
    createBtn: string;
    creatingBtn: string;
    codeLabel: string;
    ownerIdLabel: string;
    addMemberTitle: string;
    childUnder18: string;
    adult18Plus: string;
    adultName: string;
    childName: string;
    adultAge: string;
    childAge: string;
    dailyLimitMins: string;
    starterAdultTheme: string;
    starterKidTheme: string;
    optionalUid: string;
    optionalUidPlaceholder: string;
    addAdultBtn: string;
    addChildBtn: string;
    noMembers: string;
    ageLabel: string;
    themeLabel: string;
    usedLabel: string;
    switchAdultView: string;
    switchChildView: string;
    childModeLock: string;
    lockedOn: string;
    unlocked: string;
    workModeAccess: string;
    blocked: string;
    enabled: string;
    roastStudio: string;
    fullAccess: string;
    kidSafeOnly: string;
    allowedGames: string;
    dailyLimit: string;
    readyGrad18: string;
    upgradeThemeBtn: string;
    defaultFamilySuffix: string;
  };
}

export const EN_TRANSLATIONS: UiTranslations = {
  common: {
    close: 'Close',
    cancel: 'Cancel',
    clear: 'Clear',
    copy: 'Copy',
    copied: 'Copied',
    download: 'Download',
    save: 'Save',
    reset: 'Reset',
    done: 'Done',
    open: 'Open',
    remove: 'Remove',
    send: 'Send',
    stop: 'Stop',
    retry: 'Retry',
    on: 'On',
    off: 'Off',
    muted: 'Muted',
    shown: 'Shown',
    hidden: 'Hidden',
    add: 'Add',
    back: 'Back',
    confirmClear: 'Confirm Clear',
    test: 'Test',
  },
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
    settings: 'Settings',
  },
  modes: {
    child: 'child',
    adult: 'adult',
    work: 'work',
  },
  app: {
    guest: 'Guest',
    guestSignIn: 'Guest · Sign In / Up',
    guestChatStatus: 'Guest Chat Mode · Conversations are saved',
    settingsTooltip: 'Open VENEX AI Settings',
    openAccounts: 'Open Accounts',
    verifyBanner:
      'Account created! Check your email inbox for a verification link for cloud sync, or use Google sign-in anytime.',
    childBannerTitle: 'Child Mode Notice:',
    childBannerUnder18:
      'You are under 18, so VENEX stays in safe Child Mode with playful mascot themes (AI Bunny, Jim, Spooder, Burrito Sanjitho, AtomBot, DinoByte, AstroPup) until you turn 18.',
    childBannerAdult:
      'Switch to Child Mode anytime for safe kid chats, mild roasts, and playful themes.',
    switchToChildMode: 'Switch to Child Mode',
    dismiss: 'Dismiss',
    gotIt: 'Got it',
    viewingAs: 'Viewing as',
    adultFamilyMember: '(Adult Family Member)',
    parentSupervisedChild: '(Parent-Supervised Child Mode)',
    returnOwnerAccount: 'Return to Owner Account',
    by: 'by',
    atafFullName: '(Atomic Tech and Film)',
    copyright: 'CopyRight 2026 Atomic Tech and Film',
    kidSafeThemes: 'Kid-Safe Themes',
    familySafetyGroups: 'Family Safety Groups',
    workModeLabel: 'Work Mode',
    sponsorsLabel: 'Sponsors & ATAF Ecosystem:',
    youtubeLabel: 'YouTube:',
    turn18Auto: 'Happy 18th Birthday! VENEX automatically upgraded your account to Adult Mode.',
    turn18Member: (name) =>
      `${name} turned 18! Theme automatically upgraded to Obsidian Volt (Adult Mode).`,
    turn18Self:
      'Age check completed (18+)! Theme automatically upgraded from Child Mode to Adult Mode.',
    idleSignedOutTitle: 'Signed out after 1 hour of inactivity:',
    idleSignedOutDesc:
      'For your security, your session ended after 1 hour idle. Please sign back in to continue.',
    signBackIn: 'Sign Back In',
  },
  moods: {
    happy: 'Happy',
    excited: 'Excited',
    curious: 'Curious',
    playful: 'Playful',
    empathetic: 'Empathetic',
    proud: 'Proud',
    thinking: 'Thinking',
    neutral: 'Ready',
  },
  chat: {
    childSubtitle: 'Kid-safe friendly companion with live web search',
    workSubtitle: 'Structured executive answers with live web search',
    adultSubtitle: 'Adaptive AI companion with live Google Search',
    childModeTitle: (themeName) => `${themeName} Safe Chat`,
    workModeTitle: 'VENEX Work Assistant',
    webSearchOn: 'Web Search On',
    webSearchOff: 'Web Search Off',
    clear: 'Clear',
    heyUser: (name) => `Hey ${name}, I'm VENEX AI`,
    childEmptyDesc: (themeName) =>
      `Hanging out in ${themeName} theme! Ask for stories, math help, or search the web safely.`,
    workEmptyDesc: 'Ready for executive summaries, drafts, math checks, and live web research.',
    adultEmptyDesc: 'Ask anything, solve math, search live web topics, or switch to Roast Studio and Games.',
    webSources: 'Web Sources',
    searchingThinking: 'Checking & searching the web...',
    thinking: 'VENEX is thinking...',
    thinkingDeep: 'Reasoning deeply & cross-checking...',
    childPlaceholder: (themeName) => `Ask ${themeName}, try a math problem, or search the web...`,
    workPlaceholder: 'Ask VENEX Work Assistant or search live info...',
    adultPlaceholder: 'Message VENEX AI, ask math, or search the web...',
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
    savedBtn: (count) => `Saved (${count})`,
    newChat: 'New Chat',
    thinkingLabel: 'Thinking:',
    quick: 'Quick',
    thinkLong: 'Think Long',
    council: 'AI Council',
    quickTitle: 'Fast instant answers',
    thinkLongTitle: 'Think longer & deeper before replying',
    councilTitle: '3-Specialist AI Council: Reasoner, Critic & Strategist synthesize the best answer',
    focusLabel: 'Focus:',
    focuses: {
      general: 'General',
      research: 'Deep Research',
      compare: 'Compare',
      code: 'Code & Canvas',
      study: 'Study Coach',
    },
    actAs: 'Act As',
    actPrefix: 'Act:',
    memoryBtn: (count) => `Memory (${count})`,
    canvasBtn: 'Canvas',
    howActTitle: 'How should VENEX act?',
    howActDesc: 'Pick a personality preset, write custom instructions, and toggle Quick, Think Long, or AI Council.',
    customRulePlaceholder:
      'Custom rule (optional): e.g., Act like a supportive coach, or reply in 3 short bullets...',
    presets: {
      balanced: { label: 'Adaptive', hint: 'Expressive when needed, sharp on facts' },
      concise: { label: 'Direct & Concise', hint: 'Tight, fast, zero fluff' },
      expressive: { label: 'Warm & Expressive', hint: 'Lively, friendly, vivid' },
      teacher: { label: 'Patient Teacher', hint: 'Step-by-step with clear analogies' },
      creative: { label: 'Creative Spark', hint: 'Inventive metaphors and bold angles' },
      analyst: { label: 'Deep Analyst', hint: 'Rigorous logic, tradeoffs & edge cases' },
    },
    savedChatsHeader: (locationText) => `Saved Chats (${locationText})`,
    savedCloudLocal: 'Saved locally & synced to cloud',
    savedLocalOnly: 'Saved locally',
    savedEmpty: 'Your chats save automatically as soon as you send a message.',
    msgsCount: (count) => `${count} msgs`,
    deleteSavedChat: 'Delete saved chat',
    memoryTitle: 'Persistent Memory Bank',
    memoryDesc: 'Facts saved here stay remembered across every chat (or type /remember in chat).',
    memoryPlaceholder: 'e.g., I prefer strict TypeScript without any, or my username is ATAF...',
    memoryAdd: 'Add Memory',
    memoryClearAll: 'Clear All',
    memoryEmpty: 'No saved memories yet. Add a preference above or click Remember under any reply.',
    reasoningTrace: 'Reasoning Trace',
    councilTitleBadge: 'VENEX AI Council',
    councilSpecialists: (count) => `${count} Specialists`,
    listen: 'Listen',
    stopAudio: 'Stop',
    remember: 'Remember',
    remembered: 'Saved',
    simpler: 'Simpler',
    goDeeper: 'Go deeper',
    makeTableCode: 'Make table / code',
    simplerPrompt: 'Explain that more simply in plain everyday language.',
    goDeeperPrompt: 'Go deeper on that with key tradeoffs, edge cases, and examples.',
    makeTableCodePrompt:
      'Summarize that clearly as a structured comparison table or runnable code example.',
    attachTooltip: 'Attach an image, screenshot, or text/code file',
    micTooltip: 'Voice dictation (Gemini transcription)',
    micStopTooltip: 'Stop recording',
    transcribing: 'Transcribing...',
    enhanceTooltip: 'Enhance prompt with 1 click',
    enhancing: 'Enhancing...',
    slashCommandsTitle: 'Slash Commands',
    slashHint: 'Click or press Tab / Enter to apply',
    imageAttachedFallback: 'Analyze the attached image.',
    fileAttachedFallback: (name) => `Analyze the attached file: ${name}`,
    rememberedInline: (fact) => `Remembered in VENEX Memory: "${fact}"`,
    sentLive: 'Sent Live',
    readyToSend: 'Ready to Send',
    synced: 'Synced',
    needsSync: 'Needs Sync',
    fromLabel: 'From:',
    toLabel: 'To:',
    openApp: (appName) => `Open ${appName}`,
    copyText: 'Copy Text',
    atafConnect: 'ATAF Connect',
    removeFile: 'Remove attached file',
    removeImage: 'Remove attached image',
    errorFileTooLarge: 'Attached file must be under 300 KB.',
    errorEmptyFile: 'The attached file appears empty.',
    errorReadFile: 'Could not read the selected file.',
    errorImageTooLarge: 'Image is too large. Please choose an image under 6 MB.',
    errorMicDenied: 'Microphone permission was denied or unavailable.',
    errorTranscribe: 'Could not transcribe voice recording.',
    errorEnhance: 'Could not enhance prompt.',
    errorSpeech: 'Could not play voice synthesis.',
  },
  canvas: {
    title: 'VENEX Live Canvas',
    livePreview: 'Live Preview',
    editCode: 'Edit Code',
    openCanvas: 'Open Canvas',
    refinePlaceholder: 'Ask VENEX to update this canvas (e.g., add dark mode, sound, animation)...',
    refineBtn: 'Refine',
    refining: 'Refining...',
    emptyCode: 'No HTML or SVG artifact loaded in Live Canvas yet.',
    defaultTitle: 'Interactive Canvas',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Customize AI personality, thinking speed, display, sound, and local data.',
    closeAria: 'Close settings',
    tabs: {
      ai: 'AI & Behavior',
      display: 'Display & Sound',
      data: 'Account & Data',
    },
    defaultThinkingSpeed: 'Default Thinking Speed',
    quickTitle: 'Quick',
    quickDesc: 'Instant answers with lowest latency.',
    thinkLongTitle: 'Think Long',
    thinkLongDesc: 'Extended step-by-step reasoning & checks.',
    councilTitle: 'AI Council',
    councilDesc: '3 parallel specialists + consensus.',
    aiExpression: 'AI Expression',
    exprAuto: 'When Needed',
    exprAutoDesc: 'Smart mood & tone',
    exprExpressive: 'More Expressive',
    exprExpressiveDesc: 'Warm & lively',
    exprMinimal: 'Calm / Minimal',
    exprMinimalDesc: 'No mood tags',
    howVenexActs: 'How VENEX Acts',
    customInstructionPlaceholder:
      'Custom instruction (optional): e.g., Act like a friendly coach, keep answers brief...',
    liveWebSearchTitle: 'Live Web Search in Chat',
    liveWebSearchDesc: 'Automatically fetch live news, weather, scores & links.',
    appAiLanguageTitle: 'App & AI Language',
    appAiLanguageDesc: 'Switches both the app labels and VENEX AI reply language.',
    selectLanguageAria: 'Select Language',
    activeThemeLabel: (name) => `Active Theme: ${name}`,
    browseThemes: 'Browse Themes',
    showLiveClockTitle: 'Show Live Clock in Chat',
    showLiveClockDesc: 'Display current time and date in the AI Chat header.',
    dingTitle: 'AI Complete Notification Ding',
    dingDesc: 'Play a soft chime when VENEX finishes generating replies, code, or briefs.',
    gameSoundsTitle: 'Game Sound Effects',
    gameSoundsDesc: 'Play synthesized sound cues for moves and wins in Games Arena.',
    reduceMotionTitle: 'Reduce Animations',
    reduceMotionDesc: 'Stops floating mascot bounce and UI transitions.',
    guestSession: 'Guest Session',
    signedInLabel: (userName, email) => `${userName} (${email || 'Signed In'})`,
    signedInDesc:
      'Full access unlocked: Games, Code Studio, Work Mode, Roasts, Family Safety & cloud sync.',
    guestDesc:
      'Chat and Themes available. Sign in to unlock Games, Code, Work, Roasts & Family Safety.',
    manageAccount: 'Manage Account',
    signInUp: 'Sign In / Up',
    clearSavedChatsTitle: 'Clear Saved Local Chats',
    clearSavedChatsDescAccount: 'Removes locally stored chat threads for the active account.',
    clearSavedChatsDescGuest: 'Removes locally stored chat threads for the guest session.',
    clearChatsBtn: 'Clear Chats',
    clearedChatsFeedback: 'Saved local chats cleared.',
    clearCodeHistoryTitle: 'Clear Code Studio History',
    clearCodeHistoryDesc: 'Removes saved generated code snippets stored in this browser.',
    clearCodeBtn: 'Clear Code History',
    clearedCodeFeedback: 'Code Studio history cleared.',
    resetDefaultsTitle: 'Reset Settings to Defaults',
    resetDefaultsDesc: 'Restores Quick speed, Adaptive style, expressions, and display preferences.',
    resetDefaultsBtn: 'Reset Defaults',
    resetFeedback: 'All settings restored to defaults.',
  },
  auth: {
    title: 'Accounts & Age Verification',
    subtitle: 'Sign in with Google, create an account, or add up to 2 switchable accounts.',
    closeAria: 'Close account modal',
    guestActiveTitle: 'Guest Session Active',
    guestActiveDesc:
      'Guests can chat freely with saved local history. Sign in or create a free VENEX AI account below to unlock Games, Code Studio, Roast Studio, Work Mode, Family Safety, and cloud sync.',
    slotsTitle: 'Your 2 Account Slots',
    signOut: 'Sign Out',
    slotLabel: 'Slot',
    account1: 'Account 1',
    emptyAccount2: 'Empty Account 2',
    addSlot2Hint: 'Add an adult, child, or work account',
    useBtn: 'Use',
    replaceBtn: 'Replace',
    editingBtn: 'Editing',
    switchBtn: 'Switch',
    setBtn: 'Set',
    addingBtn: 'Adding',
    ageCheck: 'Age Check',
    forSlot: (slot) => `for Account Slot ${slot}`,
    childUnder18: 'Child (Under 18)',
    adult18Plus: 'Adult (18+)',
    birthDate: 'Birth Date',
    startInWorkMode: 'Start this account in Executive Work Mode',
    detectedAge: 'Detected age:',
    childAgeDesc:
      'Enables Child Mode with kid-safe themes (AI Bunny, Jim, Spooder, Burrito Sanjitho, AtomBot, DinoByte, AstroPup) and auto-upgrades to Adult Mode at age 18.',
    adultAgeDesc: 'Unlocks Adult Mode & Work Mode with adult themes and family safety controls.',
    tabGoogle: 'Google Sign-In',
    tabCreate: 'Create Account',
    tabSignIn: 'Email Sign In',
    connectingGoogle: 'Connecting Google...',
    continueGoogleSlot: (slot) => `Continue with Google into Slot ${slot}`,
    continueGoogle: 'Continue with Google',
    slot2QuickHint:
      'Or quickly add a Local Adult, Child, or Work Profile to Slot 2 without switching Google sessions:',
    slot2Placeholder: 'Account 2 Name (e.g., Leo or Work)',
    addSlot2Btn: 'Add Slot 2 Profile',
    displayName: 'Display Name',
    yourNamePlaceholder: 'Your name',
    email: 'Email',
    password: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    processing: 'Working...',
    createInSlot: (slot) => `Create Account in Slot ${slot}`,
    createAccount: 'Create Account',
    signInToSlot: (slot) => `Sign In to Slot ${slot}`,
    signInBtn: 'Sign In',
    errMissingCreds: 'Please enter both email and password.',
    errGoogleFailed: 'Google sign-in failed.',
    errAuthFailed: 'Authentication failed.',
    errEmailDisabled:
      'Email/Password login is not enabled yet. See setup steps below or use Google Sign-In.',
    enableGuide1: 'Open Firebase Console and select your project.',
    enableGuide2: 'Go to Build -> Authentication -> Sign-in method.',
    enableGuide3: 'Click Add new provider -> Email/Password and turn on Enable.',
    playerTwoDefault: 'Player Two',
  },
  preview: {
    signInRequired: 'Sign In Required to Run & Save',
    guestGoodNews:
      'Good news: AI Chat, Quick / Think Long / AI Council, Act As, Themes, and Settings work right now as a guest with zero login.',
    signInCreateBtn: 'Sign In / Create Account',
    openSettingsBtn: 'Open Settings',
    backToChatBtn: 'Back to AI Chat',
    interactivePreview: 'Interactive Guest Preview',
    exploreHint: 'Explore the layout below — sign in to unlock live generation',
    titles: {
      code: 'Code Studio Preview',
      roasts: 'Roast Studio Preview',
      games: 'Games Arena Preview',
      work: 'Work Mode Preview',
      family: 'Family Safety Preview',
      connect: 'ATAF Connect',
      chat: 'AI Chat',
      themes: 'Themes',
    },
    descs: {
      code: 'Generate any number of files in whatever language you type, with Quick, Think Long, or AI Council reasoning.',
      roasts: 'Pick your spice level from kid-safe silly jokes to savage comebacks and save favorites.',
      games: 'Challenge VENEX AI in Battleship, Chess, Checkers, Reversi / Othello, Connect 4, and Tic-Tac-Toe.',
      work: 'Draft executive summaries, action plans, emails, and technical reviews in clean workspaces.',
      family: 'Create parent-managed family groups, lock Child Mode under 18, and set daily play limits.',
      connect: 'Already open for guests.',
      chat: 'Already open for guests.',
      themes: 'Already open for guests.',
    },
    codeLangLabel: 'Custom Language',
    codeLangVal: 'Python (or any stack you type)',
    codeFilesLabel: 'File Count',
    codeFilesVal: 'You pick exact count',
    codeStyleLabel: 'Thinking & Mode',
    signInGenCode: 'Sign In to Generate Code',
    sampleRoastBadge: 'Sample Roast',
    signInRoast: 'Sign In to Roast',
    gamesBubble: '"Ready for a challenge! Sign in to play Battleship, Chess, Checkers & more."',
    gameTitles: {
      battleship: 'Tactical Battleship vs AI',
      tictactoe: 'Difficulty-Scaled Tic-Tac-Toe',
      chess: 'Full Chess vs VENEX AI',
      connect4: 'Connect 4 Strategy Match',
    },
    gamesExtraDesc:
      'Also includes Checkers and Reversi / Othello vs AI, sound effects, live reactions & match history.',
    signInPlay: 'Sign In to Play Games',
    workToolsTitle: 'Work Tools & Controls',
    workBullets: [
      '• Executive Briefs, Emails, Action Plans & Tech Reviews',
      '• Switch between Quick, Think Long, or AI Council drafts',
      '• Custom persona rules (e.g. "Act like a Lead PM")',
      '• Attach text files directly for structured analysis',
    ],
    sampleBriefTitle: 'Sample Executive Brief',
    sampleBriefBody:
      'Q3 Launch Readiness: Core API latency dropped 42%. Remaining blocker: final QA sign-off before Thursday.',
    signInWork: 'Sign In for Work Mode',
    childProfileExample: 'Example Child Profile (Age 11)',
    childModeActive: 'Child Mode Active',
    childProfileDesc:
      'Automatically locked to Kid-Safe AI, blocks Work Mode, keeps roasts gentle, and enforces parental time limits until 18.',
    dailyScreenLimit: 'Daily Screen Limit',
    screenLimitSample: '25 / 60 mins',
    signInFamily: 'Sign In to Create Family Group',
  },
  roast: {
    title: 'VENEX Roast Studio',
    childSub: 'Kid-Safe Silly Mode active — goofy, G-rated jokes only.',
    workSub: 'Workplace-safe office humor and light standup banter.',
    adultSub: 'Generate sharp, custom comedy roasts tuned to your spice level.',
    targetLabel: 'Who or what should VENEX roast?',
    targetChildPlaceholder: 'e.g., My messy backpack, burnt pancakes, or Jim',
    targetAdultPlaceholder: 'e.g., My friend Alex, Monday meetings, or my chess skills',
    contextLabel: 'Fun detail or context (optional)',
    contextPlaceholder: 'e.g., Always loses their umbrella, plays Connect 4 competitively...',
    spiceLabel: 'Spice Level',
    spices: {
      'kid-safe': 'Kid-Safe Silly',
      'work-banter': 'Work Banter',
      'playful-work': 'Light Tease',
      playful: 'Playful Roast',
      savage: 'Savage',
    },
    generate: 'Generate Roast',
    generating: 'Cooking up roast...',
    savedTitle: 'Saved Roasts',
    savedCount: (n) => `${n} saved`,
    emptySaved: 'Your generated roasts will appear here for quick replay.',
    pausedTitle: 'Roast Studio Paused by Parent',
    pausedDesc:
      'A parent in your Family Group temporarily turned off the roast generator for this child profile. Ask your parent in Family Safety to enable it.',
  },
  work: {
    title: 'VENEX Work Mode',
    subtitle: 'Focused productivity tools with structured executive outputs.',
    outputSuffix: 'Output',
    emptyOutput: 'Select a Work tool, paste your notes or task, and generate a crisp output.',
    drafting: 'Drafting...',
    quick: 'Quick',
    thinkLong: 'Think Long',
    council: 'AI Council',
    runPrefix: 'Run:',
    verifiedSources: 'Verified Sources',
    templates: {
      summary: {
        label: 'Meeting Summarizer',
        placeholder: 'Paste raw meeting notes to extract decisions, owners, and deadlines...',
      },
      email: {
        label: 'Executive Email Drafter',
        placeholder: 'Describe who you are emailing and the core message to deliver crisply...',
      },
      review: {
        label: 'Code & Tech Reviewer',
        placeholder: 'Paste a technical spec or architecture snippet to review risks & improvements...',
      },
      priority: {
        label: 'Daily Prioritizer',
        placeholder: 'List today’s tasks and deadlines; VENEX will rank them by impact...',
      },
    },
  },
  themes: {
    title: 'Themes & Age-Adaptive Experience',
    ageCheckSummary: (age) => `Current Age Check: ${age} years old`,
    minorDesc:
      'Child Mode themes active (AI Bunny, Jim, Spooder, Burrito Sanjitho, AtomBot, DinoByte, AstroPup). Adult themes unlock automatically at 18.',
    adultDesc: 'Adult & Work Themes unlocked! You can also preview any playful kid-safe theme.',
    testTurn18: 'Test Turn-18 Upgrade',
    kidSectionTitle: 'Child Mode Mascot Themes',
    kidSectionDesc: 'Playful companion themes designed for younger users.',
    adultSectionTitle: 'Adult Themes (18+)',
    adultSectionDesc: 'Crisp, high-contrast themes that unlock automatically when turning 18.',
    workSectionTitle: 'Work Mode Theme',
    workSectionDesc: 'Clean daylight workspace built for focus and executive workflows.',
    yearsOld: 'yrs',
  },
  themeTaglines: {
    'ai-bunny': 'Sky-blue robo bunny & soft cloud vibes',
    jim: 'Sunlit backpack explorer & cheerful warmth',
    spooder: 'Comic red & blue web-slinging companion',
    'burrito-sanjitho': 'Fiesta burrito & lightning coder duo',
    atombot: 'Cobalt & crimson retro-science bot',
    dinobyte: 'Pixel forest dino & emerald arcade play',
    astropup: 'Deep-space pup & comet gold shine',
    'obsidian-volt': 'Signature VENEX dark slate with red & blue precision',
    'crimson-steel': 'Graphite titanium with sharp crimson focus',
    'cobalt-editorial': 'Architectural newsprint & deep cobalt ink',
    'executive-slate': 'High-clarity daylight workspace for deep focus',
  },
  code: {
    title: 'VENEX Code Studio',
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
    quick: 'Quick',
    thinkLong: 'Think Long',
    council: 'AI Council',
    tasks: {
      generate: 'Generate',
      fix: 'Fix Bug',
      explain: 'Refactor',
      tests: 'Tests',
    },
    langStackLabel: 'Language / Stack (your choice)',
    langStackPlaceholder: 'Any (e.g. Python, Rust, React)',
    fileCountLabel: 'File Count (your choice)',
    fileCountPlaceholder: 'Auto / prompt decides',
    promptInstrLabel: 'Prompt & File Instructions',
    loadFile: 'Load File',
    stopStreaming: 'Stop Streaming',
    placeholders: {
      generate:
        'Describe what to build, which language to use, and how many files you want (e.g., "Build a 3-file app with index.html, style.css, and app.js")...',
      fix: 'Paste broken code and describe what needs fixing...',
      explain: 'Paste code to refactor, optimize, or explain...',
      tests: 'Paste code to write unit tests for...',
    },
    errFileSize: 'Code file must be under 300 KB.',
  },
  games: {
    names: {
      battleship: 'Battleship',
      chess: 'Chess',
      checkers: 'Checkers',
      reversi: 'Reversi / Othello',
      connect4: 'Connect 4',
      tictactoe: 'Tic-Tac-Toe',
    },
    levelLabel: 'Level:',
    levels: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
    },
    muteSounds: 'Mute game sounds',
    enableSounds: 'Enable game sounds',
    blockedTitle: 'Blocked by Family Safety',
    blockedLimit: (mins) => `Daily game play limit (${mins} mins) reached for today.`,
    blockedParent: 'A parent paused this game on your child profile.',
    tttTitle: 'Tic-Tac-Toe vs VENEX',
    tttSub: (lvl) => `You are X · VENEX AI is O (${lvl} level)`,
    playAgain: 'Play Again',
    tttWin: 'Victory! You outsmarted VENEX!',
    tttLoss: 'VENEX AI took this round.',
    tttDraw: 'Draw game!',
    chessTitle: 'Chess vs VENEX AI',
    chessCalculating: 'VENEX is calculating...',
    chessCheck: 'Check! Protect your King.',
    chessTurnYour: (lvl) => `Turn: Your Move (White) · ${lvl} level`,
    chessTurnAi: (lvl) => `Turn: VENEX (Black) · ${lvl} level`,
    timeOff: 'No Timer',
    drawBtn: 'Draw',
    resignBtn: 'Resign',
    flipBtn: 'Flip',
    newMatchBtn: 'New Match',
    youWhite: 'You (White)',
    choosePromo: 'Choose Promotion Piece',
    chessWin: 'Checkmate! You defeated VENEX!',
    chessLoss: 'Checkmate! VENEX AI wins.',
    chessDraw: 'Draw by stalemate or insufficient material.',
    chessResigned: 'You resigned the match.',
    chessDrawAgreed: 'Draw agreed! VENEX accepted your offer.',
    chessDrawPrompt: 'Make at least 2 moves before offering a draw!',
    chessDrawAccepted: 'Well fought — I accept the draw!',
    chessDrawDeclined: 'Draw declined! I still see winning chances on the board.',
    chessStartBanter: (lvl) => `You have White against VENEX (${lvl}). Good luck!`,
    c4Title: 'Connect 4 vs VENEX',
    c4Sub: (lvl) => `You are Blue · VENEX AI is Red (${lvl} level)`,
    dropBtn: 'Drop',
    c4Win: 'Four in a row! You win!',
    c4Loss: 'VENEX connected four!',
    c4Draw: 'Board full — Draw!',
    c4StartBanter: (lvl) => `Connect 4 on ${lvl} level — drop a checker!`,
    venexCorner: 'VENEX Corner',
    opponentCommentary: 'Opponent Commentary',
    scoreSheet: 'Score Sheet',
    movesCount: (n) => `${n} moves`,
    noMovesYet: 'No moves played yet.',
    recentMatches: 'Recent Matches',
    noMatchesYet: 'Finish a match against VENEX to record history.',
    results: {
      win: 'win',
      loss: 'loss',
      draw: 'draw',
    },
    battleship: {
      title: 'Battleship vs VENEX AI',
      setupDesc: (count) =>
        `Fleet Setup · Click a ship & place it on your 10×10 grid (${count}/5 placed)`,
      aiLocking: 'VENEX AI is locking onto coordinates...',
      yourSalvo: (acc, hits, total, lvl) =>
        `Your Salvo · Accuracy: ${acc}% (${hits}/${total} hits) · AI ${lvl}`,
      winDesc: (shots) => `Victory! Enemy fleet sunk in ${shots} shots.`,
      lossDesc: 'Defeat! VENEX AI sunk your entire fleet.',
      horizontal: 'Horizontal',
      vertical: 'Vertical',
      randomize: 'Randomize',
      clear: 'Clear',
      launchBattle: 'Launch Battle',
      newBattle: 'New Battle',
      enemyWaters: 'Enemy Waters (Fire Here)',
      sunkCount: (sunk) => `Sunk: ${sunk}/5`,
      yourSetupGrid: 'Your Fleet Setup Grid',
      yourWaters: 'Your Fleet Waters',
      shipsPlaced: (count) => `${count}/5 Ships`,
      intactCount: (intact) => `Intact: ${intact}/5`,
      radarFeed: 'Radar Feed',
      winBanner: (shots, acc) => `Victory! Sunk all enemy ships in ${shots} shots (${acc}% accuracy).`,
      lossBanner: 'Defeat! VENEX AI sunk all 5 of your ships.',
      playAgain: 'Play Again',
      initLog: 'Place or randomize your 5 warships, then launch the naval battle!',
      resetLog: 'Arrange your fleet or click Launch Battle to take on VENEX AI!',
      battleStartLog: 'Battle stations! Fire at any coordinate in Enemy Waters.',
      readyStatus: (lvl) => `Battleship ready on ${lvl} level — deploy your fleet!`,
      deployedStatus: (lvl) => `Fleet deployed! Target an enemy square (AI ${lvl}).`,
      ships: {
        carrier: 'Carrier',
        battleship: 'Battleship',
        cruiser: 'Cruiser',
        submarine: 'Submarine',
        destroyer: 'Destroyer',
      },
      youFiredHit: (coord) => `You fired at ${coord} -> DIRECT HIT!`,
      youFiredMiss: (coord) => `You fired at ${coord} -> Splash (Miss)`,
      youFiredSunk: (coord, ship) => `You fired at ${coord} -> HIT & SUNK enemy ${ship}!`,
      aiFiredHit: (coord) => `VENEX fired at ${coord} -> HIT YOUR SHIP!`,
      aiFiredMiss: (coord) => `VENEX fired at ${coord} -> Missed`,
      aiFiredSunk: (coord, ship) => `VENEX fired at ${coord} -> SUNK your ${ship}!`,
    },
    checkers: {
      title: 'Checkers vs VENEX AI',
      aiPlanning: 'VENEX is planning a move...',
      multiJump: 'Multi-jump chain! Keep jumping with the glowing piece.',
      forcedJump: 'Forced Jump Rule: Click a highlighted piece that has a capture!',
      scoreLine: (p, ai, lvl) => `You (Crimson: ${p}) vs VENEX (Slate: ${ai}) · ${lvl} level`,
      newMatch: 'New Match',
      winBanner: 'Victory! You conquered VENEX in Checkers!',
      lossBanner: 'VENEX AI took this Checkers match.',
      playAgain: 'Play Again',
      readyStatus: (lvl) => `Checkers ready (AI ${lvl}). You play Crimson — jump when forced!`,
      doubleJumpStatus: 'Double jump available! Finish your capture chain.',
      forcedJumpStatus: 'A capture jump is available — choose a highlighted checker!',
    },
    reversi: {
      title: 'Reversi / Othello vs VENEX',
      aiFlanking: 'VENEX is flanking discs...',
      scoreLine: (p, ai, legal) => `You (Dark: ${p}) vs VENEX (Light: ${ai}) · ${legal} legal moves`,
      newMatch: 'New Match',
      you: 'You',
      venexAi: 'VENEX AI',
      winBanner: (p, ai) => `Victory! You beat VENEX ${p}–${ai}!`,
      lossBanner: (ai, p) => `VENEX AI won ${ai}–${p}.`,
      drawBanner: (p) => `Draw! Tied at ${p} discs each.`,
      playAgain: 'Play Again',
      readyStatus: (lvl) => `Reversi / Othello ready (AI ${lvl}). Corners are gold!`,
      aiPassedStatus: 'VENEX had no legal moves and passed back to you!',
      youPassedStatus: 'You have no legal moves — VENEX goes again!',
      aiNoMovesStatus: 'VENEX has no legal moves — your turn again!',
    },
  },
  connect: {
    title: 'ATAF Connect & Website Links',
    subtitle:
      'Link VENEX AI to ChatterChap, Janisland, Atomic Typing, or any website. Save contacts, synced ranks, and Bridge API URLs so cross-app commands run automatically.',
    cloudSynced: 'Cloud Synced',
    savedLocally: 'Saved Locally',
    addWebsite: 'Add Website',
    tryInChat: 'Try right now in AI Chat',
    quickCmds: {
      chatterchap: (target) => `Text ${target} on ChatterChap`,
      janisland: 'Check rank of ATAF on Janisland',
      typing: 'Check score of ATAF on Atomic Typing',
      readJanisland: 'Read the Janisland link',
    },
    addFormTitle: 'Link Another ATAF or Web App',
    siteName: 'Site Name',
    siteUrl: 'Website URL',
    category: 'Category',
    categories: {
      custom: 'Custom Website',
      chat: 'Chat / Messaging',
      game: 'Game / Leaderboard',
      typing: 'Typing / Learning',
    },
    contactsOpt: 'Contacts (comma separated, optional)',
    bridgeOpt: 'Live Bridge API URL (auto-defaults to /api/venex-bridge if blank)',
    connectBtn: 'Connect Website',
    connected: 'Connected',
    paused: 'Paused',
    handleLabel: 'Handle:',
    contactsLabel: 'Contacts:',
    none: 'None',
    rankStatsLabel: 'Rank / Stats:',
    typingStatsLabel: 'Typing Stats:',
    profileNoteLabel: 'Profile Note:',
    notSyncedYet: 'Not synced yet',
    ready: 'Ready',
    bridgeUrlLabel: 'Bridge URL:',
    syncedLabel: 'Synced',
    notSet: 'Not set',
    yourUsernameLabel: 'Your Username (starts ChatterChap texts)',
    yourHandleLabel: 'Your Handle / Player Name',
    textersLabel: 'Texters by Username (comma separated)',
    contactsFieldLabel: 'Contacts (comma separated)',
    syncedRankLabel: 'Synced Champion Rank & Stats',
    syncedWpmLabel: 'Synced WPM, Accuracy & Lesson',
    syncedNoteLabel: 'Synced Profile Note / Status',
    liveBridgeLabel: 'Live Bridge API URL',
    useDefaultBridge: 'Use Default Bridge',
    saveSync: 'Save Sync',
    syncing: 'Syncing...',
    syncedBtn: 'Synced',
    doneBtn: 'Done',
    syncContactsBtn: 'Sync & Contacts',
    testLinkBtn: 'Test Link',
    openBtn: 'Open',
    outboxTitle: (count) => `Cross-Site Action Outbox (${count})`,
    hideBridgeSpec: 'Hide JSON Spec',
    showBridgeSpec: 'Live Bridge API Format',
    bridgeSpecDesc:
      'All ATAF sites default to /api/venex-bridge. Implement this POST handler for silent delivery & live rank reads:',
    emptyActions:
      'No cross-site actions yet. Try asking VENEX AI in Chat: "your_username text ATAF on ChatterChap hey, wanna play?" or "Tell me rank of ATAF on Janisland".',
    fromLabel: 'From:',
    toLabel: 'To:',
    openApp: (name) => `Open ${name}`,
    builtInDescs: {
      chatterchap: 'ATAF live chat app for messaging friends and channels.',
      janisland: 'A Battle Story by ATAF — story quests, heroes, and champion hall.',
      'atomic-typing': 'Type faster, speak smarter — WPM lessons, challenges, certificates.',
    },
  },
  family: {
    childActiveTitle: 'Child Safety Mode Active',
    childActiveDesc:
      'Family Group controls are managed by an adult (18+). When you turn 18, VENEX will automatically upgrade your account and theme to Adult Mode.',
    test18Title: 'Want to test the 18th birthday upgrade?',
    test18Desc: 'Simulates turning 18 and upgrades your account from kid themes to adult themes.',
    simulate18Btn: 'Simulate Turning 18',
    headerTitle: 'Family Safety Groups & Member Profiles',
    headerDesc:
      'Add kids and adults (18+) to a Family Group, lock Child Mode for minors, and customize themes, games, and daily time limits.',
    googleSyncBtn: 'Sign in with Google for Cloud Family Sync',
    createTitle: 'Create Your Family Group',
    createDesc:
      'Adults (18+) can create a family group to add children and other adults with tailored modes, themes, and safety rules.',
    groupNameLabel: 'Family Group Name',
    createBtn: 'Create Family Group',
    creatingBtn: 'Creating...',
    codeLabel: 'Code:',
    ownerIdLabel: 'Owner ID:',
    addMemberTitle: 'Add Family Member',
    childUnder18: 'Child (Under 18)',
    adult18Plus: 'Adult (18+)',
    adultName: 'Adult Name',
    childName: 'Child Name',
    adultAge: 'Adult Age (18+)',
    childAge: 'Child Age',
    dailyLimitMins: 'Daily Time Limit (mins)',
    starterAdultTheme: 'Starter Adult Theme',
    starterKidTheme: 'Starter Kid Theme',
    optionalUid: 'Optional Member Account UID (if linking a separate account)',
    optionalUidPlaceholder: 'Leave empty to manage right in this group',
    addAdultBtn: 'Add Adult Member',
    addChildBtn: 'Add Child Profile',
    noMembers: 'No members added yet. Add a child or adult profile on the left.',
    ageLabel: 'Age',
    themeLabel: 'Theme:',
    usedLabel: 'Used',
    switchAdultView: 'Switch to Adult View',
    switchChildView: 'Switch to Child View',
    childModeLock: 'Child Mode Lock',
    lockedOn: 'Locked On',
    unlocked: 'Unlocked',
    workModeAccess: 'Work Mode Access',
    blocked: 'Blocked',
    enabled: 'Enabled',
    roastStudio: 'Roast Studio',
    fullAccess: 'Full Access',
    kidSafeOnly: 'Kid-Safe Only',
    allowedGames: 'Allowed Games',
    dailyLimit: 'Daily Limit',
    readyGrad18: 'Age 18 reached — ready for Adult Mode!',
    upgradeThemeBtn: 'Upgrade Theme',
    defaultFamilySuffix: 'Family',
  },
};

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends (...args: infer A) => infer R
    ? (...args: A) => R
    : T[K] extends Array<infer U>
      ? U[]
      : T[K] extends Record<string, unknown>
        ? DeepPartial<T[K]>
        : T[K];
};

function mergeTranslations(
  base: UiTranslations,
  override: DeepPartial<UiTranslations>
): UiTranslations {
  const result: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override) as Array<keyof UiTranslations>) {
    const val = override[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      typeof base[key] === 'object' &&
      !Array.isArray(base[key])
    ) {
      result[key] = { ...(base[key] as Record<string, unknown>), ...(val as Record<string, unknown>) };
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result as unknown as UiTranslations;
}

const TRANSLATIONS: Record<AppLanguage, UiTranslations> = {
  en: EN_TRANSLATIONS,
  la: LA_TRANSLATIONS,
  es: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'Ajustes',
    },
    chat: {
      childSubtitle: 'Compañero seguro para niños con búsqueda web en vivo',
      workSubtitle: 'Respuestas ejecutivas estructuradas con búsqueda web',
      adultSubtitle: 'IA adaptable con búsqueda web en tiempo real',
      webSearchOn: 'Búsqueda Web Activa',
      webSearchOff: 'Búsqueda Web Apagada',
      clear: 'Limpiar',
      heyUser: (name) => `Hola ${name}, soy VENEX AI`,
      childEmptyDesc: (themeName) =>
        `¡Pasando el rato con el tema ${themeName}! Pide historias, ayuda con matemáticas o busca en la web.`,
      workEmptyDesc: 'Listo para resúmenes ejecutivos, cálculos y búsqueda web en vivo.',
      adultEmptyDesc: 'Pregunta lo que quieras, resuelve matemáticas, busca en la web o juega.',
      webSources: 'Fuentes Web',
      searchingThinking: 'Comprobando y buscando en la web...',
      thinking: 'VENEX está pensando...',
      childPlaceholder: (themeName) => `Pregunta a ${themeName}, haz cálculos o busca en la web...`,
      workPlaceholder: 'Pregunta al Asistente de Trabajo o busca información en vivo...',
      adultPlaceholder: 'Escribe a VENEX AI, haz cálculos o busca en la web...',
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
      title: 'Estudio de Bromas VENEX',
      childSub: 'Modo infantil seguro activo: solo chistes divertidos para todo público.',
      workSub: 'Humor ligero y seguro para la oficina.',
      adultSub: 'Genera bromas ingeniosas personalizadas según el nivel de picante.',
      targetLabel: '¿A quién o qué debería bromear VENEX?',
      contextLabel: 'Detalle divertido o contexto (opcional)',
      spiceLabel: 'Nivel de Picante',
      generate: 'Generar Broma',
      generating: 'Preparando broma...',
      savedTitle: 'Bromas Guardadas',
      savedCount: (n) => `${n} guardadas`,
      emptySaved: 'Tus bromas generadas aparecerán aquí para verlas de nuevo.',
    },
    work: {
      title: 'Modo Trabajo VENEX',
      subtitle: 'Herramientas de productividad con resultados ejecutivos claros.',
      outputSuffix: 'Resultado',
      emptyOutput: 'Elige una herramienta, pega tus notas y genera una respuesta clara.',
      drafting: 'Redactando...',
    },
    themes: {
      title: 'Temas y Experiencia por Edad',
    },
    code: {
      title: 'Estudio de Código VENEX',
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
  }),
  fr: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'Paramètres',
    },
    chat: {
      childSubtitle: 'Compagnon adapté aux enfants avec recherche web en direct',
      workSubtitle: 'Réponses structurées pour le travail avec recherche web',
      adultSubtitle: 'IA adaptative avec recherche web en direct',
      webSearchOn: 'Recherche Web Activée',
      webSearchOff: 'Recherche Web Désactivée',
      clear: 'Effacer',
      heyUser: (name) => `Salut ${name}, je suis VENEX AI`,
      childEmptyDesc: (themeName) =>
        `En mode ${themeName} ! Demande des histoires, des maths ou cherche sur le web en sécurité.`,
      workEmptyDesc: 'Prêt pour vos synthèses, calculs et recherches web en direct.',
      adultEmptyDesc: 'Posez vos questions, faites des maths, cherchez sur le web ou jouez.',
      webSources: 'Sources Web',
      searchingThinking: 'Vérification et recherche web...',
      thinking: 'VENEX réfléchit...',
      childPlaceholder: (themeName) => `Demande à ${themeName}, calcule ou cherche sur le web...`,
      workPlaceholder: 'Demandez à l’Assistant Travail ou recherchez en direct...',
      adultPlaceholder: 'Écrivez à VENEX AI, posez un calcul ou cherchez...',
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
      title: 'Studio Clash VENEX',
      childSub: 'Mode enfant sûr actif — blagues gentilles uniquement.',
      workSub: 'Humour de bureau léger et adapté au travail.',
      adultSub: 'Générez des vannes percutantes selon votre niveau.',
      targetLabel: 'Qui ou quoi VENEX doit-il taquiner ?',
      contextLabel: 'Détail amusant ou contexte (facultatif)',
      spiceLabel: 'Intensité',
      generate: 'Générer',
      generating: 'Préparation...',
      savedTitle: 'Enregistrés',
      savedCount: (n) => `${n} enregistrés`,
      emptySaved: 'Vos vannes générées apparaîtront ici.',
    },
    work: {
      title: 'Mode Travail VENEX',
      subtitle: 'Outils de productivité avec synthèses structurées.',
      outputSuffix: 'Résultat',
      emptyOutput: 'Choisissez un outil, collez vos notes et lancez la génération.',
      drafting: 'Rédaction...',
    },
    themes: {
      title: 'Thèmes et Expérience par Âge',
    },
    code: {
      title: 'Studio Code VENEX',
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
  }),
  de: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'Einstellungen',
    },
    chat: {
      webSearchOn: 'Websuche An',
      webSearchOff: 'Websuche Aus',
      clear: 'Leeren',
      heyUser: (name) => `Hallo ${name}, ich bin VENEX AI`,
      webSources: 'Webquellen',
      searchingThinking: 'Prüfe und suche im Web...',
      thinking: 'VENEX denkt nach...',
      send: 'Senden',
    },
  }),
  pt: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'Configurações',
    },
    chat: {
      webSearchOn: 'Busca Web Ativa',
      webSearchOff: 'Busca Web Desativada',
      clear: 'Limpar',
      heyUser: (name) => `Olá ${name}, eu sou o VENEX AI`,
      webSources: 'Fontes da Web',
      searchingThinking: 'Verificando e buscando na web...',
      thinking: 'VENEX está pensando...',
      send: 'Enviar',
    },
  }),
  it: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'Impostazioni',
    },
    chat: {
      webSearchOn: 'Ricerca Web Attiva',
      webSearchOff: 'Ricerca Web Disattiva',
      clear: 'Cancella',
      heyUser: (name) => `Ciao ${name}, sono VENEX AI`,
      webSources: 'Fonti Web',
      searchingThinking: 'Controllo e cerco sul web...',
      thinking: 'VENEX sta pensando...',
      send: 'Invia',
    },
  }),
  hi: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'सेटिंग्स',
    },
    chat: {
      webSearchOn: 'वेब खोज चालू',
      webSearchOff: 'वेब खोज बंद',
      clear: 'साफ़ करें',
      heyUser: (name) => `नमस्ते ${name}, मैं VENEX AI हूँ`,
      webSources: 'वेब स्रोत',
      searchingThinking: 'जांच और वेब खोज जारी है...',
      thinking: 'VENEX सोच रहा है...',
      send: 'भेजें',
    },
  }),
  ja: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: '設定',
    },
    chat: {
      webSearchOn: 'Web検索 オン',
      webSearchOff: 'Web検索 オフ',
      clear: 'クリア',
      heyUser: (name) => `こんにちは ${name}さん、VENEX AIです`,
      webSources: 'Webソース',
      searchingThinking: '確認・Web検索中...',
      thinking: 'VENEXが考えています...',
      send: '送信',
    },
  }),
  ko: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: '설정',
    },
    chat: {
      webSearchOn: '웹 검색 켜짐',
      webSearchOff: '웹 검색 꺼짐',
      clear: '지우기',
      heyUser: (name) => `안녕하세요 ${name}님, VENEX AI입니다`,
      webSources: '웹 출처',
      searchingThinking: '확인 및 웹 검색 중...',
      thinking: 'VENEX이 생각 중입니다...',
      send: '보내기',
    },
  }),
  zh: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: '设置',
    },
    chat: {
      webSearchOn: '联网搜索已开启',
      webSearchOff: '联网搜索已关闭',
      clear: '清空',
      heyUser: (name) => `你好 ${name}，我是 VENEX AI`,
      webSources: '网页来源',
      searchingThinking: '正在判断并联网搜索...',
      thinking: 'VENEX 正在思考...',
      send: '发送',
    },
  }),
  ar: mergeTranslations(EN_TRANSLATIONS, {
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
      settings: 'الإعدادات',
    },
    chat: {
      webSearchOn: 'بحث الويب مفعّل',
      webSearchOff: 'بحث الويب متوقف',
      clear: 'مسح',
      heyUser: (name) => `مرحباً ${name}، أنا VENEX AI`,
      webSources: 'مصادر الويب',
      searchingThinking: 'جارٍ التحقق والبحث على الويب...',
      thinking: 'VENEX يفكر...',
      send: 'إرسال',
    },
  }),
};

export function getTranslations(code: AppLanguage): UiTranslations {
  return TRANSLATIONS[code] ?? EN_TRANSLATIONS;
}
