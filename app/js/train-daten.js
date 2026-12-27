/* KI-Trainingsplan: Ziele, Methoden, Auswahl und die neuen Übungen. Gleiche Kennungen wie in den Handy-Apps und auf dem Server (coach-training). */
'use strict';
/** Themen mit Zielen: [Kennung, Name, Erklärung, ab welchem Alter] */
const TRAIN_GOALS = [
  ["Körper", [
    ["fit","Fit bleiben","Von allem etwas: Kraft, Ausdauer, Beweglichkeit und Gleichgewicht."],
    ["abnehmen","Abnehmen","Kraft hält die Muskeln, Ausdauer verbraucht Energie.",18],
    ["muskeln","Muskeln aufbauen","Mehr Muskeln am ganzen Körper."],
    ["bodybuilding","Bodybuilding","Muskel-Split mit viel Volumen, Isolationsübungen, Supersätzen und Dropsätzen. Am besten 4 bis 6 Tage im Studio.",16],
    ["definition","Definition","Muskeln halten und Fett verlieren: schweres Training, kurze Pausen und lockere Ausdauer.",18],
    ["straffen","Straffer Körper","Kräftigung mit vielen Wiederholungen, Pilates und Zirkeln."],
    ["bauch","Starke Mitte","Bauch, unterer Rücken und Seite, dazu Übungen für den ganzen Körper."],
    ["po","Po und Beine","Schwerpunkt auf Po und Beinen, der Oberkörper bleibt dabei."],
    ["oberkoerper","Breiter Oberkörper","Schwerpunkt auf Brust, Rücken, Schultern und Armen."],
  ]],
  ["Kraft", [
    ["staerker","Stärker werden","Wenige schwere Wiederholungen in den großen Übungen."],
    ["dreikampf","Kraftdreikampf","Kniebeuge, Bankdrücken und Kreuzheben. Du brauchst eine Langhantel.",16],
    ["calisthenics","Calisthenics","Kraft mit dem eigenen Körper: Klimmzüge, Dips, Liegestütze und Haltekraft."],
    ["klimmzug","Klimmzüge schaffen","Schritt für Schritt zum ersten oder zu mehr Klimmzügen."],
    ["liegestuetz","Mehr Liegestütze","Vom Knie-Liegestütz bis zu langen Serien."],
    ["handstand","Handstand lernen","Erst an der Wand: starke Schultern, feste Mitte und viel Übung."],
    ["functional","Functional Fitness","Ganzkörper-Kraft mit hohem Puls, Zirkel, EMOM und AMRAP."],
  ]],
  ["Ausdauer", [
    ["ausdauer","Mehr Ausdauer","Locker, lang und schnell im Wechsel."],
    ["laufstart","Laufen anfangen","Laufen und Gehen im Wechsel, bis du 30 Minuten am Stück schaffst."],
    ["lauf5","5 km laufen","Durchlaufen oder schneller werden."],
    ["lauf10","10 km laufen","Du solltest schon 30 Minuten am Stück laufen können."],
    ["halbmarathon","Halbmarathon","Du solltest schon 10 km laufen können. Plane 12 Wochen und einen Tag mit viel Zeit."],
    ["marathon","Marathon","Du solltest schon einen Halbmarathon schaffen. Plane 12 Wochen, die langen Läufe dauern länger als deine Zeit je Training.",18],
    ["trail","Trailrunning","Laufen am Berg, starke Beine und sichere Füße."],
    ["rad","Radfahren","Mehr Druck und Ausdauer auf dem Rad, dazu Kraft für Beine und Rumpf."],
    ["schwimmen","Schwimmen","Ausdauer im Wasser, dazu Schultern und Rumpf."],
    ["triathlon","Triathlon","Schwimmen, Radfahren und Laufen in einer Woche."],
    ["rudern","Rudern","Ausdauer am Rudergerät, dazu Rücken und Beine."],
    ["wandern","Wandern und Berge","Ausdauer, starke Beine und trittsichere Füße."],
    ["hindernis","Hindernislauf und Hyrox","Laufen und Kraftausdauer in einer Einheit."],
  ]],
  ["Sport", [
    ["schnell","Schneller und explosiver","Sprünge, Sprints und Schnellkraft."],
    ["fussball","Fußball","Sprints, Beinkraft und Schutz für Knie und Leiste."],
    ["ballsport","Handball, Basketball, Volleyball","Sprungkraft, Schultern und schnelle Richtungswechsel."],
    ["racket","Tennis, Padel, Badminton","Schnelle Beine, Rumpf und gesunde Schultern."],
    ["kampfsport","Kampfsport und Boxen","Runden mit hohem Puls, Rumpf und Schnellkraft."],
    ["klettern","Klettern und Bouldern","Zugkraft, Rumpf und bewegliche Hüften."],
    ["ski","Ski und Snowboard","Beine, Rumpf und Gleichgewicht für die Piste."],
    ["golf","Golf","Beweglicher Rumpf, stabile Hüfte und Gleichgewicht."],
    ["tanzen","Tanzen","Beweglichkeit, Gleichgewicht und Beinkraft."],
    ["reiten","Reiten","Ruhiger Sitz: Rumpf, innere Beine und Gleichgewicht."],
    ["surfen","Surfen und Stand-up-Paddling","Schultern zum Paddeln, Rumpf und Gleichgewicht."],
    ["sporttest","Sporttest für den Beruf","Für Polizei, Feuerwehr oder Bundeswehr: Lauf, Liegestütze, Klimmzüge und Rumpf."],
    ["sportabzeichen","Sportabzeichen","Ausdauer, Kraft, Schnelligkeit und Koordination."],
  ]],
  ["Gesundheit", [
    ["beweglich","Beweglicher werden","Dehnen, Mobilisieren und Yoga."],
    ["spagat","Spagat lernen","Regelmäßig dehnen, mit Kraft in der Hüfte. Das dauert Monate, nie mit Gewalt."],
    ["ruecken","Rücken stärken","Rumpf, Rücken und Po, dazu Lockern."],
    ["haltung","Haltung und Büro","Gegen runde Schultern und langes Sitzen."],
    ["gelenke","Gelenke schonen","Kräftigen ohne Sprünge und mit wenig Druck auf die Gelenke."],
    ["herz","Herz und Kreislauf","Regelmäßig locker in Bewegung. Bei Herzkrankheiten erst ärztlich abklären."],
    ["knochen","Starke Knochen","Krafttraining mit Belastung und Gleichgewicht. Bei Osteoporose erst ärztlich abklären."],
    ["senioren","Fit im Alter","Sicher aufstehen, gehen und stehen: Beinkraft und Gleichgewicht."],
    ["wiedereinstieg","Wieder einsteigen","Sanfter Start nach langer Pause."],
    ["beckenboden","Beckenboden","Ruhige Kraft aus der Tiefe, mit Atmung."],
    ["rueckbildung","Nach der Geburt","Erst nach dem Rückbildungskurs und mit ärztlichem Okay. Ruhiger Aufbau ohne Sprünge."],
  ]],
  ["Ausgleich", [
    ["stress","Stress abbauen","Ruhige Bewegung, Yoga und Atmen."],
    ["schlaf","Besser schlafen","Sanfte Abendeinheiten, die den Puls senken."],
    ["morgen","Morgenroutine","Kurz wach werden: Mobilisieren und etwas Kraft. 10 bis 15 Minuten reichen."],
    ["pause","Aktive Pause","Kurze Einheiten ohne Umziehen und ohne Schwitzen."],
  ]],
  ["Eigenes", [
    ["eigen","Eigenes Ziel","Beschreib dein Ziel in deinen Worten, zum Beispiel einen Wettkampf, eine Reise oder eine Sportart."],
  ]],
];
/** [Kennung, Name, Erklärung, Bereich, ab Niveau, ab Alter] */
const TRAIN_METHODS = [
  ["sets","Klassische Sätze","Alle Sätze einer Übung, dann die nächste.","kraft",1,0],
  ["heavy","Schwere Sätze","Drei bis sechs schwere Wiederholungen mit langen Pausen.","kraft",2,18],
  ["pyramid","Pyramide","12, 10, 8 und 6 Wiederholungen, das Gewicht steigt.","kraft",1,16],
  ["superset","Supersatz","Zwei Übungen direkt hintereinander, dann Pause.","kraft",1,0],
  ["dropset","Dropsatz","Nach dem letzten Satz mit weniger Gewicht gleich weiter.","kraft",2,18],
  ["slow","Langsam","Vier Sekunden senken, eine halten, zügig hoch.","kraft",1,0],
  ["iso","Halteübungen","Position halten und die Spannung nicht verlieren.","kraft",1,0],
  ["circuit","Zirkel","Eine Übung nach der anderen, danach die nächste Runde.","kraft",1,0],
  ["emom","EMOM","Jede Minute eine Aufgabe. Was von der Minute übrig ist, ist Pause.","kraft",1,0],
  ["hiit","HIIT","40 Sekunden Gas geben, 20 Sekunden Pause.","ausdauer",1,0],
  ["tabata","Tabata","Acht Mal 20 Sekunden Vollgas mit 10 Sekunden Pause.","ausdauer",2,16],
  ["amrap","AMRAP","So viele Runden wie möglich, bis die Zeit um ist.","ausdauer",1,0],
  ["zone2","Grundlage","Gleichmäßig und so locker, dass du noch reden kannst.","ausdauer",1,0],
  ["runwalk","Lauf-Geh-Wechsel","Laufen und Gehen im Wechsel, ideal zum Einstieg.","ausdauer",1,0],
  ["intervals","Intervalle","Schnelle Abschnitte mit lockeren Pausen.","ausdauer",1,0],
  ["threshold","Tempo-Einheit","Längere zügige Abschnitte, anstrengend, aber gleichmäßig.","ausdauer",2,0],
  ["fartlek","Fahrtspiel","Das Tempo wechselt spielerisch.","ausdauer",1,0],
  ["long","Lange Einheit","Die längste ruhige Einheit der Woche.","ausdauer",1,0],
  ["stretch","Dehnen","Ruhig in die Dehnung gehen und halten.","beweglich",1,0],
  ["mobility","Mobilisieren","In Bewegung bleiben und die Gelenke lockern.","beweglich",1,0],
  ["yoga","Yoga-Fluss","Haltungen fließend verbinden, ruhig atmen.","beweglich",1,0],
  ["pilates","Pilates","Ruhige Kraft aus der Körpermitte.","beweglich",1,0],
  ["balance","Gleichgewicht","Sicher stehen, auch auf einem Bein.","balance",1,0],
  ["breath","Atmen und Lockern","Puls und Stress senken.","erholung",1,0],
];
const TRAIN = {
  areas: [["kraft","Kraft"],["ausdauer","Ausdauer"],["beweglich","Beweglichkeit"],["balance","Gleichgewicht"],["erholung","Erholung"]],
  parts: [["brust","Brust"],["ruecken","Rücken"],["schultern","Schultern"],["arme","Arme"],["bauch","Bauch"],["beine","Beine"],["po","Po"]],
  splits: [["auto","KI entscheidet"],["ganz","Ganzkörper"],["oberunter","Ober- und Unterkörper"],["ppl","Drücken, Ziehen, Beine"],["split","Einzelne Muskeln"]],
  places: [["zuhause","Zu Hause"],["studio","Studio"],["draussen","Draußen"]],
  gear: [["dumbbell","Kurzhanteln"],["band","Widerstandsband"],["kettlebell","Kettlebell"],["bench","Hantelbank"],["barbell","Langhantel"],["pullupbar","Klimmzugstange"],["dipbar","Dip-Barren"],["medball","Medizinball"],["treadmill","Laufband"],["bike","Ergometer"],["rower","Rudergerät"],["crosstrainer","Crosstrainer"],["stepper","Stepper"]],
  avoid: [["knie","Knie"],["ruecken","Rücken"],["schulter","Schultern"],["handgelenk","Handgelenke"],["nacken","Nacken"],["huefte","Hüfte"],["spruenge","Keine Sprünge"]],
  /** Sportart, Name, nötiges Gerät */
  sports: [["run","Laufen",""],["walk","Gehen",""],["bike","Radfahren",""],["swim","Schwimmen",""],["treadmill","Laufband","treadmill"],["ergo","Ergometer","bike"],["rower","Rudergerät","rower"],["cross","Crosstrainer","crosstrainer"],["stepper","Stepper","stepper"]],
  levels: ["Einsteiger","Geübt","Profi"],
};
// ------------------------------------------------------------ Neue Übungen
/** Beweglichkeit und Gleichgewicht: gibt es nur im Trainingsplan, nicht im Kraft-Logbuch */
const EX_MOB = [
  {"id":"onelegstand","name":"Einbeinstand","muscles":"Füße, Beine, Gleichgewicht","purpose":"Sicherer Stand in jedem Alter","how":["Gewicht auf ein Bein","Das andere Knie bis Hüfthöhe heben","Einen festen Punkt ansehen und halten"],"tip":"Schwerer wird es mit geschlossenen Augen, neben einer Wand.","met":2.5},
  {"id":"standscale","name":"Standwaage","muscles":"Hinterer Oberschenkel, Po, Rücken","purpose":"Gleichgewicht und Kraft zugleich","how":["Auf einem Bein stehen","Oberkörper nach vorn neigen, freies Bein nach hinten heben","Arme nach vorn, Hüfte bleibt gerade"],"tip":"","met":3},
  {"id":"tree","name":"Baum","muscles":"Füße, Beine, Hüfte","purpose":"Ruhe und Gleichgewicht aus dem Yoga","how":["Auf einem Bein stehen","Den anderen Fuß an die Wade oder den Oberschenkel legen, nie ans Knie","Hände über den Kopf, ruhig atmen"],"tip":"","met":2.5},
  {"id":"childpose","name":"Kindhaltung","muscles":"Rücken, Schultern, Hüfte","purpose":"Entspannt den ganzen Rücken","how":["Knien und auf die Fersen setzen","Oberkörper nach vorn ablegen","Arme lang nach vorn, Stirn zum Boden"],"tip":"","met":2},
  {"id":"downdog","name":"Herabschauender Hund","muscles":"Hintere Beine, Waden, Schultern","purpose":"Dehnt die ganze Rückseite","how":["Aus dem Vierfüßlerstand den Po nach oben schieben","Arme und Rücken bilden eine Linie","Fersen abwechselnd zum Boden drücken"],"tip":"Knie dürfen gebeugt bleiben.","met":2.5},
  {"id":"cobra","name":"Kobra","muscles":"Bauch, vordere Schultern, Rücken","purpose":"Öffnet die Brust nach langem Sitzen","how":["Bauchlage, Hände neben der Brust","Brust langsam heben","Schultern weg von den Ohren, Hüfte bleibt am Boden"],"tip":"","met":2.5},
  {"id":"hipflexor","name":"Hüftbeuger dehnen","muscles":"Hüftbeuger, vorderer Oberschenkel","purpose":"Gegen die Folgen von langem Sitzen","how":["Ein Knie auf den Boden, der andere Fuß steht vorn","Hüfte nach vorn schieben","Oberkörper bleibt aufrecht"],"tip":"","met":2},
  {"id":"forwardfold","name":"Vorbeuge im Stehen","muscles":"Hinterer Oberschenkel, Rücken","purpose":"Mehr Beweglichkeit in Beinen und Rücken","how":["Hüftbreit stehen","Aus der Hüfte nach vorn beugen","Kopf und Arme locker hängen lassen"],"tip":"Knie dürfen leicht gebeugt sein.","met":2},
  {"id":"quadstretch","name":"Oberschenkel dehnen","muscles":"Vorderer Oberschenkel","purpose":"Tut gut nach Laufen und Radfahren","how":["Auf einem Bein stehen, bei Bedarf festhalten","Ferse mit der Hand zum Po ziehen","Knie nebeneinander, Hüfte nach vorn"],"tip":"","met":2},
  {"id":"calfstretch","name":"Waden dehnen","muscles":"Waden","purpose":"Beugt verspannten Waden vor","how":["Hände an die Wand","Ein Bein weit nach hinten stellen","Ferse fest auf den Boden drücken"],"tip":"","met":2},
  {"id":"cheststretch","name":"Brust dehnen","muscles":"Brust, vordere Schultern","purpose":"Gegen runde Schultern","how":["Aufrecht stehen","Arme auf Schulterhöhe zur Seite öffnen","Schulterblätter zusammenziehen, Brust heben"],"tip":"","met":2},
  {"id":"pelvictilt","name":"Becken kippen","muscles":"Tiefer Bauch, Beckenboden, unterer Rücken","purpose":"Weckt die tiefen Muskeln und lockert den Rücken","how":["Rückenlage, Füße aufgestellt","Ausatmen und den unteren Rücken sanft zum Boden drücken","Einatmen und wieder lösen"],"tip":"","met":2},
  {"id":"frontsplit","name":"Längsspagat","muscles":"Hüftbeuger, hinterer Oberschenkel","purpose":"Schritt für Schritt zum Spagat","how":["Aus dem Ausfallschritt den vorderen Fuß nach vorn schieben","Mit den Händen abstützen, Hüfte gerade","Nur so tief, wie es ohne Schmerz geht, dann halten"],"tip":"Zwei Kissen oder Bücher unter den Händen helfen.","met":2.5},
  {"id":"straddle","name":"Grätsche im Sitzen","muscles":"Innere Oberschenkel, hintere Beine","purpose":"Bewegliche Hüften für Tanz, Kampfsport und Spagat","how":["Sitzen, Beine weit öffnen","Rücken lang, Knie und Zehen zeigen nach oben","Aus der Hüfte nach vorn neigen und halten"],"tip":"Auf einem Kissen sitzen macht es leichter.","met":2},
  {"id":"legswall","name":"Beine an die Wand","muscles":"Beine, unterer Rücken","purpose":"Entlastet die Beine und beruhigt am Abend","how":["Seitlich an die Wand setzen","Hinlegen und die Beine an der Wand hochlegen","Arme locker ablegen, langsam ausatmen"],"tip":"","met":1.5},
  {"id":"sidebend","name":"Seitneige","muscles":"Seitlicher Bauch, Rücken","purpose":"Macht die Seite lang und beweglich","how":["Hüftbreit stehen, einen Arm nach oben","Langsam zur anderen Seite neigen","Hüfte bleibt in der Mitte"],"tip":"","met":2},
  {"id":"butterfly","name":"Schmetterling","muscles":"Innere Oberschenkel, Hüfte","purpose":"Öffnet die Hüfte","how":["Aufrecht sitzen, Fußsohlen aneinander","Knie locker nach außen sinken lassen","Mit geradem Rücken leicht nach vorn neigen"],"tip":"","met":2},
  {"id":"kneeschest","name":"Knie zur Brust","muscles":"Unterer Rücken, Po","purpose":"Entlastet den unteren Rücken","how":["Rückenlage","Beide Knie zur Brust ziehen","Sanft wiegen und ruhig atmen"],"tip":"","met":2},
  {"id":"deepsquat","name":"Tiefe Hocke","muscles":"Hüfte, Sprunggelenke, Rücken","purpose":"Bewegliche Hüften und Füße","how":["Füße etwas breiter als die Schultern","So tief wie möglich in die Hocke","Brust aufrecht, Fersen am Boden"],"tip":"Kommen die Fersen hoch, ein Buch darunterlegen.","met":2.5},
  {"id":"warrior","name":"Krieger","muscles":"Beine, Hüfte, Schultern","purpose":"Kraft und Ruhe aus dem Yoga","how":["Weiter Schritt, vorderer Fuß zeigt nach vorn","Vorderes Knie beugen, hinteres Bein lang","Arme waagerecht, Blick über die vordere Hand"],"tip":"","met":3},
];
(() => {
  const add = (list, before, items) => { const i = list.findIndex(e => e.id === before); list.splice(i < 0 ? list.length : i, 0, ...items); }, gear = id => EQUIPMENT.find(e => e.id === id).exercises;
  // „Pause“ muss in EX_BODY die letzte bleiben, darauf fällt exercise() zurück
  add(EX_BODY, 'neckroll', [
    {"id":"kneepush","name":"Knie-Liegestütz","muscles":"Brust, Schultern, Trizeps","purpose":"Der leichte Weg zum ersten Liegestütz","how":["Knie auf dem Boden, Hände unter den Schultern","Knie, Hüfte und Schultern bilden eine Linie","Brust zum Boden senken","Kraftvoll hochdrücken"],"tip":"","met":4},
    {"id":"pikepush","name":"Pike-Liegestütz","muscles":"Schultern, Trizeps","purpose":"Starke Schultern ohne Hanteln","how":["Hände und Füße auf dem Boden, Po weit oben","Kopf zwischen den Händen zum Boden senken","Aus den Schultern hochdrücken"],"tip":"Zu schwer? Knie leicht beugen und nur halb senken.","met":6},
    {"id":"sideplank","name":"Seitstütz","muscles":"Seitlicher Bauch, Hüfte","purpose":"Stabile Körpermitte, entlastet den Rücken","how":["Unterarm unter der Schulter","Hüfte heben, bis der Körper gerade ist","Halten, dann Seite wechseln"],"tip":"Zu schwer? Das untere Knie auf dem Boden lassen.","met":4},
    {"id":"deadbug","name":"Käfer","muscles":"Bauch, tiefe Rumpfmuskeln","purpose":"Kräftigt den Bauch und schont den Rücken","how":["Rückenlage, Arme zur Decke, Knie über der Hüfte","Einen Arm und das andere Bein langsam strecken","Unterer Rücken bleibt am Boden","Zurück und Seite wechseln"],"tip":"","met":3.5},
    {"id":"birddog","name":"Vierfüßler diagonal","muscles":"Rücken, Po, Schultern","purpose":"Rücken und Gleichgewicht zugleich","how":["Hände unter den Schultern, Knie unter der Hüfte","Einen Arm und das andere Bein strecken","Kurz halten, Hüfte bleibt gerade","Seite wechseln"],"tip":"","met":3},
    {"id":"legraise","name":"Beinheben","muscles":"Unterer Bauch, Hüftbeuger","purpose":"Kraft für die Körpermitte","how":["Rückenlage, Hände neben dem Po","Gestreckte Beine nach oben heben","Langsam senken, ohne abzulegen"],"tip":"Zieht es im Rücken, die Knie beugen.","met":4},
    {"id":"jumpsquat","name":"Sprungkniebeuge","muscles":"Beine, Po, Waden","purpose":"Schnellkraft für die Beine","how":["In die Kniebeuge gehen","Kraftvoll nach oben springen","Weich auf dem ganzen Fuß landen"],"tip":"","met":8},
    {"id":"sidelunge","name":"Seitlicher Ausfallschritt","muscles":"Beine, Po, innere Schenkel","purpose":"Kräftigt und dehnt die Hüfte","how":["Weiter Stand","Gewicht auf ein Bein, Hüfte nach hinten","Das andere Bein bleibt lang","Zurück und Seite wechseln"],"tip":"","met":5},
    {"id":"skater","name":"Skater-Sprung","muscles":"Beine, Po, Ausdauer","purpose":"Seitliche Kraft und Puls","how":["Seitlich auf ein Bein springen","Das andere Bein schwingt hinter dich","Kurz stabil stehen, dann zurück"],"tip":"","met":8},
    {"id":"hundred","name":"Pilates-Hundert","muscles":"Bauch, Atmung","purpose":"Klassiker aus dem Pilates für die Körpermitte","how":["Rückenlage, Kopf und Schultern heben","Beine schräg nach oben strecken","Gestreckte Arme klein auf und ab bewegen","5 Bewegungen einatmen, 5 ausatmen"],"tip":"Zu schwer? Knie beugen oder den Kopf ablegen.","met":3.5},
    {"id":"splitsquat","name":"Kniebeuge im Ausfallschritt","muscles":"Beine, Po","purpose":"Starke Beine, jede Seite für sich","how":["Weiter Schritt, beide Füße bleiben stehen","Hinteres Knie langsam zum Boden senken","Über den vorderen Fuß hochdrücken","Nach dem Satz Seite wechseln"],"tip":"","met":5},
    {"id":"sitstand","name":"Aufstehen vom Stuhl","muscles":"Beine, Po","purpose":"Kraft für Treppen und Alltag","how":["Vorn auf dem Stuhl sitzen, Füße hüftbreit","Oberkörper nach vorn neigen und aufstehen","Langsam wieder setzen, ohne zu plumpsen"],"tip":"Zu leicht? Arme vor der Brust kreuzen.","met":3},
    {"id":"wallpush","name":"Wand-Liegestütz","muscles":"Brust, Schultern, Trizeps","purpose":"Liegestütz für den sanften Einstieg","how":["Hände auf Schulterhöhe an die Wand","Füße einen Schritt zurück, Körper gerade","Brust zur Wand senken und zurückdrücken"],"tip":"Je weiter die Füße hinten stehen, desto schwerer.","met":3},
    {"id":"hollow","name":"Hollow Hold","muscles":"Bauch, Hüftbeuger","purpose":"Körperspannung für Klimmzüge, Handstand und Turnen","how":["Rückenlage, unterer Rücken fest am Boden","Schultern und gestreckte Beine knapp heben","Arme lang nach hinten, Spannung halten"],"tip":"Zu schwer? Knie beugen oder Arme nach vorn nehmen.","met":4},
    {"id":"bearcrawl","name":"Bärengang","muscles":"Rumpf, Schultern, Beine","purpose":"Ganzer Körper und Koordination","how":["Vierfüßlerstand, Knie knapp über dem Boden","Eine Hand und den anderen Fuß zugleich vorsetzen","Rücken bleibt flach, kleine Schritte"],"tip":"","met":6},
    {"id":"shadowbox","name":"Schattenboxen","muscles":"Schultern, Rumpf, Ausdauer","purpose":"Hoher Puls ganz ohne Geräte","how":["Ein Fuß vorn, Knie locker, Hände am Kinn","Abwechselnd gerade nach vorn schlagen","Rumpf mitdrehen, Hand schnell zurück zum Kinn"],"tip":"","met":6},
    {"id":"wallhand","name":"Handstand an der Wand","muscles":"Schultern, Rumpf, Arme","purpose":"Der Weg zum freien Handstand","how":["Hände schulterbreit, eine Handlänge vor der Wand","Mit Schwung ein Bein nach dem anderen an die Wand bringen","Arme gestreckt, Bauch und Po fest, ruhig atmen","Ein Bein nach dem anderen wieder absetzen"],"tip":"Sorge für freien Platz. Zu schwer? Mit dem Bauch zur Wand die Füße nur halb hochlaufen.","met":4},
  ]);
  add(gear('dumbbell'), null, [
    {"id":"db_floor","name":"Bodendrücken","muscles":"Brust, Trizeps","purpose":"Brusttraining ganz ohne Bank","how":["Rückenlage, Füße aufgestellt","Hanteln über der Brust hochdrücken","Senken, bis die Oberarme den Boden berühren"],"tip":"","met":4},
    {"id":"db_bench","name":"Kurzhantel-Bankdrücken","muscles":"Brust, Trizeps, Schultern","purpose":"Kräftige Brust auf beiden Seiten gleich","how":["Rücken auf die Bank, Füße fest am Boden","Hanteln neben der Brust senken","Nach oben drücken"],"tip":"","met":5},
    {"id":"db_hammer","name":"Hammer-Curl","muscles":"Bizeps, Unterarm","purpose":"Kräftige Arme und Griffkraft","how":["Hanteln neben dem Körper, Daumen zeigen nach vorn","Zur Schulter beugen, Ellbogen bleiben am Körper","Langsam ablassen"],"tip":"","met":3.5},
    {"id":"db_incline","name":"Schrägbankdrücken","muscles":"Obere Brust, Schultern, Trizeps","purpose":"Für den oberen Teil der Brust","how":["Lehne der Bank auf etwa 30 Grad stellen","Hanteln neben der oberen Brust senken","Nach oben drücken"],"tip":"","met":5},
    {"id":"db_shrug","name":"Schulterheben","muscles":"Nacken, oberer Rücken","purpose":"Kräftiger Nacken","how":["Hanteln neben dem Körper","Schultern gerade nach oben ziehen, kurz halten","Langsam senken, ohne zu kreisen"],"tip":"","met":3.5},
    {"id":"db_calf","name":"Wadenheben mit Hanteln","muscles":"Waden","purpose":"Stärkere Waden für Sprung und Lauf","how":["Hanteln neben dem Körper","Auf die Zehenspitzen, oben kurz halten","Langsam absenken"],"tip":"","met":3.5},
    {"id":"db_split","name":"Bulgarische Kniebeuge","muscles":"Beine, Po","purpose":"Viel Kraft in jedem Bein","how":["Hinteren Fuß auf der Bank ablegen","Mit den Hanteln gerade nach unten senken","Über den vorderen Fuß hochdrücken","Nach dem Satz Seite wechseln"],"tip":"Erst ohne Hanteln üben.","met":5.5},
    {"id":"db_thruster","name":"Thruster","muscles":"Beine, Schultern, Trizeps","purpose":"Ganzer Körper in einer Bewegung","how":["Hanteln auf den Schultern, tief in die Kniebeuge","Kraftvoll aufstehen","Den Schwung nutzen und die Hanteln über den Kopf drücken"],"tip":"","met":8},
    {"id":"db_carry","name":"Farmer’s Walk","muscles":"Griff, Rumpf, Rücken","purpose":"Tragekraft für Alltag und Sport","how":["In jede Hand eine schwere Hantel","Aufrecht stehen, Schultern nach hinten","Mit kleinen, ruhigen Schritten gehen"],"tip":"","met":5},
    {"id":"db_lateral","name":"Seitheben","muscles":"Schultern","purpose":"Breitere Schultern","how":["Hanteln neben dem Körper","Arme seitlich bis Schulterhöhe heben","Langsam senken"],"tip":"Lieber leicht und sauber als schwer mit Schwung.","met":3.5},
    {"id":"db_rdl","name":"Rumänisches Kreuzheben","muscles":"Hinterer Oberschenkel, Po, Rücken","purpose":"Kräftigt die ganze Rückseite","how":["Knie leicht gebeugt, Hanteln vor den Oberschenkeln","Hüfte weit nach hinten schieben, Rücken gerade","Bis Mitte Schienbein, dann aufrichten"],"tip":"","met":5},
    {"id":"db_lunge","name":"Ausfallschritt mit Hanteln","muscles":"Beine, Po","purpose":"Starke Beine und guter Stand","how":["Hanteln neben dem Körper","Großer Schritt nach vorn, hinteres Knie zum Boden","Zurückdrücken, Seite wechseln"],"tip":"","met":5.5},
    {"id":"db_tri","name":"Trizepsdrücken über Kopf","muscles":"Trizeps","purpose":"Kräftige Oberarme","how":["Eine Hantel mit beiden Händen über den Kopf","Hinter den Kopf senken, Ellbogen bleiben oben","Wieder strecken"],"tip":"","met":3.5},
  ]);
  add(gear('barbell'), null, [
    {"id":"bb_curl","name":"Langhantel-Curl","muscles":"Bizeps","purpose":"Der Klassiker für dicke Oberarme","how":["Stange schulterbreit von unten greifen","Zur Brust beugen, Ellbogen bleiben am Körper","Langsam ablassen"],"tip":"Ohne Schwung aus dem Rücken.","met":3.5},
    {"id":"bb_ohp","name":"Überkopfdrücken mit Langhantel","muscles":"Schultern, Trizeps, Rumpf","purpose":"Die große Übung für starke Schultern","how":["Stange auf den vorderen Schultern","Bauch und Po fest anspannen","Gerade über den Kopf drücken, langsam zurück"],"tip":"","met":5},
    {"id":"bb_front","name":"Frontkniebeuge","muscles":"Vorderer Oberschenkel, Po, Rumpf","purpose":"Kniebeuge mit aufrechtem Rücken","how":["Stange vorn auf den Schultern, Ellbogen hoch","Aufrecht tief in die Hocke","Über den ganzen Fuß hochdrücken"],"tip":"Nur mit sauberer Technik und Sicherheitsablage.","met":6},
    {"id":"bb_row","name":"Langhantel-Rudern","muscles":"Rücken, Bizeps","purpose":"Kräftiger Rücken","how":["Oberkörper vorgeneigt, Rücken gerade","Stange zum Bauch ziehen","Kontrolliert ablassen"],"tip":"","met":5},
    {"id":"bb_hip","name":"Hip Thrust","muscles":"Po, hinterer Oberschenkel","purpose":"Die stärkste Übung für den Po","how":["Schulterblätter auf die Bank, Stange auf der Hüfte","Hüfte heben, bis der Körper gerade ist","Oben Po anspannen, langsam ab"],"tip":"Eine Polsterung um die Stange legen.","met":5},
  ]);
  add(gear('cable'), null, [
    {"id":"cable_curl","name":"Kabel-Curl","muscles":"Bizeps","purpose":"Gleichmäßiger Zug auf den Bizeps","how":["Griff an der unteren Rolle fassen","Zur Schulter beugen, Ellbogen bleiben am Körper","Langsam ablassen"],"tip":"","met":3.5},
    {"id":"cable_kick","name":"Kickback am Kabel","muscles":"Po, hinterer Oberschenkel","purpose":"Trifft gezielt den Po","how":["Schlaufe um den Knöchel, am Gerät festhalten","Bein gestreckt nach hinten führen, Po anspannen","Langsam zurück, dann Seite wechseln"],"tip":"","met":3.5},
    {"id":"cable_face","name":"Face Pull","muscles":"Hintere Schulter, oberer Rücken","purpose":"Gesunde Schultern und gute Haltung","how":["Seil auf Kopfhöhe greifen","Zum Gesicht ziehen, Ellbogen hoch","Schulterblätter zusammen, langsam zurück"],"tip":"","met":3.5},
  ]);
  add(gear('band'), null, [
    {"id":"band_row","name":"Rudern mit Band","muscles":"Rücken, Bizeps","purpose":"Rückentraining für zu Hause","how":["Mit langen Beinen sitzen, Band um die Füße","Griffe zum Bauch ziehen","Schulterblätter zusammen, langsam zurück"],"tip":"","met":3.5},
  ]);
  add(gear('bench'), 'bench_step', [
    {"id":"declinepush","name":"Liegestütz mit Füßen hoch","muscles":"Obere Brust, Schultern, Trizeps","purpose":"Schwerer als der normale Liegestütz","how":["Füße auf die Bank, Hände unter den Schultern","Körper bleibt gerade wie ein Brett","Brust zum Boden senken und hochdrücken"],"tip":"","met":6},
    {"id":"boxjump","name":"Sprung auf die Box","muscles":"Beine, Po, Waden","purpose":"Sprungkraft und Schnelligkeit","how":["Schulterbreit vor einer stabilen Box oder Bank stehen","Arme schwingen und mit beiden Füßen hochspringen","Weich landen, aufrichten und heruntersteigen"],"tip":"Erst mit niedriger Höhe üben, die Box darf nicht wackeln.","met":8},
  ]);
})();
// ------------------------------------------------------------ Menü und Zeichen
DEST.PLAN.kw = "trainingsplan couch 5k gym einsteiger wochenplan";
DEST.F_TRAINING.kids.splice(DEST.F_TRAINING.kids.indexOf('TRAINING') + 1, 0, 'KIPLAN');
(() => { // gleich hinter „Training“, damit die Suche ihn vor den fertigen Plänen zeigt
  const l = Object.entries(DEST);
  l.splice(l.findIndex(([k]) => k === 'TRAINING') + 1, 0, ['KIPLAN', { id: 'KIPLAN', title: 'Trainingsplan', icon: 'auto_awesome', color: '#FF5E3A', kw: "ki trainingsplan plan erstellen workout kraft ausdauer beweglichkeit dehnen yoga pilates hiit tabata zirkel intervalle supersatz gleichgewicht wochenplan muskelaufbau abnehmen bodybuilding dreikampf calisthenics klimmzug liegestütz halbmarathon marathon triathlon trainingsziel spagat handstand haltung beckenboden", pro: false, kids: [] }]);
  l.forEach(([k, v]) => { delete DEST[k]; DEST[k] = v; });
})();
ICONS.bike = '<g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12.6a3.9 3.9 0 1 0 0.01 0zM18.5 12.6a3.9 3.9 0 1 0 0.01 0zM5.5 16.5L8.8 9.2H15.6L11.6 16.5H5.5M8.8 9.2L11.6 16.5M18.5 16.5L15 6.3H17.6M7.2 6.9H10"/></g>';
ICONS.waves = '<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.4c1.6 0 1.6 -1.4 3.2 -1.4s1.6 1.4 3.2 1.4 1.6 -1.4 3.1 -1.4 1.6 1.4 3.2 1.4 1.6 -1.4 3.2 -1.4 1.6 1.4 3.1 1.4M2.5 12.7c1.6 0 1.6 -1.4 3.2 -1.4s1.6 1.4 3.2 1.4 1.6 -1.4 3.1 -1.4 1.6 1.4 3.2 1.4 1.6 -1.4 3.2 -1.4 1.6 1.4 3.1 1.4M2.5 18c1.6 0 1.6 -1.4 3.2 -1.4s1.6 1.4 3.2 1.4 1.6 -1.4 3.1 -1.4 1.6 1.4 3.2 1.4 1.6 -1.4 3.2 -1.4 1.6 1.4 3.1 1.4"/></g>';
