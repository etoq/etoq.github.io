export type Locale = "ru" | "en";

export const profileUrl = "https://github.com/etoq";

export const content = {
  ru: {
    metadata: {
      title: "eto — Malware analysis & Linux reverse engineering",
      description: "Личное портфолио eto. Изучаю Linux reverse engineering, участвую в CTF. Публикую отчёты по статическому и динамическому анализу Rekoobe.",
    },
    navigation: { about: "Обо мне", learning: "Направления", projects: "Проекты", articles: "Статьи", contact: "Контакты" },
    skip: "Перейти к содержанию",
    language: "EN — Switch to English",
    intro: "Я eto. Учусь анализировать вредоносный код, разбирать Linux-программы и проверять свои выводы. Участвую в CTF.",
    console: { learning: "изучаю", ctf: "участвую" },
    decoded: "Декодированные байты",
    remaining: "байтов осталось",
    motionDescription: "Три байта декодируются с помощью XOR в ник eto. Иллюстрация преобразования данных.",
    heroNote: "От байтов к поведению программы.",
    heroNoteBody: "Изучаю malware analysis с фокусом на Linux и reverse engineering.",
    about: {
      title: "Обо мне",
      paragraphs: [
        "Я eto, начинающий исследователь. Изучаю malware analysis и reverse engineering с фокусом на Linux, участвую в CTF.",
        "Разбираюсь, как инструкции, память и системные вызовы связаны с поведением программы. Учусь проверять предположения по коду и наблюдениям.",
      ],
      practice: "Самостоятельно использую команды Linux, знаю синтаксис Python и C. В учебных разборах пробовал Ghidra, strace и tcpdump, в том числе с подсказками.",
    },
    learning: {
      title: "Что изучаю",
      items: [
        { title: "Malware analysis", description: "Учусь понимать вредоносный код, преобразования данных и поведение программы." },
        { title: "Linux reverse engineering", description: "Разбираюсь в инструкциях, ELF, памяти, процессах и системных вызовах Linux." },
        { title: "CTF", description: "Участвую в соревнованиях и применяю знания к практическим задачам." },
      ],
      visualTitle: "Смотрю глубже в код.",
      visualDescription: "Инструкции, константы, данные. Изучаю, как устроены исполняемые файлы Linux.",
      visualLabel: "Стилизованные слои ELF-файла — секции кода, констант и данных.",
    },
    projects: "Проекты",
    articles: "Статьи",
    contact: "Контакты",
    date: "14 декабря 2026",
    minutes: "мин",
    top: "Наверх",
    notFound: "Страница не найдена",
  },
  en: {
    metadata: {
      title: "eto — Malware analysis & Linux reverse engineering",
      description: "eto’s personal portfolio. Learning malware analysis, Linux and reverse engineering, and taking part in CTFs.",
    },
    navigation: { about: "About", learning: "Focus", projects: "Projects", articles: "Articles", contact: "Contact" },
    skip: "Skip to content",
    language: "RU — Переключить на русский",
    intro: "I’m eto. I’m learning to analyze malware, reverse Linux programs and test my findings. I take part in CTFs.",
    console: { learning: "learning", ctf: "taking part" },
    decoded: "Decoded bytes",
    remaining: "bytes remaining",
    motionDescription: "Three bytes are XOR-decoded into the nickname eto. An illustration of data transformation.",
    heroNote: "From bytes to program behavior.",
    heroNoteBody: "Learning malware analysis with a focus on Linux and reverse engineering.",
    about: {
      title: "About me",
      paragraphs: [
        "I’m eto, an aspiring researcher. I’m learning malware analysis and reverse engineering with a focus on Linux, and I take part in CTFs.",
        "I’m exploring how instructions, memory and system calls relate to program behavior, and learning to test assumptions against code and observations.",
      ],
      practice: "I use Linux commands independently and know Python and C syntax. I’ve tried Ghidra, strace and tcpdump in learning exercises, sometimes with guidance.",
    },
    learning: {
      title: "What I’m learning",
      items: [
        { title: "Malware analysis", description: "Learning to understand malware, data transformations and program behavior." },
        { title: "Linux reverse engineering", description: "Exploring instructions, ELF, memory, processes and Linux system calls." },
        { title: "CTF", description: "Taking part in competitions and applying what I learn to practical challenges." },
      ],
      visualTitle: "Looking deeper into code.",
      visualDescription: "Instructions, constants, data. Exploring the structure of Linux executables.",
      visualLabel: "Stylized ELF file layers showing code, constant and data sections.",
    },
    projects: "Projects",
    articles: "Articles",
    contact: "Contact",
    date: "14 December 2026",
    minutes: "min",
    top: "Back to top",
    notFound: "Page not found",
  },
};

export type PageContent = (typeof content)[Locale];

export const elfContent = {
  ru: {
    intro: "Я начинающий исследователь malware analysis и Linux reverse engineering.",
    journal: [
      { title: "Изучаю Linux", body: "Самостоятельно использую команды Linux, знаю синтаксис Python и C. Разбираюсь в ELF, памяти и процессах." },
      { title: "Проверяю поведение программы", body: "Учусь связывать инструкции и преобразования данных с поведением программы. Проверяю предположения по коду и наблюдениям." },
      { title: "Участвую в CTF", body: "Применяю знания к практическим задачам. Часть разбираю с подсказками." },
    ],
    operations: ["strings / .rodata", "sample / материалы исследования", "trace / rekoobe", ".dynsym / связь"],
    sampleLabel: "Схема ELF64 / x86-64",
    choose: "Выбрать запись",
    console: "Что изучаю",
    consoleHint: "Направления моей практики",
  },
  en: {
    intro: "I’m an aspiring malware analysis and Linux reverse engineering researcher.",
    journal: [
      { title: "Exploring Linux", body: "I use Linux commands independently and know Python and C syntax. I’m exploring ELF, memory and processes." },
      { title: "Tracing program behavior", body: "I’m learning to connect instructions and data transformations to program behavior, testing assumptions against code and observations." },
      { title: "Taking part in CTFs", body: "I apply what I learn to practical challenges. I work through some of them with guidance." },
    ],
    operations: ["strings / .rodata", "sample / research materials", "trace / rekoobe", ".dynsym / contact"],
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
