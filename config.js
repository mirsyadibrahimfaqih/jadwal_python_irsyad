const appState = {
    currentView: 'dashboard',
    selectedMonth: 1,
    completedDays: {},
    dayNotes: {},
    dayVariationIndex: {},
    dayAttempts: {},
    isMusicExpanded: false,
    currentChannel: 'lofi',
    startDate: new Date('2026-05-11'),
    theme: 'dark'
};

const musicChannels = {
    lofi: { id: 'i06n4tdr5fY', label: '☕ Hits indo' },
    synth: { id: '4xDzrJKXOOY', label: '🎹 Synthwave' },
    nature: { id: 'AdTFQymcTrM', label: '🌲 Tiktok Song' },
    classical: { id: 'X4VbdwhkE10', label: '🎻 lofi' }
};

const monthThemes = [
    { id: 1, name: 'Fondasi Python', icon: '🟢', desc: 'Variabel, Tipe Data, Operator, Kontrol Alur, List, Dict.' },
    { id: 2, name: 'Fungsi & Modul', icon: '⚙️', desc: 'Functions, *args/**kwargs, Modules, File I/O, Error Handling.' },
    { id: 3, name: 'OOP Python', icon: '🏛️', desc: 'Classes, Objects, Inheritance, Polymorphism, Encapsulation.' },
    { id: 4, name: 'Python Lanjutan', icon: '🚀', desc: 'Decorators, Generators, Context Managers, Type Hinting.' },
    { id: 5, name: 'Data & Web', icon: '🌐', desc: 'Requests, JSON, Web Scraping Dasar, Pandas Intro, Regex.' },
    { id: 6, name: 'Framework & Deploy', icon: '🚢', desc: 'Flask/FastAPI Dasar, Database, Testing, Virtual Env, Deploy.' }
];