import type { StudyCard } from './study'

export type LearningLevel = 'A1' | 'A2' | 'B1' | 'B2'

export type BuiltInQuestion = {
  prompt: string
  options: string[]
  answer: string
  explanation?: string
}

export type BuiltInStory = {
  text: string
  questions: BuiltInQuestion[]
}

export type WritingPrompt = {
  title: string
  prompt: string
  modelAnswer: string
}

const storyA1: BuiltInStory = {
  text: 'Mila wohnt seit einem Jahr in Hamburg. Jeden Morgen fährt sie mit dem Bus zur Arbeit. In der Bäckerei kauft sie oft ein Brötchen und einen Kaffee. Ihre Kollegin Anna arbeitet auch dort. In der Pause sprechen die beiden über ihre Familien und ihre Pläne für das Wochenende. Am Samstag möchte Mila ihre Schwester besuchen. Sie fahren zusammen an den See und machen ein Picknick. Wenn es regnet, gehen sie ins Museum. Mila lernt seit sechs Monaten Deutsch. Am Abend liest sie ein kurzes Buch und schreibt neue Wörter in ein Heft. Manchmal ruft sie ihre Mutter an und erzählt von ihrem Tag. Sie findet Hamburg groß, aber sehr freundlich. Besonders gern mag sie den Hafen und die vielen kleinen Cafés in ihrer Nähe.',
  questions: [
    { prompt: 'Wie fährt Mila zur Arbeit?', options: ['Mit dem Bus', 'Mit dem Zug', 'Mit dem Fahrrad'], answer: 'Mit dem Bus' },
    { prompt: 'Was möchte Mila am Samstag machen?', options: ['Ihre Schwester besuchen', 'Im Büro arbeiten', 'Ein neues Buch kaufen'], answer: 'Ihre Schwester besuchen' },
    { prompt: 'Was macht Mila am Abend?', options: ['Sie liest und schreibt Wörter auf.', 'Sie fährt zum Hafen.', 'Sie besucht ein Museum.'], answer: 'Sie liest und schreibt Wörter auf.' },
  ],
}

const storyA2: BuiltInStory = {
  text: 'Seit einem Jahr wohnt Lena in einer neuen Stadt. Am Anfang kannte sie dort fast niemanden, und der Weg zur Arbeit war kompliziert. Deshalb hat sie sich für einen Sprachkurs angemeldet. Jeden Dienstag fährt sie nach der Arbeit mit dem Fahrrad zum Kurs. Dort übt sie mit anderen Lernenden, wie man nach dem Weg fragt, einen Termin vereinbart und über den Alltag spricht. Besonders gern arbeitet sie mit ihrem Kursfreund Omar zusammen. Am letzten Wochenende haben die beiden einen Ausflug zum See gemacht. Sie sind früh losgefahren, haben ein Picknick vorbereitet und viele Fotos aufgenommen. Unterwegs hat es kurz geregnet, aber sie haben trotzdem weitergelacht. Lena möchte in Zukunft öfter neue Orte entdecken. Ihr nächstes Ziel ist ein kleines Dorf in den Bergen. Dafür plant sie eine Zugreise und sucht gerade günstige Fahrkarten. Sie merkt, dass sie heute viel sicherer spricht als vor einem Jahr. Sie spricht jetzt gern Deutsch.',
  questions: [
    { prompt: 'Warum hat Lena sich für einen Sprachkurs angemeldet?', options: ['Sie wollte leichter mit Menschen sprechen.', 'Sie wollte eine neue Arbeit finden.', 'Sie musste eine Prüfung wiederholen.'], answer: 'Sie wollte leichter mit Menschen sprechen.' },
    { prompt: 'Was haben Lena und Omar am Wochenende gemacht?', options: ['Sie haben einen Ausflug zum See gemacht.', 'Sie haben zusammen gekocht.', 'Sie sind in die Berge gezogen.'], answer: 'Sie haben einen Ausflug zum See gemacht.' },
    { prompt: 'Wohin möchte Lena als Nächstes reisen?', options: ['In ein Dorf in den Bergen', 'An die Nordsee', 'In eine große Stadt'], answer: 'In ein Dorf in den Bergen' },
  ],
}

const storyB1: BuiltInStory = {
  text: 'Als Karim vor zwei Jahren nach Köln zog, wollte er zunächst nur für ein Praktikum bleiben. Inzwischen arbeitet er fest in einem kleinen Architekturbüro und kennt die Stadt besser. Trotzdem vermisst er seine Familie, die mehrere Stunden entfernt wohnt. Um neue Kontakte zu knüpfen, hat Karim sich einer Nachbarschaftsgruppe angeschlossen. Jeden Monat organisieren die Mitglieder eine Aktivität. Im Frühling haben sie einen Garten hinter dem Haus angelegt. Dabei musste jeder eine Aufgabe übernehmen: Karim kümmerte sich um die Beete, während andere Werkzeuge besorgten oder Wasser holten. Anfangs waren einige Pflanzen zu trocken, weil niemand an den heißen Tagen gegossen hatte. Die Gruppe entwickelte deshalb einen einfachen Plan. Heute teilen sich die Nachbarn die Arbeit und ernten regelmäßig Gemüse. Karim findet, dass das Projekt nicht nur praktisch ist. Er hat dadurch Menschen kennengelernt, die er sonst kaum getroffen hätte. Im Herbst möchten sie gemeinsam ein Straßenfest veranstalten und neue Ideen sammeln.',
  questions: [
    { prompt: 'Warum trat Karim der Nachbarschaftsgruppe bei?', options: ['Um neue Kontakte zu knüpfen', 'Um eine andere Wohnung zu finden', 'Um sein Büro umzuziehen'], answer: 'Um neue Kontakte zu knüpfen' },
    { prompt: 'Welche Aufgabe übernahm Karim im Garten?', options: ['Er kümmerte sich um die Beete.', 'Er kaufte alle Werkzeuge.', 'Er plante das Straßenfest.'], answer: 'Er kümmerte sich um die Beete.' },
    { prompt: 'Was plant die Gruppe für den Herbst?', options: ['Ein Straßenfest', 'Einen Umzug', 'Eine Geschäftsreise'], answer: 'Ein Straßenfest' },
  ],
}

const storyB2: BuiltInStory = {
  text: 'Als die Stadtverwaltung vor einem Jahr ankündigte, eine befahrene Straße umzubauen, reagierten die Anwohnerinnen und Anwohner skeptisch. Viele befürchteten, dass Geschäfte schwerer erreichbar sein würden und sich der Verkehr in die Nebenstraßen verlagern könnte. Die Verwaltung lud deshalb zu mehreren Gesprächsrunden ein. Dort konnten Geschäftsleute, Familien und Fachleute ihre Erfahrungen schildern und Vorschläge einbringen. Besonders umstritten war die Frage, ob Parkplätze wegfallen sollten, damit mehr Platz für sichere Radwege und Bäume entsteht. Eine Arbeitsgruppe verglich Entwürfe und veröffentlichte ihre Ergebnisse online. Schließlich wurde ein Kompromiss beschlossen: Ein Teil der Parkplätze blieb erhalten, während eine Spur für Busse und Fahrräder reserviert wurde. Zusätzlich entstanden breitere Gehwege und Sitzbereiche. Nach der Umsetzung überprüfte die Stadt regelmäßig, wie sich die Veränderung auf Lieferzeiten, Lärm und Sicherheit auswirkte. Die Ergebnisse waren nicht in allen Punkten eindeutig. Dennoch bewerteten viele Beteiligte das Verfahren positiv, weil ihre Einwände ernst genommen wurden und Anpassungen weiterhin möglich blieben.',
  questions: [
    { prompt: 'Warum waren viele Anwohner zunächst skeptisch?', options: ['Sie befürchteten Nachteile für Geschäfte und Nebenstraßen.', 'Sie wollten keine Bäume in der Stadt.', 'Sie sollten selbst die Straße umbauen.'], answer: 'Sie befürchteten Nachteile für Geschäfte und Nebenstraßen.' },
    { prompt: 'Was sah der Kompromiss vor?', options: ['Bus- und Fahrradspur sowie erhaltene Parkplätze', 'Eine vollständig autofreie Innenstadt', 'Mehr Parkplätze auf den Gehwegen'], answer: 'Bus- und Fahrradspur sowie erhaltene Parkplätze' },
    { prompt: 'Was wurde nach dem Umbau regelmäßig überprüft?', options: ['Lieferzeiten, Lärm und Sicherheit', 'Die Preise der Geschäfte', 'Die Zahl der Einwohner'], answer: 'Lieferzeiten, Lärm und Sicherheit' },
  ],
}

export const builtInStories: Record<LearningLevel, BuiltInStory> = {
  A1: storyA1,
  A2: storyA2,
  B1: storyB1,
  B2: storyB2,
}

const sampleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#dcebe6"/><circle cx="500" cy="72" r="36" fill="#f3c878"/><path d="M0 245 Q160 205 320 245 T640 235 V360 H0Z" fill="#89b9aa"/><path d="M0 290 Q170 255 330 292 T640 275 V360 H0Z" fill="#4d8c7d"/><path d="M110 245V125h126v120M95 125l78-66 78 66" fill="#f5eee2" stroke="#64766d" stroke-width="8"/><circle cx="390" cy="205" r="18" fill="#f2bc8a"/><path d="M390 223v61m0-42-24 23m24-23 23 18m-23 24-19 33m19-33 22 33" stroke="#344b45" stroke-width="8" stroke-linecap="round"/><path d="M310 285h180" stroke="#526d63" stroke-width="6" stroke-linecap="round"/></svg>`

function sampleCard(level: LearningLevel, index: number, word: string, meaning: string, sentence: string, translation: string): StudyCard {
  return {
    id: `sample-${level}-${index}`,
    user_id: '',
    word,
    meaning,
    part_of_speech: 'Beispiel',
    example_sentence: sentence,
    example_translation: translation,
    svg_markup: sampleSvg,
    next_review_at: null,
    target_level: level,
  }
}

export const builtInListening: Record<LearningLevel, StudyCard[]> = {
  A1: [
    sampleCard('A1', 1, 'wohnen', 'to live', 'Ich wohne in einer kleinen Wohnung.', 'I live in a small apartment.'),
    sampleCard('A1', 2, 'arbeiten', 'to work', 'Meine Schwester arbeitet heute im Büro.', 'My sister is working at the office today.'),
    sampleCard('A1', 3, 'frühstücken', 'to have breakfast', 'Am Morgen frühstücke ich mit meiner Familie.', 'In the morning I have breakfast with my family.'),
    sampleCard('A1', 4, 'einkaufen', 'to shop', 'Am Samstag kaufen wir frisches Gemüse ein.', 'On Saturday we buy fresh vegetables.'),
    sampleCard('A1', 5, 'besuchen', 'to visit', 'Nach der Arbeit besuche ich einen Freund.', 'After work I visit a friend.'),
    sampleCard('A1', 6, 'lernen', 'to learn', 'Jeden Abend lernt Paul zehn neue Wörter.', 'Paul learns ten new words every evening.'),
  ],
  A2: [
    sampleCard('A2', 1, 'vereinbaren', 'to arrange', 'Ich möchte für morgen einen Termin vereinbaren.', 'I would like to arrange an appointment for tomorrow.'),
    sampleCard('A2', 2, 'vorbereiten', 'to prepare', 'Wir bereiten das Abendessen gemeinsam vor.', 'We are preparing dinner together.'),
    sampleCard('A2', 3, 'entscheiden', 'to decide', 'Am Wochenende entscheiden wir über unsere Reise.', 'At the weekend we will decide about our trip.'),
    sampleCard('A2', 4, 'vergleichen', 'to compare', 'Sie vergleicht die Preise im Internet.', 'She compares the prices online.'),
    sampleCard('A2', 5, 'teilnehmen', 'to take part', 'Viele Nachbarn nehmen am Sprachkurs teil.', 'Many neighbors take part in the language course.'),
    sampleCard('A2', 6, 'entdecken', 'to discover', 'Im Urlaub entdecken die Kinder einen alten Garten.', 'On holiday the children discover an old garden.'),
  ],
  B1: [
    sampleCard('B1', 1, 'beantragen', 'to apply for', 'Karim beantragt nächste Woche einen neuen Ausweis.', 'Karim applies for a new ID card next week.'),
    sampleCard('B1', 2, 'erklären', 'to explain', 'Die Lehrerin erklärt den Plan für das Projekt.', 'The teacher explains the plan for the project.'),
    sampleCard('B1', 3, 'stattfinden', 'to take place', 'Das Treffen findet am Donnerstag im Rathaus statt.', 'The meeting takes place at the town hall on Thursday.'),
    sampleCard('B1', 4, 'vermeiden', 'to avoid', 'Wir möchten unnötigen Lärm am Abend vermeiden.', 'We want to avoid unnecessary noise in the evening.'),
    sampleCard('B1', 5, 'zusammenfassen', 'to summarize', 'Kannst du die wichtigsten Ergebnisse kurz zusammenfassen?', 'Can you briefly summarize the most important results?'),
    sampleCard('B1', 6, 'die Erfahrung', 'experience', 'Diese Erfahrung hat meine Arbeit sehr verändert.', 'This experience changed my work a lot.'),
  ],
  B2: [
    sampleCard('B2', 1, 'berücksichtigen', 'to take into account', 'Bei der Planung müssen wir alle Vorschläge berücksichtigen.', 'We have to take all suggestions into account when planning.'),
    sampleCard('B2', 2, 'überzeugen', 'to convince', 'Die Ergebnisse konnten schließlich auch die Kritiker überzeugen.', 'In the end, the results could convince even the critics.'),
    sampleCard('B2', 3, 'die Verantwortung', 'responsibility', 'Die Verwaltung trägt Verantwortung für eine sichere Lösung.', 'The administration is responsible for a safe solution.'),
    sampleCard('B2', 4, 'obwohl', 'although', 'Obwohl es spät war, diskutierten alle weiter.', 'Although it was late, everyone continued discussing.'),
    sampleCard('B2', 5, 'die Auswirkung', 'effect', 'Die Studie untersucht die Auswirkungen des neuen Verkehrsplans.', 'The study examines the effects of the new traffic plan.'),
    sampleCard('B2', 6, 'der Kompromiss', 'compromise', 'Nach mehreren Gesprächen fanden beide Seiten einen Kompromiss.', 'After several discussions both sides found a compromise.'),
  ],
}

const writingA1: WritingPrompt[] = [
  { title: 'Eine kurze E-Mail', prompt: 'Schreibe deiner Freundin eine kurze E-Mail. Lade sie am Samstag zu dir ein und nenne eine Uhrzeit.', modelAnswer: 'Hallo Anna, wie geht es dir? Hast du am Samstag Zeit? Ich möchte dich um 15 Uhr zu mir einladen. Wir können Kaffee trinken und zusammen spazieren gehen. Bitte schreib mir bald. Viele Grüße, Mila' },
  { title: 'Mein Alltag', prompt: 'Schreibe einen kurzen Absatz über deinen Alltag. Was machst du am Morgen und am Abend?', modelAnswer: 'Am Morgen stehe ich um sieben Uhr auf. Danach frühstücke ich und fahre mit dem Bus zur Arbeit. Am Abend koche ich zu Hause. Später lerne ich Deutsch und lese ein Buch.' },
  { title: 'Eine Bitte', prompt: 'Du kannst morgen nicht zum Deutschkurs kommen. Schreibe deiner Lehrerin und bitte um die Hausaufgaben.', modelAnswer: 'Guten Tag, Frau Müller. Leider kann ich morgen nicht zum Deutschkurs kommen, weil ich einen Termin habe. Können Sie mir bitte die Hausaufgaben schicken? Vielen Dank. Freundliche Grüße, Alex' },
]

const writingA2: WritingPrompt[] = [
  { title: 'Einladung per E-Mail', prompt: 'Schreibe deiner Freundin eine E-Mail. Lade sie zu einem Ausflug ein und schlage einen Treffpunkt und eine Uhrzeit vor.', modelAnswer: 'Hallo Sara, am Samstag möchte ich einen Ausflug zum See machen. Hast du Lust mitzukommen? Wir können um neun Uhr am Bahnhof treffen und gemeinsam den Zug nehmen. Ich bringe ein Picknick mit. Wenn es regnet, können wir stattdessen ins Museum gehen. Schreib mir bitte bis Freitag. Liebe Grüße, Lena' },
  { title: 'Deine Meinung', prompt: 'Schreibe deine Meinung dazu, ob man lieber mit dem Fahrrad oder mit dem Auto zur Arbeit fahren sollte. Nenne zwei Gründe.', modelAnswer: 'Ich fahre lieber mit dem Fahrrad zur Arbeit. Erstens bewege ich mich dabei und bleibe fit. Zweitens gibt es in der Stadt oft viel Verkehr, deshalb ist das Fahrrad manchmal schneller. Bei schlechtem Wetter ist das Auto bequemer. Trotzdem finde ich das Fahrrad im Alltag praktischer.' },
  { title: 'Eine Beschwerde', prompt: 'Schreibe an deine Hausverwaltung. In deiner Wohnung ist die Heizung kaputt. Bitte um eine schnelle Reparatur.', modelAnswer: 'Sehr geehrte Damen und Herren, seit gestern funktioniert die Heizung in meiner Wohnung nicht. Es ist besonders morgens sehr kalt. Könnten Sie bitte so bald wie möglich eine Reparatur organisieren? Sie erreichen mich am Nachmittag telefonisch. Vielen Dank für Ihre Hilfe. Mit freundlichen Grüßen, Samira Yilmaz' },
]

const writingB1: WritingPrompt[] = [
  { title: 'Formelle Anfrage', prompt: 'Schreibe an eine Sprachschule und frage nach einem Abendkurs. Bitte um Informationen zu Kosten, Beginn und Anmeldung.', modelAnswer: 'Sehr geehrte Damen und Herren, ich interessiere mich für Ihren B1-Abendkurs. Könnten Sie mir bitte mitteilen, wann der nächste Kurs beginnt und wie oft der Unterricht stattfindet? Außerdem würde ich gern wissen, welche Kosten entstehen und ob eine Anmeldung online möglich ist. Vielen Dank im Voraus. Mit freundlichen Grüßen, Karim Hassan' },
  { title: 'Ein Thema diskutieren', prompt: 'Viele Menschen erledigen ihre Einkäufe im Internet. Schreibe deine Meinung und nenne Vorteile und Nachteile.', modelAnswer: 'Online einzukaufen ist für viele Menschen sehr bequem, weil sie Produkte schnell vergleichen und jederzeit bestellen können. Außerdem spart man oft den Weg in die Geschäfte. Ein Nachteil ist jedoch, dass man die Ware vorher nicht ausprobieren kann. Auch entstehen zusätzliche Lieferungen. Meiner Meinung nach ist eine Mischung aus Onlinehandel und lokalen Geschäften am sinnvollsten.' },
  { title: 'Um eine Lösung bitten', prompt: 'Du kannst an einem geplanten Gruppentreffen nicht teilnehmen. Erkläre den Grund und schlage einen neuen Termin vor.', modelAnswer: 'Liebe Frau Schneider, leider kann ich am Donnerstag nicht an unserem Gruppentreffen teilnehmen, da ich einen wichtigen Arzttermin habe. Es tut mir leid, dass ich so kurzfristig absagen muss. Wäre es möglich, das Treffen auf Freitagvormittag zu verschieben? Ich kann die Unterlagen vorher vorbereiten und an alle schicken. Vielen Dank für Ihr Verständnis. Viele Grüße, Noor' },
]

const writingB2: WritingPrompt[] = [
  { title: 'Formelle Beschwerde', prompt: 'Schreibe an die Stadtverwaltung. In deiner Straße gibt es nachts viel Lärm. Beschreibe die Situation und bitte um konkrete Maßnahmen.', modelAnswer: 'Sehr geehrte Damen und Herren, seit mehreren Monaten kommt es in unserer Straße besonders an Wochenenden bis spät in die Nacht zu erheblicher Lärmbelästigung. Gespräche und Musik vor den Lokalen verhindern, dass viele Anwohnerinnen und Anwohner ausreichend schlafen können. Ich bitte Sie daher, die Situation zu prüfen und gemeinsam mit den Betrieben geeignete Maßnahmen zu vereinbaren. Denkbar wären regelmäßige Kontrollen und deutlichere Hinweise auf die Nachtruhe. Für eine Rückmeldung bedanke ich mich im Voraus. Mit freundlichen Grüßen, Elena Weber' },
  { title: 'Eine Position begründen', prompt: 'Sollten Innenstädte mehr Platz für Fahrräder und Fußgänger schaffen, auch wenn Parkplätze wegfallen? Begründe deine Position.', modelAnswer: 'Innenstädte sollten sicherer und angenehmer für alle werden, die zu Fuß gehen oder mit dem Fahrrad fahren. Mehr Platz für Radwege und Bäume kann die Lebensqualität deutlich verbessern. Gleichzeitig darf man die Bedürfnisse von Menschen, die auf ein Auto angewiesen sind, nicht ignorieren. Deshalb halte ich einen schrittweisen Umbau für sinnvoll: Zunächst sollten Daten zu Verkehr und Geschäften gesammelt und anschließend verschiedene Lösungen getestet werden. So lassen sich Nachteile früh erkennen und Anpassungen vornehmen.' },
  { title: 'Ein Projekt vorschlagen', prompt: 'Schlage deinem Arbeitgeber ein Projekt zur besseren Zusammenarbeit im Team vor. Erkläre Ziele, Ablauf und möglichen Nutzen.', modelAnswer: 'Sehr geehrte Frau Berger, ich möchte vorschlagen, für drei Monate ein wöchentliches Treffen zwischen den Projektgruppen einzuführen. Dabei könnten aktuelle Aufgaben, Schwierigkeiten und erfolgreiche Lösungen kurz zusammengefasst werden. Die Treffen sollten höchstens dreißig Minuten dauern und abwechselnd von den Teams vorbereitet werden. Auf diese Weise würden Informationen früher geteilt und Doppelarbeit könnte vermieden werden. Nach dem Testzeitraum könnten wir gemeinsam prüfen, ob sich die Zusammenarbeit verbessert hat. Gern erläutere ich den Vorschlag in unserem nächsten Gespräch. Mit freundlichen Grüßen, Daniel Koch' },
]

export const writingPrompts: Record<LearningLevel, WritingPrompt[]> = {
  A1: writingA1,
  A2: writingA2,
  B1: writingB1,
  B2: writingB2,
}

export function getLearningLevel(value: string): LearningLevel {
  return value === 'A1' || value === 'A2' || value === 'B1' || value === 'B2' ? value : 'A2'
}

export type BuiltInDialogueLine = {
  speaker: string
  text: string
  translation: string
}

export type BuiltInDialogue = {
  id: string
  title: string
  setting: string
  lines: BuiltInDialogueLine[]
}

export const builtInDialogues: Record<LearningLevel, BuiltInDialogue[]> = {
  A1: [
    {
      id: 'a1-cafe',
      title: 'Im Café',
      setting: 'Café',
      lines: [
        { speaker: 'Gast', text: 'Guten Morgen. Ich möchte einen Kaffee, bitte.', translation: 'Good morning. I would like a coffee, please.' },
        { speaker: 'Service', text: 'Gern. Möchten Sie Milch oder Zucker dazu?', translation: 'Of course. Would you like milk or sugar with it?' },
        { speaker: 'Gast', text: 'Mit Milch, aber ohne Zucker.', translation: 'With milk, but without sugar.' },
        { speaker: 'Service', text: 'Natürlich. Möchten Sie auch ein Brötchen?', translation: 'Certainly. Would you also like a bread roll?' },
        { speaker: 'Gast', text: 'Ja, bitte. Wie viel kostet alles zusammen?', translation: 'Yes, please. How much does everything cost altogether?' },
      ],
    },
    {
      id: 'a1-doctor',
      title: 'Beim Arzt',
      setting: 'Arztpraxis',
      lines: [
        { speaker: 'Patientin', text: 'Guten Tag. Ich habe heute einen Termin.', translation: 'Good afternoon. I have an appointment today.' },
        { speaker: 'Empfang', text: 'Wie ist Ihr Name, bitte?', translation: 'May I have your name, please?' },
        { speaker: 'Patientin', text: 'Mein Name ist Sara Klein.', translation: 'My name is Sara Klein.' },
        { speaker: 'Empfang', text: 'Danke. Nehmen Sie bitte im Wartezimmer Platz.', translation: 'Thank you. Please take a seat in the waiting room.' },
        { speaker: 'Patientin', text: 'Vielen Dank. Wie lange muss ich warten?', translation: 'Thank you very much. How long do I have to wait?' },
      ],
    },
  ],
  A2: [
    {
      id: 'a2-station',
      title: 'Am Bahnhof',
      setting: 'Zugreise',
      lines: [
        { speaker: 'Reisende', text: 'Entschuldigung, fährt dieser Zug nach München?', translation: 'Excuse me, does this train go to Munich?' },
        { speaker: 'Mitarbeiter', text: 'Ja, aber Sie müssen in Nürnberg umsteigen.', translation: 'Yes, but you have to change trains in Nuremberg.' },
        { speaker: 'Reisende', text: 'Wie viel Zeit habe ich dort zum Umsteigen?', translation: 'How much time will I have to change trains there?' },
        { speaker: 'Mitarbeiter', text: 'Der Anschluss fährt zehn Minuten später ab.', translation: 'The connecting train leaves ten minutes later.' },
        { speaker: 'Reisende', text: 'Danke. An welchem Gleis fährt der Zug weiter?', translation: 'Thank you. Which platform does the train leave from?' },
        { speaker: 'Mitarbeiter', text: 'Von Gleis fünf. Ich wünsche Ihnen eine gute Fahrt.', translation: 'From platform five. Have a pleasant journey.' },
      ],
    },
    {
      id: 'a2-buergeramt',
      title: 'Im Bürgeramt',
      setting: 'Termin und Anmeldung',
      lines: [
        { speaker: 'Besucher', text: 'Guten Tag. Ich möchte meine neue Adresse anmelden.', translation: 'Good afternoon. I would like to register my new address.' },
        { speaker: 'Mitarbeiterin', text: 'Haben Sie einen Termin und Ihren Ausweis dabei?', translation: 'Do you have an appointment and your ID with you?' },
        { speaker: 'Besucher', text: 'Ja, mein Termin ist um zehn Uhr. Hier ist mein Ausweis.', translation: 'Yes, my appointment is at ten. Here is my ID.' },
        { speaker: 'Mitarbeiterin', text: 'Danke. Haben Sie auch die Wohnungsgeberbestätigung?', translation: 'Thank you. Do you also have the landlord confirmation form?' },
        { speaker: 'Besucher', text: 'Ja, die Unterlagen sind alle in dieser Mappe.', translation: 'Yes, all the documents are in this folder.' },
        { speaker: 'Mitarbeiterin', text: 'Sehr gut. Bitte füllen Sie noch dieses Formular aus.', translation: 'Very good. Please fill out this form as well.' },
      ],
    },
  ],
  B1: [
    {
      id: 'b1-workplace',
      title: 'Im Teamgespräch',
      setting: 'Arbeitsplatz',
      lines: [
        { speaker: 'Mara', text: 'Können wir kurz über den Zeitplan für das Projekt sprechen?', translation: 'Can we talk briefly about the project schedule?' },
        { speaker: 'Jonas', text: 'Natürlich. Die erste Version soll bis Freitag fertig sein.', translation: 'Of course. The first version should be ready by Friday.' },
        { speaker: 'Mara', text: 'Das wird schwierig, weil uns noch wichtige Daten fehlen.', translation: 'That will be difficult because we are still missing important data.' },
        { speaker: 'Jonas', text: 'Ich frage heute beim Forschungsteam nach und gebe dir Bescheid.', translation: 'I will ask the research team today and let you know.' },
        { speaker: 'Mara', text: 'Dann kann ich die Aufgaben neu verteilen, sobald die Zahlen da sind.', translation: 'Then I can reassign the tasks as soon as the figures are available.' },
        { speaker: 'Jonas', text: 'Einverstanden. Wir treffen uns morgen wieder und prüfen den Fortschritt.', translation: 'Agreed. We will meet again tomorrow and review our progress.' },
      ],
    },
    {
      id: 'b1-doctor',
      title: 'Beim Arzttermin',
      setting: 'Arztpraxis',
      lines: [
        { speaker: 'Patient', text: 'Seit einigen Tagen habe ich starke Kopfschmerzen, besonders am Abend.', translation: 'I have had severe headaches for several days, especially in the evening.' },
        { speaker: 'Ärztin', text: 'Haben Sie in letzter Zeit ausreichend geschlafen und Wasser getrunken?', translation: 'Have you been getting enough sleep and drinking water recently?' },
        { speaker: 'Patient', text: 'Ich arbeite gerade viel und vergesse oft, Pausen zu machen.', translation: 'I am working a lot at the moment and often forget to take breaks.' },
        { speaker: 'Ärztin', text: 'Versuchen Sie, regelmäßig zu trinken und den Bildschirm öfter zu verlassen.', translation: 'Try to drink regularly and take more frequent breaks from the screen.' },
        { speaker: 'Patient', text: 'Soll ich wiederkommen, wenn die Beschwerden nicht besser werden?', translation: 'Should I come back if the symptoms do not improve?' },
        { speaker: 'Ärztin', text: 'Ja, vereinbaren Sie bitte einen neuen Termin, falls die Schmerzen bleiben.', translation: 'Yes, please make another appointment if the pain continues.' },
      ],
    },
  ],
  B2: [
    {
      id: 'b2-workplace',
      title: 'Eine Lösung im Betrieb',
      setting: 'Arbeitsplatz',
      lines: [
        { speaker: 'Leitung', text: 'Mehrere Teams wünschen sich flexiblere Arbeitszeiten, ohne dass die Zusammenarbeit leidet.', translation: 'Several teams would like more flexible working hours without harming collaboration.' },
        { speaker: 'Mitarbeiterin', text: 'Ein gemeinsamer Kernzeitraum könnte helfen, während der Rest flexibel bleibt.', translation: 'A shared core-hours period could help while the rest of the schedule remains flexible.' },
        { speaker: 'Leitung', text: 'Das klingt sinnvoll. Welche Schwierigkeiten könnten dadurch entstehen?', translation: 'That sounds sensible. What difficulties could arise as a result?' },
        { speaker: 'Mitarbeiterin', text: 'Einige Kolleginnen betreuen Kinder und brauchen deshalb verlässliche Absprachen.', translation: 'Some colleagues care for children and therefore need reliable arrangements.' },
        { speaker: 'Leitung', text: 'Dann sollten wir verschiedene Modelle testen, bevor wir eine Entscheidung treffen.', translation: 'Then we should test different models before making a decision.' },
        { speaker: 'Mitarbeiterin', text: 'Ich erstelle einen Vorschlag, damit alle Beteiligten ihre Erfahrungen einbringen können.', translation: 'I will prepare a proposal so that everyone involved can contribute their experience.' },
      ],
    },
    {
      id: 'b2-station',
      title: 'Am Serviceschalter',
      setting: 'Verspätete Zugverbindung',
      lines: [
        { speaker: 'Fahrgast', text: 'Wegen der Verspätung habe ich meinen Anschlusszug verpasst und komme erst morgen an.', translation: 'Because of the delay, I missed my connection and will not arrive until tomorrow.' },
        { speaker: 'Service', text: 'Das tut mir leid. Haben Sie eine Reservierung für die heutige Nacht?', translation: 'I am sorry to hear that. Do you have a reservation for tonight?' },
        { speaker: 'Fahrgast', text: 'Nein, und die Information in der App ist leider nicht aktuell.', translation: 'No, and unfortunately the information in the app is not up to date.' },
        { speaker: 'Service', text: 'Ich kann Ihnen eine alternative Verbindung und eine Hotelbescheinigung ausstellen.', translation: 'I can provide you with an alternative connection and a hotel certificate.' },
        { speaker: 'Fahrgast', text: 'Wäre es außerdem möglich, die Kosten für das neue Ticket zu erstatten?', translation: 'Would it also be possible to reimburse the cost of the new ticket?' },
        { speaker: 'Service', text: 'Ja. Bewahren Sie bitte alle Belege auf und reichen Sie den Antrag online ein.', translation: 'Yes. Please keep all receipts and submit the application online.' },
      ],
    },
  ],
}

export type BuiltInPodcast = {
  title: string
  segments: BuiltInDialogueLine[]
  questions: BuiltInQuestion[]
}

export const builtInPodcasts: Record<LearningLevel, BuiltInPodcast> = {
  A1: {
    title: 'Ein guter Start in den Tag',
    segments: [
      { speaker: 'Erzählerin', text: 'Heute sprechen wir über einen ruhigen Morgen.', translation: 'Today we are talking about a calm morning.' },
      { speaker: 'Erzählerin', text: 'Lea steht um sieben Uhr auf und öffnet zuerst das Fenster.', translation: 'Lea gets up at seven and opens the window first.' },
      { speaker: 'Erzählerin', text: 'Dann macht sie sich einen Tee und bereitet ein kleines Frühstück vor.', translation: 'Then she makes herself some tea and prepares a small breakfast.' },
      { speaker: 'Erzählerin', text: 'Während sie isst, hört sie die Nachrichten im Radio.', translation: 'While she eats, she listens to the news on the radio.' },
      { speaker: 'Erzählerin', text: 'Danach packt sie ein Buch, Wasser und einen Apfel in ihre Tasche.', translation: 'After that, she packs a book, water, and an apple in her bag.' },
      { speaker: 'Erzählerin', text: 'Der Bus kommt um acht Uhr an der Haltestelle.', translation: 'The bus arrives at the stop at eight o’clock.' },
      { speaker: 'Erzählerin', text: 'In der Pause gehen Lea und ihre Kolleginnen zusammen nach draußen.', translation: 'During the break, Lea and her colleagues go outside together.' },
      { speaker: 'Erzählerin', text: 'Am Abend möchte Lea kochen und ein Kapitel in ihrem Buch lesen.', translation: 'In the evening, Lea wants to cook and read a chapter of her book.' },
      { speaker: 'Erzählerin', text: 'Sie findet, dass ein einfacher Plan den Tag leichter macht.', translation: 'She thinks that a simple plan makes the day easier.' },
      { speaker: 'Erzählerin', text: 'Nach der Arbeit macht Lea einen kurzen Spaziergang durch den Park.', translation: 'After work, Lea takes a short walk through the park.' },
      { speaker: 'Erzählerin', text: 'Unterwegs kauft sie Brot für das Abendessen.', translation: 'On the way, she buys bread for dinner.' },
      { speaker: 'Erzählerin', text: 'Zu Hause ruft sie ihre Schwester an und spricht mit ihr über das Wochenende.', translation: 'At home, she calls her sister and talks with her about the weekend.' },
      { speaker: 'Erzählerin', text: 'Lea bereitet ihre Kleidung für morgen vor und geht zufrieden ins Bett.', translation: 'Lea gets her clothes ready for tomorrow and goes to bed feeling content.' },
    ],
    questions: [
      { prompt: 'Wann steht Lea auf?', options: ['Um sieben Uhr', 'Um acht Uhr', 'Um neun Uhr', 'Um sechs Uhr'], answer: 'Um sieben Uhr' },
      { prompt: 'Was nimmt Lea mit zur Arbeit?', options: ['Ein Buch, Wasser und einen Apfel', 'Eine Kamera und eine Jacke', 'Nur ihr Handy', 'Ein Fahrrad und einen Helm'], answer: 'Ein Buch, Wasser und einen Apfel' },
      { prompt: 'Was macht Lea am Abend?', options: ['Sie möchte kochen und lesen.', 'Sie fährt mit dem Zug weg.', 'Sie arbeitet im Café.', 'Sie besucht ihre Kolleginnen.'], answer: 'Sie möchte kochen und lesen.' },
    ],
  },
  A2: {
    title: 'Ein Wochenende ohne Auto',
    segments: [
      { speaker: 'Erzähler', text: 'In dieser Folge geht es um einen Ausflug, den Amir mit seiner Schwester plant.', translation: 'This episode is about a trip that Amir is planning with his sister.' },
      { speaker: 'Erzähler', text: 'Sie möchten am Samstag einen kleinen Ort am See besuchen.', translation: 'They want to visit a small town by the lake on Saturday.' },
      { speaker: 'Erzähler', text: 'Zuerst vergleichen sie die Zugverbindungen, weil sie das Auto zu Hause lassen wollen.', translation: 'First, they compare train connections because they want to leave the car at home.' },
      { speaker: 'Erzähler', text: 'Der erste Zug fährt sehr früh, deshalb entscheiden sie sich für eine spätere Verbindung.', translation: 'The first train leaves very early, so they choose a later connection.' },
      { speaker: 'Erzähler', text: 'Amir kauft die Fahrkarten online und prüft, ob Fahrräder mitgenommen werden dürfen.', translation: 'Amir buys the tickets online and checks whether bicycles are allowed on board.' },
      { speaker: 'Erzähler', text: 'Seine Schwester packt Brot, Obst und zwei Flaschen Wasser für ein Picknick ein.', translation: 'His sister packs bread, fruit, and two bottles of water for a picnic.' },
      { speaker: 'Erzähler', text: 'Wenn das Wetter schlecht ist, können sie stattdessen ein Museum besuchen.', translation: 'If the weather is bad, they can visit a museum instead.' },
      { speaker: 'Erzähler', text: 'Am Abend wollen beide rechtzeitig zurückfahren, damit sie am Sonntag zu Hause ausruhen können.', translation: 'They both want to return on time in the evening so they can rest at home on Sunday.' },
      { speaker: 'Erzähler', text: 'Amir freut sich darauf, die Aussicht zu genießen und im Reiseführer zu lesen.', translation: 'Amir is looking forward to enjoying the view and reading his travel guide.' },
      { speaker: 'Erzähler', text: 'Seine Schwester möchte am Ufer ein paar Fotos machen.', translation: 'His sister would like to take a few photos by the lake.' },
      { speaker: 'Erzähler', text: 'Bevor sie losfahren, informieren sie sich über die Rückfahrt.', translation: 'Before setting off, they check the return train.' },
      { speaker: 'Erzähler', text: 'So können sie den Tag genießen, ohne sich um das Auto kümmern zu müssen.', translation: 'That way, they can enjoy the day without having to worry about the car.' },
    ],
    questions: [
      { prompt: 'Wohin möchten Amir und seine Schwester fahren?', options: ['Zu einem Ort am See', 'In eine große Stadt', 'Zu einem Konzert', 'In ein Einkaufszentrum'], answer: 'Zu einem Ort am See' },
      { prompt: 'Warum lassen sie das Auto zu Hause?', options: ['Sie möchten mit dem Zug fahren.', 'Das Auto ist zu klein.', 'Sie wollen Fahrräder kaufen.', 'Der Bahnhof ist geschlossen.'], answer: 'Sie möchten mit dem Zug fahren.' },
      { prompt: 'Was machen sie bei schlechtem Wetter?', options: ['Sie können ein Museum besuchen.', 'Sie bleiben bis Montag am See.', 'Sie fahren mit dem Fahrrad nach Hause.', 'Sie sagen den Ausflug sofort ab.'], answer: 'Sie können ein Museum besuchen.' },
    ],
  },
  B1: {
    title: 'Gemeinsam weniger Lebensmittel verschwenden',
    segments: [
      { speaker: 'Moderator', text: 'Viele Haushalte werfen Lebensmittel weg, obwohl diese noch gut sind.', translation: 'Many households throw away food even though it is still good.' },
      { speaker: 'Moderator', text: 'In unserer heutigen Folge geht es um einfache Möglichkeiten, das zu ändern.', translation: 'Today’s episode is about simple ways to change that.' },
      { speaker: 'Moderator', text: 'Vor dem Einkauf hilft es, einen Wochenplan zu erstellen.', translation: 'It helps to make a weekly plan before going shopping.' },
      { speaker: 'Moderator', text: 'Wer weiß, welche Gerichte gekocht werden, kauft meistens nur die benötigten Zutaten.', translation: 'People who know which meals they will cook usually buy only the ingredients they need.' },
      { speaker: 'Moderator', text: 'Außerdem sollte man prüfen, welche Lebensmittel bereits im Kühlschrank liegen.', translation: 'It is also a good idea to check which food is already in the fridge.' },
      { speaker: 'Moderator', text: 'Reste lassen sich häufig am nächsten Tag weiterverwenden.', translation: 'Leftovers can often be used again the next day.' },
      { speaker: 'Moderator', text: 'Aus gekochtem Gemüse kann zum Beispiel eine Suppe entstehen.', translation: 'For example, cooked vegetables can be turned into soup.' },
      { speaker: 'Moderator', text: 'Das Mindesthaltbarkeitsdatum bedeutet nicht automatisch, dass ein Produkt danach ungenießbar ist.', translation: 'A best-before date does not automatically mean that a product is inedible afterward.' },
      { speaker: 'Moderator', text: 'In manchen Städten teilen Gruppen überschüssige Lebensmittel mit anderen.', translation: 'In some cities, groups share surplus food with others.' },
      { speaker: 'Moderator', text: 'Welche Idee probieren Sie diese Woche aus?', translation: 'Which idea will you try this week?' },
      { speaker: 'Moderator', text: 'Eine gut sichtbare Liste am Kühlschrank erinnert alle daran, welche Produkte zuerst verwendet werden sollten.', translation: 'A clearly visible list on the fridge reminds everyone which products should be used first.' },
      { speaker: 'Moderator', text: 'Wer regelmäßig für mehrere Tage plant, kann außerdem Zeit und Geld sparen.', translation: 'People who plan meals for several days can also save time and money.' },
      { speaker: 'Moderator', text: 'Wichtig ist, klein anzufangen und eine Gewohnheit zu wählen, die zum eigenen Alltag passt.', translation: 'The important thing is to start small and choose a habit that fits your daily life.' },
      { speaker: 'Moderator', text: 'So wird aus einer guten Absicht nach und nach eine gemeinsame Routine.', translation: 'In this way, a good intention gradually becomes a shared routine.' },
    ],
    questions: [
      { prompt: 'Was kann vor dem Einkauf helfen?', options: ['Einen Wochenplan erstellen', 'Den Kühlschrank ausschalten', 'Mehr Lebensmittel kaufen', 'Jeden Tag auswärts essen'], answer: 'Einen Wochenplan erstellen' },
      { prompt: 'Was bedeutet das Mindesthaltbarkeitsdatum laut Beitrag?', options: ['Nicht automatisch, dass ein Produkt danach ungenießbar ist', 'Dass man das Produkt sofort wegwerfen muss', 'Dass das Produkt eingefroren werden muss', 'Dass es nur für eine Woche gilt'], answer: 'Nicht automatisch, dass ein Produkt danach ungenießbar ist' },
      { prompt: 'Was kann aus übrig gebliebenem Gemüse werden?', options: ['Eine Suppe', 'Ein Getränk', 'Ein Kuchen', 'Eine Einkaufsliste'], answer: 'Eine Suppe' },
    ],
  },
  B2: {
    title: 'Wie verändert sich die Arbeit in der Stadt?',
    segments: [
      { speaker: 'Moderatorin', text: 'In vielen Städten verändert sich die Arbeitswelt schneller, als öffentliche Einrichtungen darauf reagieren können.', translation: 'In many cities, the world of work is changing faster than public institutions can respond.' },
      { speaker: 'Moderatorin', text: 'Neue Unternehmen entstehen in ehemaligen Lagerhäusern, während traditionelle Betriebe nach Fachkräften suchen.', translation: 'New businesses are appearing in former warehouses while traditional companies look for skilled workers.' },
      { speaker: 'Moderatorin', text: 'Gleichzeitig wünschen sich Beschäftigte flexiblere Arbeitszeiten und kürzere Wege.', translation: 'At the same time, employees want more flexible hours and shorter commutes.' },
      { speaker: 'Moderatorin', text: 'Das kann die Lebensqualität verbessern, sofern auch bezahlbarer Wohnraum vorhanden ist.', translation: 'That can improve quality of life, provided that affordable housing is also available.' },
      { speaker: 'Moderatorin', text: 'Einige Kommunen versuchen, unterschiedliche Interessen zusammenzubringen.', translation: 'Some local governments are trying to bring different interests together.' },
      { speaker: 'Moderatorin', text: 'Sie unterstützen gemeinschaftlich genutzte Arbeitsräume und verbessern den öffentlichen Verkehr.', translation: 'They support shared workspaces and improve public transport.' },
      { speaker: 'Moderatorin', text: 'Solche Maßnahmen sind nur dann erfolgreich, wenn Unternehmen, Bewohner und Verwaltung regelmäßig miteinander sprechen.', translation: 'Such measures succeed only when businesses, residents, and local government talk to one another regularly.' },
      { speaker: 'Moderatorin', text: 'Viele Beschäftigte arbeiten gern teilweise von zu Hause, finden den persönlichen Austausch aber weiterhin wichtig.', translation: 'Many employees like working from home some of the time, but still value meeting people in person.' },
      { speaker: 'Moderatorin', text: 'Deshalb treffen sich Teams an bestimmten Tagen im Büro und erledigen konzentrierte Aufgaben andernorts.', translation: 'That is why teams meet at the office on certain days and do focused work elsewhere.' },
      { speaker: 'Moderatorin', text: 'Städte brauchen verlässliche Daten, offene Gespräche und die Bereitschaft, erfolgreiche Projekte anzupassen.', translation: 'Cities need reliable data, open discussions, and a willingness to adapt successful projects.' },
      { speaker: 'Moderatorin', text: 'Dabei sollten auch Menschen gehört werden, die selten an öffentlichen Diskussionen teilnehmen.', translation: 'People who rarely take part in public discussions should also be heard.' },
      { speaker: 'Moderatorin', text: 'Ein regelmäßiger Austausch kann früh zeigen, welche Angebote noch nicht funktionieren.', translation: 'Regular communication can reveal early on which services are not working yet.' },
      { speaker: 'Moderatorin', text: 'So lassen sich Entscheidungen begründen und bei Bedarf gezielt verändern.', translation: 'This makes it possible to explain decisions and adjust them when necessary.' },
    ],
    questions: [
      { prompt: 'Was wünschen sich viele Beschäftigte?', options: ['Flexiblere Arbeitszeiten und kürzere Wege', 'Ausschließlich größere Büros', 'Weniger Austausch mit Kollegen', 'Tägliche Dienstreisen'], answer: 'Flexiblere Arbeitszeiten und kürzere Wege' },
      { prompt: 'Wann können kommunale Maßnahmen erfolgreich sein?', options: ['Wenn verschiedene Gruppen regelmäßig miteinander sprechen', 'Wenn nur kurzfristige Kosten zählen', 'Wenn alle Beschäftigten zu Hause bleiben', 'Wenn der öffentliche Verkehr reduziert wird'], answer: 'Wenn verschiedene Gruppen regelmäßig miteinander sprechen' },
      { prompt: 'Was wird in der Untersuchung über Beschäftigte deutlich?', options: ['Sie schätzen flexibles Arbeiten und persönlichen Austausch.', 'Sie wollen ausschließlich im Büro arbeiten.', 'Sie lehnen gemeinsame Arbeitsräume ab.', 'Sie möchten jeden Tag den Arbeitsplatz wechseln.'], answer: 'Sie schätzen flexibles Arbeiten und persönlichen Austausch.' },
    ],
  },
}

export type BuiltInVisualStory = {
  id: string
  title: string
  visual: {
    place: 'park' | 'cafe' | 'market' | 'home' | 'station' | 'garden' | 'office' | 'city'
    sky: string
    ground: string
    accent: string
  }
  steps: BuiltInDialogueLine[]
}

function visualStory(
  id: string,
  title: string,
  place: BuiltInVisualStory['visual']['place'],
  colors: [string, string, string],
  steps: Array<[string, string]>,
): BuiltInVisualStory {
  return {
    id,
    title,
    visual: { place, sky: colors[0], ground: colors[1], accent: colors[2] },
    steps: steps.map(([text, translation], index) => ({
      speaker: `Schritt ${index + 1}`,
      text,
      translation,
    })),
  }
}

export const builtInVisualStories: Record<LearningLevel, BuiltInVisualStory[]> = {
  A1: [
    visualStory('a1-park-morning', 'Ein Morgen im Park', 'park', ['#dcebe6', '#91bca5', '#f1bf68'], [
      ['Am Morgen scheint die Sonne über dem Park.', 'In the morning, the sun shines over the park.'],
      ['Ein Mann kauft an einem kleinen Stand einen Kaffee.', 'A man buys a coffee at a small stand.'],
      ['Danach setzt er sich auf eine Bank und liest ein Buch.', 'After that, he sits on a bench and reads a book.'],
    ]),
    visualStory('a1-cafe-lunch', 'Mittagspause im Café', 'cafe', ['#f4e3d3', '#d2a27c', '#668f78'], [
      ['Mia sitzt am Fenster und liest die Speisekarte.', 'Mia sits by the window and reads the menu.'],
      ['Sie bestellt eine Suppe und ein Glas Wasser.', 'She orders a soup and a glass of water.'],
      ['Nach dem Essen bezahlt sie und geht zurück zur Arbeit.', 'After eating, she pays and goes back to work.'],
    ]),
    visualStory('a1-market-fruit', 'Obst auf dem Markt', 'market', ['#e7e8d5', '#bd966e', '#e3b857'], [
      ['Am Samstag geht Ali mit seiner Mutter auf den Markt.', 'On Saturday, Ali goes to the market with his mother.'],
      ['Sie kaufen Äpfel, Brot und frische Blumen.', 'They buy apples, bread, and fresh flowers.'],
      ['Ali trägt die Tasche nach Hause und hilft beim Kochen.', 'Ali carries the bag home and helps with the cooking.'],
    ]),
    visualStory('a1-home-evening', 'Ein ruhiger Abend zu Hause', 'home', ['#e5e6f0', '#aa927b', '#e9ad74'], [
      ['Lea kommt nach der Arbeit nach Hause.', 'Lea comes home after work.'],
      ['Sie kocht Nudeln und deckt den Tisch für zwei Personen.', 'She cooks pasta and sets the table for two.'],
      ['Nach dem Essen telefoniert sie mit ihrer Schwester.', 'After dinner, she talks on the phone with her sister.'],
    ]),
  ],
  A2: [
    visualStory('a2-station-trip', 'Vorbereitung auf den Ausflug', 'station', ['#dce9ef', '#858e99', '#d9aa62'], [
      ['Zwei Freunde treffen sich vor dem Bahnhof und prüfen den Wetterbericht.', 'Two friends meet outside the station and check the weather forecast.'],
      ['Sie packen Wasser, Obst und eine Karte in ihren Rucksack.', 'They pack water, fruit, and a map into their backpack.'],
      ['Dann suchen sie ihr Gleis und steigen in den Zug.', 'Then they find their platform and get on the train.'],
    ]),
    visualStory('a2-garden-weekend', 'Ein Garten für das Wochenende', 'garden', ['#dceadd', '#75a87d', '#cfaa61'], [
      ['Nora und Cem treffen sich am Samstag im Gemeinschaftsgarten.', 'Nora and Cem meet in the community garden on Saturday.'],
      ['Nora gießt die Pflanzen, während Cem das Gemüse erntet.', 'Nora waters the plants while Cem harvests the vegetables.'],
      ['Am Ende teilen sie die Tomaten und planen den nächsten Besuch.', 'At the end, they share the tomatoes and plan their next visit.'],
    ]),
    visualStory('a2-market-shopping', 'Einkaufen für ein Fest', 'market', ['#f1e4d7', '#b48f68', '#d48669'], [
      ['Die Nachbarn kaufen zusammen auf dem Wochenmarkt ein.', 'The neighbors shop together at the weekly market.'],
      ['Sie vergleichen die Preise und wählen frisches Gemüse aus.', 'They compare prices and choose fresh vegetables.'],
      ['Zu Hause bereiten sie ein Abendessen für ihre Freunde vor.', 'At home, they prepare dinner for their friends.'],
    ]),
    visualStory('a2-home-study', 'Gemeinsam für den Kurs lernen', 'home', ['#e4e9e5', '#9d8b72', '#7296a5'], [
      ['Zwei Kursteilnehmer treffen sich nach dem Unterricht zu Hause.', 'Two classmates meet at home after class.'],
      ['Sie lesen die Aufgabe und erklären einander neue Wörter.', 'They read the assignment and explain new words to each other.'],
      ['Danach machen sie eine Pause und trinken gemeinsam Tee.', 'Afterward, they take a break and drink tea together.'],
    ]),
  ],
  B1: [
    visualStory('b1-community-garden', 'Ein gemeinsamer Garten', 'garden', ['#dbe9df', '#659775', '#d6a64c'], [
      ['Die Nachbarn treffen sich am Morgen und teilen die Aufgaben für den Garten auf.', 'The neighbors meet in the morning and divide up the garden tasks.'],
      ['Während eine Gruppe die Beete vorbereitet, holen andere Werkzeuge und Wasser.', 'While one group prepares the beds, others fetch tools and water.'],
      ['Am Ende pflanzen alle Gemüse und besprechen, wer nächste Woche gießt.', 'At the end, everyone plants vegetables and decides who will water them next week.'],
    ]),
    visualStory('b1-office-project', 'Ein Projekt im Team planen', 'office', ['#e0e8ed', '#8a9b91', '#d6a15f'], [
      ['Ein Team bespricht am Montag die Ziele für ein neues Projekt.', 'A team discusses the goals for a new project on Monday.'],
      ['Mara schreibt die Aufgaben auf, während Jonas die Termine prüft.', 'Mara writes down the tasks while Jonas checks the deadlines.'],
      ['Sie verteilen die Arbeit neu, damit alle rechtzeitig fertig werden.', 'They redistribute the work so that everyone can finish on time.'],
    ]),
    visualStory('b1-cafe-interview', 'Ein Gespräch im Café', 'cafe', ['#eee1d4', '#be9878', '#658b74'], [
      ['Zwei Freunde treffen sich nach langer Zeit in einem Café.', 'Two friends meet in a café after a long time apart.'],
      ['Sie erzählen, was sich bei der Arbeit und in der Familie verändert hat.', 'They talk about what has changed at work and in their families.'],
      ['Bevor sie gehen, vereinbaren sie einen neuen Termin.', 'Before they leave, they arrange another meeting.'],
    ]),
    visualStory('b1-city-crossing', 'Eine Straße wird sicherer', 'city', ['#dce8eb', '#8a9693', '#d1a76b'], [
      ['Anwohner und Fachleute betrachten gemeinsam mehrere Entwürfe für die Straße.', 'Residents and experts look at several street designs together.'],
      ['Sie vergleichen Radwege, Sitzbereiche und verbleibende Parkplätze.', 'They compare bike lanes, seating areas, and the parking spaces that will remain.'],
      ['Nach der Diskussion einigen sie sich auf einen Plan und prüfen ihn später.', 'After the discussion, they agree on a plan and will review it later.'],
    ]),
  ],
  B2: [
    visualStory('b2-city-design', 'Eine Straße wird neu gestaltet', 'city', ['#dce7ed', '#788b85', '#d4a36a'], [
      ['Anwohner und Fachleute bewerten gemeinsam mehrere Entwürfe für die Straße.', 'Residents and experts jointly assess several designs for the street.'],
      ['Sie prüfen, ob sichere Radwege entstehen können, ohne Geschäfte abzuschneiden.', 'They consider whether safe bike lanes can be added without cutting off access to shops.'],
      ['Nach der Diskussion einigen sie sich auf einen Kompromiss und planen eine Auswertung.', 'After the discussion, they agree on a compromise and plan an evaluation.'],
    ]),
    visualStory('b2-office-workshop', 'Ein Workshop zur Zusammenarbeit', 'office', ['#e3e7ed', '#818e92', '#c49b65'], [
      ['Eine Moderatorin eröffnet den Workshop und nennt die wichtigsten Gesprächsregeln.', 'A facilitator opens the workshop and explains the most important discussion rules.'],
      ['Die Teilnehmenden sammeln Vorschläge, bevor sie deren Folgen miteinander vergleichen.', 'Participants collect suggestions before comparing their possible effects.'],
      ['Abschließend formuliert die Gruppe Ziele, die regelmäßig überprüft werden sollen.', 'Finally, the group sets goals that will be reviewed regularly.'],
    ]),
    visualStory('b2-station-accessibility', 'Barrierefreiheit am Bahnhof', 'station', ['#dce9ee', '#7b8990', '#d9a25f'], [
      ['Eine Arbeitsgruppe untersucht den Bahnhof aus der Sicht verschiedener Reisender.', 'A working group examines the station from the perspective of different travelers.'],
      ['Sie dokumentiert fehlende Aufzüge und prüft alternative Wege zu den Gleisen.', 'It documents missing elevators and checks alternative routes to the platforms.'],
      ['Die Ergebnisse werden veröffentlicht, damit die Stadt gezielt investieren kann.', 'The findings are published so the city can make targeted investments.'],
    ]),
    visualStory('b2-market-cooperative', 'Ein lokales Projekt unterstützen', 'market', ['#eee5d9', '#a88a6b', '#71927a'], [
      ['Ein Verein möchte regionale Lebensmittel für mehr Menschen zugänglich machen.', 'An association wants to make local food accessible to more people.'],
      ['Die Mitglieder vergleichen Lieferwege, Kosten und mögliche Partnerbetriebe.', 'Members compare delivery routes, costs, and potential partner businesses.'],
      ['Auf Grundlage der Ergebnisse entwickeln sie ein dauerhaftes Angebot.', 'Based on the findings, they develop a permanent service.'],
    ]),
  ],
}
