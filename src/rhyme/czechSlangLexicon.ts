/**
 * Curated Czech rap, hip-hop, street, subculture, and colloquial slang lexicon.
 * Covers cannabis/drug terms, street life, underground, rap performance,
 * crime/police, monetary slang, and frequent slang verbs with inflections.
 *
 * Every single entry has verified exact syllables and authentic phonetics.
 */

import { LexicalEntry, PartOfSpeech } from '../types/barcode';
import { analyzePhonetics } from './czechPhonetics';

type SlangRaw = [string, PartOfSpeech, number, string | undefined, number, string?]; // [word, pos, freq, lemma, syllables, caseTag?]

export const CZECH_SLANG_RAW: SlangRaw[] = [
  // === Cannabis, hulení, street substances ===
  ['špek', 'noun', 5, 'špek', 1, 'nom_sg'],
  ['špeka', 'noun', 5, 'špek', 2, 'acc_sg'],
  ['špeku', 'noun', 4, 'špek', 2, 'gen_sg'],
  ['špekem', 'noun', 4, 'špek', 2, 'ins_sg'],
  ['špeky', 'noun', 4, 'špek', 2, 'nom_pl'],
  ['špeků', 'noun', 4, 'špek', 2, 'gen_pl'],
  ['špekům', 'noun', 3, 'špek', 2, 'dat_pl'],
  ['špecích', 'noun', 3, 'špek', 2, 'loc_pl'],
  ['špekama', 'noun', 5, 'špek', 3, 'ins_pl'],

  ['brko', 'noun', 5, 'brko', 2, 'nom_sg'],
  ['brka', 'noun', 5, 'brko', 2, 'gen_sg'],
  ['brku', 'noun', 4, 'brko', 2, 'dat_sg'],
  ['brkem', 'noun', 4, 'brko', 2, 'ins_sg'],
  ['brkama', 'noun', 5, 'brko', 3, 'ins_pl'],
  ['brkách', 'noun', 3, 'brko', 2, 'loc_pl'],

  ['joint', 'noun', 5, 'joint', 1, 'nom_sg'],
  ['jointa', 'noun', 5, 'joint', 2, 'acc_sg'],
  ['jointu', 'noun', 4, 'joint', 2, 'gen_sg'],
  ['jointem', 'noun', 4, 'joint', 2, 'ins_sg'],
  ['jointy', 'noun', 4, 'joint', 2, 'nom_pl'],
  ['jointů', 'noun', 4, 'joint', 2, 'gen_pl'],
  ['jointama', 'noun', 5, 'joint', 3, 'ins_pl'],

  ['blunt', 'noun', 5, 'blunt', 1, 'nom_sg'],
  ['blunta', 'noun', 5, 'blunt', 2, 'acc_sg'],
  ['bluntu', 'noun', 4, 'blunt', 2, 'gen_sg'],
  ['bluntem', 'noun', 4, 'blunt', 2, 'ins_sg'],
  ['blunty', 'noun', 4, 'blunt', 2, 'nom_pl'],
  ['bluntů', 'noun', 4, 'blunt', 2, 'gen_pl'],
  ['bluntama', 'noun', 5, 'blunt', 3, 'ins_pl'],

  ['skéro', 'noun', 4, 'skéro', 2, 'nom_sg'],
  ['skéra', 'noun', 4, 'skéro', 2, 'gen_sg'],
  ['skérem', 'noun', 4, 'skéro', 2, 'ins_sg'],

  ['matro', 'noun', 4, 'matro', 2, 'nom_sg'],
  ['matra', 'noun', 4, 'matro', 2, 'gen_sg'],
  ['matrem', 'noun', 4, 'matro', 2, 'ins_sg'],

  ['piko', 'noun', 4, 'piko', 2, 'nom_sg'],
  ['pika', 'noun', 4, 'piko', 2, 'gen_sg'],
  ['pikem', 'noun', 4, 'piko', 2, 'ins_sg'],

  ['čára', 'noun', 4, 'čára', 2, 'nom_sg'],
  ['čáru', 'noun', 4, 'čára', 2, 'acc_sg'],
  ['čáry', 'noun', 4, 'čára', 2, 'nom_pl'],
  ['čárou', 'noun', 4, 'čára', 2, 'ins_sg'],
  ['čárama', 'noun', 4, 'čára', 3, 'ins_pl'],

  ['šluk', 'noun', 4, 'šluk', 1, 'nom_sg'],
  ['šluka', 'noun', 4, 'šluk', 2, 'acc_sg'],
  ['šlukem', 'noun', 4, 'šluk', 2, 'ins_sg'],
  ['šluky', 'noun', 4, 'šluk', 2, 'nom_pl'],
  ['šlukama', 'noun', 4, 'šluk', 3, 'ins_pl'],

  ['bongo', 'noun', 4, 'bongo', 2, 'nom_sg'],
  ['bonga', 'noun', 4, 'bongo', 2, 'gen_sg'],
  ['bongem', 'noun', 4, 'bongo', 2, 'ins_sg'],
  ['bongama', 'noun', 4, 'bongo', 3, 'ins_pl'],

  ['kýbl', 'noun', 3, 'kýbl', 2, 'nom_sg'],
  ['kýblu', 'noun', 3, 'kýbl', 2, 'gen_sg'],
  ['kýblem', 'noun', 3, 'kýbl', 2, 'ins_sg'],

  ['trip', 'noun', 4, 'trip', 1, 'nom_sg'],
  ['tripu', 'noun', 4, 'trip', 2, 'gen_sg'],
  ['tripem', 'noun', 4, 'trip', 2, 'ins_sg'],
  ['tripy', 'noun', 4, 'trip', 2, 'nom_pl'],
  ['tripama', 'noun', 4, 'trip', 3, 'ins_pl'],

  ['hulení', 'noun', 5, 'hulení', 3, 'nom_sg'],
  ['huleníčko', 'noun', 4, 'huleníčko', 4, 'nom_sg'],

  // === Rap slovesa (ubalit, hulit, pálit, motat, flexit...) ===
  ['ubalit', 'verb', 5, 'ubalit', 3],
  ['ubalím', 'verb', 5, 'ubalit', 3],
  ['ubalíš', 'verb', 4, 'ubalit', 3],
  ['ubalí', 'verb', 5, 'ubalit', 3],
  ['ubalíme', 'verb', 4, 'ubalit', 4],
  ['ubalíte', 'verb', 3, 'ubalit', 4],
  ['ubal', 'verb', 4, 'ubalit', 2],
  ['ubalil', 'verb', 4, 'ubalit', 3],
  ['ubalila', 'verb', 3, 'ubalit', 4],
  ['ubalili', 'verb', 3, 'ubalit', 4],

  ['sbalit', 'verb', 4, 'sbalit', 2],
  ['sbalím', 'verb', 4, 'sbalit', 2],
  ['sbalíš', 'verb', 3, 'sbalit', 2],
  ['sbalí', 'verb', 4, 'sbalit', 2],
  ['sbalil', 'verb', 3, 'sbalit', 2],

  ['vybalit', 'verb', 4, 'vybalit', 3],
  ['vybalím', 'verb', 4, 'vybalit', 3],
  ['vybalí', 'verb', 4, 'vybalit', 3],

  ['motat', 'verb', 4, 'motat', 2],
  ['motám', 'verb', 5, 'motat', 2],
  ['motáš', 'verb', 4, 'motat', 2],
  ['motá', 'verb', 4, 'motat', 2],
  ['motáme', 'verb', 3, 'motat', 3],
  ['motal', 'verb', 3, 'motat', 2],
  ['namotat', 'verb', 4, 'namotat', 3],
  ['namotaný', 'adj', 4, 'namotaný', 4],
  ['zamotat', 'verb', 4, 'zamotat', 3],

  ['hulit', 'verb', 5, 'hulit', 2],
  ['hulím', 'verb', 5, 'hulit', 2],
  ['hulíš', 'verb', 4, 'hulit', 2],
  ['hulí', 'verb', 5, 'hulit', 2],
  ['hulíme', 'verb', 4, 'hulit', 3],
  ['hulil', 'verb', 4, 'hulit', 2],
  ['zhulit', 'verb', 4, 'zhulit', 2],
  ['zhulil', 'verb', 4, 'zhulit', 2],
  ['zhulenej', 'adj', 5, 'zhulený', 3],
  ['zhulená', 'adj', 4, 'zhulený', 3],
  ['zhulený', 'adj', 4, 'zhulený', 3],
  ['zhulení', 'adj', 4, 'zhulený', 3],

  ['pálit', 'verb', 5, 'pálit', 2],
  ['pálím', 'verb', 5, 'pálit', 2],
  ['pálíš', 'verb', 4, 'pálit', 2],
  ['pálí', 'verb', 5, 'pálit', 2],
  ['pálíme', 'verb', 4, 'pálit', 3],
  ['pálil', 'verb', 4, 'pálit', 2],
  ['zapálit', 'verb', 5, 'zapálit', 3],
  ['zapálím', 'verb', 5, 'zapálit', 3],
  ['zapálí', 'verb', 4, 'zapálit', 3],
  ['odpálit', 'verb', 4, 'odpálit', 3],
  ['odpálím', 'verb', 4, 'odpálit', 3],
  ['odpálil', 'verb', 4, 'odpálit', 3],

  ['zandat', 'verb', 5, 'zandat', 2],
  ['zandám', 'verb', 5, 'zandat', 2],
  ['zandáš', 'verb', 4, 'zandat', 2],
  ['zandá', 'verb', 5, 'zandat', 2],
  ['zandáme', 'verb', 4, 'zandat', 3],
  ['zandal', 'verb', 5, 'zandat', 2],
  ['zandej', 'verb', 4, 'zandat', 2],

  ['naložit', 'verb', 5, 'naložit', 3],
  ['naložím', 'verb', 5, 'naložit', 3],
  ['naložíš', 'verb', 4, 'naložit', 3],
  ['naloží', 'verb', 5, 'naložit', 3],
  ['naložil', 'verb', 5, 'naložit', 3],
  ['nalož', 'verb', 4, 'naložit', 2],

  ['dropnout', 'verb', 5, 'dropnout', 2],
  ['dropnu', 'verb', 5, 'dropnout', 2],
  ['dropneš', 'verb', 4, 'dropnout', 2],
  ['dropne', 'verb', 5, 'dropnout', 2],
  ['dropneme', 'verb', 4, 'dropnout', 3],
  ['dropnul', 'verb', 5, 'dropnout', 2],

  ['stopnout', 'verb', 4, 'stopnout', 2],
  ['stopnu', 'verb', 4, 'stopnout', 2],
  ['stopne', 'verb', 4, 'stopnout', 2],
  ['stopnul', 'verb', 4, 'stopnout', 2],

  ['flexit', 'verb', 5, 'flexit', 2],
  ['flexuju', 'verb', 5, 'flexit', 3],
  ['flexuješ', 'verb', 4, 'flexit', 3],
  ['flexuje', 'verb', 5, 'flexit', 3],
  ['flexujou', 'verb', 4, 'flexit', 3],
  ['flexoval', 'verb', 4, 'flexit', 3],

  ['dissnout', 'verb', 5, 'dissnout', 2],
  ['dissnu', 'verb', 5, 'dissnout', 2],
  ['dissneš', 'verb', 4, 'dissnout', 2],
  ['dissne', 'verb', 5, 'dissnout', 2],
  ['dissnul', 'verb', 5, 'dissnout', 2],

  ['snitchovat', 'verb', 4, 'snitchovat', 3],
  ['snitchuje', 'verb', 4, 'snitchovat', 3],
  ['snitchoval', 'verb', 4, 'snitchovat', 3],

  ['hustlit', 'verb', 4, 'hustlit', 2],
  ['hustluju', 'verb', 4, 'hustlit', 3],
  ['hustluje', 'verb', 4, 'hustlit', 3],
  ['hustlil', 'verb', 4, 'hustlit', 2],

  ['chillovat', 'verb', 4, 'chillovat', 3],
  ['chilluju', 'verb', 5, 'chillovat', 3],
  ['chilluje', 'verb', 4, 'chillovat', 3],
  ['chilloval', 'verb', 4, 'chillovat', 3],

  ['chcípnout', 'verb', 4, 'chcípnout', 2],
  ['chcípnu', 'verb', 4, 'chcípnout', 2],
  ['chcípne', 'verb', 4, 'chcípnout', 2],
  ['chcípnul', 'verb', 4, 'chcípnout', 2],

  ['zabít', 'verb', 5, 'zabít', 2],
  ['zabiju', 'verb', 5, 'zabít', 3],
  ['zabiješ', 'verb', 4, 'zabít', 3],
  ['zabije', 'verb', 5, 'zabít', 3],
  ['zabil', 'verb', 5, 'zabít', 2],

  ['sypat', 'verb', 4, 'sypat', 2],
  ['sypu', 'verb', 5, 'sypat', 2],
  ['sypeš', 'verb', 4, 'sypat', 2],
  ['sype', 'verb', 5, 'sypat', 2],
  ['sypal', 'verb', 4, 'sypat', 2],
  ['nasypat', 'verb', 4, 'nasypat', 3],
  ['nasypal', 'verb', 4, 'nasypat', 3],

  ['valit', 'verb', 4, 'valit', 2],
  ['valím', 'verb', 5, 'valit', 2],
  ['valíš', 'verb', 4, 'valit', 2],
  ['valí', 'verb', 4, 'valit', 2],
  ['valil', 'verb', 4, 'valit', 2],

  ['sekat', 'verb', 4, 'sekat', 2],
  ['sekám', 'verb', 4, 'sekat', 2],
  ['seká', 'verb', 4, 'sekat', 2],

  ['střílet', 'verb', 5, 'střílet', 2],
  ['střílím', 'verb', 5, 'střílet', 2],
  ['střílíš', 'verb', 4, 'střílet', 2],
  ['střílí', 'verb', 5, 'střílet', 2],
  ['střílel', 'verb', 4, 'střílet', 2],

  ['vytáhnout', 'verb', 4, 'vytáhnout', 3],
  ['vytáhnu', 'verb', 5, 'vytáhnout', 3],
  ['vytáhneš', 'verb', 4, 'vytáhnout', 3],
  ['vytáhne', 'verb', 5, 'vytáhnout', 3],
  ['vytáhnul', 'verb', 4, 'vytáhnout', 3],

  ['nakládat', 'verb', 4, 'nakládat', 3],
  ['nakládám', 'verb', 4, 'nakládat', 3],
  ['nakládá', 'verb', 4, 'nakládat', 3],

  // === Rap / Street / Underground pojmy ===
  ['bando', 'noun', 5, 'bando', 2, 'nom_sg'],
  ['banda', 'noun', 4, 'bando', 2, 'gen_sg'],
  ['bandem', 'noun', 4, 'bando', 2, 'ins_sg'],
  ['bandě', 'noun', 4, 'bando', 2, 'loc_sg'],

  ['banger', 'noun', 5, 'banger', 2, 'nom_sg'],
  ['bangeru', 'noun', 4, 'banger', 3, 'gen_sg'],
  ['bangerem', 'noun', 4, 'banger', 3, 'ins_sg'],
  ['bangery', 'noun', 4, 'banger', 3, 'nom_pl'],
  ['bangerů', 'noun', 4, 'banger', 3, 'gen_pl'],
  ['bangerama', 'noun', 4, 'banger', 4, 'ins_pl'],

  ['stoka', 'noun', 5, 'stoka', 2, 'nom_sg'],
  ['stoky', 'noun', 4, 'stoka', 2, 'gen_sg'],
  ['stoce', 'noun', 4, 'stoka', 2, 'dat_sg'],
  ['stoku', 'noun', 4, 'stoka', 2, 'acc_sg'],
  ['stokou', 'noun', 4, 'stoka', 2, 'ins_sg'],
  ['stokách', 'noun', 4, 'stoka', 2, 'loc_pl'],
  ['stokama', 'noun', 5, 'stoka', 3, 'ins_pl'],

  ['fízl', 'noun', 5, 'fízl', 2, 'nom_sg'],
  ['fízla', 'noun', 5, 'fízl', 2, 'acc_sg'],
  ['fízlovi', 'noun', 4, 'fízl', 3, 'dat_sg'],
  ['fízlem', 'noun', 4, 'fízl', 2, 'ins_sg'],
  ['fízlové', 'noun', 5, 'fízl', 3, 'nom_pl'],
  ['fízly', 'noun', 4, 'fízl', 2, 'acc_pl'],
  ['fízlů', 'noun', 4, 'fízl', 2, 'gen_pl'],
  ['fízlama', 'noun', 5, 'fízl', 3, 'ins_pl'],

  ['benga', 'noun', 5, 'benga', 2, 'nom_pl'],
  ['bengách', 'noun', 4, 'benga', 2, 'loc_pl'],
  ['bengama', 'noun', 5, 'benga', 3, 'ins_pl'],

  ['polda', 'noun', 4, 'polda', 2, 'nom_sg'],
  ['poldy', 'noun', 4, 'polda', 2, 'gen_sg'],
  ['poldovi', 'noun', 4, 'polda', 3, 'dat_sg'],
  ['poldu', 'noun', 4, 'polda', 2, 'acc_sg'],
  ['poldou', 'noun', 4, 'polda', 2, 'ins_sg'],
  ['poldové', 'noun', 4, 'polda', 3, 'nom_pl'],
  ['poldama', 'noun', 4, 'polda', 3, 'ins_pl'],

  ['basa', 'noun', 5, 'basa', 2, 'nom_sg'],
  ['basy', 'noun', 4, 'basa', 2, 'gen_sg'],
  ['base', 'noun', 4, 'basa', 2, 'dat_sg'],
  ['basu', 'noun', 5, 'basa', 2, 'acc_sg'],
  ['basou', 'noun', 4, 'basa', 2, 'ins_sg'],
  ['basách', 'noun', 4, 'basa', 2, 'loc_pl'],
  ['basama', 'noun', 4, 'basa', 3, 'ins_pl'],

  ['cela', 'noun', 4, 'cela', 2, 'nom_sg'],
  ['cely', 'noun', 4, 'cela', 2, 'gen_sg'],
  ['cele', 'noun', 4, 'cela', 2, 'dat_sg'],
  ['celu', 'noun', 4, 'cela', 2, 'acc_sg'],
  ['celou', 'noun', 4, 'cela', 2, 'ins_sg'],
  ['celách', 'noun', 3, 'cela', 2, 'loc_pl'],
  ['celama', 'noun', 4, 'cela', 3, 'ins_pl'],

  ['čurák', 'noun', 5, 'čurák', 2, 'nom_sg'],
  ['čuráka', 'noun', 5, 'čurák', 3, 'acc_sg'],
  ['čurákovi', 'noun', 4, 'čurák', 4, 'dat_sg'],
  ['čurákem', 'noun', 4, 'čurák', 3, 'ins_sg'],
  ['čuráci', 'noun', 4, 'čurák', 3, 'nom_pl'],
  ['čuráků', 'noun', 4, 'čurák', 3, 'gen_pl'],
  ['čurákama', 'noun', 5, 'čurák', 4, 'ins_pl'],

  ['čůrák', 'noun', 5, 'čůrák', 2, 'nom_sg'],
  ['čůráka', 'noun', 5, 'čůrák', 3, 'acc_sg'],
  ['čůrákovi', 'noun', 4, 'čůrák', 4, 'dat_sg'],
  ['čůrákem', 'noun', 4, 'čůrák', 3, 'ins_sg'],
  ['čůráci', 'noun', 4, 'čůrák', 3, 'nom_pl'],
  ['čůráků', 'noun', 4, 'čůrák', 3, 'gen_pl'],
  ['čůrákama', 'noun', 5, 'čůrák', 4, 'ins_pl'],

  ['kokot', 'noun', 5, 'kokot', 2, 'nom_sg'],
  ['kokota', 'noun', 5, 'kokot', 3, 'acc_sg'],
  ['kokotovi', 'noun', 4, 'kokot', 4, 'dat_sg'],
  ['kokotem', 'noun', 4, 'kokot', 3, 'ins_sg'],
  ['kokoti', 'noun', 4, 'kokot', 3, 'nom_pl'],
  ['kokotů', 'noun', 4, 'kokot', 3, 'gen_pl'],
  ['kokotama', 'noun', 5, 'kokot', 4, 'ins_pl'],

  ['mrdka', 'noun', 5, 'mrdka', 2, 'nom_sg'],
  ['mrdky', 'noun', 5, 'mrdka', 2, 'gen_sg'],
  ['mrdce', 'noun', 4, 'mrdka', 2, 'dat_sg'],
  ['mrdku', 'noun', 5, 'mrdka', 2, 'acc_sg'],
  ['mrdkou', 'noun', 4, 'mrdka', 2, 'ins_sg'],
  ['mrdkama', 'noun', 5, 'mrdka', 3, 'ins_pl'],

  ['hovno', 'noun', 5, 'hovno', 2, 'nom_sg'],
  ['hovna', 'noun', 5, 'hovno', 2, 'gen_sg'],
  ['hovnu', 'noun', 4, 'hovno', 2, 'dat_sg'],
  ['hovnem', 'noun', 4, 'hovno', 2, 'ins_sg'],
  ['hovnama', 'noun', 4, 'hovno', 3, 'ins_pl'],

  ['hajzl', 'noun', 4, 'hajzl', 2, 'nom_sg'],
  ['hajzla', 'noun', 4, 'hajzl', 2, 'acc_sg'],
  ['hajzlem', 'noun', 4, 'hajzl', 2, 'ins_sg'],
  ['hajzlové', 'noun', 4, 'hajzl', 3, 'nom_pl'],
  ['hajzly', 'noun', 4, 'hajzl', 2, 'acc_pl'],
  ['hajzlama', 'noun', 4, 'hajzl', 3, 'ins_pl'],

  ['sráč', 'noun', 4, 'sráč', 1, 'nom_sg'],
  ['sráče', 'noun', 4, 'sráč', 2, 'acc_sg'],
  ['sráči', 'noun', 4, 'sráč', 2, 'dat_sg'],
  ['sráčem', 'noun', 4, 'sráč', 2, 'ins_sg'],
  ['sráčů', 'noun', 4, 'sráč', 2, 'gen_pl'],
  ['sráčema', 'noun', 4, 'sráč', 3, 'ins_pl'],

  ['fejk', 'noun', 4, 'fejk', 1, 'nom_sg'],
  ['fejku', 'noun', 4, 'fejk', 2, 'gen_sg'],
  ['fejkem', 'noun', 4, 'fejk', 2, 'ins_sg'],
  ['fejky', 'noun', 4, 'fejk', 2, 'nom_pl'],
  ['fejků', 'noun', 4, 'fejk', 2, 'gen_pl'],
  ['fejkama', 'noun', 4, 'fejk', 3, 'ins_pl'],

  ['kápo', 'noun', 4, 'kápo', 2, 'nom_sg'],
  ['kápa', 'noun', 4, 'kápo', 2, 'acc_sg'],
  ['kápem', 'noun', 4, 'kápo', 2, 'ins_sg'],

  ['parťák', 'noun', 4, 'parťák', 2, 'nom_sg'],
  ['parťáka', 'noun', 4, 'parťák', 3, 'acc_sg'],
  ['parťákovi', 'noun', 4, 'parťák', 4, 'dat_sg'],
  ['parťákem', 'noun', 4, 'parťák', 3, 'ins_sg'],
  ['parťáci', 'noun', 4, 'parťák', 3, 'nom_pl'],
  ['parťákama', 'noun', 4, 'parťák', 4, 'ins_pl'],

  ['pecka', 'noun', 5, 'pecka', 2, 'nom_sg'],
  ['pecky', 'noun', 4, 'pecka', 2, 'gen_sg'],
  ['pecce', 'noun', 4, 'pecka', 2, 'dat_sg'],
  ['pecku', 'noun', 5, 'pecka', 2, 'acc_sg'],
  ['peckou', 'noun', 4, 'pecka', 2, 'ins_sg'],
  ['peckama', 'noun', 4, 'pecka', 3, 'ins_pl'],

  ['bomba', 'noun', 5, 'bomba', 2, 'nom_sg'],
  ['bomby', 'noun', 4, 'bomba', 2, 'gen_sg'],
  ['bombě', 'noun', 4, 'bomba', 2, 'dat_sg'],
  ['bombu', 'noun', 5, 'bomba', 2, 'acc_sg'],
  ['bombou', 'noun', 4, 'bomba', 2, 'ins_sg'],
  ['bombama', 'noun', 4, 'bomba', 3, 'ins_pl'],

  ['střela', 'noun', 5, 'střela', 2, 'nom_sg'],
  ['střely', 'noun', 4, 'střela', 2, 'gen_sg'],
  ['střele', 'noun', 4, 'střela', 2, 'dat_sg'],
  ['střelu', 'noun', 5, 'střela', 2, 'acc_sg'],
  ['střelou', 'noun', 4, 'střela', 2, 'ins_sg'],
  ['střelama', 'noun', 5, 'střela', 3, 'ins_pl'],

  ['raketa', 'noun', 4, 'raketa', 3, 'nom_sg'],
  ['rakety', 'noun', 4, 'raketa', 3, 'gen_sg'],
  ['raketě', 'noun', 3, 'raketa', 3, 'dat_sg'],
  ['raketu', 'noun', 4, 'raketa', 3, 'acc_sg'],
  ['raketou', 'noun', 4, 'raketa', 3, 'ins_sg'],
  ['raketama', 'noun', 4, 'raketa', 4, 'ins_pl'],

  ['kšeft', 'noun', 4, 'kšeft', 1, 'nom_sg'],
  ['kšeftu', 'noun', 4, 'kšeft', 2, 'gen_sg'],
  ['kšeftem', 'noun', 4, 'kšeft', 2, 'ins_sg'],
  ['kšefty', 'noun', 4, 'kšeft', 2, 'nom_pl'],
  ['kšeftů', 'noun', 4, 'kšeft', 2, 'gen_pl'],
  ['kšeftama', 'noun', 4, 'kšeft', 3, 'ins_pl'],

  ['dýler', 'noun', 4, 'dýler', 2, 'nom_sg'],
  ['dýlera', 'noun', 4, 'dýler', 3, 'acc_sg'],
  ['dýlerem', 'noun', 4, 'dýler', 3, 'ins_sg'],
  ['dýleři', 'noun', 4, 'dýler', 3, 'nom_pl'],
  ['dýlerama', 'noun', 4, 'dýler', 4, 'ins_pl'],

  ['flek', 'noun', 4, 'flek', 1, 'nom_sg'],
  ['fleku', 'noun', 4, 'flek', 2, 'gen_sg'],
  ['flekem', 'noun', 4, 'flek', 2, 'ins_sg'],
  ['fleky', 'noun', 4, 'flek', 2, 'nom_pl'],
  ['flekama', 'noun', 4, 'flek', 3, 'ins_pl'],

  ['strop', 'noun', 4, 'strop', 1, 'nom_sg'],
  ['stropu', 'noun', 4, 'strop', 2, 'gen_sg'],
  ['stropem', 'noun', 4, 'strop', 2, 'ins_sg'],

  ['dělo', 'noun', 4, 'dělo', 2, 'nom_sg'],
  ['děla', 'noun', 4, 'dělo', 2, 'gen_sg'],
  ['dělem', 'noun', 4, 'dělo', 2, 'ins_sg'],

  ['strachy', 'noun', 5, 'strach', 2, 'nom_pl'],
  ['strachama', 'noun', 4, 'strach', 3, 'ins_pl'],

  // Slang rap phrases
  ['ubalit si špeka', 'phrase', 5, undefined, 6],
  ['dát si špeka', 'phrase', 5, undefined, 4],
  ['zapálit špek', 'phrase', 4, undefined, 4],
  ['dát si brko', 'phrase', 5, undefined, 4],
  ['ubalit to na backa', 'phrase', 5, undefined, 7],
  ['točit cash', 'phrase', 5, undefined, 3],
  ['jet bomby', 'phrase', 5, undefined, 3],
  ['sypat bars', 'phrase', 5, undefined, 3],
  ['dávat bars', 'phrase', 5, undefined, 3],
  ['zandat track', 'phrase', 5, undefined, 3],
  ['být v pasti', 'phrase', 4, undefined, 3],
  ['z nuly na vrchol', 'phrase', 5, undefined, 5],
];

let cachedSlangEntries: LexicalEntry[] | null = null;

export function getCzechSlangLexicon(): LexicalEntry[] {
  if (cachedSlangEntries) return cachedSlangEntries;
  const entries: LexicalEntry[] = [];
  for (const [word, pos, freq, lemma, syl, caseTag] of CZECH_SLANG_RAW) {
    const normalized = word.toLowerCase().trim();
    const ph = analyzePhonetics(normalized);
    entries.push({
      word,
      normalized,
      lemma: lemma ?? normalized,
      pos,
      phonetic: ph.phonetic,
      syllables: syl,
      vowelTail: ph.vowelTail,
      isPhrase: pos === 'phrase' || normalized.includes(' '),
      isSlang: true,
      isCustom: false,
      frequency: freq,
      hasCase: Boolean(caseTag),
      caseTag: caseTag as any,
      cases: caseTag ? [caseTag as any] : undefined,
      origin: 'slang',
    });
  }
  cachedSlangEntries = entries;
  return entries;
}
