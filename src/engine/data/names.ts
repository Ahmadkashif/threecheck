/**
 * Medicines often given in homes for adults with disabilities: the ingredient, then names it is sold under.
 * "=" after a name gives the kind of release that name stands for. "one" means every form sold works the same way, so a missing DR or ER is no mismatch.
 * Written by hand. tests/eval/names.ts looks each brand up on Wikipedia, and the README says what that check found.
 * A name that isn't here is never guessed at: the match says "ask the pharmacist".
 */
const ROWS = `
lamotrigine: Lamictal, Lamictal XR=XL
levetiracetam: Keppra, Keppra XR=XL
divalproex | divalproex sodium: Depakote=DR, Depakote ER=ER, Depakote Sprinkles=DR
valproic acid | valproate: Depakene
carbamazepine: Tegretol, Tegretol XR=XL, Carbatrol=ER, Epitol, Equetro=ER
oxcarbazepine: Trileptal, Oxtellar XR=XL
topiramate: Topamax, Trokendi XR=XL, Qudexy XR=XL
zonisamide: Zonegran
phenytoin: Dilantin, Phenytek
phenobarbital: Luminal
primidone: Mysoline
lacosamide: Vimpat
clobazam: Onfi, Sympazan
clonazepam: Klonopin
lorazepam: Ativan
diazepam: Valium, Diastat
alprazolam: Xanax, Xanax XR=XL
temazepam: Restoril
gabapentin: Neurontin, Gralise, Horizant=ER
pregabalin: Lyrica
felbamate: Felbatol
rufinamide: Banzel
tiagabine: Gabitril
ethosuximide: Zarontin
perampanel: Fycompa
brivaracetam: Briviact
cenobamate: Xcopri
cannabidiol: Epidiolex
vigabatrin: Sabril
risperidone: Risperdal
paliperidone: Invega=ER
olanzapine: Zyprexa
quetiapine: Seroquel, Seroquel XR=XL
aripiprazole: Abilify
ziprasidone: Geodon
clozapine: Clozaril
lurasidone: Latuda
haloperidol: Haldol
chlorpromazine: Thorazine
perphenazine: Trilafon
fluphenazine: Prolixin
brexpiprazole: Rexulti
cariprazine: Vraylar
lithium | lithium carbonate: Lithobid=ER, Eskalith
sertraline: Zoloft
fluoxetine: Prozac, Sarafem
paroxetine: Paxil, Paxil CR=ER
citalopram: Celexa
escitalopram: Lexapro
fluvoxamine: Luvox
venlafaxine: Effexor, Effexor XR=XL
desvenlafaxine one: Pristiq
duloxetine one: Cymbalta
bupropion: Wellbutrin, Wellbutrin SR=SR, Wellbutrin XL=XL, Zyban=SR
mirtazapine: Remeron
trazodone: Desyrel
amitriptyline: Elavil
nortriptyline: Pamelor
clomipramine: Anafranil
buspirone: BuSpar
hydroxyzine: Atarax, Vistaril
methylphenidate: Ritalin, Concerta=XL, Metadate
dexmethylphenidate: Focalin, Focalin XR=XL
atomoxetine: Strattera
guanfacine: Tenex, Intuniv=XL
clonidine: Catapres, Kapvay=ER
lisdexamfetamine: Vyvanse
donepezil: Aricept
memantine: Namenda
benztropine: Cogentin
trihexyphenidyl: Artane
propranolol: Inderal, Inderal LA=XL
naltrexone: Revia
zolpidem: Ambien, Ambien CR=ER
eszopiclone: Lunesta
melatonin:
ramelteon: Rozerem
levothyroxine: Synthroid, Levoxyl, Unithroid, Levothroid
liothyronine: Cytomel
metformin: Glucophage, Glucophage XR=XL
glipizide: Glucotrol, Glucotrol XL=XL
glimepiride: Amaryl
glyburide: DiaBeta, Micronase
pioglitazone: Actos
sitagliptin: Januvia
linagliptin: Tradjenta
empagliflozin: Jardiance
dapagliflozin: Farxiga
semaglutide: Ozempic, Rybelsus, Wegovy
dulaglutide: Trulicity
liraglutide: Victoza
insulin glargine: Lantus, Basaglar, Toujeo
insulin lispro: Humalog, Admelog
insulin aspart: NovoLog
insulin detemir: Levemir
insulin nph | nph insulin: Humulin N, Novolin N
insulin regular | regular insulin: Humulin R, Novolin R
insulin nph regular: Humulin 70/30, Novolin 70/30
insulin aspart mix: NovoLog Mix 70/30, NovoLog 70/30
lisinopril: Zestril, Prinivil
enalapril: Vasotec
benazepril: Lotensin
ramipril: Altace
captopril: Capoten
losartan: Cozaar
valsartan: Diovan
irbesartan: Avapro
olmesartan: Benicar
candesartan: Atacand
amlodipine: Norvasc
nifedipine: Procardia, Adalat, Procardia XL=XL
diltiazem: Cardizem, Cardizem CD=XL
verapamil: Calan, Calan SR=SR
metoprolol tartrate: Lopressor
metoprolol succinate one: Toprol XL, Toprol
metoprolol:
atenolol: Tenormin
carvedilol: Coreg, Coreg CR=XL
labetalol: Trandate
bisoprolol: Zebeta
hydralazine: Apresoline
hydrochlorothiazide | hctz: Microzide
chlorthalidone: Thalitone
furosemide: Lasix
bumetanide: Bumex
torsemide: Demadex
spironolactone: Aldactone
digoxin: Lanoxin
amiodarone: Pacerone, Cordarone
warfarin: Coumadin, Jantoven
apixaban: Eliquis
rivaroxaban: Xarelto
dabigatran: Pradaxa
clopidogrel: Plavix
aspirin | asa: Ecotrin, Bayer Aspirin
enoxaparin: Lovenox
atorvastatin: Lipitor
simvastatin: Zocor
rosuvastatin: Crestor
pravastatin: Pravachol
lovastatin: Mevacor
ezetimibe: Zetia
fenofibrate: TriCor
gemfibrozil: Lopid
omeprazole one: Prilosec
esomeprazole one: Nexium
pantoprazole one: Protonix
lansoprazole one: Prevacid
rabeprazole one: Aciphex
famotidine: Pepcid
ranitidine: Zantac
metoclopramide: Reglan
ondansetron: Zofran
promethazine: Phenergan
meclizine: Antivert
docusate | docusate sodium: Colace
senna | sennosides: Senokot
polyethylene glycol 3350 | polyethylene glycol | peg 3350: MiraLAX, GlycoLax
lactulose: Enulose, Constulose
bisacodyl one: Dulcolax
psyllium: Metamucil
magnesium hydroxide: Milk of Magnesia
loperamide: Imodium
simethicone: Gas-X, Mylicon
calcium carbonate: Tums, Os-Cal
glycopyrrolate: Robinul, Cuvposa
baclofen: Lioresal
tizanidine: Zanaflex
cyclobenzaprine: Flexeril
methocarbamol: Robaxin
dantrolene: Dantrium
acetaminophen | apap: Tylenol
ibuprofen: Advil, Motrin
naproxen: Naprosyn, Aleve
meloxicam: Mobic
celecoxib: Celebrex
tramadol: Ultram
hydrocodone acetaminophen | hydrocodone: Norco, Vicodin, Lortab
oxycodone acetaminophen: Percocet, Endocet
oxycodone: Roxicodone, OxyContin=ER
allopurinol: Zyloprim
colchicine: Colcrys
alendronate: Fosamax
risedronate: Actonel
raloxifene: Evista
prednisone: Deltasone
prednisolone: Orapred
methylprednisolone: Medrol
dexamethasone: Decadron
albuterol: Ventolin, ProAir, Proventil
fluticasone salmeterol: Advair
budesonide formoterol: Symbicort
tiotropium: Spiriva
montelukast: Singulair
fluticasone: Flonase, Flovent
budesonide: Pulmicort
cetirizine: Zyrtec
levocetirizine: Xyzal
loratadine: Claritin
fexofenadine: Allegra
diphenhydramine: Benadryl
guaifenesin: Mucinex=ER, Robitussin
benzonatate: Tessalon
amoxicillin: Amoxil
amoxicillin clavulanate: Augmentin
azithromycin: Zithromax
cephalexin: Keflex
ciprofloxacin: Cipro
levofloxacin: Levaquin
doxycycline: Vibramycin
sulfamethoxazole trimethoprim | smz tmp | trimethoprim sulfamethoxazole: Bactrim, Bactrim DS, Septra
nitrofurantoin: Macrobid
metronidazole: Flagyl
clindamycin: Cleocin
penicillin v potassium | penicillin v | penicillin vk:
fluconazole: Diflucan
nystatin: Nystop
clotrimazole: Lotrimin
terbinafine: Lamisil
valacyclovir: Valtrex
acyclovir: Zovirax
mupirocin: Bactroban
hydrocortisone: Cortizone-10
triamcinolone: Kenalog
ketoconazole: Nizoral
tamsulosin one: Flomax
finasteride: Proscar, Propecia
oxybutynin: Ditropan, Ditropan XL=XL
tolterodine: Detrol, Detrol LA=XL
mirabegron one: Myrbetriq
solifenacin: Vesicare
desmopressin: DDAVP
medroxyprogesterone: Provera, Depo-Provera
estradiol: Estrace
potassium chloride | kcl: Klor-Con, K-Dur
folic acid | folate:
cyanocobalamin | vitamin b12:
cholecalciferol | vitamin d3:
ferrous sulfate: Feosol
multivitamin | multivitamins:
carbidopa levodopa: Sinemet, Sinemet CR=ER
ropinirole: Requip
pramipexole: Mirapex
sumatriptan: Imitrex
latanoprost: Xalatan
timolol: Timoptic
chlorhexidine: Peridex
dextromethorphan quinidine: Nuedexta
valbenazine: Ingrezza
deutetrabenazine: Austedo
acetaminophen codeine: Tylenol with Codeine, Tylenol 3
doxazosin: Cardura
hydroxychloroquine: Plaquenil
isosorbide mononitrate: Imdur=ER
isosorbide dinitrate: Isordil
nitroglycerin: Nitrostat
felodipine one: Plendil
fosinopril: Monopril
quinapril: Accupril
metolazone: Zaroxolyn
midodrine:
clorazepate: Tranxene
methadone:
fentanyl: Duragesic
metaxalone: Skelaxin
theophylline: Theo-24=ER
ipratropium: Atrovent
ipratropium albuterol: Combivent, DuoNeb
levalbuterol: Xopenex
sevelamer: Renagel, Renvela
amantadine: Symmetrel
nicotine: Nicoderm
sodium bicarbonate:
calcium:
vitamin d:
calcium vitamin d | calcium carbonate vitamin d:
iron:
triamterene hydrochlorothiazide | triamterene hctz: Dyazide, Maxzide
lisinopril hydrochlorothiazide | lisinopril hctz: Zestoretic
losartan hydrochlorothiazide | losartan hctz: Hyzaar
atenolol chlorthalidone: Tenoretic
amlodipine benazepril: Lotrel
ezetimibe simvastatin: Vytorin
sitagliptin metformin: Janumet
glyburide metformin: Glucovance
olanzapine fluoxetine: Symbyax
amphetamine | dextroamphetamine amphetamine: Adderall, Adderall XR=XL
omega 3 | fish oil: Lovaza
levocarnitine: Carnitor
prazosin: Minipress
loxapine: Loxitane
thiothixene: Navane
trifluoperazine: Stelazine
asenapine: Saphris
lumateperone: Caplyta
vortioxetine: Trintellix
vilazodone: Viibryd
eslicarbazepine: Aptiom
`;
export type Known = { key: string; release?: string; one: boolean };
export const NAMES = new Map<string, Known>();
export const BRANDS: { brand: string; key: string }[] = [];
export const flat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
for (const row of ROWS.trim().split("\n")) {
  const [left, right] = row.split(":") as [string, string], one = / one$/.test(left), names = left.replace(/ one$/, "").split("|").map((s) => s.trim()), key = names[0]!;
  for (const n of names) NAMES.set(flat(n), { key, one });
  for (const b of right.split(",").map((s) => s.trim()).filter(Boolean)) { const [brand, release] = b.split("=") as [string, string?]; NAMES.set(flat(brand), { key, one, release }); BRANDS.push({ brand, key }); }
}
/** Longest first, so "lamictal xr" is found before "lamictal". */
export const ORDERED = [...NAMES.keys()].sort((a, b) => b.length - a.length);
