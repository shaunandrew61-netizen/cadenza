import sonaraHeroStage from '../assets/images/sonara_hero_stage_1796202975379.jpg';
import sonaraDefaultCover from '../assets/images/sonara_default_cover_1796202976893.jpg';
import moodChillCover from '../assets/images/mood_late_night_chill_1793208054398.jpg';
import moodFocusCover from '../assets/images/mood_deep_focus_session_1793208054579.jpg';
import { ListeningVibeId } from '../types/music';

export const GENRE_ARTWORK_URLS: Record<string, string> = {
  'pop-hits': '/genres/pop-hits.jpg',
  'hiphop-rnb': '/genres/hiphop-rnb.jpg',
  afrobeats: '/genres/afrobeats.jpg',
  'indie-rock': '/genres/indie-rock.jpg',
  chill: '/genres/chill.jpg',
  electronic: '/genres/electronic.jpg',
  kpop: '/genres/kpop.jpg',
  latin: '/genres/latin.jpg',
  acoustic: '/genres/acoustic.jpg',
  'rock-classics': '/genres/rock-classics.jpg',
  focus: '/genres/focus.jpg',
  classical: '/genres/classical.jpg',
  reggae: '/genres/reggae.jpg',
  blues: '/genres/blues.jpg',
  metal: '/genres/metal.jpg',
};

export const VISUAL_ASSETS = {
  heroStudioBanner: sonaraHeroStage,
  genresHeroBanner: '/genres/hero-banner.jpg',
  defaultLocalCover: sonaraDefaultCover,
  moodChillCover,
  moodFocusCover,
  genreCovers: GENRE_ARTWORK_URLS,
} as const;

export interface MoodPreset {
  id: string;
  label: string;
  subtitle: string;
  query: string;
  coverUrl?: string;
}

export interface HomeCategoryTab {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  query: string;
  coverUrl?: string;
}

export interface TasteGenreOption {
  id: string;
  label: string;
  subtitle: string;
  query: string;
  gradientClass: string;
  coverUrl: string;
}

export interface CuratedArtistSeed {
  name: string;
  genreIds: string[];
  genreLabel: string;
}

export interface ListeningVibeOption {
  id: ListeningVibeId;
  label: string;
  subtitle: string;
  queryModifier: string;
}

export const TASTE_GENRE_OPTIONS: TasteGenreOption[] = [
  {
    id: 'pop-hits',
    label: 'Pop',
    subtitle: 'Vocal hooks & modern charts',
    query: 'pop hits songs official audio topic',
    gradientClass: 'from-[#8A2BE2]/75 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS['pop-hits'],
  },
  {
    id: 'hiphop-rnb',
    label: 'Hip-Hop & R&B',
    subtitle: 'Melodic rap & smooth soul',
    query: 'r&b hip hop neo soul songs official audio topic',
    gradientClass: 'from-[#D946EF]/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS['hiphop-rnb'],
  },
  {
    id: 'afrobeats',
    label: 'Afrobeats',
    subtitle: 'Afro-fusion & Amapiano',
    query: 'afrobeats amapiano songs official audio topic',
    gradientClass: 'from-amber-600/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.afrobeats,
  },
  {
    id: 'indie-rock',
    label: 'Indie & Alternative',
    subtitle: 'Dream pop & alt-rock',
    query: 'indie rock alternative songs official audio topic',
    gradientClass: 'from-cyan-600/75 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS['indie-rock'],
  },
  {
    id: 'chill',
    label: 'Lo-Fi & Chill',
    subtitle: 'Late-night relaxed grooves',
    query: 'late night chill lofi r&b official audio',
    gradientClass: 'from-purple-600/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.chill,
  },
  {
    id: 'electronic',
    label: 'Electronic',
    subtitle: 'Deep house & synthwave',
    query: 'melodic house electronic dance songs official audio topic',
    gradientClass: 'from-blue-600/75 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.electronic,
  },
  {
    id: 'kpop',
    label: 'K-Pop',
    subtitle: 'Korean pop & group hits',
    query: 'kpop hits songs official audio topic',
    gradientClass: 'from-fuchsia-600/75 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.kpop,
  },
  {
    id: 'latin',
    label: 'Latin',
    subtitle: 'Reggaeton & Latin pop',
    query: 'latin pop reggaeton hits official audio topic',
    gradientClass: 'from-orange-600/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.latin,
  },
  {
    id: 'acoustic',
    label: 'Acoustic',
    subtitle: 'Intimate folk & unplugged',
    query: 'acoustic folk singer songwriter official audio topic',
    gradientClass: 'from-amber-700/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.acoustic,
  },
  {
    id: 'rock-classics',
    label: 'Rock',
    subtitle: 'Classic & modern anthems',
    query: 'classic modern rock anthems official audio topic',
    gradientClass: 'from-rose-600/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS['rock-classics'],
  },
  {
    id: 'focus',
    label: 'Jazz',
    subtitle: 'Nu-jazz, sax & lounge',
    query: 'smooth jazz modern instrumental saxophone piano official audio',
    gradientClass: 'from-sky-700/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.focus,
  },
  {
    id: 'classical',
    label: 'Classical',
    subtitle: 'Orchestral strings & piano',
    query: 'classical orchestra violin piano symphony official audio',
    gradientClass: 'from-yellow-700/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.classical,
  },
  {
    id: 'reggae',
    label: 'Reggae',
    subtitle: 'Roots, dub & island rhythms',
    query: 'reggae roots dub dancehall hits official audio topic',
    gradientClass: 'from-emerald-600/70 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.reggae,
  },
  {
    id: 'blues',
    label: 'Blues',
    subtitle: 'Electric soul & guitar blues',
    query: 'modern blues soul guitar vocals official audio topic',
    gradientClass: 'from-indigo-700/75 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.blues,
  },
  {
    id: 'metal',
    label: 'Metal',
    subtitle: 'Heavy riffs & arena power',
    query: 'heavy metal hard rock anthems official audio topic',
    gradientClass: 'from-violet-700/75 via-[#1A0B2E]/90 to-[#100D20]',
    coverUrl: GENRE_ARTWORK_URLS.metal,
  },
];

export const CURATED_ONBOARDING_ARTISTS: CuratedArtistSeed[] = [
  { name: 'The Weeknd', genreIds: ['pop-hits', 'hiphop-rnb', 'electronic'], genreLabel: 'R&B · Pop' },
  { name: 'Taylor Swift', genreIds: ['pop-hits', 'acoustic', 'indie-rock'], genreLabel: 'Pop' },
  { name: 'Selena Gomez', genreIds: ['pop-hits', 'latin'], genreLabel: 'Pop' },
  { name: 'Lana Del Rey', genreIds: ['indie-rock', 'pop-hits', 'chill'], genreLabel: 'Alt-Pop' },
  { name: 'Zayn Malik', genreIds: ['pop-hits', 'hiphop-rnb'], genreLabel: 'R&B · Pop' },
  { name: 'Ariana Grande', genreIds: ['pop-hits', 'hiphop-rnb'], genreLabel: 'Pop · R&B' },
  { name: 'Bruno Mars', genreIds: ['pop-hits', 'hiphop-rnb'], genreLabel: 'Pop · Soul' },
  { name: 'Shawn Mendes', genreIds: ['pop-hits', 'acoustic'], genreLabel: 'Pop' },
  { name: 'Lady Gaga', genreIds: ['pop-hits', 'electronic'], genreLabel: 'Pop' },
  { name: 'Burna Boy', genreIds: ['afrobeats', 'hiphop-rnb'], genreLabel: 'Afrobeats' },
  { name: 'SZA', genreIds: ['hiphop-rnb', 'chill', 'pop-hits'], genreLabel: 'R&B' },
  { name: 'Billie Eilish', genreIds: ['pop-hits', 'indie-rock', 'chill'], genreLabel: 'Alt-Pop' },
  { name: 'Kendrick Lamar', genreIds: ['hiphop-rnb'], genreLabel: 'Hip-Hop' },
  { name: 'Tems', genreIds: ['afrobeats', 'hiphop-rnb', 'chill'], genreLabel: 'Afrobeats · R&B' },
  { name: 'Coldplay', genreIds: ['pop-hits', 'indie-rock', 'rock-classics'], genreLabel: 'Alt-Rock' },
  { name: 'Ed Sheeran', genreIds: ['pop-hits', 'acoustic'], genreLabel: 'Pop · Acoustic' },
  { name: 'Dua Lipa', genreIds: ['pop-hits', 'electronic'], genreLabel: 'Dance Pop' },
  { name: 'Arctic Monkeys', genreIds: ['indie-rock', 'rock-classics'], genreLabel: 'Indie Rock' },
  { name: 'Rema', genreIds: ['afrobeats', 'pop-hits'], genreLabel: 'Afrobeats' },
  { name: 'Tame Impala', genreIds: ['indie-rock', 'electronic', 'chill'], genreLabel: 'Psychedelic' },
  { name: 'Jung Kook', genreIds: ['kpop', 'pop-hits'], genreLabel: 'K-Pop' },
  { name: 'ILLIT', genreIds: ['kpop', 'pop-hits'], genreLabel: 'K-Pop' },
  { name: 'Bad Bunny', genreIds: ['latin', 'hiphop-rnb'], genreLabel: 'Latin' },
  { name: 'Daft Punk', genreIds: ['electronic', 'pop-hits'], genreLabel: 'Electronic' },
  { name: 'Hozier', genreIds: ['acoustic', 'indie-rock', 'blues'], genreLabel: 'Folk · Soul' },
  { name: 'Norah Jones', genreIds: ['focus', 'acoustic', 'chill'], genreLabel: 'Jazz · Vocal' },
  { name: 'Ludovico Einaudi', genreIds: ['classical', 'chill'], genreLabel: 'Classical' },
  { name: 'Bob Marley', genreIds: ['reggae'], genreLabel: 'Reggae' },
  { name: 'Metallica', genreIds: ['metal', 'rock-classics'], genreLabel: 'Metal' },
];

export const LISTENING_VIBE_OPTIONS: ListeningVibeOption[] = [
  {
    id: 'upbeat-hits',
    label: "Today's Biggest Hits",
    subtitle: 'Popular anthems, vocal hooks, and chart-topping releases',
    queryModifier: 'popular hits songs official audio',
  },
  {
    id: 'late-night-chill',
    label: 'Late-Night & Chill',
    subtitle: 'Warm vocals, smooth R&B, lo-fi textures, and relaxed sessions',
    queryModifier: 'chill smooth songs official audio',
  },
  {
    id: 'deep-discovery',
    label: 'Fresh Discovery & Deep Cuts',
    subtitle: 'New singles, breakout artists, and standout album tracks',
    queryModifier: 'new singles essentials official audio',
  },
  {
    id: 'focus-flow',
    label: 'Melodic & Focus Flow',
    subtitle: 'Smooth, uninterrupted arrangements ideal for work or study',
    queryModifier: 'melodic acoustic chill official audio',
  },
];

export const HOME_CATEGORIES: HomeCategoryTab[] = [
  {
    id: 'all',
    label: 'All',
    title: 'Home',
    subtitle: 'Your personal listening room',
    query: '',
  },
  {
    id: 'for-you',
    label: 'For You',
    title: 'Made For You',
    subtitle: 'Tailored continuously to your preferred artists, genres, and listening history',
    query: '',
  },
  {
    id: 'pop-hits',
    label: 'Pop',
    title: 'Pop & Modern Hits',
    subtitle: 'Standout vocal hooks and contemporary favorites',
    query: 'pop hits songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['pop-hits'],
  },
  {
    id: 'hiphop-rnb',
    label: 'Hip-Hop & R&B',
    title: 'Hip-Hop, R&B & Soul',
    subtitle: 'Melodic rap, modern soul, and smooth rhythms',
    query: 'r&b hip hop neo soul songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['hiphop-rnb'],
  },
  {
    id: 'afrobeats',
    label: 'Afrobeats',
    title: 'Afrobeats & Amapiano',
    subtitle: 'Contemporary West and Southern African grooves',
    query: 'afrobeats amapiano songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.afrobeats,
  },
  {
    id: 'indie-rock',
    label: 'Indie & Alt',
    title: 'Indie & Alternative',
    subtitle: 'Guitar-driven anthems, dream pop, and studio classics',
    query: 'indie rock alternative songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['indie-rock'],
  },
  {
    id: 'chill',
    label: 'Lo-Fi & Chill',
    title: 'Lo-Fi & Chill',
    subtitle: 'Warm analog textures and laid-back sessions',
    query: 'late night chill lofi r&b official audio',
    coverUrl: GENRE_ARTWORK_URLS.chill,
  },
  {
    id: 'electronic',
    label: 'Electronic',
    title: 'Electronic & Club',
    subtitle: 'Deep house, melodic techno, and late-night synths',
    query: 'melodic house electronic dance songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.electronic,
  },
  {
    id: 'kpop',
    label: 'K-Pop',
    title: 'K-Pop Essentials',
    subtitle: 'Chart-topping Korean pop releases and anthems',
    query: 'kpop hits songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.kpop,
  },
  {
    id: 'latin',
    label: 'Latin',
    title: 'Latin & Urbano',
    subtitle: 'Reggaeton rhythms, Latin pop, and global hits',
    query: 'latin pop reggaeton hits official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.latin,
  },
  {
    id: 'acoustic',
    label: 'Acoustic',
    title: 'Acoustic & Unplugged',
    subtitle: 'Intimate songwriting, live guitar, and warm vocals',
    query: 'acoustic folk singer songwriter official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.acoustic,
  },
  {
    id: 'rock-classics',
    label: 'Rock',
    title: 'Classic & Modern Rock',
    subtitle: 'Timeless guitar anthems and modern rock sessions',
    query: 'classic modern rock anthems official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['rock-classics'],
  },
  {
    id: 'focus',
    label: 'Jazz',
    title: 'Jazz & Nu-Jazz Lounge',
    subtitle: 'Saxophone grooves, acoustic piano, and smoky lounge sessions',
    query: 'smooth jazz modern instrumental saxophone piano official audio',
    coverUrl: GENRE_ARTWORK_URLS.focus,
  },
  {
    id: 'classical',
    label: 'Classical',
    title: 'Classical & Orchestral',
    subtitle: 'Symphonic strings, solo piano, and modern classical works',
    query: 'classical orchestra violin piano symphony official audio',
    coverUrl: GENRE_ARTWORK_URLS.classical,
  },
  {
    id: 'reggae',
    label: 'Reggae',
    title: 'Reggae & Dub',
    subtitle: 'Roots reggae, island rhythms, and laid-back basslines',
    query: 'reggae roots dub dancehall hits official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.reggae,
  },
  {
    id: 'blues',
    label: 'Blues',
    title: 'Blues & Electric Soul',
    subtitle: 'Expressive guitar solos, soulful vocals, and smoky blues',
    query: 'modern blues soul guitar vocals official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.blues,
  },
  {
    id: 'metal',
    label: 'Metal',
    title: 'Metal & Heavy Rock',
    subtitle: 'High-voltage riffs, heavy percussion, and arena anthems',
    query: 'heavy metal hard rock anthems official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.metal,
  },
];

export const YOUTUBE_MUSIC_MOODS: MoodPreset[] = [
  {
    id: 'late-night-chill',
    label: 'Late Night Chill',
    subtitle: 'Downtempo · Lo-Fi · Warm Analog',
    query: 'late night chill electronic r&b official audio',
    coverUrl: GENRE_ARTWORK_URLS.chill,
  },
  {
    id: 'deep-focus',
    label: 'Deep Focus & Instrumental',
    subtitle: 'Ambient · Post-Rock · Modern Classical',
    query: 'instrumental focus ambient piano official audio',
    coverUrl: GENRE_ARTWORK_URLS.classical,
  },
  {
    id: 'pop-hits',
    label: 'Pop & Modern Hits',
    subtitle: 'Contemporary Pop · Synth Pop · Hooks',
    query: 'pop hits songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['pop-hits'],
  },
  {
    id: 'hiphop-rnb',
    label: 'Hip-Hop & R&B',
    subtitle: 'Modern Soul · Melodic Rap · Beats',
    query: 'neo soul r&b hip hop official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['hiphop-rnb'],
  },
  {
    id: 'afrobeats',
    label: 'Afrobeats',
    subtitle: 'Afro-Fusion · Log Drum · Sunset Grooves',
    query: 'afrobeats amapiano songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.afrobeats,
  },
  {
    id: 'indie-rock',
    label: 'Indie & Alternative',
    subtitle: 'Dream Pop · Indie Rock · Bedroom Pop',
    query: 'indie alternative songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['indie-rock'],
  },
  {
    id: 'chill',
    label: 'Lo-Fi & Chill',
    subtitle: 'Warm Analog · Late-Night Grooves',
    query: 'late night chill lofi r&b official audio',
    coverUrl: GENRE_ARTWORK_URLS.chill,
  },
  {
    id: 'electronic',
    label: 'Electronic',
    subtitle: 'Deep House · Melodic Techno · Synthwave',
    query: 'upbeat house electronic dance official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.electronic,
  },
  {
    id: 'kpop',
    label: 'K-Pop',
    subtitle: 'Idol Pop · Dance Hooks · Seoul Releases',
    query: 'kpop hits songs official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.kpop,
  },
  {
    id: 'latin',
    label: 'Latin',
    subtitle: 'Urbano · Reggaeton · Global Grooves',
    query: 'latin pop reggaeton hits official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.latin,
  },
  {
    id: 'acoustic',
    label: 'Acoustic',
    subtitle: 'Folk · Live Studio · Unplugged Guitar',
    query: 'acoustic folk singer songwriter official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.acoustic,
  },
  {
    id: 'rock-classics',
    label: 'Rock',
    subtitle: 'Studio Anthems · Alt Rock · Riff Driven',
    query: 'classic alternative rock anthems official audio topic',
    coverUrl: GENRE_ARTWORK_URLS['rock-classics'],
  },
  {
    id: 'focus',
    label: 'Jazz',
    subtitle: 'Nu-Jazz · Saxophone · Lounge Sessions',
    query: 'smooth jazz modern instrumental saxophone piano official audio',
    coverUrl: GENRE_ARTWORK_URLS.focus,
  },
  {
    id: 'classical',
    label: 'Classical',
    subtitle: 'Strings · Orchestra · Modern Piano',
    query: 'classical orchestra violin piano symphony official audio',
    coverUrl: GENRE_ARTWORK_URLS.classical,
  },
  {
    id: 'reggae',
    label: 'Reggae',
    subtitle: 'Roots · Dub · Island Grooves',
    query: 'reggae roots dub dancehall hits official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.reggae,
  },
  {
    id: 'blues',
    label: 'Blues',
    subtitle: 'Electric Guitar · Soul · Classic Blues',
    query: 'modern blues soul guitar vocals official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.blues,
  },
  {
    id: 'metal',
    label: 'Metal',
    subtitle: 'Heavy Riffs · Hard Rock · Arena Power',
    query: 'heavy metal hard rock anthems official audio topic',
    coverUrl: GENRE_ARTWORK_URLS.metal,
  },
];
