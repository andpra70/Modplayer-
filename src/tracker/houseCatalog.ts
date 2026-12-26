import type { HouseSubgenre, TrackCatalogEntry } from './types';

interface RawTrackSpec {
  title: string;
  artist: string;
  year: number;
  city: string;
  subgenre: HouseSubgenre;
  bpm: number;
  keyRoot: number;
  scale: 'minor' | 'phrygian' | 'dorian' | 'major' | 'blues';
  description: string;
}

const RAW_TRACKS: RawTrackSpec[] = [
  // ACID HOUSE (18)
  { title: 'Voodoo Ray 88', artist: 'A Guy Called Gerald', year: 1988, city: 'Manchester', subgenre: 'Acid House', bpm: 124, keyRoot: 24, scale: 'minor', description: 'Ipnotico classico acid di Manchester con arpeggi TB-303 e groove morbido.' },
  { title: 'We Call It Acieeed', artist: 'D-Mob', year: 1988, city: 'London', subgenre: 'Acid House', bpm: 126, keyRoot: 26, scale: 'phrygian', description: 'Inno explosivo della Second Summer of Love con bassline acida tagliente.' },
  { title: 'Acid Thunder 88', artist: 'Fast Eddie', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 128, keyRoot: 21, scale: 'phrygian', description: 'Ritmica 909 serrata e squelch 303 distorsione stile warehouse.' },
  { title: 'Acid Tracks', artist: 'Phuture', year: 1987, city: 'Chicago', subgenre: 'Acid House', bpm: 122, keyRoot: 19, scale: 'phrygian', description: 'Il modulo che ha dato inizio all’intero movimento Acid House.' },
  { title: 'Acid Man 88', artist: 'Jolly Roger', year: 1988, city: 'London', subgenre: 'Acid House', bpm: 125, keyRoot: 23, scale: 'minor', description: 'Psichedelia UK club con accenti acidi e break ritmici ipnotici.' },
  { title: 'Box Energy', artist: 'DJ Pierre', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 123, keyRoot: 20, scale: 'phrygian', description: 'Sequenze acide ipnotiche e cassa 808 profonda dal West Side.' },
  { title: 'We Are Phuture', artist: 'Phuture', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 124, keyRoot: 22, scale: 'minor', description: 'Seconda ondata di acid futuristico con slide portamento 3xx.' },
  { title: 'Stakker Humanoid', artist: 'Humanoid', year: 1988, city: 'London', subgenre: 'Acid House', bpm: 126, keyRoot: 25, scale: 'minor', description: 'Electro-acid britannico con stab vocali e groove incalzante.' },
  { title: 'Acid Crash', artist: 'Tyree Cooper', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 127, keyRoot: 18, scale: 'phrygian', description: 'Basso TB-303 graffiante su battito 909 senza compromessi.' },
  { title: 'Slam The Acid', artist: 'Bam Bam', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 126, keyRoot: 24, scale: 'blues', description: 'Onde quadre acide e clapping riverberato da club underground.' },
  { title: 'Where Is Your Child', artist: 'Bam Bam', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 123, keyRoot: 21, scale: 'minor', description: 'Atmosfera oscura late-night con basso sinuoso e cassa secca.' },
  { title: 'Your Only Friend', artist: 'Phuture', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 121, keyRoot: 19, scale: 'minor', description: 'Minimalismo acido profondo nato nei sotterranei di Chicago.' },
  { title: 'In The Beginning', artist: 'Rhythm Is Rhythm', year: 1988, city: 'Detroit', subgenre: 'Acid House', bpm: 125, keyRoot: 22, scale: 'dorian', description: 'Fusione tra acid house grezzo e tensione meccanica di Detroit.' },
  { title: 'No Way Back 88', artist: 'Adonis', year: 1988, city: 'Chicago', subgenre: 'Acid House', bpm: 120, keyRoot: 23, scale: 'minor', description: 'Linea di basso ossessiva stile jacking tra le più campionate.' },
  { title: 'Acid Rain Dance', artist: '808 State', year: 1988, city: 'Manchester', subgenre: 'Acid House', bpm: 127, keyRoot: 26, scale: 'dorian', description: 'Bassi 303 brillanti ed energia rave da Haçienda.' },
  { title: 'Pacific Acid 88', artist: '808 State', year: 1988, city: 'Manchester', subgenre: 'Acid House', bpm: 122, keyRoot: 24, scale: 'major', description: 'Accordi sognanti mescolati a pulse acidi dal nord Inghilterra.' },
  { title: 'Hacienda Squelch', artist: 'Mike Pickering', year: 1988, city: 'Manchester', subgenre: 'Acid House', bpm: 124, keyRoot: 20, scale: 'minor', description: 'Il sound della pista principale di Manchester nel 1988.' },
  { title: 'French Acid Dub', artist: 'Laurent Mix', year: 1988, city: 'Paris', subgenre: 'Acid House', bpm: 125, keyRoot: 25, scale: 'phrygian', description: 'Variante europea con arpeggi veloci e hi-hat metallici.' },

  // CHICAGO HOUSE (18)
  { title: 'Move Your Body 88', artist: 'Marshall Jefferson', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 122, keyRoot: 24, scale: 'minor', description: 'Accordi di piano house leggendari e basso caldo su 909.' },
  { title: 'Big Fun', artist: 'Inner City', year: 1988, city: 'Detroit', subgenre: 'Chicago House', bpm: 124, keyRoot: 26, scale: 'major', description: 'Un classico intramontabile con bassline elastica e stab luminosi.' },
  { title: 'Good Life', artist: 'Inner City', year: 1988, city: 'Detroit', subgenre: 'Chicago House', bpm: 125, keyRoot: 21, scale: 'major', description: 'Energia solare e riff di organo che hanno conquistato il mondo.' },
  { title: 'Jack Your Body', artist: 'Steve Silk Hurley', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 120, keyRoot: 22, scale: 'minor', description: 'Groove jacking puro con percussioni secche e basso rimbalzante.' },
  { title: 'Can You Feel It', artist: 'Mr. Fingers', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 121, keyRoot: 24, scale: 'dorian', description: 'Linea di basso SH-101 eterna avvolta da accordi caldi.' },
  { title: 'Your Love 88', artist: 'Frankie Knuckles', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 118, keyRoot: 26, scale: 'minor', description: 'Atmosfera da Warehouse con arpeggi soffusi e basso pulsante.' },
  { title: 'House Nation', artist: 'House Master Boyz', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 125, keyRoot: 23, scale: 'minor', description: 'Inno da club anni 88 con stab potenti e ritmica in levare.' },
  { title: 'Love Cant Turn', artist: 'Farley Jackmaster', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 122, keyRoot: 25, scale: 'minor', description: 'Classico soul-house trascinante con accordi di piano e organo.' },
  { title: 'Ride The Rhythm', artist: 'On The House', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 123, keyRoot: 20, scale: 'dorian', description: 'Groove ipnotico di Marshall Jefferson pensato per il dancefloor.' },
  { title: 'Baby Wants To Ride', artist: 'Frankie Knuckles', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 124, keyRoot: 19, scale: 'minor', description: 'Energia sensuale notturna con basso FM e hi-hat aperti.' },
  { title: 'Someday 88', artist: 'CeCe Rogers', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 121, keyRoot: 24, scale: 'major', description: 'Atmosfere gospel house luminose con accordi M1 aperti.' },
  { title: 'Mystery Of Love', artist: 'Mr. Fingers', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 119, keyRoot: 22, scale: 'minor', description: 'Struttura delicata e profonda firmata Larry Heard.' },
  { title: 'Promised Land 88', artist: 'Joe Smooth', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 123, keyRoot: 27, scale: 'major', description: 'Un inno house positivo dal suono caldo ed elegante.' },
  { title: 'Jack To The Sound', artist: 'Fast Eddie', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 126, keyRoot: 21, scale: 'blues', description: 'Ritmica diretta e tagliente con break di clap e basso bouncy.' },
  { title: 'Bring Down The Wall', artist: 'Larry Heard', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 120, keyRoot: 25, scale: 'dorian', description: 'Sinuosa armonia analogica e beat minimale ipnotico.' },
  { title: 'Warehouse 88', artist: 'Ron Hardy', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 125, keyRoot: 23, scale: 'minor', description: 'Tributo alle sessioni leggendarie di Ron Hardy a Chicago.' },
  { title: 'I Beg Your Pardon', artist: 'Kon Kan Mix', year: 1988, city: 'Toronto', subgenre: 'Chicago House', bpm: 124, keyRoot: 24, scale: 'minor', description: 'Crossover synth-house dal tiro irresistibile e riff brillante.' },
  { title: 'Music Is The Key', artist: 'JM Silk', year: 1988, city: 'Chicago', subgenre: 'Chicago House', bpm: 121, keyRoot: 26, scale: 'major', description: 'Stab vocali e piano classico per il sabato notte anni 88.' },

  // ITALO HOUSE (14)
  { title: 'Rimini Summer 88', artist: 'Daniele Davoli', year: 1988, city: 'Rimini', subgenre: 'Italo House', bpm: 124, keyRoot: 26, scale: 'major', description: 'Piano M1 luminoso della riviera romagnola pronto per i club.' },
  { title: 'Ride On Time 88', artist: 'Black Box Roots', year: 1988, city: 'Reggio Emilia', subgenre: 'Italo House', bpm: 125, keyRoot: 24, scale: 'minor', description: 'Stab di piano house inconfondibili e tiro Italo esplosivo.' },
  { title: 'Rich In Paradise', artist: 'FPI Project', year: 1988, city: 'Brescia', subgenre: 'Italo House', bpm: 123, keyRoot: 21, scale: 'major', description: 'Melodia solare e ritmica ariosa nata nelle discoteche italiane.' },
  { title: 'Sueno Latino 88', artist: 'Andrea Gemolotto', year: 1988, city: 'Milano', subgenre: 'Italo House', bpm: 120, keyRoot: 24, scale: 'dorian', description: 'Atmosfera balearica mediterranea con pad caldi e percussioni.' },
  { title: 'Grand Piano 88', artist: 'Mixmaster', year: 1988, city: 'Bologna', subgenre: 'Italo House', bpm: 124, keyRoot: 23, scale: 'minor', description: 'Cavalcata di pianoforte acustico campionata su 4 canali Amiga.' },
  { title: 'Numero Uno 88', artist: 'Starlight', year: 1988, city: 'Milano', subgenre: 'Italo House', bpm: 125, keyRoot: 25, scale: 'major', description: 'Riff di piano contagioso e basso FM dall’energia estiva.' },
  { title: 'Touch Me Italo', artist: '49ers Roots', year: 1988, city: 'Pisa', subgenre: 'Italo House', bpm: 123, keyRoot: 22, scale: 'minor', description: 'Beat travolgente ed energia euro-house tipica fine anni 80.' },
  { title: 'Baia Degli Angeli', artist: 'Gabicce Sound', year: 1988, city: 'Gabicce', subgenre: 'Italo House', bpm: 118, keyRoot: 24, scale: 'dorian', description: 'Funk cosmico e house italiana sul lungomare adriatico.' },
  { title: 'Let It Roll Italo', artist: 'Kaos Project', year: 1988, city: 'Verona', subgenre: 'Italo House', bpm: 122, keyRoot: 26, scale: 'major', description: 'Stab di synth luminosi con arpeggio tipico da club veneto.' },
  { title: 'Bologna Piano Cut', artist: 'DJ Lele', year: 1988, city: 'Bologna', subgenre: 'Italo House', bpm: 124, keyRoot: 20, scale: 'minor', description: 'Classica progressione Italo House con break di clap e organo.' },
  { title: 'Milano Midnight', artist: 'Plastic 88', year: 1988, city: 'Milano', subgenre: 'Italo House', bpm: 121, keyRoot: 23, scale: 'dorian', description: 'Suono elegante dei club milanesi tra house e synth wave.' },
  { title: 'Ibiza Express 88', artist: 'Alfredo Tribute', year: 1988, city: 'Ibiza', subgenre: 'Italo House', bpm: 119, keyRoot: 24, scale: 'major', description: 'Ponte sonoro tra Italia e Baleari al sorgere del sole.' },
  { title: 'Riccione Groove', artist: 'Pascià 88', year: 1988, city: 'Riccione', subgenre: 'Italo House', bpm: 123, keyRoot: 25, scale: 'minor', description: 'Basso organo Korg M1 e riff veloce da pista affollata.' },
  { title: 'Amore House 88', artist: 'Italo Boys', year: 1988, city: 'Napoli', subgenre: 'Italo House', bpm: 122, keyRoot: 22, scale: 'major', description: 'Calore melodico italiano e ritmica house essenziale a 4 canali.' },

  // DEEP HOUSE (14)
  { title: 'Distant Planet', artist: 'Fingers Inc', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 118, keyRoot: 24, scale: 'dorian', description: 'Tappeti celestiali e basso profondo per ascolti notturni.' },
  { title: 'Warm Analog 88', artist: 'Larry Heard', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 116, keyRoot: 21, scale: 'minor', description: 'Atmosfera calda da synth analogico con cassa ovattata.' },
  { title: 'Tears Deep Mix', artist: 'Frankie Knuckles', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 119, keyRoot: 23, scale: 'minor', description: 'Malinconia sofisticata e accordi estesi di tastiera.' },
  { title: 'Night Moves 88', artist: 'K-Alexi', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 117, keyRoot: 20, scale: 'dorian', description: 'Battito notturno ipnotico con accordi minori sospesi.' },
  { title: 'After Hours 88', artist: 'Ron Trent', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 118, keyRoot: 22, scale: 'minor', description: 'Groove dilatato delle quattro del mattino.' },
  { title: 'Subway Pulse', artist: 'NYC Underground', year: 1988, city: 'New York', subgenre: 'Deep House', bpm: 120, keyRoot: 25, scale: 'dorian', description: 'Bassi corposi e hi-hat swingati stile metropolitana.' },
  { title: 'Velvet Groove 88', artist: 'Kerri Style', year: 1988, city: 'New Jersey', subgenre: 'Deep House', bpm: 119, keyRoot: 24, scale: 'minor', description: 'Accordi organo caldi ed eleganza soulful anni 88.' },
  { title: 'Midnight Club', artist: 'Deep State', year: 1988, city: 'London', subgenre: 'Deep House', bpm: 117, keyRoot: 19, scale: 'dorian', description: 'Suono profondo londinese con basso rotolante.' },
  { title: 'Oceanic Chord', artist: 'Pal Joey Style', year: 1988, city: 'New York', subgenre: 'Deep House', bpm: 116, keyRoot: 26, scale: 'major', description: 'Loop soffuso di accordi campionati dal sapore caldo.' },
  { title: 'Deepest Desire', artist: 'Blaze 88', year: 1988, city: 'New Jersey', subgenre: 'Deep House', bpm: 118, keyRoot: 21, scale: 'dorian', description: 'Tocco gospel delicato con pad profondi e rimshot.' },
  { title: 'Rainy Chicago', artist: 'Glenn Underground', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 117, keyRoot: 23, scale: 'minor', description: 'Armonie jazz-house su cassa morbida e bassline elastica.' },
  { title: 'Clouds Over Lake', artist: 'Chez Style', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 115, keyRoot: 24, scale: 'minor', description: 'Slow deep house sognante con pad filtrati.' },
  { title: 'Whistle Dub 88', artist: 'Frankie Mix', year: 1988, city: 'Chicago', subgenre: 'Deep House', bpm: 118, keyRoot: 22, scale: 'major', description: 'Melodia leggera fischiettata su groove vellutato.' },
  { title: 'Blue Light Room', artist: 'Soul Static', year: 1988, city: 'Manchester', subgenre: 'Deep House', bpm: 119, keyRoot: 25, scale: 'minor', description: 'Intimità chillout dal sapore UK late-80s.' },

  // HIP HOUSE (12)
  { title: 'Can You Party 88', artist: 'Royal House', year: 1988, city: 'New York', subgenre: 'Hip House', bpm: 122, keyRoot: 24, scale: 'blues', description: 'Prodotta da Todd Terry: fusione di break hip-hop e house.' },
  { title: 'Weekend 88', artist: 'Todd Terry Project', year: 1988, city: 'New York', subgenre: 'Hip House', bpm: 123, keyRoot: 26, scale: 'minor', description: 'Stab di piano e batterie taglienti da festa a Brooklyn.' },
  { title: 'Beat Dis', artist: 'Bomb The Bass', year: 1988, city: 'London', subgenre: 'Hip House', bpm: 116, keyRoot: 21, scale: 'blues', description: 'Collage di scratch, hit orchestrali e basso funky.' },
  { title: 'S-Express Theme', artist: 'S-Express', year: 1988, city: 'London', subgenre: 'Hip House', bpm: 118, keyRoot: 23, scale: 'major', description: 'Campioni disco-glam e ritmica trascinante numero 1 in UK.' },
  { title: 'Pump Up Volume', artist: 'MARRS', year: 1988, city: 'London', subgenre: 'Hip House', bpm: 115, keyRoot: 24, scale: 'minor', description: 'Pioniere del cut-up britannico tra funk, dub e house.' },
  { title: 'Hip House 88', artist: 'Fast Eddie', year: 1988, city: 'Chicago', subgenre: 'Hip House', bpm: 125, keyRoot: 20, scale: 'minor', description: 'Rime da club su cassa dritta e orchestrazioni veloci.' },
  { title: 'Turn Up The Bass', artist: 'Tyree Cooper', year: 1988, city: 'Chicago', subgenre: 'Hip House', bpm: 124, keyRoot: 22, scale: 'blues', description: 'Basso 808 gigante e stab secchi stile South Side.' },
  { title: 'Doctorin House', artist: 'Coldcut', year: 1988, city: 'London', subgenre: 'Hip House', bpm: 119, keyRoot: 25, scale: 'minor', description: 'Puro sampledelic UK beat con orchestrali tagliati a tempo.' },
  { title: 'Ill House You 88', artist: 'Jungle Brothers', year: 1988, city: 'New York', subgenre: 'Hip House', bpm: 121, keyRoot: 19, scale: 'blues', description: 'Incontro storico tra rap newyorkese e cassa house.' },
  { title: 'Check This Out', artist: 'LA Mix', year: 1988, city: 'London', subgenre: 'Hip House', bpm: 120, keyRoot: 24, scale: 'minor', description: 'Hit orchestrali e riff sintetico tipico delle radio pirata.' },
  { title: 'Fast Lane Break', artist: 'Tony Humphries', year: 1988, city: 'New York', subgenre: 'Hip House', bpm: 123, keyRoot: 23, scale: 'dorian', description: 'Stab nervosi ed energia da club di Manhattan.' },
  { title: 'Jack The Groove', artist: 'Raze 88', year: 1988, city: 'Baltimore', subgenre: 'Hip House', bpm: 122, keyRoot: 21, scale: 'minor', description: 'Classico funky house pieno di sincopi e cowbell.' },

  // DETROIT TECHNO (10)
  { title: 'Strings Of Life 88', artist: 'Rhythim Is Rhythim', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 124, keyRoot: 24, scale: 'minor', description: 'Archi epici di Derrick May su cassa pulsante futuristica.' },
  { title: 'No UFOs 88', artist: 'Model 500', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 126, keyRoot: 21, scale: 'minor', description: 'Electro-techno di Juan Atkins nato nella Motor City.' },
  { title: 'Nude Photo 88', artist: 'Rhythim Is Rhythim', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 125, keyRoot: 22, scale: 'phrygian', description: 'Sequenza ipnotica con percussioni metalliche industriali.' },
  { title: 'Alleys Of Mind', artist: 'Cybotron Tribute', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 120, keyRoot: 23, scale: 'minor', description: 'Atmosfera sci-fi malinconica e basso analogico robotico.' },
  { title: 'Techno Music 88', artist: 'Juan Atkins', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 127, keyRoot: 25, scale: 'phrygian', description: 'Il manifesto sonoro della compilation Techno! di Detroit.' },
  { title: 'Sharevari 88', artist: 'A Number Of Names', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 123, keyRoot: 20, scale: 'dorian', description: 'Radici electro-funk chic tipiche della scena Detroit.' },
  { title: 'Metroplex Pulse', artist: 'Eddie Fowlkes', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 124, keyRoot: 24, scale: 'minor', description: 'Groove minimal-funk pulito e preciso.' },
  { title: 'Transmat Signal', artist: 'Kevin Saunderson', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 126, keyRoot: 19, scale: 'minor', description: 'Stab potenti e bassa frequenza in stile Belleville Three.' },
  { title: 'Motor City Drive', artist: 'Blake Baxter', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 125, keyRoot: 26, scale: 'dorian', description: 'Viaggio notturno sulle autostrade industriali del Michigan.' },
  { title: 'Night Drive Thru', artist: 'Model 500', year: 1988, city: 'Detroit', subgenre: 'Detroit Techno', bpm: 122, keyRoot: 21, scale: 'minor', description: 'Synth argentati e basso analogico dall’anima futurista.' },

  // GARAGE HOUSE (8)
  { title: 'Devotion 88', artist: 'Ten City', year: 1988, city: 'Chicago', subgenre: 'Garage House', bpm: 120, keyRoot: 24, scale: 'major', description: 'Calore vocal-style ed eleganza soulful per il Paradise Garage.' },
  { title: 'Paradise 88', artist: 'Larry Levan', year: 1988, city: 'New York', subgenre: 'Garage House', bpm: 118, keyRoot: 26, scale: 'dorian', description: 'Omaggio allo spirito libero e spirituale di King Street.' },
  { title: 'Right Back To You', artist: 'Ten City', year: 1988, city: 'Chicago', subgenre: 'Garage House', bpm: 121, keyRoot: 22, scale: 'major', description: 'Stab d’organo soffusi con cassa morbida e clap leggero.' },
  { title: 'Follow Me Garage', artist: 'Aly-Us Tribute', year: 1988, city: 'New Jersey', subgenre: 'Garage House', bpm: 119, keyRoot: 23, scale: 'dorian', description: 'Accordi ipnotici ed energia positiva da pista calda.' },
  { title: 'Sanctuary Club', artist: 'Zanzibar 88', year: 1988, city: 'Newark', subgenre: 'Garage House', bpm: 120, keyRoot: 25, scale: 'minor', description: 'Ritmica sincopata del New Jersey con tastiere gospel.' },
  { title: 'Set Me Free 88', artist: 'Jomanda Roots', year: 1988, city: 'New Jersey', subgenre: 'Garage House', bpm: 122, keyRoot: 21, scale: 'major', description: 'Piano house e organo luminoso per la chiusura della serata.' },
  { title: 'Shelter Groove', artist: 'Timmy Regisford', year: 1988, city: 'New York', subgenre: 'Garage House', bpm: 118, keyRoot: 24, scale: 'minor', description: 'Basso caldo e percussioni morbide dal cuore di NYC.' },
  { title: 'Alright Tonight', artist: 'Sterling Void', year: 1988, city: 'Chicago', subgenre: 'Garage House', bpm: 121, keyRoot: 26, scale: 'major', description: 'Ottimismo disco-house e arpeggi luminosi anni 88.' },

  // NEW BEAT (6)
  { title: 'The Sound Of C', artist: 'Confettis', year: 1988, city: 'Antwerp', subgenre: 'New Beat', bpm: 112, keyRoot: 19, scale: 'phrygian', description: 'Rallentamento ipnotico belga con cassa monumentale.' },
  { title: 'Anvers Acid 88', artist: 'Boccaccio Club', year: 1988, city: 'Ghent', subgenre: 'New Beat', bpm: 110, keyRoot: 18, scale: 'phrygian', description: 'Atmosfera industriale scura e ritmo pesante da Belgio 88.' },
  { title: 'Jack That Beat', artist: 'Hithouse 88', year: 1988, city: 'Rotterdam', subgenre: 'New Beat', bpm: 116, keyRoot: 20, scale: 'minor', description: 'Incrocio olandese tra new beat, acid e club energy.' },
  { title: 'Belgian Stomp', artist: 'Public Relation', year: 1988, city: 'Brussels', subgenre: 'New Beat', bpm: 114, keyRoot: 21, scale: 'phrygian', description: 'Hit orchestrale martellante e basso cavernoso.' },
  { title: 'Concrete Floor', artist: 'Lords Of Acid 88', year: 1988, city: 'Antwerp', subgenre: 'New Beat', bpm: 115, keyRoot: 19, scale: 'minor', description: 'Riff tagliente e batteria pesante ispirata al movimento belga.' },
  { title: 'Neon Boccaccio', artist: 'Morton Sherman', year: 1988, city: 'Ghent', subgenre: 'New Beat', bpm: 111, keyRoot: 22, scale: 'phrygian', description: 'Basso monolitico e accenti acidi a velocità ipnotica.' },
];

export const HOUSE_SUBGENRES: Array<HouseSubgenre | 'Tutti'> = [
  'Tutti',
  'Acid House',
  'Chicago House',
  'Italo House',
  'Deep House',
  'Hip House',
  'Detroit Techno',
  'Garage House',
  'New Beat',
];

export const HOUSE_CATALOG: TrackCatalogEntry[] = RAW_TRACKS.map((spec, idx) => {
  const id = idx + 1;
  const seed = (id * 2654435761) >>> 0;
  const isAcid = spec.subgenre === 'Acid House';
  const isNewBeat = spec.subgenre === 'New Beat';
  const isItalo = spec.subgenre === 'Italo House';
  const isDetroit = spec.subgenre === 'Detroit Techno';

  return {
    id,
    code: `MOD-${String(id).padStart(3, '0')}`,
    title: spec.title.slice(0, 20).toUpperCase(),
    displayTitle: spec.title,
    artist: spec.artist,
    year: spec.year,
    city: spec.city,
    subgenre: spec.subgenre,
    bpm: spec.bpm,
    keyRoot: spec.keyRoot,
    scale: spec.scale,
    drumStyle: (seed >>> 2) % 6,
    bassStyle: (seed >>> 5) % 6,
    chordStyle: (seed >>> 8) % 5,
    leadStyle: (seed >>> 11) % 5,
    acidResonance: isAcid ? 0.85 : isNewBeat ? 0.68 : isDetroit ? 0.55 : isItalo ? 0.25 : 0.4,
    swing: spec.subgenre === 'Deep House' || spec.subgenre === 'Garage House' ? 0.35 : 0.08,
    lengthBars: 10 + (id % 3),
    seed,
    description: spec.description,
    format: 'MOD',
    fileName: `${spec.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.mod`,
  };
});
