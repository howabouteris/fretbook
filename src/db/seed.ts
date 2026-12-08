/**
 * First-launch sample library. Lyrics are traditional / public-domain songs;
 * the chord arrangements are original sample reharmonisations chosen so every
 * Game Mode feature (progressions, 接歌 letters, scripts, romanisation) has data.
 * Seeds are written in the editor's source format and parsed, so they also
 * exercise the real import path.
 */
import type { Language, Playlist, RomanizationSystem, ScriptVariant, Song } from '../types/song';
import { parseSongSource } from '../utils/songSource';
import { generateEntryPoints } from '../utils/entryPoints';
import { CANON } from '../utils/progressions';

interface SeedSpec {
  id: string;
  title: string;
  artist: string;
  language: Language;
  script: ScriptVariant;
  romanizationSystem: RomanizationSystem;
  originalKey: string;
  capo: number;
  bpm: number;
  timeSignature?: string;
  tags: string[];
  progressions: string[];
  notes: string;
  source: string;
}

const SEEDS: SeedSpec[] = [
  {
    id: 'seed-jasmine',
    title: '茉莉花',
    artist: 'Jiangsu folk song',
    language: 'Mandarin',
    script: 'traditional',
    romanizationSystem: 'pinyin',
    originalKey: 'G',
    capo: 0,
    bpm: 72,
    tags: ['folk', 'ballad', 'easy'],
    progressions: ['1-5-6-4', '1-6-4-5', '4-5-3-6'],
    notes: 'Traditional melody, public domain. Sample pop reharmonisation.',
    source: `[Verse 1]
[G]好一朵美[D]麗的[Em]茉莉[C]花
@ hǎo yì duǒ měi lì de mò lì huā
[G]好一朵美[Em]麗的[C]茉莉[D]花
@ hǎo yì duǒ měi lì de mò lì huā
[C]芬芳美[D]麗滿[Bm]枝[Em]椏
@ fēn fāng měi lì mǎn zhī yā
[C]又香又[D]白人人[G]誇
@ yòu xiāng yòu bái rén rén kuā

[Chorus]
[C]讓我來[D]將你[Bm]摘[Em]下
@ ràng wǒ lái jiāng nǐ zhāi xià
[Am]送給別[D]人[G]家
@ sòng gěi bié rén jiā
[G]茉莉[D]花呀[Em]茉莉[C]花 [D] [G]
@ mò lì huā ya mò lì huā

[Verse 2]
[G]好一朵美[D]麗的[Em]茉莉[C]花
@ hǎo yì duǒ měi lì de mò lì huā
[G]茉莉花[Em]開雪也[C]白不過[D]它
@ mò lì huā kāi xuě yě bái bú guò tā
[C]我有心[D]採一[Bm]朵[Em]戴
@ wǒ yǒu xīn cǎi yì duǒ dài
[C]又怕看[D]花的人兒[G]罵
@ yòu pà kàn huā de rén ér mà`,
  },
  {
    id: 'seed-moonlight',
    title: '月光光',
    artist: 'Cantonese nursery rhyme',
    language: 'Cantonese',
    script: 'traditional',
    romanizationSystem: 'jyutping',
    originalKey: 'D',
    capo: 2,
    bpm: 84,
    tags: ['nursery', 'singalong', 'easy'],
    progressions: ['1-6-4-5', '6-4-1-5', '4-5-3-6'],
    notes: 'Traditional rhyme, public domain. Capo 2, C shapes.',
    source: `[Verse 1]
[C]月光[Am]光 照[F]地[G]堂
@ jyut6 gwong1 gwong1 ziu3 dei6 tong4
[Am]年卅[F]晚 摘[C]檳[G]榔
@ nin4 saa1 maan5 zaak6 ban1 long4

[Chorus]
[F]檳榔[G]香 摘[Em]子[Am]薑
@ ban1 long4 hoeng1 zaak6 zi2 goeng1
[F]月光[G]光 照地[C]堂
@ jyut6 gwong1 gwong1 ziu3 dei6 tong4`,
  },
  {
    id: 'seed-tian-oo-oo',
    title: '天烏烏',
    artist: 'Taiwanese Hokkien folk song',
    language: 'Hokkien',
    script: 'traditional',
    romanizationSystem: 'tai-lo',
    originalKey: 'D',
    capo: 0,
    bpm: 96,
    tags: ['folk', 'upbeat', 'easy'],
    progressions: ['1-5-6-4', '4-5-3-6'],
    notes: 'Traditional, public domain. Romanisation: Tâi-lô.',
    source: `[Verse 1]
[D]天烏[A]烏 欲[Bm]落[G]雨
@ thinn oo oo beh lo̍h hōo
[D]舉鋤[A]頭 巡[Bm]水[G]路
@ giâ tî thâu sûn tsuí lōo

[Chorus]
[G]巡著[A]鯽仔[F#m]魚 欲[Bm]娶某
@ sûn tio̍h tsit á hî beh tshuā bóo
[G]龜吹[A]簫 鱉打[D]鼓
@ ku tshue siau pih phah kóo`,
  },
  {
    id: 'seed-sakura',
    title: 'さくら さくら',
    artist: 'Japanese folk song',
    language: 'Japanese',
    script: 'japanese',
    romanizationSystem: 'romaji',
    originalKey: 'Am',
    capo: 0,
    bpm: 66,
    tags: ['folk', 'ballad', 'intermediate'],
    progressions: ['6-4-1-5'],
    notes: 'Edo-period folk song, public domain. Tokens grouped with spaces.',
    source: `[Verse 1]
[Am]さくら [F]さくら
@ sakura sakura
[C]やよいの [G]空は
@ yayoi+no sora+wa
~ [Am]見わたす [F]限り
@ miwatasu kagiri
[C]かすみか [G]雲か
@ kasumi+ka kumo+ka

[Chorus]
[F]匂いぞ [G]出ずる
@ nioi+zo izuru
[Am]いざや [F]いざや
@ iza+ya iza+ya
~ [Dm]見に [E]ゆかん
@ mi+ni yukan`,
  },
  {
    id: 'seed-amazing-grace',
    title: 'Amazing Grace',
    artist: 'John Newton (1779)',
    language: 'English',
    script: 'latin',
    romanizationSystem: 'none',
    originalKey: 'G',
    capo: 0,
    bpm: 80,
    timeSignature: '3/4',
    tags: ['hymn', 'singalong', 'easy'],
    progressions: ['1-4-1-5', CANON],
    notes: 'Public domain. Verse 2 uses a Canon-style reharmonisation.',
    source: `[Verse 1]
[G]Amazing [G7]grace, how [C]sweet the [G]sound
~ That saved a wretch like [D]me
I [G]once was [G7]lost, but [C]now am [G]found
~ Was [Em]blind, but [D]now I [G]see

[Verse 2]
[G]'Twas grace that [D]taught my [Em]heart to [Bm]fear
~ And [C]grace my [G]fears re[C]lieved [D]
How [G]precious [D]did that [Em]grace ap[Bm]pear
~ The [C]hour I [G]first be[C]lieved [D] [G]`,
  },
];

const BASE_TIME = Date.UTC(2026, 0, 1);

export function buildSeedSongs(): Song[] {
  return SEEDS.map((spec, i) => {
    const { sections } = parseSongSource(spec.source, spec.language);
    const song: Song = {
      id: spec.id,
      title: spec.title,
      artist: spec.artist,
      language: spec.language,
      script: spec.script,
      romanizationSystem: spec.romanizationSystem,
      originalKey: spec.originalKey,
      capo: spec.capo,
      bpm: spec.bpm,
      timeSignature: spec.timeSignature,
      tags: spec.tags,
      playlistIds: [],
      progressions: spec.progressions,
      sections,
      entryPoints: [],
      notes: spec.notes,
      createdAt: BASE_TIME + i,
      updatedAt: BASE_TIME + i,
    };
    song.entryPoints = generateEntryPoints(song);
    return song;
  });
}

export function buildSeedPlaylists(songs: Song[]): Playlist[] {
  const lists: Playlist[] = [
    { id: 'seed-campfire', name: 'Campfire set', description: 'Easy singalongs', songIds: songs.map((s) => s.id), createdAt: BASE_TIME, updatedAt: BASE_TIME },
    {
      id: 'seed-asia-medley',
      name: 'Asian folk medley',
      description: 'Mandarin, Cantonese, Hokkien, Japanese',
      songIds: ['seed-jasmine', 'seed-moonlight', 'seed-tian-oo-oo', 'seed-sakura'],
      createdAt: BASE_TIME,
      updatedAt: BASE_TIME,
    },
  ];
  for (const s of songs) s.playlistIds = lists.filter((l) => l.songIds.includes(s.id)).map((l) => l.id);
  return lists;
}
