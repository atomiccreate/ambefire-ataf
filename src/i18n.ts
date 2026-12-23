import {
  AccountMode,
  AiActStyle,
  AiMood,
  AmberfireModelId,
  AppLanguage,
  AtomicPsdSeverity,
  AtomicPsdSignalType,
  AtomicPsdSourceArea,
  AtomicPsdStatus,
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
    admin: string;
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
    sponsorsChatterbotNote: string;
    youtubeLabel: string;
    turn18Auto: string;
    turn18Member: (name: string) => string;
    turn18Self: string;
    idleSignedOutTitle: string;
    idleSignedOutDesc: string;
    signBackIn: string;
    modeSummary: Record<AccountMode, string>;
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
    modelLabel: string;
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
    contactNotFound: string;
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
    exportChat: string;
    voiceDictate: string;
    voiceListening: string;
    voiceUnsupported: string;
    settingsForwardBtn: string;
    lockedInSettings: string;
    lockedSignIn: string;
    downloadPdf: string;
    pdfReadyLabel: string;
    aiBreakBanner: (secs: number) => string;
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
      workspace: string;
      data: string;
    };
    accountModeTitle: string;
    accountModeDesc: string;
    workspaceUnlockedTitle: string;
    workspaceGuestTitle: string;
    workspaceUnlockedDesc: string;
    workspaceGuestDesc: string;
    openHubBtn: string;
    defaultModelTitle: string;
    defaultThinkingSpeed: string;
    quickTitle: string;
    quickDesc: string;
    thinkLongTitle: string;
    thinkLongDesc: string;
    councilTitle: string;
    councilDesc: string;
    defaultFocusTitle: string;
    defaultFocusDesc: string;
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
      blackjack: string;
      battleship: string;
      uno: string;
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
    modeSubtitles: Record<AccountMode, string>;
    starterLabel: string;
    starters: Record<AccountMode, string[]>;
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
    leaderboardTitle: string;
    leaderboardEmpty: string;
    leaderboardYou: string;
    leaderboardSortPoints: string;
    leaderboardSortWins: string;
    leaderboardSortStreak: string;
    leaderboardCols: {
      rank: string;
      player: string;
      record: string;
      points: string;
    };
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
    blackjack: {
      title: string;
      sub: (lvl: string) => string;
      shoeLabel: (pct: number) => string;
      bankrollLabel: string;
      pts: string;
      resetTable: string;
      dealerLabel: (total: number, revealed: boolean) => string;
      dealerIdle: string;
      standAll17: string;
      hitSoft17: string;
      shoeTag: string;
      placeBetPrompt: string;
      dealerPlaying: string;
      chooseAction: string;
      reshuffledNotice: string;
      yourSeat: string;
      tableRules: string;
      handLabel: (n: number) => string;
      playerTotal: (total: number, soft: boolean) => string;
      betTag: string;
      outcomes: Record<'win' | 'loss' | 'push' | 'blackjack', string>;
      coachLabel: string;
      coachAdvice: (move: 'HIT' | 'STAND' | 'DOUBLE' | 'SPLIT') => string;
      stakeLabel: string;
      allIn: string;
      refillAndDeal: string;
      dealAgain: string;
      dealBtn: string;
      hitBtn: string;
      standBtn: string;
      doubleBtn: string;
      splitBtn: string;
      coachBtn: string;
      readyTurn: (lvl: string) => string;
      naturalWin: (net: number) => string;
      roundWin: (net: number) => string;
      roundLoss: (loss: number) => string;
      roundPush: string;
    };
    modeArenaNote: Record<AccountMode, string>;
    uno: {
      title: string;
      scoreLine: (p: number, ai: number, lvl: string) => string;
      catchAiBtn: string;
      unoPrimedBtn: string;
      unoBtn: string;
      newMatch: string;
      aiHandLabel: (count: number) => string;
      drawBtn: string;
      activeColorLabel: string;
      winBanner: string;
      lossBanner: string;
      yourTurn: string;
      aiTurn: string;
      passTurnBtn: string;
      chooseColor: string;
      yourHandLabel: (count: number) => string;
      playAgain: string;
      startBanner: (lvl: string) => string;
      readyStatus: (lvl: string) => string;
      aiPassed: string;
      aiPlayedPenalty: (sym: string, n: number) => string;
      aiSkippedYou: string;
      aiDrewAndPlayed: (color: string, sym: string) => string;
      aiDrewPass: string;
      aiForgotUnoHint: string;
      aiPlayedCard: (color: string, sym: string) => string;
      caughtYouPenalty: string;
      youPlayedPenalty: (sym: string, n: number) => string;
      youSkippedAi: string;
      youPlayedCard: (color: string, sym: string) => string;
      drewPlayableHint: string;
      drewNoMatch: string;
      passedTurn: string;
      unoShouted: string;
      caughtAiBanner: string;
      aiActionLog: (s: string) => string;
      youActionLog: (s: string) => string;
      colors: Record<'red' | 'amber' | 'green' | 'blue', string>;
    };
    duel21: {
      title: string;
      scoreLine: (r: number, maxR: number, pWins: number, aiWins: number, lvl: string) => string;
      newMatch: string;
      aiTotalLabel: (score: number, revealed: boolean) => string;
      yourTotalLabel: (score: number) => string;
      hitBtn: string;
      standBtn: string;
      nextRoundBtn: string;
      playAgain: string;
      roundPush: string;
      roundNaturalWin: string;
      roundNaturalLoss: string;
      readyPrompt: string;
      roundStatus: (r: number, maxR: number, lvl: string) => string;
      roundBustLoss: string;
      roundAiBustWin: string;
      roundScoreWin: (p: number, a: number) => string;
      roundScoreLoss: (a: number, p: number) => string;
      aiDrawing: string;
      hitLog: (card: string) => string;
      standLog: (score: number) => string;
      matchWinBanner: (p: number, a: number) => string;
      matchLossBanner: (a: number, p: number) => string;
      matchDrawBanner: (p: number) => string;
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
    testAllBtn: string;
    testingAllBtn: string;
    onlineLabel: string;
    offlineLabel: string;
    webSyncReady: string;
    bridgeLive: string;
    configureBtn: string;
    configPanelTitle: string;
    runnerTitle: string;
    runnerDesc: string;
    actionSendMsg: string;
    actionCheckRank: string;
    actionCheckStats: string;
    actionInspectSite: string;
    runHereBtn: string;
    runningBtn: string;
    askInChatBtn: string;
    messageLabel: string;
    messagePlaceholder: string;
    queryLabel: string;
    queryPlaceholder: string;
    latestResultTitle: string;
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
  atomicPsd: {
    badge: string;
    title: string;
    subtitle: string;
    disclaimer: string;
    cloudSynced: string;
    localSessionOnly: string;
    passwordDrillTitle: string;
    passwordStrengthLabel: string;
    passwordWeak: string;
    passwordFair: string;
    passwordStrong: string;
    passwordChecks: {
      minLength8: string;
      mixedCase: string;
      numberOrSymbol: string;
      notCommon: string;
    };
    emailVerifyNotice: string;
    flagActionBtn: string;
    flaggedToast: string;
    autoSignalNotice: (summary: string) => string;
    reportFormTitle: string;
    areaLabel: string;
    signalLabel: string;
    severityLabel: string;
    summaryLabel: string;
    summaryPlaceholder: string;
    evidenceLabel: string;
    evidencePlaceholder: string;
    submitBtn: string;
    submittingBtn: string;
    submittedOk: string;
    queueTitle: string;
    adminQueueBadge: string;
    refreshBtn: string;
    emptyReports: string;
    statusLabel: string;
    adminNotePlaceholder: string;
    markSafeBtn: string;
    confirmIssueBtn: string;
    dismissBtn: string;
    reviewedByLabel: string;
    areas: Record<AtomicPsdSourceArea, string>;
    signals: Record<AtomicPsdSignalType, string>;
    severities: Record<AtomicPsdSeverity, string>;
    statuses: Record<AtomicPsdStatus, string>;
  };
  models: Record<AmberfireModelId, { name: string; badge: string; desc: string }>;
  commandPalette: {
    triggerBtn: string;
    placeholder: string;
    instantCalcLabel: string;
    noMatches: string;
    footerTip: string;
    catGames: string;
    catNavigate: string;
    catModels: string;
    catSpeed: string;
    catModes: string;
    actionBlackjack: string;
    actionSettings: string;
    switchModelPrefix: string;
    switchSpeedPrefix: string;
    switchModePrefix: string;
    activeTag: string;
  };
  welcome: {
    kicker: string;
    headline: string;
    subhead: string;
    signInBtn: string;
    continueGuestBtn: string;
    guestHint: string;
    highlights: Array<{ title: string; desc: string }>;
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
    admin: 'Admin',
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
    settingsTooltip: 'Open Amberfire Settings',
    openAccounts: 'Open Accounts',
    verifyBanner:
      'Account created! Check your email inbox for a verification link for cloud sync, or use Google sign-in anytime.',
    childBannerTitle: 'Child Mode Notice:',
    childBannerUnder18:
      'You are under 18, so Amberfire stays in safe Child Mode with playful mascot themes (AI Bunny, Jim, Spooder, Burrito Sanjitho, AtomBot, DinoByte, AstroPup) until you turn 18.',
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
    sponsorsChatterbotNote:
      'ATAF using Amberfire models has created Chatterbot, which only has use in ChatterChap.',
    youtubeLabel: 'YouTube:',
    turn18Auto: 'Happy 18th Birthday! Amberfire automatically upgraded your account to Adult Mode.',
    turn18Member: (name) =>
      `${name} turned 18! Theme automatically upgraded to Amberfire (Adult Mode).`,
    turn18Self:
      'Age check completed (18+)! Theme automatically upgraded from Child Mode to Adult Mode.',
    idleSignedOutTitle: 'Signed out after 15 minutes of inactivity:',
    idleSignedOutDesc:
      'For your security, your session ended after 15 minutes idle. Please sign back in to continue.',
    signBackIn: 'Sign Back In',
    modeSummary: {
      child: 'Kid-Safe G-Rated AI · Models: AmberX & AmberV · Playful Mascot Themes',
      adult: 'Adult Mode (18+) · Unfiltered Creative & Tech Access · Models: AmberX, AmberV, FireX & FireV',
      work: 'Executive Work Mode (18+) · Structured Briefs, KPIs & Specs · All 4 Models + WorkVX',
    },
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
    workModeTitle: 'Amberfire Work Assistant',
    webSearchOn: 'Web Search On',
    webSearchOff: 'Web Search Off',
    clear: 'Clear',
    heyUser: (name) => `Hey ${name}, I'm Amberfire`,
    childEmptyDesc: (themeName) =>
      `Hanging out in ${themeName} theme! Ask for stories, math help, or search the web safely.`,
    workEmptyDesc: 'Ready for executive summaries, drafts, math checks, and live web research.',
    adultEmptyDesc: 'Ask anything, solve math, search live web topics, or switch to Roast Studio and Games.',
    webSources: 'Web Sources',
    searchingThinking: 'Checking & searching the web...',
    thinking: 'Amberfire is thinking...',
    thinkingDeep: 'Reasoning deeply & cross-checking...',
    childPlaceholder: (themeName) => `Ask ${themeName}, try a math problem, or search the web...`,
    workPlaceholder: 'Ask Amberfire Work Assistant or search live info...',
    adultPlaceholder: 'Message Amberfire, ask math, or search the web...',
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
    modelLabel: 'Model:',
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
    howActTitle: 'How should Amberfire act?',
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
    councilTitleBadge: 'Amberfire AI Council',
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
    micTooltip: 'Voice dictation (Amberfire voice transcription)',
    micStopTooltip: 'Stop recording',
    transcribing: 'Transcribing...',
    enhanceTooltip: 'Enhance prompt with 1 click',
    enhancing: 'Enhancing...',
    slashCommandsTitle: 'Slash Commands',
    slashHint: 'Click or press Tab / Enter to apply',
    imageAttachedFallback: 'Analyze the attached image.',
    fileAttachedFallback: (name) => `Analyze the attached file: ${name}`,
    rememberedInline: (fact) => `Remembered in Amberfire Memory: "${fact}"`,
    sentLive: 'Sent Live',
    readyToSend: 'Ready to Send',
    synced: 'Synced',
    needsSync: 'Needs Sync',
    contactNotFound: 'Contact Not Found',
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
    exportChat: 'Export .md',
    voiceDictate: 'Voice dictation',
    voiceListening: 'Listening... click to stop',
    voiceUnsupported: 'Voice dictation is unavailable in this browser.',
    settingsForwardBtn: 'Customize in Settings',
    lockedInSettings: 'Locked in chat · Change in Settings',
    lockedSignIn: 'Locked · Sign in to unlock Settings',
    downloadPdf: 'Download PDF',
    pdfReadyLabel: 'PDF Document Ready',
    aiBreakBanner: (secs) =>
      `AI is in high demand right now — please take a short break (${secs}s remaining).`,
  },
  canvas: {
    title: 'Amberfire Live Canvas',
    livePreview: 'Live Preview',
    editCode: 'Edit Code',
    openCanvas: 'Open Canvas',
    refinePlaceholder: 'Ask Amberfire to update this canvas (e.g., add dark mode, sound, animation)...',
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
      display: 'Themes & Language',
      workspace: 'Apps & ATAF Connect',
      data: 'Account & Data',
    },
    accountModeTitle: 'Account Mode',
    accountModeDesc: 'Switch between Kid-Safe Child, 18+ Adult, or Executive Work Mode.',
    workspaceUnlockedTitle: 'Full Workspace Unlocked',
    workspaceGuestTitle: 'Guest Access Active',
    workspaceUnlockedDesc: 'Jump straight into ATAF Connect, Studios, Games, Themes, or Family Safety from Settings.',
    workspaceGuestDesc: 'Sign in to unlock Code Studio, Roast Studio, Games Arena, Work Mode, Family Safety, and cloud sync.',
    openHubBtn: 'Open',
    defaultModelTitle: 'Default AI Model',
    defaultThinkingSpeed: 'Default Thinking Speed',
    quickTitle: 'Quick',
    quickDesc: 'Instant answers with lowest latency.',
    thinkLongTitle: 'Think Long',
    thinkLongDesc: 'Extended step-by-step reasoning & checks.',
    councilTitle: 'AI Council',
    councilDesc: '3 parallel specialists + consensus.',
    defaultFocusTitle: 'Default Focus Lens',
    defaultFocusDesc: 'Choose how Amberfire approaches chat answers, research, coding, or study help.',
    aiExpression: 'AI Expression',
    exprAuto: 'When Needed',
    exprAutoDesc: 'Smart mood & tone',
    exprExpressive: 'More Expressive',
    exprExpressiveDesc: 'Warm & lively',
    exprMinimal: 'Calm / Minimal',
    exprMinimalDesc: 'No mood tags',
    howVenexActs: 'How Amberfire Acts',
    customInstructionPlaceholder:
      'Custom instruction (optional): e.g., Act like a friendly coach, keep answers brief...',
    liveWebSearchTitle: 'Live Web Search in Chat',
    liveWebSearchDesc: 'Automatically fetch live news, weather, scores & links.',
    appAiLanguageTitle: 'App & AI Language',
    appAiLanguageDesc: 'Switches both the app labels and Amberfire reply language.',
    selectLanguageAria: 'Select Language',
    activeThemeLabel: (name) => `Active Theme: ${name}`,
    browseThemes: 'Browse Themes',
    showLiveClockTitle: 'Show Live Clock in Chat',
    showLiveClockDesc: 'Display current time and date in the AI Chat header.',
    dingTitle: 'AI Complete Notification Ding',
    dingDesc: 'Play a soft chime when Amberfire finishes generating replies, code, or briefs.',
    gameSoundsTitle: 'Game Sound Effects',
    gameSoundsDesc: 'Play synthesized sound cues for moves and wins in Games Arena.',
    reduceMotionTitle: 'Reduce Animations',
    reduceMotionDesc: 'Stops floating mascot bounce and UI transitions.',
    guestSession: 'Guest Session',
    signedInLabel: (userName, email) => `${userName} (${email || 'Signed In'})`,
    signedInDesc:
      'Full access unlocked: Games, Code Studio, Work Mode, Roasts, Family Safety & cloud sync.',
    guestDesc:
      'AI Chat is available as a guest. Sign in to unlock Settings, ATAF Connect, Games, Code, Work, Roasts & Family Safety.',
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
  models: {
    amberx: {
      name: 'AmberX',
      badge: 'Core',
      desc: 'Fast, bright everyday answers across all themes.',
    },
    amberv: {
      name: 'AmberV',
      badge: 'Visual & Creative',
      desc: 'Imaginative learning, stories & interactive Canvas.',
    },
    firex: {
      name: 'FireX',
      badge: 'Advanced',
      desc: 'Sharper multi-step reasoning, coding & trade-offs.',
    },
    firev: {
      name: 'FireV',
      badge: 'Flagship',
      desc: 'Deep multi-angle synthesis & high-precision analysis.',
    },
    workvx: {
      name: 'WorkVX',
      badge: 'Work Flagship',
      desc: 'Executive briefs, specs, KPIs & strategy matrices.',
    },
  },
  auth: {
    title: 'Accounts & Age Verification',
    subtitle: 'Sign in with Google, create an account, or add up to 2 switchable accounts.',
    closeAria: 'Close account modal',
    guestActiveTitle: 'Guest Session Active',
    guestActiveDesc:
      'Guests can chat freely with saved local history. Sign in or create a free Amberfire account below to unlock Games, Code Studio, Roast Studio, Work Mode, Family Safety, and cloud sync.',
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
      'Good news: AI Chat works right now as a guest with zero login. Sign in to unlock Settings, ATAF Connect, Games, Code, and Work.',
    signInCreateBtn: 'Sign In / Create Account',
    openSettingsBtn: 'Open Settings',
    backToChatBtn: 'Back to AI Chat',
    interactivePreview: 'Interactive Guest Preview',
    exploreHint: 'Explore the layout below — sign in to unlock live access',
    titles: {
      code: 'Code Studio Preview',
      roasts: 'Roast Studio Preview',
      games: 'Games Arena Preview',
      work: 'Work Mode Preview',
      family: 'Family Safety Preview',
      connect: 'ATAF Connect Preview',
      chat: 'AI Chat',
      themes: 'Themes',
    },
    descs: {
      code: 'Generate any number of files in whatever language you type, with Quick, Think Long, or AI Council reasoning.',
      roasts: 'Pick your spice level from kid-safe silly jokes to savage comebacks and save favorites.',
      games: 'Challenge Amberfire in Blackjack, UNO, 21 Card Duel, Battleship, Chess, Checkers, Connect 4, and Tic-Tac-Toe.',
      work: 'Draft executive summaries, action plans, emails, and technical reviews in clean workspaces.',
      family: 'Create parent-managed family groups, lock Child Mode under 18, and set daily play limits.',
      connect: 'Sign in to connect Amberfire with ChatterChap, JanIsland, Atomic Typing, and Amber Bridge apps.',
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
    gamesBubble: '"Ready for a challenge! Sign in to play Blackjack, UNO, 21 Duel, Battleship, Chess & more."',
    gameTitles: {
      blackjack: 'Casino Blackjack vs AI',
      battleship: 'Tactical Battleship vs AI',
      uno: 'UNO vs Amberfire',
      tictactoe: 'Difficulty-Scaled Tic-Tac-Toe',
      chess: 'Full Chess vs Amberfire',
      connect4: 'Connect 4 Strategy Match',
    },
    gamesExtraDesc:
      'Play 4-Deck Blackjack (Hit, Stand, Double, Split), UNO, 21 Card Duel, Battleship, Chess & Checkers vs AI with sound FX.',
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
    title: 'Amberfire Roast Studio',
    childSub: 'Kid-Safe Silly Mode active — goofy, G-rated jokes only.',
    workSub: 'Workplace-safe office humor and light standup banter.',
    adultSub: 'Generate sharp, custom comedy roasts tuned to your spice level.',
    targetLabel: 'Who or what should Amberfire roast?',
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
    title: 'Amberfire Work Mode',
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
        placeholder: 'List today’s tasks and deadlines; Amberfire will rank them by impact...',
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
    amberfire: 'Signature volcanic obsidian with blazing amber & ember precision',
    'crimson-steel': 'Smoked charcoal steel with blazing scarlet focus',
    'amber-parchment': 'Sunlit ivory parchment & warm espresso contrast',
    'executive-slate': 'Crisp warm daylight workspace built for deep focus',
  },
  code: {
    title: 'Amberfire Code Studio',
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
    modeSubtitles: {
      child: 'Kid-Friendly Builder · Step-by-step HTML games, animations & beginner scripts.',
      adult: 'Full-Stack Studio · Unrestricted multi-file apps, canvases, algorithms & APIs.',
      work: 'Enterprise Engineering · Production modules, typed APIs, SQL schemas & unit tests.',
    },
    starterLabel: 'Mode Starters:',
    starters: {
      child: [
        'Build a colorful 1-file HTML catcher game with a cheerful mascot.',
        'Create a space quiz webpage with 5 fun astronomy questions.',
        'Make an interactive bouncing rainbow particle canvas.',
      ],
      adult: [
        'Build a 3-file Pomodoro & ambient synth web app in HTML, CSS, and JS.',
        'Write a TypeScript rate-limiter utility with sliding window tests.',
        'Create an interactive 2D physics particle sandbox in Canvas.',
      ],
      work: [
        'Write a strict TypeScript webhook handler with HMAC verification and retries.',
        'Design a PostgreSQL schema and Drizzle migration for multi-tenant audit logs.',
        'Build a KPI executive dashboard HTML mockup with clean tabular metrics.',
      ],
    },
  },
  games: {
    names: {
      blackjack: 'Blackjack',
      uno: 'UNO',
      duel21: '21 Card Duel',
      battleship: 'Battleship',
      chess: 'Chess',
      checkers: 'Checkers',
      connect4: 'Connect 4',
      tictactoe: 'Tic-Tac-Toe',
      cricket: 'Cricket',
      rockpaperscissors: 'Rock Paper Scissors',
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
    tttTitle: 'Tic-Tac-Toe vs Amberfire',
    tttSub: (lvl) => `You are X · Amberfire is O (${lvl} level)`,
    playAgain: 'Play Again',
    tttWin: 'Victory! You outsmarted Amberfire!',
    tttLoss: 'Amberfire took this round.',
    tttDraw: 'Draw game!',
    chessTitle: 'Chess vs Amberfire',
    chessCalculating: 'Amberfire is calculating...',
    chessCheck: 'Check! Protect your King.',
    chessTurnYour: (lvl) => `Turn: Your Move (White) · ${lvl} level`,
    chessTurnAi: (lvl) => `Turn: Amberfire (Black) · ${lvl} level`,
    timeOff: 'No Timer',
    drawBtn: 'Draw',
    resignBtn: 'Resign',
    flipBtn: 'Flip',
    newMatchBtn: 'New Match',
    youWhite: 'You (White)',
    choosePromo: 'Choose Promotion Piece',
    chessWin: 'Checkmate! You defeated Amberfire!',
    chessLoss: 'Checkmate! Amberfire wins.',
    chessDraw: 'Draw by stalemate or insufficient material.',
    chessResigned: 'You resigned the match.',
    chessDrawAgreed: 'Draw agreed! Amberfire accepted your offer.',
    chessDrawPrompt: 'Make at least 2 moves before offering a draw!',
    chessDrawAccepted: 'Well fought — I accept the draw!',
    chessDrawDeclined: 'Draw declined! I still see winning chances on the board.',
    chessStartBanter: (lvl) => `You have White against Amberfire (${lvl}). Good luck!`,
    c4Title: 'Connect 4 vs Amberfire',
    c4Sub: (lvl) => `You are Blue · Amberfire is Red (${lvl} level)`,
    dropBtn: 'Drop',
    c4Win: 'Four in a row! You win!',
    c4Loss: 'Amberfire connected four!',
    c4Draw: 'Board full — Draw!',
    c4StartBanter: (lvl) => `Connect 4 on ${lvl} level — drop a checker!`,
    venexCorner: "Amberfire's Corner",
    opponentCommentary: 'Opponent Commentary',
    scoreSheet: 'Score Sheet',
    movesCount: (n) => `${n} moves`,
    noMovesYet: 'No moves played yet.',
    recentMatches: 'Recent Matches',
    noMatchesYet: 'Finish a match against Amberfire to record history.',
    leaderboardTitle: 'Live Leaderboard',
    leaderboardEmpty: 'No ranked matches recorded yet. Finish a game to claim #1!',
    leaderboardYou: 'You',
    leaderboardSortPoints: 'Points',
    leaderboardSortWins: 'Wins',
    leaderboardSortStreak: 'Streak',
    leaderboardCols: {
      rank: 'Rank',
      player: 'Player',
      record: 'W-L',
      points: 'Pts',
    },
    results: {
      win: 'win',
      loss: 'loss',
      draw: 'draw',
    },
    battleship: {
      title: 'Battleship vs Amberfire',
      setupDesc: (count) =>
        `Fleet Setup · Click a ship & place it on your 10×10 grid (${count}/5 placed)`,
      aiLocking: 'Amberfire is locking onto coordinates...',
      yourSalvo: (acc, hits, total, lvl) =>
        `Your Salvo · Accuracy: ${acc}% (${hits}/${total} hits) · AI ${lvl}`,
      winDesc: (shots) => `Victory! Enemy fleet sunk in ${shots} shots.`,
      lossDesc: 'Defeat! Amberfire sunk your entire fleet.',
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
      lossBanner: 'Defeat! Amberfire sunk all 5 of your ships.',
      playAgain: 'Play Again',
      initLog: 'Place or randomize your 5 warships, then launch the naval battle!',
      resetLog: 'Arrange your fleet or click Launch Battle to take on Amberfire!',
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
      aiFiredHit: (coord) => `Amberfire fired at ${coord} -> HIT YOUR SHIP!`,
      aiFiredMiss: (coord) => `Amberfire fired at ${coord} -> Missed`,
      aiFiredSunk: (coord, ship) => `Amberfire fired at ${coord} -> SUNK your ${ship}!`,
    },
    checkers: {
      title: 'Checkers vs Amberfire',
      aiPlanning: 'Amberfire is planning a move...',
      multiJump: 'Multi-jump chain! Keep jumping with the glowing piece.',
      forcedJump: 'Forced Jump Rule: Click a highlighted piece that has a capture!',
      scoreLine: (p, ai, lvl) => `You (Crimson: ${p}) vs Amberfire (Slate: ${ai}) · ${lvl} level`,
      newMatch: 'New Match',
      winBanner: 'Victory! You conquered Amberfire in Checkers!',
      lossBanner: 'Amberfire took this Checkers match.',
      playAgain: 'Play Again',
      readyStatus: (lvl) => `Checkers ready (AI ${lvl}). You play Crimson — jump when forced!`,
      doubleJumpStatus: 'Double jump available! Finish your capture chain.',
      forcedJumpStatus: 'A capture jump is available — choose a highlighted checker!',
    },
    blackjack: {
      title: 'Blackjack vs Amberfire',
      sub: (lvl) => `4-Deck Shoe · Natural pays 3:2 (${lvl} AI)`,
      shoeLabel: (pct) => `Shoe: ${pct}%`,
      bankrollLabel: 'Stack',
      pts: 'pts',
      resetTable: 'Reset Table',
      dealerLabel: (total, revealed) =>
        revealed ? `Amberfire Dealer (Total: ${total})` : `Amberfire Dealer (Showing: ${total} + ?)`,
      dealerIdle: 'Amberfire Dealer Ready',
      standAll17: 'Dealer stands all 17',
      hitSoft17: 'Dealer hits soft 17',
      shoeTag: '4-DECK',
      placeBetPrompt: 'Choose your virtual stake below and click Deal to begin.',
      dealerPlaying: 'Dealer reveals hole card and draws...',
      chooseAction: 'Hit, Stand, Double Down, or Split Pairs.',
      reshuffledNotice: 'Fresh 4-deck shoe shuffled',
      yourSeat: 'YOU',
      tableRules: 'Virtual score chips only. Natural 21 pays 3:2. Double Down on any 2 cards or Split matching pairs.',
      handLabel: (n) => `Hand ${n}`,
      playerTotal: (total, soft) => `Total: ${total}${soft && total <= 21 ? ' (Soft)' : ''}`,
      betTag: 'Stake',
      outcomes: {
        win: 'WIN',
        loss: 'LOSS',
        push: 'PUSH',
        blackjack: 'BLACKJACK 3:2',
      },
      coachLabel: 'Basic Strategy Coach',
      coachAdvice: (move) =>
        move === 'SPLIT'
          ? 'Optimal math says SPLIT this pair!'
          : move === 'DOUBLE'
          ? 'Optimal math says DOUBLE DOWN!'
          : move === 'STAND'
          ? 'Optimal math says STAND here.'
          : 'Optimal math says HIT for another card.',
      stakeLabel: 'Stake:',
      allIn: 'All-In',
      refillAndDeal: 'Refill 1,000 & Deal',
      dealAgain: 'Deal Next Hand',
      dealBtn: 'Deal Hand',
      hitBtn: 'Hit',
      standBtn: 'Stand',
      doubleBtn: 'Double Down',
      splitBtn: 'Split Pairs',
      coachBtn: 'Coach Hint',
      readyTurn: (lvl) => `Blackjack live (${lvl} AI) — make your play!`,
      naturalWin: (net) => `Blackjack! Natural 21 pays +${net} pts!`,
      roundWin: (net) => `You beat the dealer (+${net} pts)!`,
      roundLoss: (loss) => `Dealer wins the hand (-${loss} pts).`,
      roundPush: 'Push! Tied hand — stake returned.',
    },
    modeArenaNote: {
      child: 'Kid-Safe Playroom · Cheerful AI encouragement & parental time limits active.',
      adult: '18+ Arcade Rivalry · Full competitive banter & sharp AI tactics unlocked.',
      work: 'Executive Break Arena · Crisp focus rounds with concise strategy callouts.',
    },
    uno: {
      title: 'UNO vs Amberfire',
      scoreLine: (p, ai, lvl) => `Your Hand: ${p} cards · Amberfire: ${ai} cards · AI ${lvl}`,
      catchAiBtn: 'Catch Amberfire (+2)',
      unoPrimedBtn: 'UNO! Armed',
      unoBtn: 'Shout UNO!',
      newMatch: 'New Match',
      aiHandLabel: (count) => `Amberfire's Hand (${count} cards)`,
      drawBtn: 'Draw Card',
      activeColorLabel: 'Active Color',
      winBanner: 'UNO Victory! You emptied your hand first!',
      lossBanner: 'Amberfire emptied its hand first!',
      yourTurn: 'Your Turn',
      aiTurn: 'Amberfire Thinking...',
      passTurnBtn: 'Pass Turn',
      chooseColor: 'Choose Wild Color:',
      yourHandLabel: (count) => `Your Hand (${count} cards) — click a glowing card to play`,
      playAgain: 'Play Again',
      startBanner: (lvl) => `UNO deal ready (${lvl} AI). Match color, number, or drop a Wild!`,
      readyStatus: (lvl) => `UNO vs Amberfire ready on ${lvl} difficulty.`,
      aiPassed: 'Deck & discard exhausted — Amberfire passed back to you.',
      aiPlayedPenalty: (sym, n) => `Amberfire played ${sym}! You drew ${n} cards and Amberfire goes again.`,
      aiSkippedYou: 'Amberfire skipped your turn and plays again!',
      aiDrewAndPlayed: (color, sym) => `Amberfire drew and played ${color} ${sym}.`,
      aiDrewPass: 'Amberfire drew a card and passed.',
      aiForgotUnoHint: 'Amberfire dropped to 1 card and FORGOT to say UNO — hit Catch (+2)!',
      aiPlayedCard: (color, sym) => `Amberfire played ${color} ${sym}.`,
      caughtYouPenalty: '(Amberfire caught you forgetting UNO! +2 cards!)',
      youPlayedPenalty: (sym, n) => `You played ${sym}! Amberfire drew ${n} cards — your turn again!`,
      youSkippedAi: 'You skipped Amberfire — your turn again!',
      youPlayedCard: (color, sym) => `You played ${color} ${sym}.`,
      drewPlayableHint: 'Drew a playable card! Play it now or Pass Turn.',
      drewNoMatch: 'Drew a card with no match — turn passes to Amberfire.',
      passedTurn: 'You passed your turn.',
      unoShouted: 'UNO shouted! Dropping to 1 card is protected.',
      caughtAiBanner: 'Caught Amberfire forgetting UNO! Amberfire drew +2 penalty cards.',
      aiActionLog: (s) => `Amberfire played ${s}.`,
      youActionLog: (s) => `You played ${s}.`,
      colors: {
        red: 'Red',
        amber: 'Yellow',
        green: 'Green',
        blue: 'Blue',
      },
    },
    duel21: {
      title: '21 Card Duel vs Amberfire',
      scoreLine: (r, maxR, pWins, aiWins, lvl) => `Round ${r}/${maxR} · Score ${pWins}–${aiWins} · AI ${lvl}`,
      newMatch: 'New Match',
      aiTotalLabel: (score, revealed) =>
        revealed ? `Amberfire Hand (Total: ${score})` : `Amberfire Hand (Showing: ${score} + ?)`,
      yourTotalLabel: (score) => `Your Hand (Total: ${score})`,
      hitBtn: 'Hit',
      standBtn: 'Stand',
      nextRoundBtn: 'Next Round',
      playAgain: 'Play Again',
      roundPush: 'Push! Tied 21 hand — no point awarded.',
      roundNaturalWin: 'Natural 21! You take the round!',
      roundNaturalLoss: 'Amberfire hit a natural 21!',
      readyPrompt: 'Hit to draw another card, or Stand to hold your total.',
      roundStatus: (r, maxR, lvl) => `21 Card Duel Round ${r}/${maxR} (${lvl} AI) — closest to 21 wins!`,
      roundBustLoss: 'Over 21 — Bust! Amberfire takes the round.',
      roundAiBustWin: 'Amberfire busted over 21! Round point to you!',
      roundScoreWin: (p, a) => `You win the round (${p} vs ${a})!`,
      roundScoreLoss: (a, p) => `Amberfire wins the round (${a} vs ${p}).`,
      aiDrawing: 'Amberfire reveals hole card & draws...',
      hitLog: (card) => `You drew ${card}.`,
      standLog: (score) => `You stood on ${score}.`,
      matchWinBanner: (p, a) => `Match Victory! You beat Amberfire ${p}–${a}!`,
      matchLossBanner: (a, p) => `Amberfire won the duel ${a}–${p}.`,
      matchDrawBanner: (p) => `Match tied ${p}–${p}!`,
    },
  },
  connect: {
    title: 'ATAF Connect & Website Links',
    subtitle:
      'Link your account to ChatterChap, Janisland, or Atomic Typing over Wi-Fi—no Bridge URL required. Save contacts once and just name who to text like Siri.',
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
    bridgeOpt: 'Optional Bridge API URL (not required)',
    connectBtn: 'Connect Website',
    connected: 'Connected',
    paused: 'Paused',
    handleLabel: 'Handle:',
    contactsLabel: 'Contacts:',
    none: 'None',
    rankStatsLabel: 'Rank / Stats:',
    typingStatsLabel: 'Typing Stats:',
    profileNoteLabel: 'Profile Note:',
    notSyncedYet: 'Not set',
    ready: 'Wi-Fi Sync + Launch',
    bridgeUrlLabel: 'Sync Mode:',
    syncedLabel: 'Wi-Fi Linked',
    notSet: 'Wi-Fi Sync + Launch',
    yourUsernameLabel: 'Your ChatterChap Username',
    yourHandleLabel: 'Your Handle / Player Name',
    textersLabel: 'Saved Contacts by Username (comma separated)',
    contactsFieldLabel: 'Contacts (comma separated)',
    syncedRankLabel: 'Synced Champion Rank & Stats',
    syncedWpmLabel: 'Synced WPM, Accuracy & Lesson',
    syncedNoteLabel: 'Synced Profile Note / Status',
    liveBridgeLabel: 'Advanced Webhook URL (Optional — Not Required)',
    useDefaultBridge: 'Fill /api/amber-bridge',
    saveSync: 'Save & Sync',
    syncing: 'Saving...',
    syncedBtn: 'Saved',
    doneBtn: 'Close',
    syncContactsBtn: 'Configure',
    testLinkBtn: 'Test',
    openBtn: 'Open',
    outboxTitle: (count) => `Recent Cross-Site Actions (${count})`,
    hideBridgeSpec: 'Hide Webhook Spec',
    showBridgeSpec: 'Optional Bridge Webhook Format',
    bridgeSpecDesc:
      'Optional (not required): If a custom site hosts a POST /api/amber-bridge webhook, Amberfire can call it. Otherwise Wi-Fi account linking and saved contacts work automatically:',
    emptyActions:
      'No cross-site actions yet. Use the Quick Action Runner above or ask Amberfire in Chat.',
    fromLabel: 'From:',
    toLabel: 'To:',
    openApp: (name) => `Open ${name}`,
    builtInDescs: {
      chatterchap: 'Real-time ATAF chat app for texting friends and rooms.',
      janisland: 'A Fighting Saga by ATAF — story quests, heroes, and champion hall.',
      'atomic-typing': 'Type faster, talk smarter — WPM lessons, challenges, and certificates.',
    },
    testAllBtn: 'Test All Sites',
    testingAllBtn: 'Testing...',
    onlineLabel: 'Online',
    offlineLabel: 'Unreachable',
    webSyncReady: 'Web Sync Ready',
    bridgeLive: 'Bridge 200 OK',
    configureBtn: 'Configure',
    configPanelTitle: 'App Configuration & Synced Profile',
    runnerTitle: 'Quick Action Studio',
    runnerDesc: 'Run live actions directly here — inspect sites, prepare ChatterChap messages, or check ranks.',
    actionSendMsg: 'Send Message',
    actionCheckRank: 'Check Rank',
    actionCheckStats: 'Check Stats',
    actionInspectSite: 'Inspect Live Site',
    runHereBtn: 'Run Now',
    runningBtn: 'Running...',
    askInChatBtn: 'Run in AI Chat',
    messageLabel: 'Message',
    messagePlaceholder: 'Hey, want to play a round?',
    queryLabel: 'Optional Details / Question',
    queryPlaceholder: 'What is new on the homepage or leaderboard?',
    latestResultTitle: 'Live Action Result',
  },
  family: {
    childActiveTitle: 'Child Safety Mode Active',
    childActiveDesc:
      'Family Group controls are managed by an adult (18+). When you turn 18, Amberfire will automatically upgrade your account and theme to Adult Mode.',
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
  atomicPsd: {
    badge: 'Atomic PSD',
    title: 'Atomic PSD · Primary Security Drill',
    subtitle: 'Proactive safety monitoring, password strength checks, and Firebase-synced admin review.',
    disclaimer:
      'Signals are reviewed, not treated as automatic proof. Reports go to Firebase for admin review and never automatically ban accounts.',
    cloudSynced: 'Firebase Synced',
    localSessionOnly: 'Session Log (Sign in & verify email to send to Firebase)',
    passwordDrillTitle: 'Atomic PSD Password Check',
    passwordStrengthLabel: 'Strength:',
    passwordWeak: 'Weak',
    passwordFair: 'Fair',
    passwordStrong: 'Strong',
    passwordChecks: {
      minLength8: '8+ characters',
      mixedCase: 'Upper & lower case',
      numberOrSymbol: 'Number or symbol',
      notCommon: 'Not a common password',
    },
    emailVerifyNotice:
      'Atomic PSD checks password strength and asks you to verify your email before syncing reports to Firebase.',
    flagActionBtn: 'Report (Atomic PSD)',
    flaggedToast: 'Safety report sent via Atomic PSD.',
    autoSignalNotice: (summary) => `Atomic PSD logged a safety signal for review: ${summary}`,
    reportFormTitle: 'Submit Safety or Security Report',
    areaLabel: 'Area',
    signalLabel: 'Signal Type',
    severityLabel: 'Severity',
    summaryLabel: 'What happened?',
    summaryPlaceholder: 'Describe the safety issue, suspicious link, or unexpected behavior...',
    evidenceLabel: 'Optional Context / Snippet',
    evidencePlaceholder: 'Optional URL, message snippet, or steps to reproduce...',
    submitBtn: 'Send Report to Firebase',
    submittingBtn: 'Sending...',
    submittedOk: 'Report logged to Firebase for review.',
    queueTitle: 'Security Reports Log',
    adminQueueBadge: 'Admin Review Queue',
    refreshBtn: 'Refresh',
    emptyReports: 'No Atomic PSD signals or reports logged yet.',
    statusLabel: 'Status:',
    adminNotePlaceholder: 'Optional admin review note...',
    markSafeBtn: 'Reviewed Safe',
    confirmIssueBtn: 'Confirm Issue',
    dismissBtn: 'Dismiss',
    reviewedByLabel: 'Reviewed by',
    areas: {
      auth: 'Accounts & Auth',
      chat: 'AI Chat',
      roast: 'Roast Studio',
      work: 'Work Mode',
      connect: 'ATAF Connect',
      family: 'Family Safety',
      manual: 'Manual Report',
    },
    signals: {
      weak_password: 'Weak Password Drill',
      unauthorized_access: 'Unauthorized Access Block',
      rate_burst: 'Rapid Message Burst',
      unsafe_prompt: 'Unsafe / Injection Prompt',
      suspicious_link: 'Suspicious / Unencrypted Link',
      child_safety: 'Child Safety Guard',
      user_flag: 'User Safety Flag',
    },
    severities: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    statuses: {
      pending_review: 'Pending Review',
      reviewed_safe: 'Reviewed Safe',
      confirmed_issue: 'Confirmed Issue',
      dismissed: 'Dismissed',
    },
  },
  commandPalette: {
    triggerBtn: 'Quick Jump',
    placeholder: 'Jump to games, Settings, ATAF Connect, or type math like 15% of 480...',
    instantCalcLabel: 'Instant Calc',
    noMatches: 'No matching commands found.',
    footerTip: 'Arrow keys to pick · Enter to run',
    catGames: 'Games Arena',
    catNavigate: 'Navigation & Studios',
    catModels: 'Change Model (via Settings)',
    catSpeed: 'Thinking Speed',
    catModes: 'Switch Mode (via Settings)',
    actionBlackjack: 'Play Blackjack vs Amberfire',
    actionSettings: 'Open Settings Hub (Models · Themes · Language · Act As)',
    switchModelPrefix: 'Model Settings:',
    switchSpeedPrefix: 'Speed:',
    switchModePrefix: 'Mode Settings:',
    activeTag: 'ACTIVE',
  },
  welcome: {
    kicker: 'Amberfire · ATAF Intelligence Platform',
    headline: 'Enter Amberfire your way.',
    subhead:
      'Sign in to unlock Settings, ATAF Connect, Code Studio, Roast Studio, Games Arena, Work Mode, and Family Safety—or start in AI Chat right now as a guest.',
    signInBtn: 'Sign In / Create Account',
    continueGuestBtn: 'Continue as Guest',
    guestHint:
      'Guests can chat right away and Sign In anytime from the top bar to unlock Settings, ATAF Connect, and every studio.',
    highlights: [
      {
        title: 'Tailored AI Models',
        desc: 'Child-safe, Adult (AmberX, AmberV, FireX, FireV), and WorkVX configured in Settings.',
      },
      {
        title: 'Unified Settings Hub',
        desc: 'Change models, themes, languages, acting styles, and launch ATAF apps in one place.',
      },
      {
        title: 'Voice, Code & Games',
        desc: 'Voice dictation, Markdown chat export, live HTML canvas, Blackjack, UNO, Chess, and more.',
      },
    ],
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
    app: {
      idleSignedOutTitle: 'Sesión cerrada tras 15 minutos de inactividad:',
      idleSignedOutDesc: 'Por tu seguridad, tu sesión terminó tras 15 minutos sin actividad. Vuelve a iniciar sesión para continuar.',
    },
    chat: {
      childSubtitle: 'Compañero seguro para niños con búsqueda web en vivo',
      workSubtitle: 'Respuestas ejecutivas estructuradas con búsqueda web',
      adultSubtitle: 'IA adaptable con búsqueda web en tiempo real',
      webSearchOn: 'Búsqueda Web Activa',
      webSearchOff: 'Búsqueda Web Apagada',
      clear: 'Limpiar',
      heyUser: (name) => `Hola ${name}, soy Amberfire`,
      childEmptyDesc: (themeName) =>
        `¡Pasando el rato con el tema ${themeName}! Pide historias, ayuda con matemáticas o busca en la web.`,
      workEmptyDesc: 'Listo para resúmenes ejecutivos, cálculos y búsqueda web en vivo.',
      adultEmptyDesc: 'Pregunta lo que quieras, resuelve matemáticas, busca en la web o juega.',
      webSources: 'Fuentes Web',
      searchingThinking: 'Comprobando y buscando en la web...',
      thinking: 'Amberfire está pensando...',
      childPlaceholder: (themeName) => `Pregunta a ${themeName}, haz cálculos o busca en la web...`,
      workPlaceholder: 'Pregunta al Asistente de Trabajo o busca información en vivo...',
      adultPlaceholder: 'Escribe a Amberfire, haz cálculos o busca en la web...',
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
      title: 'Estudio de Bromas Amberfire',
      childSub: 'Modo infantil seguro activo: solo chistes divertidos para todo público.',
      workSub: 'Humor ligero y seguro para la oficina.',
      adultSub: 'Genera bromas ingeniosas personalizadas según el nivel de picante.',
      targetLabel: '¿A quién o qué debería bromear Amberfire?',
      contextLabel: 'Detalle divertido o contexto (opcional)',
      spiceLabel: 'Nivel de Picante',
      generate: 'Generar Broma',
      generating: 'Preparando broma...',
      savedTitle: 'Bromas Guardadas',
      savedCount: (n) => `${n} guardadas`,
      emptySaved: 'Tus bromas generadas aparecerán aquí para verlas de nuevo.',
    },
    work: {
      title: 'Modo Trabajo Amberfire',
      subtitle: 'Herramientas de productividad con resultados ejecutivos claros.',
      outputSuffix: 'Resultado',
      emptyOutput: 'Elige una herramienta, pega tus notas y genera una respuesta clara.',
      drafting: 'Redactando...',
    },
    themes: {
      title: 'Temas y Experiencia por Edad',
    },
    code: {
      title: 'Estudio de Código Amberfire',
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
    app: {
      idleSignedOutTitle: 'Déconnecté après 15 minutes d’inactivité :',
      idleSignedOutDesc: 'Pour votre sécurité, votre session s’est terminée après 15 minutes d’inactivité. Reconnectez-vous pour continuer.',
    },
    chat: {
      childSubtitle: 'Compagnon adapté aux enfants avec recherche web en direct',
      workSubtitle: 'Réponses structurées pour le travail avec recherche web',
      adultSubtitle: 'IA adaptative avec recherche web en direct',
      webSearchOn: 'Recherche Web Activée',
      webSearchOff: 'Recherche Web Désactivée',
      clear: 'Effacer',
      heyUser: (name) => `Salut ${name}, je suis Amberfire`,
      childEmptyDesc: (themeName) =>
        `En mode ${themeName} ! Demande des histoires, des maths ou cherche sur le web en sécurité.`,
      workEmptyDesc: 'Prêt pour vos synthèses, calculs et recherches web en direct.',
      adultEmptyDesc: 'Posez vos questions, faites des maths, cherchez sur le web ou jouez.',
      webSources: 'Sources Web',
      searchingThinking: 'Vérification et recherche web...',
      thinking: 'Amberfire réfléchit...',
      childPlaceholder: (themeName) => `Demande à ${themeName}, calcule ou cherche sur le web...`,
      workPlaceholder: 'Demandez à l’Assistant Travail ou recherchez en direct...',
      adultPlaceholder: 'Écrivez à Amberfire, posez un calcul ou cherchez...',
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
      title: 'Studio Clash Amberfire',
      childSub: 'Mode enfant sûr actif — blagues gentilles uniquement.',
      workSub: 'Humour de bureau léger et adapté au travail.',
      adultSub: 'Générez des vannes percutantes selon votre niveau.',
      targetLabel: 'Qui ou quoi Amberfire doit-il taquiner ?',
      contextLabel: 'Détail amusant ou contexte (facultatif)',
      spiceLabel: 'Intensité',
      generate: 'Générer',
      generating: 'Préparation...',
      savedTitle: 'Enregistrés',
      savedCount: (n) => `${n} enregistrés`,
      emptySaved: 'Vos vannes générées apparaîtront ici.',
    },
    work: {
      title: 'Mode Travail Amberfire',
      subtitle: 'Outils de productivité avec synthèses structurées.',
      outputSuffix: 'Résultat',
      emptyOutput: 'Choisissez un outil, collez vos notes et lancez la génération.',
      drafting: 'Rédaction...',
    },
    themes: {
      title: 'Thèmes et Expérience par Âge',
    },
    code: {
      title: 'Studio Code Amberfire',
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
    app: {
      idleSignedOutTitle: 'Nach 15 Minuten Inaktivität abgemeldet:',
      idleSignedOutDesc: 'Zu Ihrer Sicherheit wurde Ihre Sitzung nach 15 Minuten Inaktivität beendet. Bitte melden Sie sich erneut an.',
    },
    chat: {
      webSearchOn: 'Websuche An',
      webSearchOff: 'Websuche Aus',
      clear: 'Leeren',
      heyUser: (name) => `Hallo ${name}, ich bin Amberfire`,
      webSources: 'Webquellen',
      searchingThinking: 'Prüfe und suche im Web...',
      thinking: 'Amberfire denkt nach...',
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
    app: {
      idleSignedOutTitle: 'Desconectado após 15 minutos de inatividade:',
      idleSignedOutDesc: 'Para sua segurança, sua sessão foi encerrada após 15 minutos inativo. Faça login novamente para continuar.',
    },
    chat: {
      webSearchOn: 'Busca Web Ativa',
      webSearchOff: 'Busca Web Desativada',
      clear: 'Limpar',
      heyUser: (name) => `Olá ${name}, eu sou o Amberfire`,
      webSources: 'Fontes da Web',
      searchingThinking: 'Verificando e buscando na web...',
      thinking: 'Amberfire está pensando...',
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
    app: {
      idleSignedOutTitle: 'Disconnesso dopo 15 minuti di inattività:',
      idleSignedOutDesc: 'Per la tua sicurezza, la sessione è terminata dopo 15 minuti di inattività. Accedi di nuovo per continuare.',
    },
    chat: {
      webSearchOn: 'Ricerca Web Attiva',
      webSearchOff: 'Ricerca Web Disattiva',
      clear: 'Cancella',
      heyUser: (name) => `Ciao ${name}, sono Amberfire`,
      webSources: 'Fonti Web',
      searchingThinking: 'Controllo e cerco sul web...',
      thinking: 'Amberfire sta pensando...',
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
    app: {
      idleSignedOutTitle: '15 मिनट की निष्क्रियता के बाद लॉग आउट:',
      idleSignedOutDesc: 'आपकी सुरक्षा के लिए, 15 मिनट निष्क्रिय रहने के बाद सत्र समाप्त हो गया। जारी रखने के लिए फिर से साइन इन करें।',
    },
    chat: {
      webSearchOn: 'वेब खोज चालू',
      webSearchOff: 'वेब खोज बंद',
      clear: 'साफ़ करें',
      heyUser: (name) => `नमस्ते ${name}, मैं Amberfire हूँ`,
      webSources: 'वेब स्रोत',
      searchingThinking: 'जांच और वेब खोज जारी है...',
      thinking: 'Amberfire सोच रहा है...',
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
    app: {
      idleSignedOutTitle: '15分間操作がなかったためログアウトしました:',
      idleSignedOutDesc: 'セキュリティのため、15分間操作がなかったためセッションを終了しました。続行するには再ログインしてください。',
    },
    chat: {
      webSearchOn: 'Web検索 オン',
      webSearchOff: 'Web検索 オフ',
      clear: 'クリア',
      heyUser: (name) => `こんにちは ${name}さん、Amberfireです`,
      webSources: 'Webソース',
      searchingThinking: '確認・Web検索中...',
      thinking: 'Amberfireが考えています...',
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
    app: {
      idleSignedOutTitle: '15분 동안 활동이 없어 로그아웃되었습니다:',
      idleSignedOutDesc: '보안을 위해 15분 동안 활동이 없어 세션이 종료되었습니다. 계속하려면 다시 로그인하세요.',
    },
    chat: {
      webSearchOn: '웹 검색 켜짐',
      webSearchOff: '웹 검색 꺼짐',
      clear: '지우기',
      heyUser: (name) => `안녕하세요 ${name}님, Amberfire입니다`,
      webSources: '웹 출처',
      searchingThinking: '확인 및 웹 검색 중...',
      thinking: 'Amberfire가 생각 중입니다...',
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
    app: {
      idleSignedOutTitle: '闲置 15 分钟后已退出登录：',
      idleSignedOutDesc: '为了您的账户安全，闲置 15 分钟后会话已结束，请重新登录以继续。',
    },
    chat: {
      webSearchOn: '联网搜索已开启',
      webSearchOff: '联网搜索已关闭',
      clear: '清空',
      heyUser: (name) => `你好 ${name}，我是 Amberfire`,
      webSources: '网页来源',
      searchingThinking: '正在判断并联网搜索...',
      thinking: 'Amberfire 正在思考...',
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
    app: {
      idleSignedOutTitle: 'تم تسجيل الخروج بعد 15 دقيقة من الخمول:',
      idleSignedOutDesc: 'لحمايتك، انتهت جلستك بعد 15 دقيقة من عدم النشاط. يرجى تسجيل الدخول مرة أخرى للمتابعة.',
    },
    chat: {
      webSearchOn: 'بحث الويب مفعّل',
      webSearchOff: 'بحث الويب متوقف',
      clear: 'مسح',
      heyUser: (name) => `مرحباً ${name}، أنا Amberfire`,
      webSources: 'مصادر الويب',
      searchingThinking: 'جارٍ التحقق والبحث على الويب...',
      thinking: 'Amberfire يفكر...',
      send: 'إرسال',
    },
  }),
};

export function getTranslations(code: AppLanguage): UiTranslations {
  return TRANSLATIONS[code] ?? EN_TRANSLATIONS;
}
