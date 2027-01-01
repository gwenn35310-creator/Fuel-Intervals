/* exos-base.js : la grande liste d'exercices, pour noter une séance en tapant quelques lettres.
   exos.js garde ceux que le bilan et les propositions utilisent. Ici s'ajoutent leurs variantes et tous les autres.
   Une ligne par exercice : clé | nom | mouvement | genre | muscles visés | muscles qui aident | options | autres noms, séparés par « ; ».
   Options : u une jambe ou un bras à la fois, h deux haltères, c poids du corps, m une seule articulation, puis les zones sollicitées (genou, dos, hanche, epaule, cheville, ischio, coude).
   « +clé | autres noms » complète un exercice de exos.js. Deux exercices ne partagent jamais un nom : essais/exos.cjs le vérifie. */
(function (racine) {
'use strict';
const LISTE = `
# Ceux de exos.js : leurs autres noms
+squat|back squat;squat barre;squat arriere;squat nuque;high bar squat;low bar squat;squat complet;squat lourd
+squat_av|front squat;squat clavicules;squat barre devant
+demi_squat|half squat;quart de squat;demi squat barre
+squat_guide|squat smith;squat a la smith machine;squat au cadre guide;smith machine squat;squat machine
+hack|hack squat machine
+presse|leg press;presse inclinee;presse horizontale;presse jambes;presse a jambes;presse cuisses;presse pieds hauts;presse pieds serres
+presse_1j|leg press une jambe;single leg press;presse unilaterale
+goblet|squat goblet;squat kettlebell;squat kettlebell devant;squat haltere devant;goblet
+squat_pdc|air squat;squat sans charge;squat poids du corps;bodyweight squat
+spanish|squat espagnol;spanish squat isometrique
+leg_ext|leg extension machine;extension des jambes;extension de jambes;machine quadriceps;leg extensions
+fente|lunge;lunges;fentes halteres;fentes barre
+fente_arr|reverse lunge;fentes en arriere;fente arriere;fentes arriere alternees;rear lunge
+fente_march|walking lunge;walking lunges;fentes en marchant;fente marchee
+bulgare|bulgarian split squat;split squat bulgare;squat bulgare;fente bulgare;fentes bulgares halteres
+split_squat|fentes statiques;fente fixe;split squat halteres;fentes sur place
+step_up|step up;montees sur box;montees sur banc;montees sur caisse;step up halteres
+rdl|rdl barre;romanian deadlift;souleve roumain;souleve roumain barre;souleve de terre jambes tendues;sdt roumain;stiff leg deadlift
+rdl_h|rdl halteres;souleve roumain halteres;dumbbell romanian deadlift;dumbbell rdl
+rdl_1j|rdl une jambe;single leg rdl;single leg deadlift;single leg romanian deadlift;souleve de terre une jambe;rdl unilateral;souleve de terre roumain une jambe
+sdt|deadlift;souleve de terre barre;souleve conventionnel;conventional deadlift;sdt
+trapbar|trap bar deadlift;souleve de terre trap bar;hex bar deadlift;souleve barre hexagonale;trap bar
+hip_thrust|hip thrust barre;barbell hip thrust;hip thrust machine;hip thrust lourd;pousse de hanches;souleve de hanches;glute drive
+hip_thrust_1j|single leg hip thrust;hip thrust unilateral;hip thrust une jambe au sol
+pont|glute bridge;pont de hanches;releve de bassin;pont fessier barre
+hyperext|back extension;extension au banc a lombaires;banc a lombaires;hyperextension;extensions lombaires;banc romain;hyperextensions
+leg_curl|leg curl machine;machine ischios;leg curls;flexion des jambes
+nordic|nordic curl;nordic hamstring curl;nordics;nordic ischios;excentrique ischios
+mollet|standing calf raise;mollets debout machine;mollets machine;mollets;calf raise;extensions mollets debout;mollets barre;mollets smith
+mollet_assis|seated calf raise;mollets assis machine;soleaire machine;machine a soleaire;soleaire assis
+mollet_1j|single leg calf raise;mollet unilateral;mollets unilateral;mollets sur une jambe
+soleaire|soleus isometrique;soleaire tenu;soleus hold;isometrie soleaire
+tibial|tibialis raises;tibialis raise;tibialis;releves de pointes;toe raise;tibial contre le mur
+adducteur|hip adduction machine;machine a adducteurs;adduction machine;adducteurs machine;adducteurs;lever seated hip adduction
+abducteur|hip abduction machine;machine a abducteurs;abduction machine;abducteurs machine;abducteurs;lever seated hip abduction
+copenhague|copenhagen;copenhague;planche copenhague;gainage copenhague
+dc|bench press;developpe couche barre;barbell bench press;bench;developpe couche lourd
+dc_h|dumbbell bench press;developpe couche avec halteres;developpe halteres;developpe plat halteres
+di|incline bench press;developpe incline barre;incline barbell press
+di_h|incline dumbbell press;developpe incline avec halteres;developpe couche incline halteres
+chest_press|developpe couche machine;chest press;chest press machine;developpe assis machine;developpe machine convergente;presse a pectoraux
+pompe|push up;push ups;pompe;pompes classiques;pompes au sol;pushups
+pompe_explo|clap push up;pompes claquees;plyometric push up;pompes pliometriques;pompes sautees
+dips|dips barres paralleles;chest dips;dips lestes;dips triceps
+ecarte|chest fly;ecarte;ecarte pectoraux
+dm|military press;developpe militaire barre;overhead press;developpe epaules barre;strict press;ohp
+dm_h|dumbbell shoulder press;developpe epaules halteres;developpe assis halteres;developpe halteres assis;seated dumbbell press;alternate shoulder press;alternate side press;developpe epaules alterne
+push_press|push press barre;developpe avec elan
+push_press_h|dumbbell push press;push press avec halteres
+landmine|landmine press un bras;developpe landmine;presse landmine
+elev_lat|lateral raise;lateral raises;elevation laterale;elevations laterales halteres;elevation laterale halteres
+elev_front|front raise;elevations frontales;elevation frontale;elevations frontales halteres;front raise alterne;standing alternate raise
+face_pull|face pull poulie;face pull corde;tirage visage
+reverse_fly|reverse fly;oiseau halteres;rear delt fly;ecarte arriere;elevations buste penche;deltoide posterieur halteres;rear fly;one arm rear delt fly
+rot_ext|external rotation;rotation externe;rotation externe elastique;rotation externe poulie;coiffe des rotateurs elastique
+scap|scapular push up;scapular push ups;scap push up;pompe scapulaire
+traction|pull up;pull ups;traction pronation;tractions pronation;tractions lestees;tractions barre fixe;traction lestee;tractions larges
+tirage_v|lat pulldown;tirage poitrine;tirage poulie haute;tirage vertical large;tirage vertical pronation;lat pull down;pulldown;bar lateral pulldown;lateral pulldown;tirage nuque;rear pulldown
+tirage_v1|single arm lat pulldown;tirage vertical unilateral
+pullover|straight arm pulldown;pull over poulie;tirage bras tendus;pull over a la poulie haute;pullover poulie;lat pushdown;cable standing lat pushdown
+rowing|barbell row;bent over row;rowing barre buste penche;tirage buste penche;rowing penche
+low_row|seated cable row;tirage horizontal poulie;tirage assis;rowing assis poulie;tirage poulie basse;rowing poulie basse;low row
+low_row1|single arm cable row;tirage horizontal unilateral;rowing poulie un bras
+rowing_1|one arm dumbbell row;rowing haltere;rowing haltere un bras;rowing unilateral;dumbbell row;rowing kettlebell;bucheron haltere
+rowing_app|chest supported row;rowing banc incline;rowing sur banc incline;rowing poitrine en appui;incline row;dumbbell incline row;rowing halteres banc incline
+rowing_lm|landmine row;rowing a la landmine
+tirage_el|rowing elastique;resistance band row;tirage horizontal elastique;tirage avec elastique
+curl|biceps curl;curls;curl;flexion des bras
+triceps|extensions triceps;triceps extension;triceps
+planche|gainage;plank;front plank;gainage ventral;gainage face;planche ventrale;planche avant bras;gainage planche
+planche_lat|side plank;gainage lateral;gainage oblique;planche sur le cote
+deadbug|dead bugs;deadbug;scarabee
+pallof|pallof;anti rotation poulie;pallof elastique;pallof press isometrique
+abwheel|ab wheel;ab roller;roulette abdos;ab rollout;roue abdos;wheel rollout;roulette abdominale
+situp|abdominaux;abdos au sol
+farmer|farmer walk;farmer carry;farmers walk;farmer s walk;marche avec halteres;farmer
+box_jump|saut sur box;sauts sur caisse;saut sur caisse
+broad_jump|standing long jump;saut horizontal;sauts en longueur
+squat_jump|jump squat;squat saute;saut vertical;countermovement jump;cmj;squats sautes
+drop_jump|depth jump;saut en contrebas;drop jumps
+pogo|pogo jumps;pogo jump;rebonds chevilles;petits rebonds
+bond_lat|lateral bound;skater jump;saut du patineur;sauts patineur;skaters;bond lateral
+fente_saut|jumping lunge;split jump;fentes jump;fente sautee
+trapbar_jump|trap bar jump;sauts trap bar;saut leste trap bar
+saut|plyometrie;sauts;jumps
+clean|power clean;hang clean;epaule debout;epaule barre;hang power clean;clean
+swing|kettlebell swings;swing russe;swing kettlebell;russian swing;balancier kettlebell;kb swing
+mb_slam|medicine ball slam;ball slam;slam ball;slams
+mb|lancer medecine ball;chest pass medecine ball;lancer poitrine medecine ball;medicine ball throw;passe poitrine medecine ball
+burpee|burpee;burpees controles
+cardio|echauffement cardio;finisher cardio;course
+mob|mobilite generale;mobilite articulaire;mobilite globale;echauffement articulaire;mobility
# Squat et presse
box_squat|Box squat|squat|force|quad fessier|ischio lombaire|genou dos|squat sur box;squat sur caisse;squat sur banc
squat_pause|Squat avec pause|squat|force|quad fessier|lombaire|genou dos|pause squat;squat pause;squat temps d'arret
squat_zercher|Squat Zercher|squat|force|quad fessier|abdo hautdos|genou dos|zercher squat;zercher
squat_ohs|Squat bras tendus|squat|force|quad fessier|epaule abdo|genou epaule|overhead squat;squat d'arrache;squat barre au dessus de la tete
squat_sumo|Squat sumo|squat|force|fessier adducteur quad|ischio|genou hanche|sumo squat;plie squat;squat jambes ecartees;dumbbell sumo squat;kettlebell sumo squat
squat_ssb|Squat barre safety|squat|force|quad fessier|lombaire hautdos|genou dos|safety bar squat;ssb squat;squat ssb
squat_h|Squat haltères|squat|force|quad fessier|adducteur|h genou|dumbbell squat;squat avec halteres;squat halteres aux cotes
squat_landmine|Squat landmine|squat|force|quad fessier|abdo|genou|landmine squat
squat_belt|Belt squat|squat|force|quad fessier|adducteur|genou|squat a la ceinture;squat ceinture
squat_talons|Squat talons surélevés|squat|force|quad|fessier|genou|heels elevated squat;cyclist squat;squat cycliste;squat talons releves
pendulum|Pendulum squat|squat|force|quad|fessier|genou|squat pendulaire
squat_v|V-squat|squat|force|quad fessier|adducteur|genou|v squat machine;squat machine en v
sissy|Sissy squat|squat|force|quad||c genou|sissy
chaise|Chaise contre le mur|squat|iso|quad|fessier|c genou|wall sit;chaise;la chaise;chaise murale;chaise isometrique
squat_trx|Squat au TRX|squat|force|quad fessier||c genou|trx squat;squat sangles;squat suspension
squat_ballon|Squat ballon au mur|squat|force|quad fessier||c genou|swiss ball squat;squat contre ballon
squat_iso|Squat isométrique|squat|iso|quad fessier||genou|isometric squat;squat tenu;squat statique
squat_pin|Squat départ arrêté|squat|force|quad fessier|lombaire|genou dos|pin squat;anderson squat;squat depuis les taquets
nordic_quad|Nordic inversé|squat|force|quad|abdo|c genou|reverse nordic;reverse nordic curl;nordic quadriceps
leg_ext_iso|Leg extension isométrique|squat|iso|quad||genou|isometrie quadriceps;leg extension tenu;extension de jambe isometrique
traineau|Poussée de traîneau|squat|force|quad fessier|mollet|genou|sled push;prowler;pousser le traineau;poussee prowler;traineau
traineau_ar|Traîneau en marche arrière|squat|force|quad|mollet|genou|backward sled drag;marche arriere traineau;reverse sled drag
marche_arr|Marche arrière sur tapis|squat|force|quad|mollet|c genou|backward walking;marche arriere;marche a reculons
# Hanche et chaîne arrière
sdt_sumo|Soulevé de terre sumo|charniere|force|fessier adducteur quad|ischio lombaire hautdos|dos hanche|sumo deadlift;souleve sumo;sdt sumo
sdt_deficit|Soulevé de terre en déficit|charniere|force|fessier ischio lombaire|quad hautdos|dos|deficit deadlift;souleve en deficit
sdt_h|Soulevé de terre haltères|charniere|force|fessier ischio|quad lombaire|h dos|dumbbell deadlift;souleve de terre avec halteres
sdt_kb|Soulevé de terre kettlebell|charniere|force|fessier ischio|quad lombaire|dos|kettlebell deadlift;souleve kettlebell
sdt_pause|Soulevé de terre avec pause|charniere|force|fessier ischio lombaire|quad hautdos|dos|paused deadlift;souleve pause
rack_pull|Rack pull|charniere|force|lombaire hautdos fessier|ischio|dos|souleve de terre partiel;block pull;souleve depuis blocs;souleve partiel
good_morning|Good morning|charniere|force|ischio lombaire|fessier|dos ischio|good mornings;flexion avant barre;bonjour
pull_through|Pull-through à la poulie|charniere|force|fessier ischio|lombaire|dos|cable pull through;pull through;tirage entre les jambes
rdl_landmine|Soulevé roumain landmine|charniere|force|ischio fessier|lombaire|dos ischio|landmine rdl;rdl landmine
rdl_el|Soulevé roumain élastique|charniere|force|ischio fessier|lombaire|c dos ischio|band rdl;rdl elastique
hip_thrust_el|Hip thrust élastique|charniere|force|fessier|abducteur ischio|c hanche|banded hip thrust;pont fessier elastique;hip thrust avec elastique
hip_thrust_iso|Hip thrust isométrique|charniere|iso|fessier|ischio|hanche|hip thrust tenu;hip thrust hold;pont fessier tenu
pont_marche|Pont fessier avec marche|charniere|force|fessier|ischio abdo|c u|marching glute bridge;glute bridge march;pont marche
frog_pump|Frog pump|charniere|force|fessier|adducteur|c hanche|pont grenouille;frog pumps
reverse_hyper|Extension de hanches inversée|charniere|force|fessier ischio|lombaire|dos|reverse hyper;reverse hyperextension;hyperextension inversee
kickback_p|Kickback à la poulie|charniere|force|fessier|ischio|u m hanche|cable kickback;glute kickback;extension de hanche poulie;kickback fessier
donkey_kick|Donkey kick|charniere|force|fessier|abdo|u c m|donkey kicks;kickback au sol;extension de hanche quatre pattes;kicks leg bent
hyperext_iso|Extension lombaire tenue|charniere|iso|lombaire|fessier ischio|c dos|back extension hold;sorensen;biering sorensen;hyperextension tenue
superman|Superman|charniere|force|lombaire|fessier|c dos|supermans;extension du dos au sol
arch|Superman tenu|charniere|iso|lombaire|fessier|c dos|arch hold;arch body hold;gainage dorsal
jefferson|Jefferson curl|charniere|force|lombaire ischio||dos ischio|enroulement vertebral;jefferson
traineau_tire|Tirage de traîneau|charniere|force|fessier ischio|mollet hautdos||sled drag;sled pull;tirer le traineau
charniere_mob|Charnière de hanche au bâton|charniere|mob||||hip hinge;flexion de hanche au baton
kickback_m|Extension de hanche machine|charniere|force|fessier|ischio|u m hanche|machine a fessiers;fessiers machine;lever standing hip extension;glute machine
superman_tire|Superman avec tirage|charniere|force|lombaire hautdos|fessier|c dos|superman row;superman tirage serviette
# Une jambe
fente_av|Fentes avant|unilateral|force|quad fessier|ischio adducteur|u genou|forward lunge;fente avant;fentes en avant
fente_lat|Fentes latérales|unilateral|force|quad fessier adducteur|abducteur|u genou hanche|side lunge;lateral lunge;fente laterale
fente_croisee|Fentes croisées|unilateral|force|fessier quad|abducteur adducteur|u genou hanche|curtsy lunge;fente reverence;fente croisee
fente_deficit|Fentes arrière en déficit|unilateral|force|fessier quad|ischio adducteur|u genou|deficit reverse lunge;fentes en deficit
fente_landmine|Fentes landmine|unilateral|force|quad fessier|ischio adducteur|u genou|landmine lunge
split_iso|Split squat isométrique|unilateral|iso|quad fessier|adducteur|u genou|split squat hold;fente tenue;fente isometrique
cosaque|Squat cosaque|unilateral|force|adducteur quad fessier||u genou hanche|cossack squat;cosaque
pistol|Pistol squat|unilateral|force|quad fessier|abdo|u c genou|pistol;squat une jambe
squat_1j|Squat une jambe sur box|unilateral|force|quad fessier|abducteur|u c genou|single leg box squat;single leg squat;squat une jambe assiste
skater|Skater squat|unilateral|force|quad fessier|abducteur|u c genou|shrimp squat;squat patineur
step_down|Step-down|unilateral|force|quad fessier|abducteur|u c genou|step down;eccentric step down;descente de marche;descentes excentriques
step_up_lat|Step-up latéral|unilateral|force|quad fessier|abducteur|u genou|lateral step up;montees laterales sur box
step_up_explo|Step-up explosif|unilateral|puissance|quad fessier|mollet|u genou|explosive step up;step up saute;power step up
rdl_b|Soulevé roumain B-stance|unilateral|force|ischio fessier|lombaire|u dos ischio|kickstand rdl;b stance rdl;rdl b stance
hip_thrust_b|Hip thrust B-stance|unilateral|force|fessier|ischio|u hanche|b stance hip thrust;kickstand hip thrust
pont_1j|Pont fessier une jambe|unilateral|force|fessier|ischio|u c|single leg glute bridge;pont une jambe;pont unilateral
leg_ext_1j|Leg extension une jambe|unilateral|force|quad||u m genou|single leg extension;leg extension unilateral
avion|Avion sur une jambe|unilateral|force|fessier abducteur|ischio|u c hanche|hip airplane;avion;airplane
bulgare_saut|Fentes bulgares sautées|saut|saut|quad fessier|mollet|u c genou|bulgarian split jump
# Flexion du genou
leg_curl_assis|Leg curl assis|ischio|force|ischio||m ischio|seated leg curl;leg curl machine assis
leg_curl_couche|Leg curl allongé|ischio|force|ischio|mollet|m ischio|lying leg curl;leg curl couche
leg_curl_debout|Leg curl debout|ischio|force|ischio||u m ischio|standing leg curl
leg_curl_1j|Leg curl une jambe|ischio|force|ischio||u m ischio|single leg curl;leg curl unilateral
leg_curl_ballon|Leg curl sur ballon|ischio|force|ischio fessier|abdo|c ischio|swiss ball leg curl;stability ball hamstring curl;leg curl swiss ball
leg_curl_glisse|Leg curl glissé|ischio|force|ischio fessier|abdo|c ischio|slider leg curl;leg curl serviette;sliding leg curl
leg_curl_el|Leg curl élastique|ischio|force|ischio||c m ischio|band leg curl;leg curl avec elastique
leg_curl_h|Leg curl avec haltère|ischio|force|ischio||m ischio|dumbbell leg curl;dumbbell lying hamstring curl;lying femoral;leg curl haltere entre les pieds
ghr|Glute-ham raise|ischio|force|ischio fessier|mollet lombaire|c ischio|glute ham raise;ghr;releve ischio fessiers
razor|Razor curl|ischio|force|ischio|fessier|c ischio|razor
nordic_assiste|Nordic assisté|ischio|force|ischio||c ischio|assisted nordic;nordic assiste elastique
ischio_iso|Pont ischios tenu|ischio|iso|ischio|fessier|c ischio|hamstring bridge hold;isometrie ischios;pont ischio jambiers
# Mollets et chevilles
mollet_presse|Mollets à la presse|mollets|force|mollet||m cheville|calf press;leg press calf raise;mollets presse
mollet_pdc|Mollets au poids du corps|mollets|force|mollet||c m cheville|bodyweight calf raise;montees sur pointes;mollets sans charge
mollet_exc|Mollets excentriques|mollets|force|mollet||u c m cheville|eccentric calf raise;eccentric heel drop;alfredson;protocole alfredson
mollet_iso|Mollets isométriques|mollets|iso|mollet||cheville|calf raise hold;isometrie mollets;mollets tenus
mollet_donkey|Mollets donkey|mollets|force|mollet||m cheville|donkey calf raise
soleaire_dyn|Soléaire genou fléchi|mollets|force|mollet||m cheville|bent knee calf raise;soleus raise;soleaire debout;mollets genou flechi
marche_pointes|Marche sur pointes|mollets|force|mollet||c m cheville|toe walk;marche sur la pointe des pieds
marche_talons|Marche sur talons|mollets|force|tibial||c m cheville|heel walk;marche sur les talons
tibial_bar|Tibial à la barre|mollets|force|tibial||m cheville|tib bar;tibialis bar;tibial machine
cheville_ever|Éversion de cheville, élastique|mollets|mob|||cheville|ankle eversion;peroniers elastique;renforcement cheville elastique
pied_court|Pied court|mollets|mob|||cheville|short foot;renforcement voute plantaire
orteils|Flexion des orteils|mollets|mob|||cheville|toe curls;serviette orteils
equilibre|Équilibre sur une jambe|mollets|mob|||cheville|single leg balance;proprioception;equilibre une jambe;stabilite cheville
# Adducteurs, abducteurs, fléchisseurs
adduction_p|Adduction à la poulie|hanche|force|adducteur||u m hanche|cable hip adduction;adducteurs poulie
adduction_el|Adduction élastique|hanche|force|adducteur||u c m hanche|band hip adduction;adducteurs elastique
abduction_p|Abduction à la poulie|hanche|force|abducteur|fessier|u m hanche|cable hip abduction;abducteurs poulie
abduction_c|Abduction allongé sur le côté|hanche|force|abducteur|fessier|u c m hanche|side lying leg raise;side lying hip abduction;leve de jambe laterale
clamshell|Clamshell|hanche|force|abducteur|fessier|u c m hanche|clam shell;coquillage;clamshells;l'huitre
monster_walk|Monster walk|hanche|force|abducteur|fessier|c m hanche|lateral band walk;marche laterale elastique;pas chasses elastique;x band walk;crab walk elastique
fire_hydrant|Fire hydrant|hanche|force|abducteur fessier||u c m hanche|fire hydrants;abduction quatre pattes
squeeze|Adducteurs, ballon serré|hanche|iso|adducteur||c hanche|adductor squeeze;ball squeeze;squeeze adducteurs
copenhague_court|Copenhagen genou fléchi|hanche|iso|adducteur|abdo|u c hanche|short copenhagen;copenhagen court
copenhague_dyn|Copenhagen dynamique|hanche|force|adducteur|abdo|u c hanche|copenhagen adduction;copenhagen avec montees
hip_hike|Bascule du bassin sur marche|hanche|force|abducteur|fessier|u c m hanche|hip hike;pelvic drop
flexion_hanche|Flexion de hanche à la poulie|hanche|force|psoas|quad|u m hanche|cable hip flexion;montee de genou poulie;psoas poulie
flexion_hanche_el|Flexion de hanche élastique|hanche|force|psoas|abdo|u c m hanche|banded hip flexion;psoas march;psoas elastique;montee de genou elastique
psoas_iso|Psoas isométrique|hanche|iso|psoas|abdo|u c hanche|hip flexor hold;montee de genou tenue
# Développés
dc_serre|Développé couché prise serrée|pousse_h|force|triceps pec|epaule|epaule|close grip bench press;developpe serre;developpe couche serre
dc_pause|Développé couché avec pause|pousse_h|force|pec|triceps epaule|epaule|paused bench press;developpe couche pause
dc_guide|Développé couché guidé|pousse_h|force|pec|triceps epaule|epaule|smith machine bench press;developpe couche smith;developpe couche cadre guide
dc_neutre|Développé couché haltères prise neutre|pousse_h|force|pec triceps|epaule|h epaule|neutral grip dumbbell press;hammer press halteres;lying hammer press
dc_1b|Développé couché un bras|pousse_h|force|pec|triceps epaule abdo|u epaule|single arm dumbbell bench press;developpe couche unilateral
dc_el|Développé élastique|pousse_h|force|pec|triceps epaule|c epaule|band chest press;developpe debout elastique
dc_poulie|Développé à la poulie|pousse_h|force|pec|triceps epaule abdo|epaule|cable chest press;developpe debout poulie
di_guide|Développé incliné guidé|pousse_h|force|pec epaule|triceps|epaule|smith machine incline press;developpe incline smith
di_machine|Développé incliné machine|pousse_h|force|pec epaule|triceps|epaule|incline chest press machine;presse inclinee pectoraux
dc_sup|Développé couché prise inversée|pousse_h|force|pec triceps|epaule|epaule|reverse grip bench press;one arm reverse grip press;developpe couche supination
dd|Développé décliné|pousse_h|force|pec|triceps|epaule|decline bench press;developpe decline barre;decline wide grip press
dd_h|Développé décliné haltères|pousse_h|force|pec|triceps|h epaule|decline dumbbell press
floor|Développé au sol|pousse_h|force|pec triceps|epaule|epaule|floor press;floor press barre
floor_h|Développé au sol haltères|pousse_h|force|pec triceps|epaule|h epaule|dumbbell floor press;floor press halteres
squeeze_press|Squeeze press|pousse_h|force|pec|triceps|h epaule|hex press;developpe halteres serres;close grip dumbbell press;dumbbell close grip press
svend|Svend press|pousse_h|force|pec|epaule|m|svend
ecarte_h|Écartés haltères|pousse_h|force|pec|epaule|h m epaule|dumbbell fly;ecarte couche halteres;ecartes couches
ecarte_inc|Écartés inclinés|pousse_h|force|pec|epaule|h m epaule|incline dumbbell fly;ecartes inclines halteres;ecarte incline;incline fly
ecarte_p|Écartés à la poulie|pousse_h|force|pec|epaule|m epaule|cable crossover;cable fly;ecarte poulie;ecarte poulie vis a vis;poulie vis a vis;crossover;standing fly;middle fly;cable standing fly;ecartes debout poulie
ecarte_pb|Écartés poulie basse|pousse_h|force|pec|epaule|m epaule|low cable fly;low to high cable fly;low fly
pec_deck|Pec deck|pousse_h|force|pec||m epaule|butterfly;pec deck machine;ecarte machine;machine butterfly;lever seated fly;seated fly machine
pompe_inc|Pompes mains surélevées|pousse_h|force|pec|triceps epaule|c epaule|incline push up;pompes inclinees;pompes sur banc
pompe_dec|Pompes pieds surélevés|pousse_h|force|pec epaule|triceps abdo|c epaule|decline push up;pompes declinees
pompe_serree|Pompes serrées|pousse_h|force|triceps pec|epaule|c epaule|diamond push up;pompes diamant;close grip push up;pompes prise serree
pompe_genoux|Pompes sur les genoux|pousse_h|force|pec|triceps|c epaule|knee push up;pompes genoux
pompe_anneaux|Pompes aux anneaux|pousse_h|force|pec|triceps abdo epaule|c epaule|ring push up;pompes trx;trx push up
pompe_archer|Pompes archer|pousse_h|force|pec|triceps epaule|u c epaule|archer push up
pompe_hindou|Pompes hindoues|pousse_h|force|epaule pec|triceps|c epaule|hindu push up;dive bomber
pompe_iso|Pompe tenue|pousse_h|iso|pec triceps|epaule abdo|c epaule|push up hold;pompe isometrique
dips_machine|Dips machine|pousse_h|force|pec triceps|epaule|epaule|machine dips;assisted dips;dips assistes;dips a la machine;lever dip;lever seated dip
dips_banc|Dips sur banc|pousse_h|force|triceps|pec epaule|c epaule|bench dips;dips banc;dips entre deux bancs;dip on floor with chair;triceps dips floor;dips sur chaise
dips_anneaux|Dips aux anneaux|pousse_h|force|pec triceps|epaule|c epaule|ring dips
# Poussées au-dessus de la tête
dm_assis|Développé militaire assis|pousse_v|force|epaule|triceps|epaule|seated barbell press;developpe assis barre;seated military press
dm_machine|Développé épaules machine|pousse_v|force|epaule|triceps|epaule|shoulder press machine;machine shoulder press;presse epaules;presse a epaules
dm_guide|Développé épaules guidé|pousse_v|force|epaule|triceps|epaule|smith machine shoulder press;developpe militaire smith
arnold|Développé Arnold|pousse_v|force|epaule|triceps|h epaule|arnold press;arnold dumbbell press;arnold
dm_1b|Développé militaire un bras|pousse_v|force|epaule|triceps abdo|u epaule|single arm overhead press;kettlebell press;kettlebell strict press;developpe un bras
z_press|Z press|pousse_v|force|epaule|triceps abdo|epaule|z press barre
bottoms_up|Développé kettlebell à l'envers|pousse_v|force|epaule coiffe|triceps|u epaule|bottoms up press;bottom up kettlebell press
dm_nuque|Développé nuque|pousse_v|force|epaule|triceps|epaule|behind the neck press;developpe derriere la nuque
dm_el|Développé épaules élastique|pousse_v|force|epaule|triceps|c epaule|band shoulder press
landmine_g|Landmine press à genoux|pousse_v|force|epaule|pec triceps abdo|u epaule|half kneeling landmine press;landmine a genoux
pompe_pike|Pompes pike|pousse_v|force|epaule|triceps|c epaule|pike push up;pompes piquees
handstand_pu|Pompes en équilibre|pousse_v|force|epaule|triceps|c epaule|handstand push up;hspu;pompes en poirier
handstand|Équilibre sur les mains|pousse_v|iso|epaule|abdo triceps|c epaule|handstand;handstand hold;poirier
# Tirages horizontaux
pendlay|Rowing Pendlay|tire_h|force|hautdos dorsal|biceps lombaire|dos|pendlay row;pendlay
rowing_sup|Rowing barre supination|tire_h|force|hautdos dorsal|biceps lombaire|dos|reverse grip bent over row;yates row;rowing yates;rowing supination
rowing_h2|Rowing deux haltères|tire_h|force|hautdos dorsal|biceps lombaire|h dos|bent over dumbbell row;bent over two dumbbell row;rowing halteres buste penche
rowing_tbar|Rowing barre T|tire_h|force|hautdos dorsal|biceps lombaire|dos|t bar row;t bar;rowing t bar
rowing_m|Rowing machine|tire_h|force|hautdos dorsal|biceps||machine row;hammer strength row;iso row;rowing convergent;rowing assis machine;lever row;lever reverse grip vertical row;rowing levier
rowing_haut|Rowing coudes hauts|tire_h|force|hautdos|epaule biceps||high row;tirage horizontal coudes hauts
rowing_inv|Rowing inversé|tire_h|force|hautdos dorsal|biceps abdo|c|inverted row;australian pull up;tractions australiennes;tractions horizontales;rowing trx;trx row;rowing anneaux;suspended row
rowing_seal|Rowing planche|tire_h|force|hautdos dorsal|biceps||seal row;rowing allonge
meadows|Rowing Meadows|tire_h|force|dorsal hautdos|biceps|u|meadows row
renegade|Renegade row|tire_h|force|hautdos abdo|biceps triceps|h|rowing en planche;rowing renegat
gorille|Gorilla row|tire_h|force|hautdos dorsal|biceps fessier|h dos|gorilla rows;rowing gorille
shrug|Haussements d'épaules|epaule|force|hautdos||m|shrug;shrugs;barbell shrug;dumbbell shrug;shrug halteres;shrug barre;trapezes
# Tirages verticaux
traction_sup|Tractions supination|tire_v|force|dorsal biceps|hautdos|c epaule|chin up;chin ups;traction supination
traction_neutre|Tractions prise neutre|tire_v|force|dorsal|biceps hautdos|c epaule|neutral grip pull up;hammer grip pull up;tractions marteau
traction_assist|Tractions assistées|tire_v|force|dorsal|biceps hautdos|c epaule|assisted pull up;tractions elastique;tractions avec elastique;tractions machine;band assisted pull up
traction_exc|Tractions excentriques|tire_v|force|dorsal|biceps hautdos|c epaule|negative pull up;tractions negatives
traction_scap|Tractions scapulaires|tire_v|force|hautdos coiffe|dorsal|c m epaule|scapular pull up;scap pull up;activation omoplates suspendu
traction_iso|Traction tenue|tire_v|iso|dorsal biceps|hautdos|c epaule|flexed arm hang;traction isometrique;maintien menton barre
traction_archer|Tractions archer|tire_v|force|dorsal|biceps hautdos|u c epaule|archer pull up
muscle_up|Muscle-up|tire_v|puissance|dorsal pec triceps|biceps abdo|c epaule|muscle up;muscle ups
tirage_serre|Tirage vertical prise serrée|tire_v|force|dorsal|biceps hautdos|epaule|close grip lat pulldown;close grip front lat pulldown;tirage vertical serre
tirage_sup|Tirage vertical supination|tire_v|force|dorsal biceps|hautdos|epaule|reverse grip lat pulldown;underhand cable pulldowns;cable reverse grip pulldown;reverse grip pulldown
tirage_neutre|Tirage vertical prise neutre|tire_v|force|dorsal|biceps hautdos|epaule|neutral grip lat pulldown;v bar pulldown;cable wide neutral grip pulldown;neutral grip pulldown
tirage_v_m|Tirage vertical machine|tire_v|force|dorsal|biceps hautdos|epaule|machine pulldown;lever pulldown;lever front pulldown;lever lateral pulldown;tirage convergent;tirage vertical convergent
tirage_sol|Tirage au sol, serviette|tire_v|force|dorsal|abdo|c|sliding floor pulldown;towel pulldown;tirage serviette au sol
tirage_v_el|Tirage vertical élastique|tire_v|force|dorsal|biceps|c epaule|band lat pulldown;band kneeling one arm pulldown
pullover_h|Pull-over haltère|tire_v|force|dorsal pec|triceps|m epaule|dumbbell pullover;pull over haltere;pull over barre;pullover haltere
corde_lisse|Grimper de corde|tire_v|force|dorsal biceps|hautdos abdo|c epaule|rope climb;corde lisse
nage_el|Élastiques de natation|tire_v|force|dorsal triceps|epaule|c m epaule|swim cord;stretch cordz;tirage nageur elastique;elastique natation;elastiques nage
vasa|Banc de nage|tire_v|force|dorsal triceps|epaule|epaule|vasa trainer;vasa;swim bench;ergometre de nage
# Épaules, arrière et coiffe
elev_lat_p|Élévations latérales à la poulie|epaule|force|epaule||u m epaule|cable lateral raise;elevation laterale poulie
elev_lat_m|Élévations latérales machine|epaule|force|epaule||m epaule|machine lateral raise;lateral raise machine
elev_lat_el|Élévations latérales élastique|epaule|force|epaule||c m epaule|band lateral raise
elev_y|Élévations en Y|epaule|force|hautdos coiffe|epaule|h m|y raise;prone y raise;releves en y
ytw|Y-T-W|epaule|force|hautdos coiffe|epaule|c m|y t w l;ytwl;ytw au sol
oiseau_p|Oiseau à la poulie|epaule|force|hautdos epaule||m|cable reverse fly;cable rear delt fly;oiseau poulie
oiseau_m|Oiseau machine|epaule|force|hautdos epaule||m|reverse machine flyes;reverse pec deck;pec deck inverse;rear delt machine
band_pull|Écartés élastique arrière|epaule|force|hautdos|coiffe epaule|c m|band pull apart;pull apart;band pull aparts;ouverture elastique
face_pull_el|Face pull élastique|epaule|force|hautdos|coiffe epaule|c m|band face pull;face pull a l'elastique
face_pull_trx|Face pull au TRX|epaule|force|hautdos|coiffe epaule|c|suspension face pull;trx face pull;face pull sangles
rot_int|Rotation interne d'épaule|epaule|force|coiffe||u m|internal rotation;rotation interne;rotation interne elastique
rot_ext_h|Rotation externe haltère couché|epaule|force|coiffe||u m|side lying external rotation;rotation externe couche;external rotation dumbbell
rot_ext_haut|Rotation externe bras levé|epaule|force|coiffe|epaule|u m|external rotation at ninety degrees;rotation externe coude haut
rot_ext_iso|Rotation externe isométrique|epaule|iso|coiffe||u|isometric external rotation;coiffe isometrique
scaption|Scaption|epaule|force|epaule coiffe||h m|full can raise;elevation plan scapulaire;empty can
serratus|Punch du dentelé|epaule|force|coiffe|pec|u m|serratus punch;dentele anterieur;serratus press;punch scapulaire
cuban|Cuban press|epaule|force|coiffe epaule|hautdos|m epaule|cuban rotation
halo|Halo kettlebell|epaule|force|epaule coiffe|abdo|m|kettlebell halo;halo
rowing_menton|Rowing menton|epaule|force|epaule hautdos|biceps|epaule|upright row;upright barbell row;tirage menton
depression_scap|Abaissement des omoplates|epaule|force|hautdos|dorsal|c m|scapular depression;scap dips;dips scapulaires
cou_flex|Flexion du cou|epaule|force|cou||m|neck flexion;lying neck flexion;flexion cervicale
cou_ext|Extension du cou|epaule|force|cou|hautdos|m|neck extension;lying neck extension;extension cervicale
cou_iso|Cou isométrique|epaule|iso|cou||c m|isometric neck;gainage du cou;gainage cervical;neck isometric
wall_slide|Glissés au mur|epaule|mob|||epaule|wall slide;wall slides;wall angels;anges au mur
# Bras
curl_barre|Curl barre|bras|force|biceps|avantbras|m|barbell curl;ez bar curl;curl barre ez;curl ez
curl_h|Curl haltères|bras|force|biceps|avantbras|h m|dumbbell bicep curl;curl halteres alternes;dumbbell alternate bicep curl;curl alterne
curl_marteau|Curl marteau|bras|force|biceps avantbras||h m|hammer curl;hammer curls;curl prise neutre;alternate hammer curl
curl_inc|Curl incliné|bras|force|biceps||h m|incline dumbbell curl;curl sur banc incline;alternate incline dumbbell curl
curl_pupitre|Curl au pupitre|bras|force|biceps||m|preacher curl;larry scott;curl larry scott;machine preacher curls
curl_p|Curl à la poulie|bras|force|biceps|avantbras|m|cable curl;curl poulie basse;cable hammer curls rope attachment
curl_conc|Curl concentré|bras|force|biceps||u m|concentration curl;concentration curls;curl concentration
curl_spider|Curl araignée|bras|force|biceps||m|spider curl
curl_m|Curl machine|bras|force|biceps||m|machine bicep curl
curl_inv|Curl inversé|bras|force|avantbras|biceps|m|reverse curl;reverse barbell curl;curl pronation;reverse grip biceps curl
curl_zottman|Curl Zottman|bras|force|biceps avantbras||h m|zottman curl
curl_bay|Curl poulie bras en arrière|bras|force|biceps||u m|bayesian curl;curl bayesien
curl_el|Curl élastique|bras|force|biceps||c m|band curl;curl avec elastique
curl_iso|Curl isométrique|bras|iso|biceps||m|isometric curl;curl tenu
poignet_flex|Flexion des poignets|bras|force|avantbras||m|wrist curl;palms up barbell wrist curl over a bench;curl poignets
poignet_ext|Extension des poignets|bras|force|avantbras||m|reverse wrist curl;palms down wrist curl over a bench
poignet_exc|Extension excentrique du poignet|bras|force|avantbras||u m|eccentric wrist extension;tyler twist;excentrique epicondylite
pronation|Pronation et supination|bras|force|avantbras||u m|dumbbell lying pronation;dumbbell lying supination;pronation supination marteau
doigts|Flexion des doigts|bras|force|avantbras||m|finger curl;finger curls;behind back finger curl;curl doigts
enroule|Enrouleur de poignets|bras|force|avantbras||m|wrist roller
gripper|Pince de musculation|bras|force|avantbras||u m|hand gripper;gripper;grip;captains of crush
pince|Pincé de disques|bras|iso|avantbras||m|plate pinch;pinch grip
dead_hang|Suspension à la barre|bras|iso|avantbras|dorsal hautdos|c epaule|dead hang;suspension;suspension barre fixe
triceps_p|Extension triceps à la poulie|bras|force|triceps||m|triceps pushdown;triceps pushdown rope attachment;triceps corde;extension triceps corde;triceps poulie haute;triceps poulie;pushdown;cable pushdown;pushdown poulie;one arm pushdown
triceps_tete|Extension triceps au-dessus de la tête|bras|force|triceps|epaule|m|overhead triceps extension;triceps overhead extension with rope;triceps nuque;extension nuque;standing dumbbell triceps extension;extension verticale triceps;seated bench extension;standing one arm extension
barre_front|Barre au front|bras|force|triceps||m|skull crusher;skull crushers;lying triceps press;lying triceps extension;ez bar skullcrusher;skullcrusher
triceps_h|Extension triceps haltères couché|bras|force|triceps||h m|lying dumbbell tricep extension;extension triceps halteres;lying single extension
triceps_1b|Extension triceps un bras|bras|force|triceps||u m|single arm triceps extension;triceps unilateral poulie;extension triceps unilaterale
kickback_t|Kickback triceps|bras|force|triceps||u m|tricep dumbbell kickback;triceps kickback;kickback halteres;kickback;standing kickback;dumbbell kickback
triceps_el|Extension triceps élastique|bras|force|triceps||c m|band triceps extension;triceps elastique
triceps_iso|Extension triceps isométrique|bras|iso|triceps||m|isometric triceps extension;triceps isometrique;triceps tenu
triceps_exc|Extension triceps excentrique|bras|force|triceps||m|eccentric triceps extension;triceps excentrique
triceps_m|Extension triceps machine|bras|force|triceps||m|machine triceps extension;triceps machine
jm_press|JM press|bras|force|triceps|pec|epaule|jm press barre
# Tronc
planche_haute|Planche bras tendus|tronc|iso|abdo|epaule|c|high plank;gainage bras tendus;planche haute
planche_touche|Planche, touches d'épaules|tronc|force|abdo|epaule|c|shoulder taps;plank shoulder taps;gainage touches d'epaules
planche_leve|Planche, bras ou jambe levés|tronc|force|abdo|fessier epaule|c|plank arm lift;gainage dynamique;planche dynamique
planche_saw|Planche balancée|tronc|force|abdo|epaule|c|body saw;planche body saw
planche_inv|Planche inversée|tronc|iso|fessier lombaire|ischio epaule|c|reverse plank;gainage inverse;planche dorsale
planche_ballon|Planche sur ballon|tronc|force|abdo|epaule|c|stir the pot;swiss ball plank;gainage ballon;gainage sur swiss ball
planche_lat_dyn|Planche latérale avec montées|tronc|force|abdo|abducteur|u c|side plank hip dips;gainage lateral dynamique
planche_lat_rot|Planche latérale avec rotation|tronc|force|abdo|epaule|u c|side plank thread the needle;gainage lateral rotation
hollow|Hollow hold|tronc|iso|abdo|psoas|c|hollow body hold;hollow;gainage hollow;gainage creux
hollow_rock|Hollow rock|tronc|force|abdo|psoas|c|hollow rocks;bascules hollow
crunch|Crunch|tronc|force|abdo||c m|crunches;crunchs;crunch au sol;releves de buste
crunch_p|Crunch à la poulie|tronc|force|abdo||m|cable crunch;crunch poulie haute;kneeling cable crunch
crunch_inv|Crunch inversé|tronc|force|abdo|psoas|c|reverse crunch;enroulement du bassin
talons|Touches de talons|tronc|force|abdo||c|heel touchers;alternate heel touchers;heel touches;crunch talons
kick_sit|Kick sit|tronc|force|abdo|epaule|c|kick out sit;breakdancer
crunch_velo|Crunch vélo|tronc|force|abdo|psoas|c|bicycle crunch;air bike;crunch croise;crunch oblique;bicycle crunches;elbow to knee;coude genou;twisting crunch;oblique crunches
crunch_m|Crunch machine|tronc|force|abdo||m|ab crunch machine;machine abdos;machine a abdos
crunch_ballon|Crunch sur ballon|tronc|force|abdo||c m|exercise ball crunch;swiss ball crunch
sit_up|Sit-up|tronc|force|abdo psoas||c|sit up;sit ups;redressements assis
decline_situp|Sit-up décliné|tronc|force|abdo psoas||c|decline crunch;decline sit up;abdos banc incline
ghd|GHD sit-up|tronc|force|abdo psoas|quad|c|ghd sit up;ghd
vup|V-up|tronc|force|abdo psoas||c|v up;v ups;jackknife sit up;portefeuille
releve_jambes|Relevés de jambes suspendu|tronc|force|abdo psoas|avantbras|c|hanging leg raise;releve de jambes barre fixe;leg raise suspendu;leves de jambes suspendu
releve_genoux|Relevés de genoux suspendu|tronc|force|abdo psoas|avantbras|c|hanging knee raise;knee raise;chaise romaine;releves de genoux
releve_sol|Relevés de jambes au sol|tronc|force|abdo psoas||c|lying leg raise;flat bench lying leg raise;leg raise au sol;releves de jambes
toes_bar|Pieds à la barre|tronc|force|abdo psoas|dorsal avantbras|c|toes to bar;pointes de pieds barre;ttb
battements|Battements de jambes|tronc|force|abdo psoas||c|flutter kicks;flutter kick;ciseaux;battements abdos;scissor kicks;scissors;lying scissor kick
russian_twist|Russian twist|tronc|force|abdo|psoas||russian twists;rotation russe;twist russe
woodchop|Rotation à la poulie|tronc|force|abdo|epaule|u|woodchop;woodchopper;standing cable wood chop;bucheron poulie;rotation tronc poulie;cable twist;twist poulie
rot_el|Rotation élastique|tronc|force|abdo|epaule|u c|band rotation;rotation tronc elastique
rot_landmine|Rotations landmine|tronc|force|abdo|epaule||landmine rotation;landmine twist;landmine rotations
rot_machine|Rotation du buste machine|tronc|force|abdo||m|torso rotation;rotary torso
dragon|Dragon flag|tronc|force|abdo|dorsal|c|drapeau
l_sit|L-sit|tronc|iso|abdo psoas|triceps|c|l sit;equerre
mountain|Mountain climbers|tronc|force|abdo|psoas epaule|c|mountain climber;grimpeur;montees de genoux en planche
bird_dog|Bird dog|tronc|force|lombaire abdo|fessier|u c|bird dogs;quadrupedie opposee
bear_crawl|Marche de l'ours|tronc|force|abdo|epaule quad|c|bear crawl;bear walk;quadrupedie
bear_hold|Ours tenu|tronc|iso|abdo|quad epaule|c|bear plank;bear hold;gainage ours
valise|Marche valise|tronc|force|abdo avantbras|hautdos|u|suitcase carry;farmer un bras;marche haltere un cote
waiter|Marche bras levé|tronc|force|epaule coiffe|abdo|u epaule|waiter walk;overhead carry;marche du serveur
yoke|Marche yoke|tronc|force|abdo quad|hautdos fessier|dos|yoke walk;yoke carry
sac|Port de sac|tronc|force|abdo hautdos|fessier quad|dos|sandbag carry;port de charge;bear hug carry
turkish|Relevé turc|tronc|force|abdo epaule|fessier coiffe|u epaule|turkish get up;kettlebell turkish get up lunge style;tgu
inclinaison|Inclinaisons latérales|tronc|force|abdo||u m|dumbbell side bend;side bend;flexions laterales
vacuum|Vacuum|tronc|iso|abdo||c|stomach vacuum;aspiration abdominale
pallof_haut|Pallof press bras levés|tronc|force|abdo|epaule|u|overhead pallof press;pallof vertical
hanche_tronc|Dead bug avec élastique|tronc|force|abdo|dorsal|u c|banded dead bug;dead bug resiste
# Sauts
tuck_jump|Sauts groupés|saut|saut|quad fessier mollet||c genou cheville|tuck jump;tuck jumps;sauts genoux poitrine
foulees|Foulées bondissantes|saut|saut|fessier ischio mollet|quad|u c genou cheville ischio|bounding;alternate leg diagonal bound;bondissements;foulees bondissantes
cloche_pied|Sauts à cloche-pied|saut|saut|mollet quad|fessier|u c genou cheville|single leg hop;cloche pied;sauts une jambe
haies|Sauts de haies|saut|saut|quad mollet fessier||c genou cheville|hurdle hops;hurdle jumps;haies
saut_lat|Sauts latéraux|saut|saut|mollet quad|abducteur|c genou cheville|lateral hops;side to side hops;sauts lateraux par dessus
box_jump_lat|Box jump latéral|saut|saut|quad fessier mollet|abducteur|c genou cheville|lateral box jump;saut lateral sur box
box_jump_1j|Box jump une jambe|saut|saut|quad fessier mollet||u c genou cheville|single leg box jump;box jump unilateral
broad_1j|Saut en longueur une jambe|saut|saut|fessier quad|ischio mollet|u c genou cheville|single leg broad jump
squat_jump_b|Squat jump barre|saut|puissance|quad fessier|mollet|genou dos cheville|barbell jump squat;squat saute barre
pogo_1j|Pogos une jambe|saut|saut|mollet||u c genou cheville|single leg pogo;pogo unilateral
saut_assist|Sauts assistés élastique|saut|saut|quad fessier mollet||c genou cheville|band assisted jump;sauts assistes
reception|Réceptions amorties|saut|saut|quad fessier|mollet|c genou cheville|drop landing;snap down;altitude landing;receptions
marches|Bonds dans les marches|saut|saut|quad fessier mollet||c genou cheville|stair jumps;sauts dans les escaliers;bonds escaliers
# Puissance
arrache|Arraché|puissance|puissance|fessier ischio hautdos|epaule quad|dos epaule|snatch;power snatch;hang snatch;arrache debout;arrache barre
arrache_h|Arraché haltère|puissance|puissance|fessier ischio hautdos|epaule|u dos epaule|dumbbell snatch;arrache haltere un bras
kb_snatch|Arraché kettlebell|puissance|puissance|fessier ischio hautdos|epaule|u dos epaule|kettlebell snatch;one arm kettlebell snatch;snatch kettlebell
kb_clean|Épaulé kettlebell|puissance|puissance|fessier ischio hautdos|biceps|u dos|kettlebell clean;one arm kettlebell clean;clean kettlebell
clean_h|Épaulé haltères|puissance|puissance|fessier ischio hautdos|quad epaule|h dos|dumbbell clean;epaule avec halteres
clean_squat|Épaulé avec squat|puissance|puissance|quad fessier hautdos|ischio epaule|genou dos|squat clean;full clean;epaule flexion
epaule_jete|Épaulé-jeté|puissance|puissance|fessier quad epaule|ischio hautdos triceps|dos epaule|clean and jerk;epaule jete barre;clean and press
jete|Jeté|puissance|puissance|epaule triceps|quad mollet|epaule|push jerk;split jerk;power jerk;jerk;jete barre
clean_pull|Tirage d'épaulé|puissance|puissance|fessier ischio hautdos|quad lombaire|dos|clean pull;snatch pull;tirage d'arrache;hang clean pull
high_pull|High pull|puissance|puissance|hautdos fessier|epaule ischio|dos epaule|high pull kettlebell;tirage haut explosif
thruster|Thruster|puissance|puissance|quad fessier epaule|triceps|genou epaule|thrusters;kettlebell thruster;thruster halteres;squat developpe
wall_ball|Wall ball|puissance|puissance|quad fessier epaule|triceps|genou epaule|wall balls;lancer au mur squat
swing_1b|Kettlebell swing un bras|puissance|puissance|fessier ischio|lombaire abdo|u dos ischio|one arm kettlebell swings;swing un bras;single arm swing
swing_haut|Swing américain|puissance|puissance|fessier ischio|epaule lombaire|dos epaule ischio|american swing;american kettlebell swing
mb_rot|Lancer rotatif de médecine-ball|puissance|puissance|abdo|fessier epaule|u|rotational medicine ball throw;medicine ball rotational throw;lancer lateral medecine ball
mb_arriere|Lancer arrière de médecine-ball|puissance|puissance|fessier ischio|epaule lombaire|epaule|backward medicine ball throw;overhead back toss
mb_tete|Lancer de médecine-ball par-dessus la tête|puissance|puissance|dorsal abdo|triceps epaule|epaule|overhead medicine ball throw;touche medecine ball;catch and overhead throw
devil_press|Devil press|puissance|puissance|fessier ischio epaule|pec triceps|h dos epaule|devils press
man_maker|Man maker|puissance|puissance|pec hautdos epaule|quad fessier triceps|h epaule|man makers
pneu|Retourné de pneu|puissance|puissance|fessier quad|hautdos ischio|dos|tire flip;pneu
sac_epaule|Sac à l'épaule|puissance|puissance|fessier hautdos|ischio lombaire|dos|sandbag to shoulder;sandbag clean;epaule sandbag
# Cardio en salle
rameur|Rameur|tronc|cardio||||rowing ergometer;row erg;rameur concept;rower
skierg|SkiErg|tronc|cardio||||ski erg;ski ergometre;skierg
airbike|Vélo à bras|tronc|cardio||||assault bike;air bike cardio;echo bike;airbike
velo_salle|Vélo de salle|tronc|cardio||||bicycling stationary;velo statique;spinning;bike erg;velo couche;recumbent bike
tapis|Tapis de course|tronc|cardio||||treadmill;running treadmill;tapis roulant;run on treadmill;walking on treadmill;course sur tapis;marche sur tapis
elliptique|Vélo elliptique|tronc|cardio||||elliptical trainer;elliptique;elliptical machine walk
stair|Simulateur d'escalier|tronc|cardio||||stairmaster;step mill;stair climber;machine escalier
marche_incl|Marche inclinée|tronc|cardio||||walking on incline treadmill;marche inclinee sur tapis;incline walk
escaliers|Montées d'escaliers|tronc|cardio|||c|stair up;stair climbing;escaliers
jumping_jack|Jumping jacks|tronc|cardio|||c|jumping jack;pantins
corde_saut|Corde à sauter|tronc|cardio|||c|jump rope;rope jumping;corde a sauter;cordes a sauter;double unders
battle_rope|Cordes ondulatoires|tronc|cardio||||battle rope;battling ropes;battle ropes
# Mobilité
hanche_rot|Rotation de hanches au sol|tronc|mob|||c|hip rotation;hanches quatre vingt dix;hip switches
chat_vache|Chat-vache|tronc|mob|||c|cat cow;cat stretch;chat chameau;dos rond dos creux
rot_thorax|Rotation thoracique|tronc|mob|||c|thoracic rotation;open book;ouverture thoracique;rotation du dos
grand_etir|Grande fente avec rotation|tronc|mob|||c|world s greatest stretch;fente avec rotation;grand etirement
etir_psoas|Étirement du psoas|tronc|mob|||c|hip flexor stretch;kneeling hip flexor;etirement flechisseurs
etir_ischio|Étirement des ischios|tronc|mob|||c|hamstring stretch;etirement ischio jambiers
etir_quad|Étirement des quadriceps|tronc|mob|||c|quad stretch;couch stretch;etirement quadriceps
etir_mollet|Étirement des mollets|tronc|mob|||c|calf stretch;etirement mollet
etir_fessier|Étirement du fessier|tronc|mob|||c|pigeon stretch;pigeon;etirement fessiers;piriforme
etir_pec|Étirement des pectoraux|tronc|mob|||c|chest stretch;pec stretch;ouverture poitrine;standing one arm chest stretch
etir_dorsal|Étirement des dorsaux|tronc|mob|||c|lat stretch;etirement grand dorsal
etir_dos|Étirement du dos|tronc|mob|||c|back stretch;etirement lombaires;etirement du bas du dos
etir_cou|Étirement du cou|tronc|mob|||c|neck stretch;side neck stretch;etirement cervical
etir_adduct|Étirement des adducteurs|tronc|mob|||c|adductor stretch;grenouille;frog stretch
cheville_mur|Cheville au mur|tronc|mob|||c|knee to wall;ankle mobility;mobilite cheville;mobilite de cheville
epaule_baton|Passages d'épaules au bâton|tronc|mob|||c|shoulder dislocates;dislocations epaules;pass through
sleeper|Sleeper stretch|tronc|mob|||c|etirement capsule posterieure
cobra|Cobra|tronc|mob|||c|cobra stretch;extension thoracique;cobra yoga pose
enfant|Posture de l'enfant|tronc|mob|||c|child s pose;posture enfant
rouleau_m|Rouleau de massage|tronc|mob|||c|foam rolling;foam roller;automassage;rouleau mousse
chenille|Chenille|tronc|mob|||c|inchworm;inchworms;marche des mains
cercles|Cercles articulaires|tronc|mob|||c|cars;controlled articular rotations;cercles d'epaules;cercles de hanches
squat_profond|Squat profond tenu|tronc|mob|||c|deep squat hold;squat asiatique;malasana
respiration|Respiration|tronc|mob|||c|breathing;respiration diaphragmatique;respiration ventrale
gammes|Gammes de course|tronc|mob|||c|running drills;a skip;b skip;montees de genoux;talons fesses;gammes athletiques
`;
racine.Exos.ajouter(LISTE);
/* Des noms que les règles de exos.js rangeraient mal, surtout ceux de la bibliothèque anglaise de Strava. */
racine.Exos.regles([
  ['crunch_p', /(cable|poulie).*crunch|crunch.*(cable|poulie)/], ['crunch_m', /(lever|machine).*crunch|crunch.*machine/], ['poignet_ext', /(palms? ?down|revers\w*|extension).*(wrist|poignet)/], ['poignet_flex', /wrist curl|(flexion|curl).*poignet/], ['shrug', /shrug|haussement/], ['turkish', /turkish|get ?up style/], ['pompe_explo', /plyo\w*.*push ?ups?/],
  ['rowing_menton', /upright.*row|rowing menton/], ['leg_curl_el', /(band|elastique).*(hamstring|leg) curl/], ['dm_guide', /smith.*(shoulder|overhead) (press|raise)/], ['di_guide', /smith.*inclin.*press/], ['dc_guide', /smith.*(bench|decline|chest) ?press|smith.*press/], ['floor', /floor press/], ['rowing_haut', /high (pulley )?row/],
  ['curl_inc', /inclin.*\bcurls?\b|\bcurls?\b.*inclin/], ['doigts', /finger curl/], ['leg_curl_h', /(dumbbell|halteres?).*(hamstring|leg) curl/], ['rowing_app', /inclin\w* (dumbbell )?row|dumbbell inclin\w* row/], ['releve_jambes', /(hanging|captain\w*|suspendu).*(leg|knee|hip|jambes?|genoux?).*(raise|releve)|(hanging|captain\w*).*raise/], ['dm_machine', /lever.*(shoulder|military) press/], ['crunch_velo', /(twist|cross|oblique|bic?ycle)\w*.*crunch/], ['crunch', /\bcrunch/]
]);
})(typeof globalThis !== 'undefined' ? globalThis : window);
