/**
 * English vocabulary & rap loanword lexicon with Czech rap phonetic alignment.
 *
 * Provides accurate phonetic transcriptions that match how English words are
 * pronounced and rhymed by Czech and international rappers (e.g. back -> /bek/
 * rhyming with špek, black -> /blek/ rhyming with flek, street -> /strít/ rhyming
 * with klid/hit, flow -> /flou/ rhyming with jdou/show).
 */

import { LexicalEntry, PartOfSpeech } from '../types/barcode';
import { analyzePhonetics } from './czechPhonetics';

export interface EnglishRapItem {
  word: string;
  pos: PartOfSpeech;
  syllables: number;
  phonetic: string; // Czech-aligned phonetic spelling
  vowelTail: string;
  freq: number;
  lemma?: string;
  caseTag?: string;
}

export const ENGLISH_RAP_RAW: EnglishRapItem[] = [
  // === -ack / -ek (back, track, pack, stack, black, crack) ===
  { word: 'back', pos: 'noun', syllables: 1, phonetic: 'bek', vowelTail: 'ek', freq: 5, lemma: 'back' },
  { word: 'backa', pos: 'noun', syllables: 2, phonetic: 'beka', vowelTail: 'eka', freq: 5, lemma: 'back', caseTag: 'acc_sg' },
  { word: 'backu', pos: 'noun', syllables: 2, phonetic: 'beku', vowelTail: 'eku', freq: 4, lemma: 'back', caseTag: 'gen_sg' },
  { word: 'backem', pos: 'noun', syllables: 2, phonetic: 'bekem', vowelTail: 'ekem', freq: 4, lemma: 'back', caseTag: 'ins_sg' },
  { word: 'track', pos: 'noun', syllables: 1, phonetic: 'trek', vowelTail: 'ek', freq: 5, lemma: 'track' },
  { word: 'tracka', pos: 'noun', syllables: 2, phonetic: 'treka', vowelTail: 'eka', freq: 5, lemma: 'track', caseTag: 'acc_sg' },
  { word: 'tracku', pos: 'noun', syllables: 2, phonetic: 'treku', vowelTail: 'eku', freq: 4, lemma: 'track', caseTag: 'gen_sg' },
  { word: 'trackem', pos: 'noun', syllables: 2, phonetic: 'trekem', vowelTail: 'ekem', freq: 4, lemma: 'track', caseTag: 'ins_sg' },
  { word: 'tracky', pos: 'noun', syllables: 2, phonetic: 'treki', vowelTail: 'eki', freq: 4, lemma: 'track', caseTag: 'nom_pl' },
  { word: 'tracků', pos: 'noun', syllables: 2, phonetic: 'trekú', vowelTail: 'ekú', freq: 4, lemma: 'track', caseTag: 'gen_pl' },
  { word: 'trackama', pos: 'noun', syllables: 3, phonetic: 'trekama', vowelTail: 'ekama', freq: 5, lemma: 'track', caseTag: 'ins_pl' },
  { word: 'pack', pos: 'noun', syllables: 1, phonetic: 'pek', vowelTail: 'ek', freq: 5, lemma: 'pack' },
  { word: 'packa', pos: 'noun', syllables: 2, phonetic: 'peka', vowelTail: 'eka', freq: 4, lemma: 'pack', caseTag: 'acc_sg' },
  { word: 'packy', pos: 'noun', syllables: 2, phonetic: 'peki', vowelTail: 'eki', freq: 4, lemma: 'pack', caseTag: 'nom_pl' },
  { word: 'stack', pos: 'noun', syllables: 1, phonetic: 'stek', vowelTail: 'ek', freq: 4, lemma: 'stack' },
  { word: 'stacka', pos: 'noun', syllables: 2, phonetic: 'steka', vowelTail: 'eka', freq: 4, lemma: 'stack', caseTag: 'acc_sg' },
  { word: 'stacky', pos: 'noun', syllables: 2, phonetic: 'steki', vowelTail: 'eki', freq: 4, lemma: 'stack', caseTag: 'nom_pl' },
  { word: 'black', pos: 'adj', syllables: 1, phonetic: 'blek', vowelTail: 'ek', freq: 5, lemma: 'black' },
  { word: 'crack', pos: 'noun', syllables: 1, phonetic: 'krek', vowelTail: 'ek', freq: 4, lemma: 'crack' },
  { word: 'cracku', pos: 'noun', syllables: 2, phonetic: 'kreku', vowelTail: 'eku', freq: 4, lemma: 'crack', caseTag: 'gen_sg' },
  { word: 'crackem', pos: 'noun', syllables: 2, phonetic: 'krekem', vowelTail: 'ekem', freq: 4, lemma: 'crack', caseTag: 'ins_sg' },

  // === -eck / -ex (check, deck, neck, flex) ===
  { word: 'check', pos: 'noun', syllables: 1, phonetic: 'ček', vowelTail: 'ek', freq: 5, lemma: 'check' },
  { word: 'deck', pos: 'noun', syllables: 1, phonetic: 'dek', vowelTail: 'ek', freq: 4, lemma: 'deck' },
  { word: 'neck', pos: 'noun', syllables: 1, phonetic: 'nek', vowelTail: 'ek', freq: 4, lemma: 'neck' },
  { word: 'flex', pos: 'noun', syllables: 1, phonetic: 'fleks', vowelTail: 'eks', freq: 5, lemma: 'flex' },
  { word: 'flexu', pos: 'noun', syllables: 2, phonetic: 'fleksu', vowelTail: 'eksu', freq: 4, lemma: 'flex', caseTag: 'gen_sg' },
  { word: 'flexem', pos: 'noun', syllables: 2, phonetic: 'fleksem', vowelTail: 'eksem', freq: 4, lemma: 'flex', caseTag: 'ins_sg' },

  // === -ip / -ap / -iss (drip, trap, diss, cap) ===
  { word: 'drip', pos: 'noun', syllables: 1, phonetic: 'drip', vowelTail: 'ip', freq: 5, lemma: 'drip' },
  { word: 'dripu', pos: 'noun', syllables: 2, phonetic: 'dripu', vowelTail: 'ipu', freq: 4, lemma: 'drip', caseTag: 'gen_sg' },
  { word: 'dripem', pos: 'noun', syllables: 2, phonetic: 'dripem', vowelTail: 'ipem', freq: 4, lemma: 'drip', caseTag: 'ins_sg' },
  { word: 'trap', pos: 'noun', syllables: 1, phonetic: 'trep', vowelTail: 'ep', freq: 5, lemma: 'trap' },
  { word: 'trapu', pos: 'noun', syllables: 2, phonetic: 'trepu', vowelTail: 'epu', freq: 4, lemma: 'trap', caseTag: 'gen_sg' },
  { word: 'trapem', pos: 'noun', syllables: 2, phonetic: 'trepem', vowelTail: 'epem', freq: 4, lemma: 'trap', caseTag: 'ins_sg' },
  { word: 'trapama', pos: 'noun', syllables: 3, phonetic: 'trepama', vowelTail: 'epama', freq: 4, lemma: 'trap', caseTag: 'ins_pl' },
  { word: 'diss', pos: 'noun', syllables: 1, phonetic: 'dis', vowelTail: 'is', freq: 5, lemma: 'diss' },
  { word: 'dissu', pos: 'noun', syllables: 2, phonetic: 'disu', vowelTail: 'isu', freq: 4, lemma: 'diss', caseTag: 'gen_sg' },
  { word: 'dissem', pos: 'noun', syllables: 2, phonetic: 'disem', vowelTail: 'isem', freq: 4, lemma: 'diss', caseTag: 'ins_sg' },
  { word: 'dissy', pos: 'noun', syllables: 2, phonetic: 'disi', vowelTail: 'isi', freq: 4, lemma: 'diss', caseTag: 'nom_pl' },
  { word: 'cap', pos: 'noun', syllables: 1, phonetic: 'kep', vowelTail: 'ep', freq: 4, lemma: 'cap' },

  // === -eed / -eat / -eet (weed, speed, beat, street, heat) ===
  { word: 'weed', pos: 'noun', syllables: 1, phonetic: 'víd', vowelTail: 'ít', freq: 5, lemma: 'weed' },
  { word: 'weedu', pos: 'noun', syllables: 2, phonetic: 'vídu', vowelTail: 'ídu', freq: 4, lemma: 'weed', caseTag: 'gen_sg' },
  { word: 'weedem', pos: 'noun', syllables: 2, phonetic: 'vídem', vowelTail: 'ídem', freq: 4, lemma: 'weed', caseTag: 'ins_sg' },
  { word: 'speed', pos: 'noun', syllables: 1, phonetic: 'spíd', vowelTail: 'ít', freq: 4, lemma: 'speed' },
  { word: 'beat', pos: 'noun', syllables: 1, phonetic: 'bít', vowelTail: 'ít', freq: 5, lemma: 'beat' },
  { word: 'beatu', pos: 'noun', syllables: 2, phonetic: 'bítu', vowelTail: 'ítu', freq: 4, lemma: 'beat', caseTag: 'gen_sg' },
  { word: 'beatem', pos: 'noun', syllables: 2, phonetic: 'bítem', vowelTail: 'ítem', freq: 4, lemma: 'beat', caseTag: 'ins_sg' },
  { word: 'beaty', pos: 'noun', syllables: 2, phonetic: 'bíti', vowelTail: 'íti', freq: 4, lemma: 'beat', caseTag: 'nom_pl' },
  { word: 'street', pos: 'noun', syllables: 1, phonetic: 'strít', vowelTail: 'ít', freq: 5, lemma: 'street' },
  { word: 'streetu', pos: 'noun', syllables: 2, phonetic: 'strítu', vowelTail: 'ítu', freq: 4, lemma: 'street', caseTag: 'gen_sg' },
  { word: 'streetem', pos: 'noun', syllables: 2, phonetic: 'strítem', vowelTail: 'ítem', freq: 4, lemma: 'street', caseTag: 'ins_sg' },
  { word: 'heat', pos: 'noun', syllables: 1, phonetic: 'hít', vowelTail: 'ít', freq: 4, lemma: 'heat' },
  { word: 'meet', pos: 'verb', syllables: 1, phonetic: 'mít', vowelTail: 'ít', freq: 4, lemma: 'meet' },

  // === -ash (cash, trash, flash, smash) ===
  { word: 'cash', pos: 'noun', syllables: 1, phonetic: 'keš', vowelTail: 'eš', freq: 5, lemma: 'cash' },
  { word: 'cashe', pos: 'noun', syllables: 2, phonetic: 'keše', vowelTail: 'eše', freq: 4, lemma: 'cash', caseTag: 'gen_sg' },
  { word: 'cashem', pos: 'noun', syllables: 2, phonetic: 'kešem', vowelTail: 'ešem', freq: 4, lemma: 'cash', caseTag: 'ins_sg' },
  { word: 'trash', pos: 'noun', syllables: 1, phonetic: 'treš', vowelTail: 'eš', freq: 4, lemma: 'trash' },
  { word: 'flash', pos: 'noun', syllables: 1, phonetic: 'fleš', vowelTail: 'eš', freq: 4, lemma: 'flash' },
  { word: 'smash', pos: 'noun', syllables: 1, phonetic: 'smeš', vowelTail: 'eš', freq: 4, lemma: 'smash' },

  // === -ibe / -ike (vibe, tribe, mic, strike, like) ===
  { word: 'vibe', pos: 'slang', syllables: 1, phonetic: 'vajb', vowelTail: 'ajp', freq: 5, lemma: 'vibe' },
  { word: 'vibu', pos: 'noun', syllables: 2, phonetic: 'vajbu', vowelTail: 'ajbu', freq: 4, lemma: 'vibe', caseTag: 'gen_sg' },
  { word: 'vibem', pos: 'noun', syllables: 2, phonetic: 'vajbem', vowelTail: 'ajbem', freq: 4, lemma: 'vibe', caseTag: 'ins_sg' },
  { word: 'vibes', pos: 'noun', syllables: 1, phonetic: 'vajps', vowelTail: 'ajps', freq: 4, lemma: 'vibe' },
  { word: 'tribe', pos: 'noun', syllables: 1, phonetic: 'trajb', vowelTail: 'ajp', freq: 4, lemma: 'tribe' },
  { word: 'mic', pos: 'noun', syllables: 1, phonetic: 'majk', vowelTail: 'ajk', freq: 5, lemma: 'mic' },
  { word: 'micu', pos: 'noun', syllables: 2, phonetic: 'majku', vowelTail: 'ajku', freq: 4, lemma: 'mic', caseTag: 'gen_sg' },
  { word: 'micem', pos: 'noun', syllables: 2, phonetic: 'majkem', vowelTail: 'ajkem', freq: 4, lemma: 'mic', caseTag: 'ins_sg' },
  { word: 'strike', pos: 'noun', syllables: 1, phonetic: 'strajk', vowelTail: 'ajk', freq: 4, lemma: 'strike' },
  { word: 'like', pos: 'noun', syllables: 1, phonetic: 'lajk', vowelTail: 'ajk', freq: 5, lemma: 'like' },

  // === -oke / -ope (smoke, dope, coke, hope, broke) ===
  { word: 'smoke', pos: 'noun', syllables: 1, phonetic: 'smouk', vowelTail: 'ouk', freq: 5, lemma: 'smoke' },
  { word: 'smoku', pos: 'noun', syllables: 2, phonetic: 'smouku', vowelTail: 'ouku', freq: 4, lemma: 'smoke', caseTag: 'gen_sg' },
  { word: 'smokem', pos: 'noun', syllables: 2, phonetic: 'smoukem', vowelTail: 'oukem', freq: 4, lemma: 'smoke', caseTag: 'ins_sg' },
  { word: 'dope', pos: 'adj', syllables: 1, phonetic: 'doup', vowelTail: 'oup', freq: 5, lemma: 'dope' },
  { word: 'coke', pos: 'noun', syllables: 1, phonetic: 'kouk', vowelTail: 'ouk', freq: 4, lemma: 'coke' },
  { word: 'hope', pos: 'noun', syllables: 1, phonetic: 'houp', vowelTail: 'oup', freq: 4, lemma: 'hope' },
  { word: 'broke', pos: 'adj', syllables: 1, phonetic: 'brouk', vowelTail: 'ouk', freq: 4, lemma: 'broke' },

  // === -ock (block, shock, rock, lock) ===
  { word: 'block', pos: 'noun', syllables: 1, phonetic: 'blok', vowelTail: 'ok', freq: 5, lemma: 'block' },
  { word: 'blocku', pos: 'noun', syllables: 2, phonetic: 'bloku', vowelTail: 'oku', freq: 4, lemma: 'block', caseTag: 'gen_sg' },
  { word: 'blockem', pos: 'noun', syllables: 2, phonetic: 'blokem', vowelTail: 'okem', freq: 4, lemma: 'block', caseTag: 'ins_sg' },
  { word: 'blocky', pos: 'noun', syllables: 2, phonetic: 'bloki', vowelTail: 'oki', freq: 4, lemma: 'block', caseTag: 'nom_pl' },
  { word: 'shock', pos: 'noun', syllables: 1, phonetic: 'šok', vowelTail: 'ok', freq: 4, lemma: 'shock' },
  { word: 'rock', pos: 'noun', syllables: 1, phonetic: 'rok', vowelTail: 'ok', freq: 4, lemma: 'rock' },
  { word: 'lock', pos: 'noun', syllables: 1, phonetic: 'lok', vowelTail: 'ok', freq: 4, lemma: 'lock' },

  // === -ang (gang, bang, slang) ===
  { word: 'gang', pos: 'noun', syllables: 1, phonetic: 'geng', vowelTail: 'eng', freq: 5, lemma: 'gang' },
  { word: 'gangu', pos: 'noun', syllables: 2, phonetic: 'gengu', vowelTail: 'engu', freq: 4, lemma: 'gang', caseTag: 'gen_sg' },
  { word: 'gangem', pos: 'noun', syllables: 2, phonetic: 'gengem', vowelTail: 'engem', freq: 4, lemma: 'gang', caseTag: 'ins_sg' },
  { word: 'gangy', pos: 'noun', syllables: 2, phonetic: 'gengi', vowelTail: 'engi', freq: 4, lemma: 'gang', caseTag: 'nom_pl' },
  { word: 'bang', pos: 'verb', syllables: 1, phonetic: 'beng', vowelTail: 'eng', freq: 4, lemma: 'bang' },
  { word: 'slang', pos: 'noun', syllables: 1, phonetic: 'sleng', vowelTail: 'eng', freq: 4, lemma: 'slang' },

  // === -ow (flow, show, bro, slow, glow, low) ===
  { word: 'flow', pos: 'slang', syllables: 1, phonetic: 'flou', vowelTail: 'ou', freq: 5, lemma: 'flow' },
  { word: 'flowem', pos: 'noun', syllables: 2, phonetic: 'flouem', vowelTail: 'ouem', freq: 4, lemma: 'flow', caseTag: 'ins_sg' },
  { word: 'show', pos: 'noun', syllables: 1, phonetic: 'šou', vowelTail: 'ou', freq: 5, lemma: 'show' },
  { word: 'bro', pos: 'noun', syllables: 1, phonetic: 'brou', vowelTail: 'ou', freq: 5, lemma: 'bro', caseTag: 'voc_sg' },
  { word: 'slow', pos: 'adj', syllables: 1, phonetic: 'slou', vowelTail: 'ou', freq: 4, lemma: 'slow' },
  { word: 'glow', pos: 'noun', syllables: 1, phonetic: 'glou', vowelTail: 'ou', freq: 4, lemma: 'glow' },
  { word: 'low', pos: 'adj', syllables: 1, phonetic: 'lou', vowelTail: 'ou', freq: 4, lemma: 'low' },
  { word: 'pro', pos: 'noun', syllables: 1, phonetic: 'prou', vowelTail: 'ou', freq: 4, lemma: 'pro' },

  // === -ill (drill, kill, chill, skill) ===
  { word: 'drill', pos: 'noun', syllables: 1, phonetic: 'dril', vowelTail: 'il', freq: 5, lemma: 'drill' },
  { word: 'kill', pos: 'noun', syllables: 1, phonetic: 'kil', vowelTail: 'il', freq: 5, lemma: 'kill' },
  { word: 'chill', pos: 'noun', syllables: 1, phonetic: 'čil', vowelTail: 'il', freq: 5, lemma: 'chill' },
  { word: 'skill', pos: 'noun', syllables: 1, phonetic: 'skil', vowelTail: 'il', freq: 5, lemma: 'skill' },

  // === -itch (snitch, bitch, switch, rich) ===
  { word: 'snitch', pos: 'noun', syllables: 1, phonetic: 'snič', vowelTail: 'ič', freq: 4, lemma: 'snitch' },
  { word: 'bitch', pos: 'noun', syllables: 1, phonetic: 'bič', vowelTail: 'ič', freq: 5, lemma: 'bitch' },
  { word: 'switch', pos: 'noun', syllables: 1, phonetic: 'svič', vowelTail: 'ič', freq: 4, lemma: 'switch' },
  { word: 'rich', pos: 'adj', syllables: 1, phonetic: 'rič', vowelTail: 'ič', freq: 5, lemma: 'rich' },

  // === -eal (real, deal, feel, steel) ===
  { word: 'real', pos: 'adj', syllables: 1, phonetic: 'ríl', vowelTail: 'íl', freq: 5, lemma: 'real' },
  { word: 'deal', pos: 'noun', syllables: 1, phonetic: 'díl', vowelTail: 'íl', freq: 5, lemma: 'deal' },
  { word: 'feel', pos: 'verb', syllables: 1, phonetic: 'fíl', vowelTail: 'íl', freq: 5, lemma: 'feel' },
  { word: 'steel', pos: 'noun', syllables: 1, phonetic: 'stíl', vowelTail: 'íl', freq: 4, lemma: 'steel' },

  // === -ame (game, fame, name, same, flame) ===
  { word: 'game', pos: 'noun', syllables: 1, phonetic: 'gejm', vowelTail: 'ejm', freq: 5, lemma: 'game' },
  { word: 'fame', pos: 'noun', syllables: 1, phonetic: 'fejm', vowelTail: 'ejm', freq: 4, lemma: 'fame' },
  { word: 'name', pos: 'noun', syllables: 1, phonetic: 'nejm', vowelTail: 'ejm', freq: 4, lemma: 'name' },
  { word: 'same', pos: 'adj', syllables: 1, phonetic: 'sejm', vowelTail: 'ejm', freq: 4, lemma: 'same' },
  { word: 'flame', pos: 'noun', syllables: 1, phonetic: 'flejm', vowelTail: 'ejm', freq: 4, lemma: 'flame' },

  // === -ain (pain, gain, rain, main, chain) ===
  { word: 'pain', pos: 'noun', syllables: 1, phonetic: 'pejn', vowelTail: 'ejn', freq: 5, lemma: 'pain' },
  { word: 'gain', pos: 'noun', syllables: 1, phonetic: 'gejn', vowelTail: 'ejn', freq: 4, lemma: 'gain' },
  { word: 'rain', pos: 'noun', syllables: 1, phonetic: 'rejn', vowelTail: 'ejn', freq: 4, lemma: 'rain' },
  { word: 'main', pos: 'adj', syllables: 1, phonetic: 'mejn', vowelTail: 'ejn', freq: 4, lemma: 'main' },
  { word: 'chain', pos: 'noun', syllables: 1, phonetic: 'čejn', vowelTail: 'ejn', freq: 4, lemma: 'chain' },

  // === -ight (night, light, fight, right, tight, white) ===
  { word: 'night', pos: 'noun', syllables: 1, phonetic: 'najt', vowelTail: 'ajt', freq: 5, lemma: 'night' },
  { word: 'light', pos: 'noun', syllables: 1, phonetic: 'lajt', vowelTail: 'ajt', freq: 4, lemma: 'light' },
  { word: 'fight', pos: 'noun', syllables: 1, phonetic: 'fajt', vowelTail: 'ajt', freq: 5, lemma: 'fight' },
  { word: 'right', pos: 'adj', syllables: 1, phonetic: 'rajt', vowelTail: 'ajt', freq: 4, lemma: 'right' },
  { word: 'tight', pos: 'adj', syllables: 1, phonetic: 'tajt', vowelTail: 'ajt', freq: 4, lemma: 'tight' },
  { word: 'white', pos: 'adj', syllables: 1, phonetic: 'vajt', vowelTail: 'ajt', freq: 4, lemma: 'white' },

  // === -ice (ice, price, dice, nice) ===
  { word: 'ice', pos: 'noun', syllables: 1, phonetic: 'ajs', vowelTail: 'ajs', freq: 5, lemma: 'ice' },
  { word: 'price', pos: 'noun', syllables: 1, phonetic: 'prajs', vowelTail: 'ajs', freq: 4, lemma: 'price' },
  { word: 'dice', pos: 'noun', syllables: 1, phonetic: 'dajs', vowelTail: 'ajs', freq: 4, lemma: 'dice' },
  { word: 'nice', pos: 'adj', syllables: 1, phonetic: 'najs', vowelTail: 'ajs', freq: 5, lemma: 'nice' },

  // === -ime / -ine (time, rhyme, crime, line, lines, shine, fine) ===
  { word: 'time', pos: 'noun', syllables: 1, phonetic: 'tajm', vowelTail: 'ajm', freq: 5, lemma: 'time' },
  { word: 'rhyme', pos: 'noun', syllables: 1, phonetic: 'rajm', vowelTail: 'ajm', freq: 5, lemma: 'rhyme' },
  { word: 'crime', pos: 'noun', syllables: 1, phonetic: 'krajm', vowelTail: 'ajm', freq: 4, lemma: 'crime' },
  { word: 'line', pos: 'noun', syllables: 1, phonetic: 'lajn', vowelTail: 'ajn', freq: 5, lemma: 'line' },
  { word: 'lines', pos: 'noun', syllables: 1, phonetic: 'lajns', vowelTail: 'ajns', freq: 4, lemma: 'line' },
  { word: 'shine', pos: 'verb', syllables: 1, phonetic: 'šajn', vowelTail: 'ajn', freq: 4, lemma: 'shine' },
  { word: 'fine', pos: 'adj', syllables: 1, phonetic: 'fajn', vowelTail: 'ajn', freq: 5, lemma: 'fine' },

  // === -ife (life, knife) ===
  { word: 'life', pos: 'noun', syllables: 1, phonetic: 'lajf', vowelTail: 'ajf', freq: 5, lemma: 'life' },
  { word: 'knife', pos: 'noun', syllables: 1, phonetic: 'najf', vowelTail: 'ajf', freq: 4, lemma: 'knife' },

  // === -one (zone, bone, phone) ===
  { word: 'zone', pos: 'noun', syllables: 1, phonetic: 'zoun', vowelTail: 'oun', freq: 4, lemma: 'zone' },
  { word: 'bone', pos: 'noun', syllables: 1, phonetic: 'boun', vowelTail: 'oun', freq: 4, lemma: 'bone' },
  { word: 'phone', pos: 'noun', syllables: 1, phonetic: 'foun', vowelTail: 'oun', freq: 5, lemma: 'phone' },

  // === High frequency short rap terms ===
  { word: 'lit', pos: 'adj', syllables: 1, phonetic: 'lit', vowelTail: 'it', freq: 5, lemma: 'lit' },
  { word: 'lean', pos: 'noun', syllables: 1, phonetic: 'lín', vowelTail: 'ín', freq: 4, lemma: 'lean' },
  { word: 'spin', pos: 'verb', syllables: 1, phonetic: 'spin', vowelTail: 'in', freq: 4, lemma: 'spin' },
  { word: 'hood', pos: 'noun', syllables: 1, phonetic: 'hut', vowelTail: 'ut', freq: 5, lemma: 'hood' },
  { word: 'mood', pos: 'noun', syllables: 1, phonetic: 'mut', vowelTail: 'ut', freq: 5, lemma: 'mood' },
  { word: 'bars', pos: 'noun', syllables: 1, phonetic: 'bárs', vowelTail: 'árs', freq: 5, lemma: 'bars' },
  { word: 'punchline', pos: 'noun', syllables: 2, phonetic: 'pančlajn', vowelTail: 'ajn', freq: 5, lemma: 'punchline' },
  { word: 'punchlines', pos: 'noun', syllables: 2, phonetic: 'pančlajns', vowelTail: 'ajns', freq: 4, lemma: 'punchline' },
  { word: 'freestyle', pos: 'noun', syllables: 2, phonetic: 'frístajl', vowelTail: 'ajl', freq: 5, lemma: 'freestyle' },
  { word: 'lifestyle', pos: 'noun', syllables: 2, phonetic: 'lajfstajl', vowelTail: 'ajl', freq: 4, lemma: 'lifestyle' },
  { word: 'underground', pos: 'noun', syllables: 3, phonetic: 'andergraund', vowelTail: 'aund', freq: 4, lemma: 'underground' },
  { word: 'mainstream', pos: 'noun', syllables: 2, phonetic: 'mejnstrím', vowelTail: 'ím', freq: 4, lemma: 'mainstream' },
  { word: 'backstage', pos: 'noun', syllables: 2, phonetic: 'bekstejdž', vowelTail: 'ejdž', freq: 4, lemma: 'backstage' },
];

let cachedEnglishEntries: LexicalEntry[] | null = null;

export function getEnglishRapLexicon(): LexicalEntry[] {
  if (cachedEnglishEntries) return cachedEnglishEntries;
  const entries: LexicalEntry[] = [];
  for (const item of ENGLISH_RAP_RAW) {
    const normalized = item.word.toLowerCase().trim();
    const ph = analyzePhonetics(item.phonetic);
    entries.push({
      word: item.word,
      normalized,
      lemma: item.lemma ?? normalized,
      pos: item.pos,
      phonetic: item.phonetic,
      syllables: ph.syllableCount,
      vowelTail: ph.vowelTail,
      isPhrase: item.word.includes(' '),
      isSlang: true,
      isCustom: false,
      frequency: item.freq,
      hasCase: Boolean(item.caseTag),
      caseTag: item.caseTag as any,
      cases: item.caseTag ? [item.caseTag as any] : undefined,
      origin: 'en',
    });
  }
  cachedEnglishEntries = entries;
  return entries;
}
