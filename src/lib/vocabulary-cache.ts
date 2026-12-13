import type { SupabaseClient } from '@supabase/supabase-js'
import { normalizeWordEntry, type WordEntry } from './word-data'

const translationStorageKey = 'deutsch-studio-translations-v1'
const translations = new Map<string, string>()

const translationPairs: Array<[string, string]> = [
  ['aber', 'but'], ['abend', 'evening'], ['abends', 'in the evening'], ['alle', 'all'],
  ['als', 'when / as'], ['also', 'so'], ['am', 'at the'], ['an', 'at / on'], ['andere', 'other'],
  ['anderen', 'others'], ['anfang', 'beginning'], ['angemeldet', 'registered'], ['anmelden', 'to register'],
  ['anmeldung', 'registration'], ['anschließend', 'afterwards'], ['antwort', 'answer'], ['antworten', 'to answer'],
  ['arbeit', 'work'], ['arbeiten', 'to work'], ['architekturbüro', 'architecture firm'], ['auch', 'also'],
  ['auf', 'on / to'], ['aufgabe', 'task'], ['aufgaben', 'tasks'], ['aus', 'from / out of'],
  ['ausflug', 'trip'], ['auswirkungen', 'effects'], ['auto', 'car'], ['bahn', 'train'],
  ['bahnhof', 'train station'], ['bald', 'soon'], ['bäckerei', 'bakery'], ['bäume', 'trees'],
  ['beantragen', 'to apply for'], ['besonders', 'especially'], ['besorgen', 'to get'], ['besuchen', 'to visit'],
  ['beschlossen', 'decided'], ['besser', 'better'], ['bewegen', 'to move'], ['befürchteten', 'feared'],
  ['beiden', 'both'], ['bei', 'at / with'], ['bleiben', 'to stay'], ['blieb', 'stayed'],
  ['bequem', 'convenient'], ['bevor', 'before'], ['berücksichtigen', 'to take into account'],
  ['berücksichtigt', 'takes into account'], ['bericht', 'report'], ['beruf', 'profession'],
  ['beruflich', 'professional'], ['café', 'café'], ['cafés', 'cafés'], ['dabei', 'while doing so'],
  ['danach', 'after that'], ['dafür', 'for that'], ['dagegen', 'against it'], ['dann', 'then'],
  ['dass', 'that'], ['darum', 'therefore'], ['das', 'the / that'], ['daten', 'data'], ['dem', 'the'],
  ['den', 'the'], ['denn', 'because'], ['der', 'the'], ['des', 'of the'], ['deutsch', 'German'],
  ['deutsche', 'German'], ['deutschen', 'German'], ['deutschkurs', 'German course'], ['dich', 'you'],
  ['die', 'the'], ['dienstag', 'Tuesday'], ['dort', 'there'], ['draußen', 'outside'], ['durch', 'through'],
  ['eigene', 'own'], ['ein', 'a / one'], ['eine', 'a / one'], ['einen', 'a / one'], ['einem', 'a / one'],
  ['einer', 'a / one'], ['einladung', 'invitation'], ['einwohner', 'residents'], ['ende', 'end'],
  ['energie', 'energy'], ['entscheiden', 'to decide'], ['entscheidet', 'decides'], ['entschieden', 'decided'],
  ['entdecken', 'to discover'], ['entdeckte', 'discovered'], ['entsteht', 'arises'], ['entstanden', 'arose'],
  ['er', 'he'], ['erfahrung', 'experience'], ['erfahrungen', 'experiences'], ['ergebnisse', 'results'],
  ['ergebnis', 'result'], ['erklären', 'to explain'], ['erklärt', 'explains'], ['erleichtern', 'to make easier'],
  ['erhalten', 'to receive / keep'], ['erreichen', 'to reach'], ['essen', 'food / to eat'], ['es', 'it'],
  ['erst', 'only / first'], ['erste', 'first'], ['erstens', 'firstly'], ['etwas', 'something'],
  ['euch', 'you'], ['familie', 'family'], ['familien', 'families'], ['fahre', 'travel / drive'],
  ['fahren', 'to travel / drive'], ['fahrrad', 'bicycle'], ['fahrräder', 'bicycles'],
  ['fahrkarte', 'ticket'], ['fahrkarten', 'tickets'], ['fährt', 'travels'], ['fand', 'found'],
  ['finden', 'to find'], ['findet', 'finds'], ['fertig', 'finished'], ['fest', 'permanent / firmly'],
  ['feiern', 'to celebrate'], ['freitag', 'Friday'], ['freund', 'friend'], ['freundin', 'female friend'],
  ['freunde', 'friends'], ['freundlich', 'friendly'], ['früh', 'early'], ['frühstück', 'breakfast'],
  ['frühstücken', 'to have breakfast'], ['frühstückte', 'had breakfast'], ['für', 'for'],
  ['fußgänger', 'pedestrians'], ['fußwege', 'sidewalks'], ['fußweg', 'sidewalk'], ['gefahren', 'gone / driven'],
  ['gefällt', 'likes'], ['gemeinsam', 'together'], ['gemeinsame', 'shared'], ['gemeinsamen', 'shared'],
  ['gelernt', 'learned'], ['genug', 'enough'], ['gerade', 'currently'], ['gern', 'gladly'], ['gerne', 'gladly'],
  ['geschäfte', 'shops'], ['geschäft', 'shop'], ['geschäftsleute', 'business owners'],
  ['geschichte', 'story / history'], ['geschickt', 'sent'], ['geschlafen', 'slept'], ['gespräch', 'conversation'],
  ['gespräche', 'discussions'], ['gesprächsrunden', 'discussion rounds'], ['gestern', 'yesterday'],
  ['gibt', 'there is'], ['gleich', 'soon'], ['groß', 'big'], ['große', 'large'], ['großen', 'large'],
  ['grüße', 'regards'], ['gruppe', 'group'], ['gruppen', 'groups'], ['gut', 'good'], ['gute', 'good'],
  ['guten', 'good'], ['garten', 'garden'], ['gärten', 'gardens'], ['gemacht', 'done / made'],
  ['hatte', 'had'], ['hatten', 'had'], ['hat', 'has'], ['haben', 'to have'], ['habe', 'have'], ['hast', 'have'],
  ['heiße', 'called'], ['heißen', 'to be called'], ['heute', 'today'], ['hier', 'here'], ['hilfe', 'help'],
  ['hoffe', 'hope'], ['ich', 'I'], ['ihr', 'you / her'], ['ihre', 'her / their'], ['ihren', 'her / their'],
  ['im', 'in the'], ['immer', 'always'], ['in', 'in'], ['ins', 'into the'], ['informationen', 'information'],
  ['internet', 'internet'], ['ist', 'is'], ['ja', 'yes'], ['jahr', 'year'], ['jahre', 'years'],
  ['jeden', 'every'], ['jeder', 'everyone / each'], ['jedes', 'every'], ['jedoch', 'however'], ['jetzt', 'now'],
  ['kann', 'can'], ['kannst', 'can'], ['kennen', 'to know'], ['kennengelernt', 'met'], ['kinder', 'children'],
  ['kleine', 'small'], ['kleinen', 'small'], ['kollegin', 'colleague'], ['kompromiss', 'compromise'],
  ['kosten', 'costs'], ['kurs', 'course'], ['kurse', 'courses'], ['kümmerte', 'took care'],
  ['kümmert', 'takes care'], ['kümmern', 'to take care'], ['lösung', 'solution'], ['lösungen', 'solutions'],
  ['lernen', 'to learn'], ['lernende', 'learners'], ['lernt', 'learns'], ['lehrerin', 'teacher'],
  ['leute', 'people'], ['liebe', 'dear / love'], ['lieber', 'preferably'], ['lesen', 'to read'], ['liest', 'reads'],
  ['leben', 'life / to live'], ['machen', 'to do / make'], ['macht', 'does / makes'], ['machte', 'did / made'],
  ['man', 'one / people'], ['manchmal', 'sometimes'], ['mit', 'with'], ['mitteilen', 'to let know'],
  ['mitglieder', 'members'], ['monat', 'month'], ['monate', 'months'], ['monatlich', 'monthly'],
  ['morgen', 'tomorrow / morning'], ['morgens', 'in the morning'], ['museum', 'museum'], ['muss', 'must'],
  ['müssen', 'must'], ['mutter', 'mother'], ['nach', 'after / to'], ['nachbarn', 'neighbors'],
  ['nachbarschaft', 'neighborhood'], ['nachbarschaftsgruppe', 'neighborhood group'], ['nicht', 'not'],
  ['noch', 'still / yet'], ['neue', 'new'], ['neuen', 'new'], ['nebenstraßen', 'side streets'],
  ['oder', 'or'], ['oft', 'often'], ['ohne', 'without'], ['online', 'online'], ['ort', 'place'],
  ['personen', 'people'], ['praktisch', 'practical'], ['plan', 'plan'], ['planen', 'to plan'], ['plant', 'plans'],
  ['platz', 'space / seat'], ['plätze', 'seats'], ['projekt', 'project'], ['projekte', 'projects'],
  ['prüfen', 'to check'], ['preis', 'price'], ['preise', 'prices'], ['problem', 'problem'], ['probleme', 'problems'],
  ['pause', 'break'], ['park', 'park'], ['radwege', 'bike paths'], ['radweg', 'bike path'],
  ['regelmäßig', 'regularly'], ['regnen', 'to rain'], ['regnet', 'rains'], ['regnete', 'rained'],
  ['reisen', 'to travel'], ['reise', 'trip'], ['reist', 'travels'], ['richtige', 'correct'], ['ruhig', 'quiet'],
  ['rathaus', 'town hall'], ['sagt', 'says'], ['samstag', 'Saturday'], ['samstags', 'on Saturdays'],
  ['sammeln', 'to collect'], ['sammelt', 'collects'], ['sahen', 'saw'], ['sicher', 'safe'],
  ['sichere', 'safe'], ['sicherer', 'safer'], ['seit', 'for / since'], ['sein', 'to be'], ['seine', 'his'],
  ['seiner', 'his'], ['sind', 'are'], ['sitzen', 'to sit'], ['sitzbereiche', 'seating areas'],
  ['sprach', 'spoke'], ['sprechen', 'to speak'], ['spricht', 'speaks'], ['sprachen', 'spoke'],
  ['spät', 'late'], ['später', 'later'], ['statt', 'instead of'], ['stattfinden', 'to take place'],
  ['stattgefunden', 'taken place'], ['straße', 'street'], ['straßen', 'streets'], ['straßenfest', 'street festival'],
  ['stadt', 'city'], ['städte', 'cities'], ['stadtverwaltung', 'city administration'], ['stark', 'strong'],
  ['suche', 'looking for'], ['sucht', 'is looking for'], ['sicherheit', 'safety'], ['sie', 'she / they / you'],
  ['sieben', 'seven'], ['selbst', 'self'], ['sehr', 'very'], ['schnell', 'fast'], ['schneller', 'faster'],
  ['schwierig', 'difficult'], ['schwierigkeiten', 'difficulties'], ['schwester', 'sister'], ['schön', 'beautiful'],
  ['schöne', 'beautiful'], ['schönen', 'beautiful'], ['schon', 'already'], ['schritt', 'step'], ['schritte', 'steps'],
  ['schule', 'school'], ['schüler', 'students'], ['schläft', 'sleeps'], ['schließlich', 'finally'],
  ['schrieb', 'wrote'], ['schreiben', 'to write'], ['schreibt', 'writes'], ['sehen', 'to see'],
  ['sondern', 'but rather'], ['sonntag', 'Sunday'], ['so', 'so'], ['sollte', 'should'], ['sollten', 'should'],
  ['soll', 'should'], ['tage', 'days'], ['tag', 'day'], ['täglich', 'daily'], ['teil', 'part'],
  ['teilnehmen', 'to take part'], ['teilte', 'shared'], ['teilen', 'to share'], ['teilt', 'shares'],
  ['termin', 'appointment'], ['termine', 'appointments'], ['trotzdem', 'nevertheless'], ['treffen', 'to meet'],
  ['trifft', 'meets'], ['traf', 'met'], ['tut', 'does'], ['über', 'about / over'], ['übernahm', 'took over'],
  ['überprüfen', 'to check'], ['überprüft', 'checks'], ['um', 'at / around'], ['umbauen', 'to rebuild'],
  ['umgebaut', 'rebuilt'], ['umgezogen', 'moved'], ['und', 'and'], ['unnötigen', 'unnecessary'], ['unter', 'under'],
  ['unterstützen', 'to support'], ['unterstützung', 'support'], ['verändern', 'to change'],
  ['veränderung', 'change'], ['veränderungen', 'changes'], ['vergleicht', 'compares'], ['vergleichen', 'to compare'],
  ['verlassen', 'to leave'], ['vermeiden', 'to avoid'], ['vermisst', 'misses'], ['veröffentlicht', 'published'],
  ['vielleicht', 'perhaps'], ['viel', 'much'], ['viele', 'many'], ['vielen', 'many'], ['vier', 'four'],
  ['vor', 'before'], ['vorbereiten', 'to prepare'], ['vorbereitet', 'prepared'], ['vorschläge', 'suggestions'],
  ['vorschlag', 'suggestion'], ['vorschlagen', 'to suggest'], ['wasser', 'water'], ['während', 'while'],
  ['wann', 'when'], ['warum', 'why'], ['war', 'was'], ['waren', 'were'], ['was', 'what'], ['weil', 'because'],
  ['weiter', 'further / continue'], ['weiterarbeiten', 'to continue working'], ['weitergelacht', 'kept laughing'],
  ['welche', 'which'], ['wenn', 'if / when'], ['werden', 'to become / will'], ['wurde', 'became / was'],
  ['wurden', 'became / were'], ['wieder', 'again'], ['wichtig', 'important'], ['wichtige', 'important'],
  ['wichtigsten', 'most important'], ['wie', 'how / like'], ['wir', 'we'], ['wird', 'becomes / will'],
  ['wo', 'where'], ['wohnung', 'apartment'], ['wohnt', 'lives'], ['wohnen', 'to live'], ['wohnte', 'lived'],
  ['woche', 'week'], ['wochenende', 'weekend'], ['wochenenden', 'weekends'], ['wohl', 'probably'],
  ['wollte', 'wanted'], ['wollen', 'to want'], ['wort', 'word'], ['wörter', 'words'], ['zeit', 'time'],
  ['zeitpunkt', 'point in time'], ['zeitraum', 'period'], ['zieht', 'moves'], ['zog', 'moved'], ['zu', 'to / too'],
  ['zusätzlich', 'additionally'], ['zwischen', 'between'], ['zwei', 'two'], ['zweites', 'second'],
  ['ziel', 'goal'], ['zufällig', 'by chance'], ['zufrieden', 'satisfied'], ['zurück', 'back'],
  ['zunächst', 'at first'], ['geehrte', 'dear'], ['herren', 'gentlemen'], ['herr', 'Mr.'],
  ['frau', 'Ms. / Mrs.'], ['freundliche', 'kind'], ['freundlichen', 'kind'], ['grüßen', 'regards'],
  ['hallo', 'hello'], ['könnten', 'could'], ['könntest', 'could'], ['wäre', 'would be'], ['wären', 'would be'],
  ['möchte', 'would like'], ['möchten', 'would like'], ['bitte', 'please'], ['danke', 'thank you'],
  ['lena', 'Lena'], ['mila', 'Mila'], ['karim', 'Karim'], ['omar', 'Omar'], ['anna', 'Anna'],
]

const additionalTranslationPairs: Array<[string, string]> = [
  ['abendessen', 'dinner'], ['abendkurs', 'evening course'], ['ablauf', 'process'], ['absagen', 'to cancel'],
  ['absatz', 'paragraph'], ['abwechselnd', 'alternately'], ['aktivität', 'activity'], ['aktuelle', 'current'],
  ['alex', 'Alex'], ['allen', 'everyone'], ['alltag', 'everyday life'], ['alten', 'old'], ['anfangs', 'at first'],
  ['anfrage', 'inquiry'], ['angelegt', 'created'], ['angenehmer', 'more pleasant'], ['angeschlossen', 'joined'],
  ['angewiesen', 'dependent'], ['ankündigte', 'announced'], ['anpassungen', 'adjustments'], ['anwohner', 'residents'],
  ['anwohnerinnen', 'female residents'], ['arbeitet', 'works'], ['arbeitgeber', 'employer'],
  ['arbeitsgruppe', 'working group'], ['arzttermin', 'doctor appointment'], ['aufgenommen', 'recorded'],
  ['ausprobieren', 'to try out'], ['ausreichend', 'sufficient'], ['ausweis', 'ID card'], ['auswirkte', 'affected'],
  ['auswirkung', 'effect'], ['autofreie', 'car-free'], ['außerdem', 'besides'], ['b1', 'B1'],
  ['beantragt', 'applies for'], ['bedanke', 'thank'], ['bedürfnisse', 'needs'], ['beete', 'garden beds'],
  ['befahrene', 'busy'], ['beginn', 'beginning'], ['beginnt', 'begins'], ['begründe', 'justify'],
  ['begründen', 'to justify'], ['beide', 'both'], ['bequemer', 'more comfortable'], ['bereiten', 'to prepare'],
  ['berge', 'mountains'], ['bergen', 'mountains'], ['berger', 'Berger'], ['beschreibe', 'describe'],
  ['beschwerde', 'complaint'], ['besorgten', 'obtained'], ['besseren', 'better'], ['bestellen', 'to order'],
  ['besuche', 'visit'], ['besucht', 'visits'], ['beteiligte', 'participants'], ['betrieben', 'businesses'],
  ['bewege', 'move'], ['bewerteten', 'rated'], ['bis', 'until'], ['bitten', 'to ask'], ['bleibe', 'stay'],
  ['blieben', 'stayed'], ['breitere', 'wider'], ['bringe', 'bring'], ['brötchen', 'bread roll'],
  ['buch', 'book'], ['bus', 'bus'], ['busse', 'buses'], ['büro', 'office'], ['da', 'there'],
  ['dadurch', 'thereby'], ['daher', 'therefore'], ['damen', 'ladies'], ['damit', 'so that'],
  ['daniel', 'Daniel'], ['darf', 'may'], ['dauern', 'to last'], ['dazu', 'in addition'], ['deine', 'your'],
  ['deinem', 'your'], ['deinen', 'your'], ['deiner', 'your'], ['denkbar', 'conceivable'],
  ['dennoch', 'nevertheless'], ['deshalb', 'therefore'], ['deutlich', 'clearly'], ['deutlichere', 'clearer'],
  ['diese', 'these'], ['dir', 'you'], ['diskutieren', 'to discuss'], ['diskutierten', 'discussed'],
  ['donnerstag', 'Thursday'], ['doppelarbeit', 'duplicate work'], ['dorf', 'village'], ['drei', 'three'],
  ['einbringen', 'to contribute'], ['eindeutig', 'clear'], ['einfachen', 'simple'], ['einige', 'some'],
  ['einkaufen', 'to shop'], ['einkäufe', 'shopping'], ['einladen', 'to invite'], ['einwände', 'objections'],
  ['einzuführen', 'to introduce'], ['einzukaufen', 'to shop'], ['elena', 'Elena'], ['entfernt', 'distant'],
  ['entstehen', 'to arise'], ['entwickelte', 'developed'], ['entwürfe', 'drafts'], ['erfolgreiche', 'successful'],
  ['erhaltene', 'preserved'], ['erheblicher', 'considerable'], ['erkennen', 'to recognize'], ['erkläre', 'explain'],
  ['erledigen', 'to complete'], ['erläutere', 'explain'], ['ernst', 'seriously'], ['ernten', 'to harvest'],
  ['erreichbar', 'reachable'], ['erzählt', 'tells'], ['fachleute', 'experts'], ['fahrradspur', 'bike lane'],
  ['fanden', 'found'], ['fast', 'almost'], ['finde', 'find'], ['fit', 'fit'], ['formelle', 'formal'],
  ['fotos', 'photos'], ['frage', 'question'], ['fragt', 'asks'], ['freitagvormittag', 'Friday morning'],
  ['frisches', 'fresh'], ['früher', 'earlier'], ['frühling', 'spring'], ['frühstücke', 'have breakfast'],
  ['funktioniert', 'works'], ['fuß', 'foot'], ['geeignete', 'suitable'], ['gegossen', 'watered'],
  ['gehen', 'to go'], ['geht', 'goes'], ['gehwege', 'walkways'], ['gehwegen', 'walkways'], ['gekocht', 'cooked'],
  ['gemüse', 'vegetables'], ['genommen', 'taken'], ['geplanten', 'planned'], ['geregnet', 'rained'],
  ['gesammelt', 'collected'], ['geschäften', 'shops'], ['geschäftsreise', 'business trip'],
  ['gesprächen', 'discussions'], ['geteilt', 'shared'], ['getestet', 'tested'], ['getroffen', 'met'],
  ['gezogen', 'moved'], ['gleichzeitig', 'at the same time'], ['grund', 'reason'], ['gruppentreffen', 'group meeting'],
  ['gründe', 'reasons'], ['günstige', 'affordable'], ['hafen', 'harbor'], ['halte', 'think'],
  ['hamburg', 'Hamburg'], ['hassan', 'Hassan'], ['haus', 'house'], ['hausaufgaben', 'homework'],
  ['hause', 'home'], ['hausverwaltung', 'property management'], ['heft', 'notebook'], ['heizung', 'heating'],
  ['herbst', 'autumn'], ['hinter', 'behind'], ['hinweise', 'notices'], ['holten', 'fetched'],
  ['hätte', 'would like'], ['höchstens', 'at most'], ['ideen', 'ideas'], ['ignorieren', 'to ignore'],
  ['innenstadt', 'city center'], ['innenstädte', 'city centers'], ['interessiere', 'am interested'],
  ['inzwischen', 'meanwhile'], ['jahren', 'years'], ['jederzeit', 'at any time'], ['kaffee', 'coffee'],
  ['kalt', 'cold'], ['kannte', 'knew'], ['kaputt', 'broken'], ['kaufen', 'to buy'], ['kauft', 'buys'],
  ['kaufte', 'bought'], ['kaum', 'hardly'], ['keine', 'no'], ['kennt', 'knows'], ['kleines', 'small'],
  ['knüpfen', 'to make'], ['koch', 'cook'], ['koche', 'cook'], ['kommen', 'to come'], ['kommt', 'comes'],
  ['kompliziert', 'complicated'], ['konkrete', 'specific'], ['konnten', 'could'], ['kontakte', 'contacts'],
  ['kontrollen', 'inspections'], ['kritiker', 'critics'], ['kursfreund', 'course friend'], ['kurz', 'brief'],
  ['kurze', 'short'], ['kurzen', 'short'], ['kurzes', 'short'], ['kurzfristig', 'at short notice'],
  ['köln', 'Cologne'], ['könnte', 'could'], ['lade', 'invite'], ['lassen', 'to let'], ['lebensqualität', 'quality of life'],
  ['lediglich', 'only'], ['leichter', 'easier'], ['leider', 'unfortunately'], ['lerne', 'learn'],
  ['lernenden', 'learners'], ['lese', 'read'], ['letzten', 'last'], ['lieferungen', 'deliveries'],
  ['lieferzeiten', 'delivery times'], ['lokalen', 'local'], ['losgefahren', 'set off'], ['lud', 'invited'],
  ['lust', 'desire'], ['lärm', 'noise'], ['lärmbelästigung', 'noise disturbance'], ['machst', 'do'],
  ['mag', 'likes'], ['mail', 'email'], ['maßnahmen', 'measures'], ['mehr', 'more'], ['mehrere', 'several'],
  ['mehreren', 'several'], ['mein', 'my'], ['meine', 'my'], ['meiner', 'my'], ['meinung', 'opinion'],
  ['menschen', 'people'], ['merkt', 'notices'], ['mich', 'me'], ['minuten', 'minutes'], ['mir', 'me'],
  ['mischung', 'mixture'], ['mitzukommen', 'to come along'], ['monaten', 'months'], ['musik', 'music'],
  ['musste', 'had to'], ['möglich', 'possible'], ['möglichen', 'possible'], ['müller', 'Müller'],
  ['nachmittag', 'afternoon'], ['nacht', 'night'], ['nachteil', 'disadvantage'], ['nachteile', 'disadvantages'],
  ['nachtruhe', 'quiet hours'], ['nachts', 'at night'], ['nehmen', 'to take'], ['nenne', 'name'],
  ['neues', 'new'], ['neun', 'nine'], ['niemand', 'no one'], ['niemanden', 'no one'], ['noor', 'Noor'],
  ['nordsee', 'North Sea'], ['nur', 'only'], ['nutzen', 'to use'], ['nächste', 'next'], ['nächsten', 'next'],
  ['nächstes', 'next'], ['nähe', 'vicinity'], ['ob', 'whether'], ['onlinehandel', 'online retail'],
  ['organisieren', 'to organize'], ['orte', 'places'], ['parkplätze', 'parking spaces'], ['paul', 'Paul'],
  ['per', 'by / via'], ['pflanzen', 'plants'], ['picknick', 'picnic'], ['plante', 'planned'], ['planung', 'planning'],
  ['positiv', 'positive'], ['praktikum', 'internship'], ['praktischer', 'more practical'], ['produkte', 'products'],
  ['projektgruppen', 'project teams'], ['prüfung', 'exam'], ['punkten', 'points'], ['reagierten', 'reacted'],
  ['regelmäßige', 'regular'], ['reparatur', 'repair'], ['reserviert', 'reserved'], ['ruft', 'calls'],
  ['rückmeldung', 'response'], ['sah', 'saw'], ['samira', 'Samira'], ['sara', 'Sara'], ['schaffen', 'to create'],
  ['schildern', 'to describe'], ['schlafen', 'to sleep'], ['schlage', 'suggest'], ['schlechtem', 'bad'],
  ['schneider', 'Schneider'], ['schnelle', 'quick'], ['schreib', 'write'], ['schreibe', 'write'],
  ['schrittweisen', 'gradual'], ['schwerer', 'harder'], ['sechs', 'six'], ['see', 'lake'], ['seiten', 'sides'],
  ['sich', 'oneself'], ['sinnvoll', 'sensible'], ['sinnvollsten', 'most sensible'], ['situation', 'situation'],
  ['skeptisch', 'skeptical'], ['sonst', 'otherwise'], ['sowie', 'as well as'], ['spart', 'saves'],
  ['spazieren', 'to walk'], ['sprachkurs', 'language course'], ['sprachschule', 'language school'], ['spur', 'lane'],
  ['stattdessen', 'instead'], ['stattfindet', 'takes place'], ['stehe', 'get up'], ['studie', 'study'],
  ['stunden', 'hours'], ['tagen', 'days'], ['team', 'team'], ['teams', 'teams'], ['telefonisch', 'by phone'],
  ['testzeitraum', 'trial period'], ['thema', 'topic'], ['trat', 'joined'], ['treffpunkt', 'meeting point'],
  ['trinken', 'to drink'], ['trocken', 'dry'], ['trägt', 'carries'], ['uhr', 'hour'], ['uhrzeit', 'time'],
  ['umbau', 'reconstruction'], ['umsetzung', 'implementation'], ['umstritten', 'controversial'],
  ['umzubauen', 'to rebuild'], ['umzug', 'move'], ['umzuziehen', 'to move house'], ['unsere', 'our'],
  ['unserem', 'our'], ['unserer', 'our'], ['unterlagen', 'documents'], ['unterricht', 'class'],
  ['untersucht', 'examines'], ['unterwegs', 'on the way'], ['urlaub', 'holiday'], ['veranstalten', 'to organize'],
  ['verantwortung', 'responsibility'], ['verbessern', 'to improve'], ['verbessert', 'improves'],
  ['vereinbart', 'arranged'], ['verfahren', 'process'], ['verglich', 'compared'], ['verhindern', 'to prevent'],
  ['verkehr', 'traffic'], ['verkehrsplans', 'traffic plan'], ['verlagern', 'to shift'], ['vermieden', 'avoided'],
  ['verschieben', 'to postpone'], ['verschiedene', 'various'], ['verständnis', 'understanding'],
  ['verwaltung', 'administration'], ['verändert', 'changed'], ['vollständig', 'complete'], ['von', 'from'],
  ['voraus', 'in advance'], ['vorher', 'beforehand'], ['vornehmen', 'to make'], ['vorteile', 'advantages'],
  ['ware', 'goods'], ['weber', 'Weber'], ['weg', 'way'], ['wegfallen', 'to be removed'], ['weise', 'way'],
  ['weiterhin', 'still / continuing'], ['werkzeuge', 'tools'], ['wetter', 'weather'], ['wichtigen', 'important'],
  ['wiederholen', 'to repeat'], ['wissen', 'to know'], ['wohin', 'where to'], ['wohne', 'live'],
  ['wollten', 'wanted'], ['wöchentliches', 'weekly'], ['würde', 'would'], ['würden', 'would'],
  ['yilmaz', 'Yilmaz'], ['zahl', 'number'], ['zehn', 'ten'], ['ziele', 'goals'], ['zug', 'train'],
  ['zugreise', 'train journey'], ['zukunft', 'future'], ['zum', 'to the'], ['zur', 'to the'],
  ['zusätzliche', 'additional'], ['zweitens', 'secondly'], ['öfter', 'more often'], ['übernehmen', 'to take over'],
  ['überprüfte', 'checked'], ['übt', 'practices'], ['dank', 'thanks'], ['dreißig', 'thirty'], ['du', 'you'],
  ['e', 'email'], ['ihrem', 'her / their'], ['ihrer', 'her / their'], ['können', 'can'], ['leid', 'sorry'],
  ['obwohl', 'although'], ['pläne', 'plans'], ['position', 'position'], ['schicken', 'to send'],
  ['vereinbaren', 'to arrange'], ['veröffentlichte', 'published'], ['zusammen', 'together'],
  ['zusammenarbeit', 'collaboration'], ['zusammenfassen', 'to summarize'], ['zusammengefasst', 'summarized'],
  ['überzeugen', 'to convince'],
]

const builtinTranslations = Object.fromEntries([...translationPairs, ...additionalTranslationPairs])

function normalizeKey(word: string): string {
  return word.trim().toLocaleLowerCase('de-DE').replace(/^(der|die|das)\s+/u, '')
}

export function getBuiltinTranslation(word: string): string | undefined {
  return builtinTranslations[normalizeKey(word)]
}

export function getStoredTranslation(word: string): string | undefined {
  const key = normalizeKey(word)
  const inMemory = translations.get(key)
  if (inMemory) return inMemory
  try {
    const stored = localStorage.getItem(translationStorageKey)
    if (!stored) return undefined
    const parsed: unknown = JSON.parse(stored)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined
    const value = (parsed as Record<string, unknown>)[key]
    if (typeof value !== 'string' || !value.trim()) return undefined
    translations.set(key, value)
    return value
  } catch (reason) {
    console.warn('German translation cache could not be read.', reason)
    return undefined
  }
}

export function storeTranslation(word: string, translation: string): void {
  const key = normalizeKey(word)
  const value = translation.trim()
  if (!key || !value) return
  translations.set(key, value)
  try {
    const stored = localStorage.getItem(translationStorageKey)
    const parsed: unknown = stored ? JSON.parse(stored) : {}
    const existing = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {}
    const entries = Object.entries({ ...existing, [key]: value }).slice(-3000)
    localStorage.setItem(translationStorageKey, JSON.stringify(Object.fromEntries(entries)))
  } catch (reason) {
    console.warn('German translation cache could not be saved.', reason)
  }
}

export async function loadVocabCacheEntry(
  client: SupabaseClient,
  word: string,
  targetLevel: string,
): Promise<WordEntry | null> {
  const normalized = normalizeKey(word)
  const { data, error } = await client
    .from('vocab_cache')
    .select('word, target_level, translation, meaning, entry')
    .eq('word', normalized)
    .eq('target_level', targetLevel)
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  const rawEntry = data.entry && typeof data.entry === 'object' ? data.entry : data
  const entry = normalizeWordEntry(rawEntry, word)
  const meaning = entry.meaning ?? data.translation ?? data.meaning
  return { ...entry, meaning: typeof meaning === 'string' ? meaning : undefined }
}
