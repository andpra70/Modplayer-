import type { ModuleFormat } from './types';

export type ArchiveCategory = 'Depeche Mode' | 'Synthpop 80' | 'House & Dance';

export interface ModArchiveTrack {
  id: string; // Real ModArchive moduleid
  title: string;
  artist: string;
  fileName: string;
  format: ModuleFormat;
  category: ArchiveCategory;
  note?: string;
}

// Verified real module IDs from The Mod Archive (api.modarchive.org)
export const FEATURED_MODARCHIVE_TRACKS: ModArchiveTrack[] = [
  // DEPECHE MODE
  { id: '172195', title: 'Enjoy The Silence', artist: 'Depeche Mode', fileName: 'deelite_-_enjoy_the_silence.mod', format: 'MOD', category: 'Depeche Mode', note: 'Cover classica di Deelite' },
  { id: '41841', title: 'Enjoy The Silence (Emax)', artist: 'Depeche Mode', fileName: 'emax-enj.mod', format: 'MOD', category: 'Depeche Mode', note: 'Storico modulo Emax' },
  { id: '129185', title: 'Personal Jesus', artist: 'Depeche Mode', fileName: 'personal_jesus.mod', format: 'MOD', category: 'Depeche Mode', note: 'Versione ProTracker 4 CH' },
  { id: '46461', title: "Just Can't Get Enough", artist: 'Depeche Mode', fileName: 'jstgetnf.xm', format: 'XM', category: 'Depeche Mode', note: 'Modulo FastTracker II' },
  { id: '159566', title: 'Master and Servant', artist: 'Depeche Mode', fileName: 'lizardking_-_master_and_servant.mod', format: 'MOD', category: 'Depeche Mode', note: 'Celebre arrangement di Lizardking' },
  { id: '209972', title: 'Strangelove', artist: 'Depeche Mode', fileName: 'slumgud_-_strangelove.xm', format: 'XM', category: 'Depeche Mode', note: 'Arrangiamento XM' },
  { id: '82276', title: 'Everything Counts', artist: 'Depeche Mode', fileName: 'everything_counts.mod', format: 'MOD', category: 'Depeche Mode', note: 'Synthpop classico su Amiga' },
  { id: '116618', title: 'Policy of Truth', artist: 'Depeche Mode', fileName: 'policy_of_truth.mod', format: 'MOD', category: 'Depeche Mode', note: 'Da Violator (1990)' },
  { id: '50128', title: 'Never Let Me Down Again 92', artist: 'Depeche Mode', fileName: 'neverlet.mod', format: 'MOD', category: 'Depeche Mode', note: 'Remix anni 92' },
  { id: '122882', title: 'Depeche Maxi Mix (TSC)', artist: 'Depeche Mode', fileName: 'depeche_maxi_tsc.mod', format: 'MOD', category: 'Depeche Mode', note: 'Megamix storici brani DM' },
  { id: '37530', title: 'Depeche (Visions)', artist: 'Depeche Mode', fileName: 'depeche.mod', format: 'MOD', category: 'Depeche Mode', note: 'Tributo classico' },
  { id: '207485', title: 'Depeche XM', artist: 'Depeche Mode', fileName: 'depeche.xm', format: 'XM', category: 'Depeche Mode', note: 'Versione FastTracker II' },

  // SYNTHPOP 80
  { id: '189017', title: 'Blue Monday', artist: 'New Order', fileName: 'usual_-_blue_monday.mod', format: 'MOD', category: 'Synthpop 80', note: 'Inno elettropop anni 80' },
  { id: '37894', title: 'Blue Monday 1992', artist: 'New Order', fileName: 'bm1992.mod', format: 'MOD', category: 'Synthpop 80', note: 'Remix club 92' },
  { id: '36355', title: 'Das Modell', artist: 'Kraftwerk', fileName: 'dasmodell.mod', format: 'MOD', category: 'Synthpop 80', note: 'Classico pioniere synth' },
  { id: '77173', title: 'Kraftwerk Tribute', artist: 'Kraftwerk', fileName: 'kraftwerk.mod', format: 'MOD', category: 'Synthpop 80', note: 'Stile elettronico tedesco' },
  { id: '157830', title: 'Oxygene 2', artist: 'Jean-Michel Jarre', fileName: 'allister_brimble_-_oxygene2.mod', format: 'MOD', category: 'Synthpop 80', note: 'Di Allister Brimble (leggenda Amiga)' },
  { id: '34449', title: 'Oxygene 9 (AWS)', artist: 'Jean-Michel Jarre', fileName: 'aws_ox9f.xm', format: 'XM', category: 'Synthpop 80', note: 'Versione XM estesa' },
  { id: '196584', title: 'Popcorn', artist: 'Hot Butter / 4-Mat', fileName: '4-mat_-_popcorn.mod', format: 'MOD', category: 'Synthpop 80', note: 'Celebre versione di 4-Mat' },
  { id: '60755', title: 'PopCorn Remix', artist: 'Hot Butter', fileName: '2popp.xm', format: 'XM', category: 'Synthpop 80', note: 'Remix XM veloce' },
  { id: '177642', title: 'Axel F (DJ Metune)', artist: 'Harold Faltermeyer', fileName: 'axel_f_-_dj_metune.mod', format: 'MOD', category: 'Synthpop 80', note: 'Beverly Hills Cop' },
  { id: '152477', title: 'Axel F (TuNeR Mix)', artist: 'Harold Faltermeyer', fileName: 'axel_f_-_tuner_mix.xm', format: 'XM', category: 'Synthpop 80', note: 'Remix XM anni 90' },
  { id: '41145', title: 'Sweet Dreams', artist: 'Eurythmics', fileName: 'ds_sd.xm', format: 'XM', category: 'Synthpop 80', note: 'Classico synthpop 83' },
  { id: '66897', title: 'West End Girls', artist: 'Pet Shop Boys', fileName: 'wendgirl.mod', format: 'MOD', category: 'Synthpop 80', note: 'Storico modulo 4 canali' },

  // HOUSE & DANCE
  { id: '103886', title: 'Big Fun', artist: 'Inner City', fileName: 'big_fun.mod', format: 'MOD', category: 'House & Dance', note: 'Classico House 1988' },
  { id: '198245', title: 'Big Fun (Mulder Mix)', artist: 'Inner City', fileName: 'mulder_-_big_fun.mod', format: 'MOD', category: 'House & Dance', note: 'Versione Amiga di Mulder' },
  { id: '189530', title: 'Pump Up The Jam', artist: 'Technotronic', fileName: 'djstax0a.mod', format: 'MOD', category: 'House & Dance', note: 'Hit Euro-House 1989' },
  { id: '160210', title: 'Rhythm Is A Dancer', artist: 'Snap!', fileName: 'ginseng_-_rhythm_is_a_dancer.mod', format: 'MOD', category: 'House & Dance', note: 'Cover di Ginseng' },
  { id: '214600', title: 'No Good (Roughness)', artist: 'The Prodigy', fileName: 'cos-good.xm', format: 'XM', category: 'House & Dance', note: 'Rave / Breakbeat XM' },
  { id: '181803', title: 'Acidica', artist: '4D3 / Scene', fileName: '4d3_-_acidica.xm', format: 'XM', category: 'House & Dance', note: 'Acid House XM da ModArchive' },
];
