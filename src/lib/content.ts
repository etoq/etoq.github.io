import { sceneValues } from "./sections";

export type Locale = "ru" | "en";

export const homeCover = (locale: Locale) => locale === "en" ? "/og-en.png" : "/og.png";
export const contactEmail = "eto.sample@proton.me";
export const profileUrl = "https://github.com/etoq";

export const content = {
  ru: {
    metadata: {
      title: "eto - malware research & Linux reverse engineering",
      description: "я eto, ресерчер. реверсю бинарники под linux, разбираю малварь и пишу об этом здесь.",
    },
    navigation: { about: "Обо мне", learning: "Направления", projects: "Проекты", articles: "Статьи", contact: "Контакты" },
    skip: "Перейти к содержанию",
    language: "EN - Switch to English",
    decoded: "Декодированные байты",
    remaining: "байтов осталось",
    motionDescription: "Три байта декодируются с помощью XOR в ник eto. Иллюстрация преобразования данных.",
    about: {
      title: "Обо мне",
      practice: "из инструментов пробовал ghidra, strace и tcpdump. код читаю на си и питоне.",
    },
    learning: {
      title: "Что изучаю",
      items: [
        { title: "Malware analysis", description: "разбираю малварь под linux. про rekoobe уже написал две статьи." },
        { title: "Linux reverse engineering", description: "смотрю, как устроен elf и что с ним происходит при запуске." },
        { title: "CTF", description: "играю с командой. больше всего интересуют таски на реверс." },
      ],
      visualTitle: "Смотрю глубже в код.",
      visualDescription: "Инструкции, константы, данные. Изучаю, как устроены исполняемые файлы Linux.",
      visualLabel: "Стилизованные слои ELF-файла — секции кода, констант и данных.",
    },
    projects: "Проекты",
    articles: "Статьи",
    series: "Разбор Rekoobe",
    read: "читать разбор Rekoobe",
    part: "часть",
    copyEmail: "Скопировать почту",
    copied: "скопировано",
    manualCopy: "адрес выделен, скопируй вручную",
    contact: "Контакты",
    email: "Почта",
    date: "14 декабря 2026",
    minutes: "мин",
    top: "Наверх",
    notFound: "Страница не найдена",
  },
  en: {
    metadata: {
      title: "eto - malware research & Linux reverse engineering",
      description: "I’m eto, a researcher. I reverse Linux binaries, analyze malware and write about it here.",
    },
    navigation: { about: "About", learning: "Focus", projects: "Projects", articles: "Articles", contact: "Contact" },
    skip: "Skip to content",
    language: "RU - Переключить на русский",
    decoded: "Decoded bytes",
    remaining: "bytes remaining",
    motionDescription: "Three bytes are XOR-decoded into the nickname eto. An illustration of data transformation.",
    about: {
      title: "About me",
      practice: "I’ve used Ghidra, strace and tcpdump. I read C and Python.",
    },
    learning: {
      title: "What I’m learning",
      items: [
        { title: "Malware analysis", description: "I analyze Linux malware. I’ve written two articles about Rekoobe." },
        { title: "Linux reverse engineering", description: "I’m looking at how ELF files work and what happens when they run." },
        { title: "CTF", description: "I play on a team. I’m mostly into reversing challenges." },
      ],
      visualTitle: "Looking deeper into code.",
      visualDescription: "Instructions, constants, data. Exploring the structure of Linux executables.",
      visualLabel: "Stylized ELF file layers showing code, constant and data sections.",
    },
    projects: "Projects",
    articles: "Articles",
    series: "Rekoobe analysis",
    read: "Read part one in Russian",
    part: "part",
    copyEmail: "Copy email address",
    copied: "Copied",
    manualCopy: "Address selected. Copy it manually.",
    contact: "Contact",
    email: "Email",
    date: "14 December 2026",
    minutes: "min",
    top: "Back to top",
    notFound: "Page not found",
  },
};

export type PageContent = (typeof content)[Locale];

export const elfContent = {
  ru: {
    intro: "я ресерчер. реверсю бинарники под linux, разбираю малварь и пишу об этом здесь.",
    journal: [
      { title: "что происходит до main", body: "вроде просто запустил бинарь. а как он попал в память и кто вообще вызвал main? вот в этом и разбираюсь." },
      { title: "как я реверсю", body: "сначала смотрю код в ghidra и прикидываю, что делает бинарь. потом запускаю и проверяю, так ли я все понял." },
      { title: "играю в ctf", body: "беру таски на реверс. дают бинарь и все, дальше сам разбирайся, что он от тебя хочет." },
    ],
    operations: sceneValues(["strings / .rodata", "sample / материалы исследования", "trace / rekoobe", ".dynsym / связь"]),
    sampleLabel: "Схема ELF64 / x86-64",
    choose: "Выбрать запись",
    console: "что изучаю",
    consoleHint: "Направления моей практики",
  },
  en: {
    intro: "I’m a researcher. I reverse Linux binaries, analyze malware and write about it here.",
    journal: [
      { title: "Before main", body: "I run a binary. How did it get into memory, and who called main? That’s what I’m digging into." },
      { title: "How I reverse a binary", body: "I start in Ghidra and work out what I think the binary does. Then I run it to see if I got it right." },
      { title: "Playing CTFs", body: "I take on reversing challenges. They give you a binary and that’s it. You have to figure out what it wants." },
    ],
    operations: sceneValues(["strings / .rodata", "sample / research materials", "trace / rekoobe", ".dynsym / contact"]),
    sampleLabel: "Schematic ELF64 / x86-64",
    choose: "Choose an entry",
    console: "What I’m learning",
    consoleHint: "My areas of practice",
  },
} as const;

export const reports = [
  {
    slug: "rekoobe-static",
    part: 1,
    minutes: 9,
    ru: {
      title: "Статический анализ Rekoobe",
      summary: "Как устроен образец, какие данные он собирает и какие команды обрабатывает.",
    },
    en: {
      title: "Static analysis of Rekoobe",
      summary: "How the sample is structured, what it collects and which commands it handles.",
    },
  },
  {
    slug: "rekoobe-dynamic",
    part: 2,
    minutes: 6,
    ru: {
      title: "Динамический анализ Rekoobe",
      summary: "Три запуска на Debian 11 и 13. В одном случае процесс отправил данные, в двух других завершился с SIGSEGV.",
    },
    en: {
      title: "Dynamic analysis of Rekoobe",
      summary: "Three runs on Debian 11 and 13. One process sent data and two stopped with SIGSEGV.",
    },
  },
] as const;

export type Report = (typeof reports)[number];
export const articlePath = (report: Report) => `/articles/${report.slug}/`;
