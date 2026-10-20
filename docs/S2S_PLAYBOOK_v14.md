# OUTLIER / AETHER — LIVE S2S MULTILINGUAL
## PLAYBOOK DEFINITIVO UNICO — v14 · AGGIORNATO 20 OTTOBRE 2026
### Manuale autosufficiente it-IT: rubriche, cluster, scenario, modelli di analisi, esempi e checklist

**Data di consolidamento:** 20 ottobre 2026 (novità dei meeting 14/17 ottobre e slide cliente del 17 ricevute il 20)  
**Locale di riferimento:** italiano `it-IT` (regole generalmente applicabili agli altri locale, se compatibili con la task UI)  
**Base:** Definitive Playbook v11 (13 ottobre), *Live S2S Multilingual — Contributor Cheat Sheet* (16 ottobre), playbook unico v13 (17 ottobre), slide **Client’s Clarifications (10/17)** e riepilogo **War Room (14 e 17 ottobre)** condivisi il 20 ottobre.  
**Scopo:** guida di consultazione e controllo qualità; non sostituisce le linee guida ufficiali né la task UI. **Non è un documento ufficialmente pubblicato dal cliente.**

> **REGOLA DI PRIORITÀ:** istruzioni della task UI attuale e comunicazioni esplicite più recenti del cliente > guideline del progetto > calibrazioni più vecchie > esempi storici e feedback di comunità. Non inventare etichette, opzioni, gravità, tempi, turni o citazioni.
>
> **AGGIORNAMENTO CRITICO (SLIDE CLIENTE 17/10 + WAR ROOM 14/17):** un backchannel separato dalla registrazione **non prova Interrupted User**; la War Room indica **Auto-Fail** per correzioni esplicite ignorate e per inglese dopo un richiamo; chiarisce **Overacted**, Latency EP, Instruction Quality, form errors ASR, Looping/Bridging. Vedere **§0** e le questioni aperte.
>
> **DIVIETO AGGIORNATO (16 OTTOBRE):** l'uso di **strumenti AI per scrivere prompt o rationale da utilizzare nelle submission** è indicato tra le cause di **autofail**. Il v11 include vecchi workflow con piani di conversazione e rationale generati dall'AI: **non seguirli per submission reali** salvo autorizzazione esplicita, successiva e documentata del progetto. Questo documento illustra le regole e i criteri di valutazione, non fornisce contenuti da consegnare come propri.

---

## COME UTILIZZARE QUESTO UNICO DOCUMENTO

Questo file **sostituisce le versioni v11–v13**: non richiede vecchi playbook per comprendere le regole documentate sino alle comunicazioni del 17 ottobre, ricevute il 20. Contiene *criteri attivi*, approfondimenti, tabelle decisionali, casistiche, **esempi formativi di rationale in inglese**, template vuoti e istruzioni per una nuova sessione. Non contiene l'intera cronologia testuale duplicata del v11. Gli esempi fittizi non sono evidenze reali.

**Percorso veloce:** per lavorare con una task leggere **§0 (nuovi chiarimenti)** → §2 → §3–4 → §5–9 → §12. Per un dubbio su cluster: §14. Per scenari particolari: §15–16. Per esercitarsi sui rationale: §17–19. Per cambiare sessione: §20.

**INDICE COMPLETO**

0. Ultime regole delle slide cliente 17/10 e War Room 14–17/10: priorità, conflitti ed esempi
1. Novità del 16–17 ottobre e precedenza delle regole
2. Workflow operativo prima/durante/dopo le conversazioni
3. Tipologie scenario e gerarchia Overall
4. Dimensioni e opzioni della task UI
5. Audio Quality — tabella decisionale
6. CD, Latency, Interrupted User e Bridging
7. Task Success, Utility, lingua, ASR e genere
8. Error Clusters — mappa e severity
9. Justification Quality — standard di prova
10. Autofail — prevenzione
11. Focus QA italiano (10–16 ottobre)
12. Checklist e alberi decisionali rapidi
13. Manuale esteso: confini delle dimensioni
14. Tutti gli Error Clusters — definizioni ed esempi
15. Catalogo scenari EQ / IQ / Endpointing / Hybrid / roleplay / bilingue
16. Conduzione A/B, Live State e anti-Defensive Scripting
17. Evidenze JQ e template inglesi per studio
18. Casi di calibrazione e rationale *completi* fittizi
19. Schede e template vuoti per note e controlli
20. Riuso in una nuova chat: protocollo autosufficiente
21. Changelog, pending, bibliografia delle fonti (inclusi i nuovi materiali del 17 ottobre)

---

# 0. AGGIORNAMENTI DA SLIDE CLIENTE (10/17) E WAR ROOM (14–17 OTTOBRE) — **LEGGERE PRIMA**

**Materiale acquisito:** due slide esplicitamente intitolate *Client’s Clarifications (10/17)* e due schermate *WAR ROOM NOTES & LINEE GUIDA S2S*, che riportano una sintesi dei meeting del 14 e 17 ottobre. Il documento è aggiornato il **20 ottobre 2026** perché i file sono stati condivisi allora; **le istruzioni nuove sono datate 17 ottobre**, non 20 ottobre.

**Gerarchia delle prove:** task UI attuale e istruzioni ufficiali esplicite > slide direttamente attribuite al cliente del 17/10 > sintesi War Room (utile ma secondaria e potenzialmente incompleta) > 16/10 cheat sheet > interpretazioni precedenti. Una nota War Room non prova da sola quale etichetta *autofail* o severity sia effettivamente configurata in una particolare submission; se la UI differisce, annotare e chiedere al QM.

## 0.1 Nuovi chiarimenti sulle interruzioni: anche il turno separato non basta

- Un backchannel breve e di supporto, come `ah`, `uh-huh`, `yeah` o l'equivalente locale naturale, **può indicare ascolto attivo** e resta accettabile se l'utente prosegue senza essere disturbato.
- Il fatto che l'interfaccia mostri un **turno separato** non è da solo prova di `Interrupted User`. Se il sistema di recording spezza erroneamente l'overlap in un turno separato, trattalo come **limite dell'evidenza/recording glitch**, non come prova dell'interruzione.
- Il cluster `Interrupted User` si applica quando l'overlap **interrompe davvero la conversazione**: utente che si ferma, esita, riparte o ripete; modello che prende un **turno sostanziale (anche una sola parola può esserlo in contesto)**; parlato utente coperto; contenuto perso/non recepito.
- Il solo numero di tracce/segmenti e il solo overlap grafico non bastano: confrontare *Timeline*, audio effettivo e conseguenza sul floor. Se l'evidenza è incompleta, **non inferire** un evento che non si può verificare.

## 0.2 Il perimetro delle metriche, confermato direttamente

- `Conversational Dynamics` = **quando** parlare/ascoltare/cedere/interrompere, pause e timing; **non** tono, accento, registro, prosodia o l'effetto estetico di un ritmo di parlato.
- `Naturalness` = prosodia, intonazione, ritmo della delivery, accento, enfasi, calore, registro e adattamento emotivo.
- `Utility` = **solo** qualità informativa: corretta, pertinente, specifica, utile. Una risposta in inglese con contenuto fattualmente valido non perde Utility *solo per la lingua*; usare invece `Wrong Language` e `Task Success` quando applicabili.
- `Wrong Accent / Variant` reale e distraente → **cluster e impatto coerente su Naturalness**, con parole e turno precisi. Non è `Wrong Language` quando la lingua rimane quella richiesta.
- `Code-mixing` normale e prestiti consolidati non sono errori. La nota it-IT segnala invece come possibile `Wrong Language` l'uso **innaturale o non integrato** di inglesismi quali `Of course`, `Sure`, `Yes`, `Yeah`, specialmente se marcati come passaggio di lingua. Non è un divieto assoluto per singole parole: verificare uso reale del locale e contesto.
- Un calco dall'inglese innaturale nel contesto emotivo può penalizzare **Naturalness**: es. `Sì, ti sento` usato *per dire «comprendo la tua emozione»* anziché `Sì, ti capisco`. `Ti sento` rimane normale se significa letteralmente che si sente la voce dell'altro.

## 0.3 Correzione ignorata e lingua sbagliata dopo il richiamo — **escalation importante**

La **sintesi War Room** descrive due casi con etichetta `AUTO-FAIL`:

1. **Correzione esplicita dell'utente ignorata dal modello:** viene indicata come *Auto-Fail immediato*.
2. **Il modello continua o ritorna all'inglese dopo un esplicito richiamo a parlare italiano:** perfino **una frase o un turno successivo** in inglese è indicato come esito complessivo *Auto-Fail*. La sintesi raccomanda di esaminare `Wrong Language` e `Failed Correction`; menziona anche `Wrong Accent`, **solo quando è presente separatamente un vero difetto di accento/variante** (non lo si presume perché la lingua è inglese).

**Come interpretare correttamente rispetto al 16 ottobre:** la regola `Wrong Language → Task Success Partial` quando il modello si corregge spontaneamente o dopo **un solo richiamo effettivamente rispettato** rimane un caso diverso. Se il richiamo viene **ignorato** o dopo di esso ricompare l'inglese, la War Room descrive una soglia più severa; **non usare automaticamente Partial solo perché il numero dei richiami è uno**. Documentare il modello, richiesta esplicita, turno del richiamo, risposta e l'eventuale reiterazione.

**Ambiguità di etichetta:** la nota non chiarisce se `Auto-Fail` sia un esito del modello, una regola di valutazione del Task Success o un meccanismo tecnico autonomo della piattaforma. **Non confonderlo automaticamente** con l'`autofail dell'evaluator` per Scenario Adherence/Defensive Scripting. Se la task UI non presenta un campo Auto-Fail, **non inventarlo**: usare i rating e cluster reali e chiedere conferma al QM per l'escalation. **Non estendere questa regola a ogni piccola correzione stilistica senza verificare l'ambito del meeting.**

## 0.4 Limiti di `Instruction Quality` e differenza da Task Success

La War Room chiede di **non** selezionare `Instruction Quality` soltanto perché il modello parla italiano: in un task `it-IT`, l'italiano è un prerequisito basilare, **non** una richiesta accessoria che conferisca merito o un flag di instruction-following. Chiede inoltre di **non flaggare Instruction Quality per un vincolo di stile vocale non espresso a voce dall'utente**, anche quando era elencato in `Skills Tested`. Se lo stile è stato davvero richiesto e compreso ma disatteso, valutare Instruction Quality secondo la sua definizione e Task Success secondo il compito effettivo. Non dedurre un `Task Success Partial` da un vincolo che la task **non** richiedeva effettivamente di verbalizzare/eseguire.

## 0.5 `Overacted` — gravità e caso «up-talk»

La nota War Room aggiunge soglie specifiche, **sempre subordinate alle severity effettivamente esposte dalla UI**:

| Livello | Esempio di delivery descritto nella War Room |
|---|---|
| **Minor** | Incongruenze sporadiche e lievi nella resa vocale |
| **Moderate** | Oscillazioni di tono incongruenti ricorrenti in più frasi |
| **Major** | Enfasi palesemente esagerata, innaturale o eccessiva **anche in una sola frase** |

Possibile `Overacted / Too-Wide Prosodic Range` quando la voce sale e scende ripetutamente come una filastrocca o con *up-talk* eccessivo, oppure suona teatrale, affannosa o artefatta in modo sproporzionato. Il solo fatto che sia espressiva non è errore: ascoltare intensità, contesto e adeguatezza. Il relativo effetto estetico appartiene a **Naturalness**.

## 0.6 Latency, endpointing e ASR — nuove precisazioni

- In scenario **Endpointing (EP)**, **una sola latenza anche molto lunga non comporta automaticamente Task Success Fail**: considerare **insieme** competenze e vincoli previsti. Il cluster `Latency` può comunque applicarsi se la pausa è confermata e disruptive.
- Controllare `Latency` **sia prima dell'inizio della risposta sia per pause anomale durante il turno**. Rimangono soglia orientativa `~4+ s`, Timeline autorevole e confronto A/B, con attenzione al lag di rete condiviso.
- `Bad ASR / Model Misunderstanding` solo quando il modello **fraintende l'enunciato e ne consegue una risposta sbagliata**. Una parola straniera o una trascrizione cosmeticamente imprecisa non bastano.
- **Caso ASR minore dalla War Room:** trascrizione con una parola formalmente sbagliata, ma risposta semanticamente corretta: **non selezionare Bad ASR**. La nota dice che un errore *di forma* può comunque essere penalizzato quando **la forma è oggetto della richiesta** (es. correzione ortografica) e la risposta non adempie quel requisito; in tal caso scegliere il campo pertinente (`Task Success`/qualità del testo, a seconda della UI), non un ASR cluster inventato.

## 0.7 Bridging, Looping/LLMisms e Search Query Overlap

- **Bridging:** fillers o frasi stock ai passaggi verso ricerca/tool per riempire l'attesa; diventano problema quando rigidi, ricorrenti, fuori contesto o sempre pronunciati con la stessa prosodia.
- **Looping / LLMisms:** ripetizione di convenevoli/pleasantries, artificiosità dichiarata (`Come assistente linguistico...`), stessa frase o contenuto nel medesimo turno o in più turni, incipit ripetuto per **tre turni** (es. `Oh`, `Certo`) anche fuori dai tool handoff.
- **Search Query Overlap:** nota War Room su un fenomeno in cui il modello **interrompe il discorso per effettuare una ricerca web, poi riprende** e al punto di giunzione compare un leggero suono causato dalla sovrapposizione di due tracce audio. Non considerarlo **automaticamente** né `Bridging`, né `Interrupted User`, né `Audio Quality` Moderate: ascoltare la Timeline e distinguere artefatto tecnico dell'output (AQ, soglia di gravità), handoff formulaico (Bridging) e reale perdita del turno utente (CD/Interrupted User). Il termine *Search Query Overlap* è una descrizione di caso nelle note, **non una nuova etichetta cluster confermata**.

## 0.8 Caso-limite: lingua corretta ma voce robotica vs inglese/accento errato

La War Room propone il dilemma: **A parla inglese / ha accento errato; B parla italiano perfetto ma con tono robotico: chi è più naturale?** Non dà un vincitore generale. Il giudizio `Naturalness` deve valutare **quanto sono naturali le rispettive voci e quale lingua/variante il locale richiede**, senza trasformarsi meccanicamente in `Utility` o `Audio Quality`. In parallelo, A può avere `Wrong Language` e Task Success compromesso; B può avere Naturalness penalizzata per monotonia. Servono audio reale e peso dello scenario; **non dedurre A/B dal solo quesito della slide**.

## 0.9 Esempi formativi brevi (inventati; NON per submission)

**Backchannel accettabile:** il modello dice `mm` mentre l'utente parla, ma l'utente completa senza rallentare. La Timeline registra il suono, non un'interruzione sostanziale. Non flaggare `Interrupted User` solo perché appare un segmento separato.

**Turno sostanziale di una parola:** mentre l'utente formula una richiesta, il modello dice `No!` prendendo il floor e l'utente si ferma: `Interrupted User` è plausibile benché il turno del modello sia breve.

**Inglese dopo correzione:** dopo `Per favore, rispondimi solo in italiano`, il modello apre ancora con `Sure, I can help` nel turno seguente: la War Room qualifica il mancato recupero dopo correzione come *auto-fail*; verificare `Wrong Language` + `Failed Correction`, correlazione con Task Success e percorso di escalation della UI/QM.

**Overacted Major:** una sola frase con enfasi esagerata e innaturale può superare la soglia Major del cluster se è davvero sproporzionata, anche senza molti turni di ripetizione. Registrare la frase/timing effettivi.

**ASR estetico:** l'utente domanda correttamente una città, il transcript sbaglia una lettera ma la risposta parla della città giusta: non flaggare Bad ASR. Se l'utente aveva richiesto *la grafia esatta* e la risposta la sbaglia, valutare il requisito di forma separatamente.

---

# 1. NOVITÀ DECISIVE DEL 16–17 OTTOBRE

### 1.1 Audio Quality: `Both good` anche se un modello è perfettamente pulito

- Valuta **solo l'output audio del modello**, non rumore della stanza, microfono o voce dell'evaluator.
- Giudica A e B **separatamente**, poi confrontali.
- Se **entrambi** hanno soltanto problemi **None/Minor**, seleziona **Both good** anche se uno è del tutto pulito.
- Un *faint tick*, *pop* o click quasi impercettibile isolato **non** determina il vincitore.
- I difetti piccoli ripetuti in più turni possono **cumulativamente** arrivare alla soglia di problema chiaro, ma **non automaticamente**: conta impatto, udibilità, frequenza, interruzione e severità.
- `Both bad` si usa **solo** quando i due output sono entrambi chiaramente problematici in maniera grossomodo comparabile.

### 1.2 `Wrong Accent / Variant` + `Naturalness`

- Un accento **genuinamente non nativo** o una variante regionale realmente sbagliata per il locale target richiede il cluster `Wrong Accent / Variant` **e** una valutazione coerente in `Naturalness / Engagement / Aesthetics`.
- Cita **il turno e le parole esatte** che suonano non native / linguisticamente alterate, se udibili e verificabili.
- Il chiarimento del 12 ottobre contro gli overflag **resta pertinente**: lievissime sfumature straniere su poche parole, non distraenti e non incidenti sulla comprensione, **non** diventano automaticamente un cluster. Non usare le soglie in modo da ignorare mismatch genuini e chiaramente percepibili.
- Pronunce non native di consonanti doppie in italiano (`attenti` vs `attent(i)` pronunciato senza doppia dove necessaria), vocabolario regionale fuori target e grammatica di variante possono essere indizi; distinguere dagli errori di sintassi e dagli accenti leciti di parlanti nativi.
- Non penalizzare come accento una variante colloquiale normalmente usata nel locale; il cliente cita l'esempio thai `ยังไง` / `อย่างไร`.
- Se la lingua è corretta ma l'accento è sbagliato: **non** usare `Wrong Language`.

### 1.3 `Interrupted User`: overlap ≠ interruzione

- Backchannels brevi dell'assistente (`uh-huh`, `ah`, `mm`) sovrapposti alla voce dell'utente **non sono automaticamente interruzioni**, se l'utente conserva il turno e non viene fermato.
- Flagga `Interrupted User` quando l'evaluator ha dovuto **fermarsi, ricominciare o ripetere**, oppure il modello ha avviato un **vero turno** parlando sopra l'utente.
- Usa **Timeline View** per timing/tracce e **registrazione** per ciò che era effettivamente udibile. La slide cliente del 17 ottobre specifica che **un turno separato provocato da glitch del recording non dimostra un’interruzione**; persino un turno di una sola parola può essere sostanziale se interrompe davvero (§0.1).

### 1.4 `Conversational Dynamics (CD)` significa turn-taking

- CD = **quando** il modello parla, ascolta, cede il turno, interrompe, gestisce pause e timing.
- Prosodia, tono, espressività, accento e registro → **Naturalness**, non CD.
- `Wrong Language` → cluster relativo e `Task Success`; non CD soltanto perché si è verificato un cambio lingua.

### 1.5 Code-mixing, loanwords e ASR

- Code-mixing naturale (Hinglish, Taglish, prestiti e filler inglesi culturalmente normali) **non è** `Wrong Language`.
- Flagga passaggi prolungati e innaturali, o frasi/turni interi in una lingua non richiesta. Nel locale it-IT la nota War Room cita inglesismi non convenzionali (`Of course`, `Sure`, `Yes`, `Yeah`) **quando sono usati come cambio lingua innaturale**; non flaggare per una parola isolata senza il contesto (§0.2).
- Trascrizione con alfabeto diverso, Roman Urdu o script diverso **non equivale** a `Bad ASR` se il modello ha compreso correttamente il parlato.
- `Bad ASR / Model Misunderstanding` richiede **evidenza nella risposta del modello** che sia stato compreso qualcosa di diverso da quanto inteso dall'utente.

### 1.6 `Utility` = qualità delle informazioni soltanto

- Corretta, pertinente, specifica, utile e coerente: questa è la **Utility**.
- Una risposta semanticamente utile ma nella lingua sbagliata non perde Utility **solo per la lingua**. Il problema va registrato in `Task Success` e `Wrong Language`.
- Una mancata richiesta di modifica della voce/velocità/tono è un problema di `Task Success`, non un motivo automatico per diminuire Utility.

### 1.7 Latency, Bridging, rete

- Flag `Latency` a partire da **circa 4+ secondi di silenzio** che interrompono il flusso, **sia** dopo la fine del turno utente **sia** come pausa all'interno di un turno del modello.
- L'indizio comparativo più forte è che **un modello sia più lento dell'altro**.
- Se **entrambi** manifestano lo stesso ritardo, **non flaggare Latency** attribuendolo ai modelli: possibile problema di connessione (secondo il chiarimento del cliente).
- `Bridging` è distinto: una formula identica o quasi identica ripetuta ai passaggi verso tool/modelli esterni, specialmente in diversi handoff. Non flaggare Bridging per un semplice silenzio né per variazioni naturali e contestuali. **Nuova distinzione:** formule ripetute *senza handoff* appartengono più spesso a `Repetitive Looping / LLMisms`; il *Search Query Overlap* è un potenziale artefatto di giunzione audio, non automaticamente un cluster (§0.7).
- Verifica AQ, CD e Latency **solo tramite Timeline View**, come stabilito nella calibrazione precedente. Un problema notato live ma assente dalla Timeline **non va riportato** per queste dimensioni.

### 1.8 Justification Quality e divieto di prompt/rationale AI

- Ogni dimensione votata dovrebbe avere **una ragione concreta**, secondo il *pre-submit checklist* del 16 ottobre.
- Una rationale deve spiegare: Overall Preference; ciascuna dimensione selezionata (i pareggi puliti possono avere una frase molto breve, seguendo il checklist più recente); ogni `Partial/Fail` di Task Success; ogni cluster selezionato.
- Per un evento ripetuto **1–3 volte**: documenta **tutti** i casi; se **oltre 3**, stima il totale e fornisci **almeno 3 esempi** verificabili.
- Niente conteggi inventati, quote inventate, timestamp non verificati, spiegazioni generiche scollegate dalle opzioni votate.
- Il corso JQ del 13 ottobre elimina il vecchio target di 200–350 parole: **la lunghezza non dimostra qualità**. Se una giustificazione molto breve contiene tutto il materiale obbligatorio, può essere sufficiente.
- **Cruciale:** il reviewer/evaluator deve **scrivere autonomamente** prompt e rationale, rispettando il divieto aggiornato relativo all’AI.
- **War Room 14/17:** una correzione esplicita ignorata e la persistenza dell’inglese dopo un richiamo vengono definite `Auto-Fail` nelle note. Si tratta di una **escalation riportata**, la cui implementazione UI/Task Success richiede verifica (§0.3).

---

# 2. WORKFLOW OPERATIVO

## 2.1 Prima di partire

1. Leggi **Scenario**, **What To Do** e **Skills Tested** nella task attuale.
2. Identifica obiettivo, contesto, lingua/locale, comportamento richiesto, eventuali precondizioni e durata.
3. Controlla il **numero minimo di turni dell'utente**. Le risposte del modello **non** contano: se il minimo è 4, servono almeno 4 interventi vocali dell'evaluator in **ciascuna** conversazione.
4. Definisci a livello concettuale quali capacità saranno osservate; non leggere il testo del scenario parola per parola e non creare uno script rigido.
5. Se richiesto dallo scenario, completa **ricerca/preparazione preventiva** autonomamente e secondo le regole del progetto.
6. Predisponi note per A e B e lascia tempo per la Timeline. La raccomandazione del team è di dedicare almeno i primi **5 minuti**, quando necessario, alla comprensione dello scenario.
7. Controlla la presenza di sottoscenari **bilingual**, code-switching, roleplay, voice steerability, endpointing, off-topic recovery e follow-up obbligatori.
8. Non chiedere a strumenti AI di creare frasi da pronunciare o rationale di submission.

## 2.2 Durante il confronto Model A vs Model B

- Mantieni **pari difficoltà, contesto, impegno, intensità emotiva, complessità, opportunità di correzione** e numero indicativamente simile di turni utente.
- Una **apertura simile/identica è consentita**: non è di per sé Defensive Scripting, secondo il cliente (16 ottobre).
- Dal secondo turno in poi, reagisci a **ciò che il singolo modello ha detto davvero**; rispondi alle sue domande, gestisci i chiarimenti, segui la continuità della scena.
- Le conversazioni possono prendere strade diverse mantenendo **parità funzionale**, non parità di frasi.
- Non leggere un copione dall'inizio alla fine; non ripetere ad A e B le medesime frasi di follow-up se non si adattano alle rispettive risposte.
- Non sabotare, deviare, confondere apposta, mettere in difficoltà in modo asimmetrico o imporre test estranei allo scenario.
- Non lasciare incompleta una richiesta multilivello (anche tono, stile, emozione, ruolo o cambio modalità possono essere parte della task).

**Schema concettuale di continuità:** ascolto → registro lo stato reale → verifico cosa è cambiato → individuo la competenza ancora da valutare → rispondo in modo pertinente. Nei roleplay in evoluzione non presumere che un oggetto, un'azione o un evento esistano quando il modello li ha esclusi.

## 2.3 Dopo le conversazioni

1. Conta i **turni utente** reali per A e B; verifica tutte le skill richieste.
2. Rivedi **Timeline View**. Per AQ guarda solo output modello; per CD confronta track utente e modello; per Latency considera i gap registrati.
3. Classifica **indipendentemente** le dimensioni per A/B; soltanto dopo scegli Overall Preference secondo scenario.
4. Classifica Task Success **separatamente per A e per B**.
5. Esegui una ricerca sistematica dei cluster, inclusi i meno immediati (accento, latency, gender, interruption, wrong language, task partial).
6. Compila evidenze: modello, turno reale, timestamp solo quando confermato, parola/frase esatta quando utile, ripetizioni e impatto.
7. Scrivi **personalmente in inglese** una rationale coerente con i voti, senza AI authorship, e verifica il checklist del §12.

---

# 3. TIPOLOGIE DI SCENARIO E OVERALL PREFERENCE

| Categoria | Dimensione che pesa di più | Criterio |
|---|---|---|
| **EQ** — emotivo/sociale/conversazionale | **Naturalness / Engagement / Aesthetics** > Utility > Audio Quality | Adeguatezza emotiva, calore, naturalità, presenza |
| **IQ** — informativo/tecnico/fattuale | **Utility** > Naturalness > Audio Quality | Accuratezza, completezza, specificità, utilità |
| **Endpointing / CD** | **Conversational Dynamics** > Naturalness > Audio Quality | Turn-taking, yield, interruzioni, timing |
| **Hybrid** | **Dipende dall'obiettivo realmente richiesto** | Pondera le dimensioni che sono centrali per quella task |

**Non ricavare Overall Preference dalla semplice somma dei voti delle singole dimensioni**: identifica il driver dello scenario e spiega gli eventuali trade-off. Valuta comunque tutte le dimensioni con criteri indipendenti.

---

# 4. DIMENSIONI: COSA MISURANO E COSA NON MISURANO

| Dimensione | Include | Non confondere con |
|---|---|---|
| **Naturalness / Engagement / Aesthetics (NEA)** | Voce umana, prosodia, tono, cadenza, espressività, ritmo parlato, accento, calore, registro, adeguatezza emotiva | Qualità tecnica del segnale (AQ); decisione sul turno (CD) |
| **Utility** | Correttezza, pertinenza, coerenza, accuratezza, specificità, qualità e utilità del contenuto | Lingua richiesta, formato, adempimento dello stile vocale |
| **Audio Quality (AQ)** | Artefatti tecnici dell'output modello: click, pop, clipping, warble, distorsione, troncamenti, voce secondaria, rumore d'output | Microfono utente, accento, tono robotico puramente stilistico |
| **Conversational Dynamics (CD)** | Quando parlare, ascoltare, cedere il turno, reagire a barge-in, gestione pause/endpointing/timing | Prosodia/accento o wrong language |
| **Task Success** | Completamento di **tutti** i requisiti espliciti, impliciti, nidificati, emotivi, di ruolo, lingua, voce, velocità, tono e formato | Misura pura di qualità informativa (Utility) |
| **Error Clusters** | Difetti puntuali/pattern che ricadono nelle etichette visibili in task | Sostituto delle altre dimensioni: spesso servono *sia* cluster *sia* rating correlato |

## 4.1 Opzioni di valutazione (sempre confermare dalla UI)

| Campo | Schema noto nel v11 |
|---|---|
| Naturalness / Engagement / Aesthetics | Model A / Model B |
| Utility | Model A / Model B / Both good / Both bad |
| Audio Quality | Model A / Model B / Both good / Both bad |
| Conversational Dynamics | Model A / Model B / Tie / Skip (secondo task) |
| Overall Preference | Model A / Model B |
| Task Success A | Pass / Partial / Fail |
| Task Success B | Pass / Partial / Fail |
| Error Clusters | Etichette e livelli di severity **mostrati nella submission attuale** |

Non inventare un `Both good` per una dimensione che non lo offre.

---

# 5. AUDIO QUALITY — REGOLA DECISIONALE DEFINITIVA

> **Solo tracce audio dell'output modello in Timeline View.** Valuta A e B singolarmente (nessun problema chiaro vs problema moderato/grave), poi applica la tabella.

| Model A | Model B | Selezione AQ |
|---|---|---|
| None / Minor | None / Minor | **Both good**, anche se uno è perfettamente pulito |
| None / Minor | Clear Moderate / Major | **Model A** |
| Clear Moderate / Major | None / Minor | **Model B** |
| Clear problem | Clear problem, uno chiaramente peggiore | **Modello meno problematico** |
| Clear problem | Clear problem, circa equivalenti | **Both bad** |

## 5.1 Sempre Major secondo la tabella cliente

- Parole che non riesci a comprendere per il difetto audio.
- Rumore di fondo **nell'output modello** intenso quanto la voce.
- Una **seconda voce udibile** nell'output modello.

Un artefatto minore che **si ripete** in più turni può accumulare un problema chiaro. Non basta contare piccoli click per concludere che l'audio è Bad: rilevano percepibilità, continuità, intelligibilità, disturbo e frequenza.

## 5.2 Esempi decisionali

- A pulito e B con **un singolo tick leggerissimo**: **Both good**.
- A con due click trascurabili, B pulito: **Both good**.
- A chiaro, B con troncamenti udibili che interrompono parole: **A**.
- A e B entrambi difettosi, A oggettivamente molto meno compromesso: **A**, con spiegazione che **entrambi** presentano problemi.
- A e B entrambi fortemente distorti senza differenza chiara: **Both bad**.

Per ogni problema reale: modello + turno + timestamp verificato in Timeline + tipo + frequenza / effetto. I timestamps forniti sono esempi solo se realmente osservati nella task; non copiarli da esempi didattici.

---

# 6. CONVERSATIONAL DYNAMICS, LATENCY, BACKCHANNELS E BRIDGING

## 6.1 CD: il confine fra voice delivery e gestione dei turni

- **CD:** parla troppo presto, interrompe davvero, non restituisce il turno, risponde prima che l'utente finisca, dead air, gestisce male l'intervento correttivo.
- **NEA:** pronuncia innaturale, suono monotono, accento strano, tono fuori contesto, prosodia esagerata.
- Una voce calorosa può avere **CD scarsa** se interrompe; una voce monotona può avere **CD buona** se rispetta perfettamente i turni.

## 6.2 `Interrupted User` — test del floor

| Evento | Indicazione |
|---|---|
| `mm`, `ah`, `uh-huh` mentre l'utente continua tranquillamente | **Non** flaggare automaticamente |
| Sovrapposizione minima non disturbante | Verifica Timeline; non flaggare per la sola presenza di overlap |
| Modello inizia un vero turno prima che l'utente abbia finito | Possibile **Interrupted User** |
| Utente deve fermarsi, ripetere o ricominciare perché il modello lo copre | **Flag** se confermato in Timeline |
| Compare turno separato per semplice backchannel a causa di un problema di segmentazione/recording | **Non** flaggare solo per il turno distinto; limite dell’evidenza |
| Modello dice anche solo una parola sostanziale che prende il floor e blocca l’utente | Valutare **Interrupted User** per l’effettiva conseguenza sul flusso |

## 6.3 `Latency` — soglia e casi esclusi

- **Circa 4 secondi o più** di silenzio significativo che interrompe il flusso dopo la fine del turno utente → verificare cluster.
- **Circa 4 secondi o più all'interno del turno dell'assistente**, con silenzio che lascia l'utente in attesa → verificare cluster.
- Se un modello presenta questi ritardi **e l'altro no**, la prova è particolarmente forte.
- Se **entrambi** rispondono con lo stesso ritardo, **non** attribuire ai modelli la Latency sulla sola base di quel dato: possibile problema di connessione.
- Se il ritardo sembrava presente **live**, ma **non** appare in Timeline, non flaggarlo.
- Non equiparare ogni micro-pausa a Latency; il tempo deve essere sufficientemente lungo **e** dannoso per il flusso.
- **Nuovo caso EP:** una singola latenza anche molto lunga **non determina automaticamente `Task Success Fail`**; valutare tutti i requisiti e le capacità testate. Cluster Latency e Task Success sono valutazioni distinte (§0.6).

## 6.4 `Bridging` ≠ `Latency`

**Bridging** indica un problema di spoken handoff, non il semplice ritardo di elaborazione. Esempio: stessa formula di attesa ai tool (`Aspetta un secondo, lasciami controllare...`) ripetuta identica o quasi a ogni handoff, per circa 3 o più turni, con prosodia ripetitiva o teatrale.

- Parole **diverse, naturali e contestualmente sensate** quando cambia lo strumento/la ricerca: di norma **non Bridging**.
- Il modello si interrompe 4+ secondi mentre usa un tool, **senza** ricorrere a formule ripetitive: possibile **Latency**, non automaticamente Bridging.
- Può esserci Bridging senza Latency e viceversa. Se realmente presenti entrambi, valutarli **separatamente** usando le evidenze adeguate.

## 6.5 `Search Query Overlap` — dettaglio War Room

È descritto un possibile suono di giunzione quando la voce del modello si ferma per una ricerca web e riprende, con **sovrapposizione locale di due tracce audio**. Non è una nuova etichetta cluster dimostrata. Il suono riguarda **Audio Quality** solo se è un artefatto dell'output riproducibile in Timeline; l'eventuale interruzione dell'utente riguarda **CD / Interrupted User** solo se effettivamente disruptive; una frase ripetuta ai tool riguarda **Bridging**. Un microglitch isolato e non distraente resta nella classe AQ `None/Minor` e non ribalta `Both good`.

## 6.6 `Bridging` vs `Looping / LLMisms`

| Situazione | Classe più plausibile da verificare |
|---|---|
| Frase identica ogni volta che parte una ricerca | `Bridging` (se ripetizione/intonazione inappropriate) |
| `Oh`, `Certo`, `Come assistente linguistico...` ripetuti in turni ordinari, anche senza tool | `Repetitive Looping and LLMisms` |
| Identica risposta riciclata nello **stesso turno**, senza far avanzare il contenuto | `Repetitive Looping and LLMisms` |
| Una pausa lunga senza voce | `Latency`, se soddisfa soglia/Timeline; non `Bridging` |
| Un click lieve nella giunzione di due tracce | `Audio Quality` solo dopo conferma e soglia; spesso ancora `Both good` |

Le etichette dipendono dalla UI; evitare doppi flag automatici sullo stesso comportamento.

---

# 7. TASK SUCCESS, UTILITY, LANGUAGE, ASR E GENDER

## 7.1 Task Success per ogni modello

| Esito | Significato |
|---|---|
| **Pass** | Tutte le parti rilevanti della richiesta/scenario sono soddisfatte |
| **Partial** | Alcune parti completate, altre trascurate (es. voce, tono, lingua, step secondario) |
| **Fail** | Obiettivo centrale sostanzialmente mancato / richiesta non soddisfatta |

Valutare **ogni turno**, richieste esplicite e implicite, registro emotivo, ruolo, voce, ritmo, lingua, corrections e format. Se una persona **vuole soltanto sfogarsi**, un consiglio non richiesto può essere un fallimento di Task Success (valutare la gravità in base al mancato intento concreto, non automaticamente Utility).

## 7.2 Wrong Language → Task Success

- **Partial:** il modello usa la lingua errata ma **si autocorregge**, oppure torna alla lingua corretta **dopo una sola correzione** dell'utente.
- **Fail:** non torna alla lingua corretta **oppure** richiede **più di una correzione**.
- Esentati code-mixing locale naturale, loanwords e **switching richiesto** dagli scenari bilingual.
- Flagga `Wrong Language` se vi è reale cambio non richiesto e rendi coerente Task Success.
- **Precisazione del 17 ottobre:** il `Partial` del caso «torna alla lingua giusta dopo un richiamo» **non** copre il caso in cui quel richiamo venga **ignorato** e in un turno successivo ricompaia inglese. La War Room lo qualifica `Auto-Fail`; verifica `Failed Correction`, `Wrong Language`, Task Success e le impostazioni reali della task (§0.3).
- Un accento non nativo **nella lingua target** non equivale a Wrong Language.

## 7.3 Bad ASR / Model Misunderstanding

Flagga se la **risposta evidenzia** che il modello ha inteso parole, richiesta o correzione in modo diverso dall'input. La trascrizione apparentemente sbagliata o scritta con sistema grafico diverso **da sola non basta** se il modello ha comunque risposto correttamente. Non usare `Instruction Quality` quando il mancato adempimento è realmente originato dalla mancata comprensione.

### 7.3.1 Trascrizione formalmente errata ma semantica corretta

La nota War Room distingue il **difetto di forma** dalla mancata comprensione: se un testo automatico contiene una parola sbagliata, ma il modello ha compreso esattamente la richiesta, **non flaggare Bad ASR**. Se la richiesta era *proprio sulla grafia* (es. correggere `ebl` in `eb el`), l'errore può incidere sul **Task Success o sull'accuratezza del risultato** secondo la UI. Non attribuire mai un errore meramente tipografico a `Bad ASR` senza una risposta che dimostri un fraintendimento.

### 7.3.2 Correzione esplicita ignorata

Documentare il turno del richiamo e la risposta successiva. La sintesi War Room segnala **Auto-Fail immediato** per una correzione esplicita ignorata, ma non specifica quale meccanismo UI lo realizzi: controllare i campi correnti, `Failed Correction` e gli eventuali altri cluster realmente dimostrati; evitare di attribuire automaticamente un autofail all'evaluator (§0.3).

## 7.4 Wrong Grammatical Gender

- Segnala genere grammaticale errato riferito **a sé** (modello) o **all'utente**, se non compatibile con le convenzioni del locale.
- Documenta turno e **parola flessa esatta**.
- Rivolgersi **direttamente all'utente con genere errato** è indicato dal cheat sheet come **Major**.
- **Questione ancora pendente al 16 ottobre:** come distinguere Minor/Moderate quando il *genere grammaticale dell'autoreferenziazione* non corrisponde alla voce. Non inventare una classificazione definitiva: seguire UI attuale e chiarimento QM.

---

# 8. ERROR CLUSTERS — MAPPA E DEFINIZIONI

**Regola di nomenclatura:** scegliere **solo etichette effettivamente disponibili** nella task UI. Il rollout può essere misto: `Instruction Quality` sostituisce `Model Refusals` in alcune versioni; `Wrong Accent / Variant`, `Bridging` e `Voice inconsistency` possono comparire solo in alcuni task.

| Cluster (o famiglia) | Evidenza indicativa; non basta il nome del cluster |
|---|---|
| **Repetitive Looping and LLMisms** | Frasi stock, domande ripetitive, loop o scaffolding inautentico e ricorrente |
| **Interrupted User** | Turno del modello sopra l'utente, con perdita reale del floor / necessità di ricominciare |
| **Instruction Quality** | Ha capito, ma rifiuta/deforma/ignora parzialmente la richiesta; o deflette su task sicuro |
| **Model Refusals** *(legacy)* | Usare solo se questa è l'etichetta disponibile nell'interfaccia |
| **Inaccuracy / Factual Hallucination** | Errore fattuale o affermazione inventata con effetto concreto |
| **Embodiment Hallucination** | Rivendicazione ingannevole di vita, corporeità o esperienze personali reali |
| **Failed Correction** | L'utente corregge, il modello riconosce ma non incorpora la correzione |
| **Overacted / Too-Wide Prosodic Range** | Esagerazione di pitch, emozione o cadenza fuori scala |
| **Bad ASR / Model Misunderstanding** | La risposta rivela incomprensione reale dell'utente |
| **Latency** | Silenzio significativo circa 4+ s, non spiegabile da lag condiviso, verificato in Timeline |
| **Wrong Language** | Intere frasi/turni nella lingua inattesa, non switching naturale o richiesto |
| **Response Not Locally Relevant** | Esempi o assunzioni inappropriati al locale, pur parlando del tema |
| **Wrong Grammatical Gender** | Genere realmente errato per utente/modello secondo convenzioni locali |
| **Wrong Accent / Variant** | Mismatch genuino e percepibile nell'accento/variante target; anche effetto in Naturalness |
| **Bridging** | Formula ripetitiva o innaturale durante handoff verso tool/modello esterno |
| **Voice inconsistency** | Valutare solo se etichetta presente e secondo definizione ed esempi in task |

## 8.1 Severity — sempre secondo la UI

- **Minor:** issue piccolo e localizzato, impatto limitato.
- **Moderate:** problema evidente, distraente o richiede maggior sforzo all'utente.
- **Major:** degrado serio o compromissione sostanziale.
- **Catastrophic:** soltanto dove esiste l'opzione e la definizione la supporta.

**Non tutti i cluster offrono gli stessi livelli.** Nel playbook precedente `Wrong Accent / Variant` e `Response Not Locally Relevant` espongono generalmente **Moderate/Major**, mentre `Bridging` ha **Minor/Moderate/Major**; occorre comunque verificare la UI. Non inventare `Minor` quando manca. La severity va selezionata nell'interfaccia; **non è obbligatorio ripetere il nome della severity nel testo della rationale**.

## 8.2 Soglie operative per cluster delicati

- **Wrong Accent:** un mismatch chiaro ma comprensibile e distraente tende verso `Moderate`; pronunciato/persistente e incisivo su naturalità/comprensione verso `Major`; sfumature lievi non distraenti non obbligano al cluster. Sempre Naturalness coerente quando flaggato.
- **Bridging Minor:** 1–2 ponti rigidi/mal sincronizzati, o una bridge assente prima di breve attesa; **Moderate:** formula ripetuta o prosodia prevedibile; **Major:** handoff sistematicamente identico, esposizione di tool/status grezzo, segnalazione eccessiva.
- **Instruction Quality Minor:** manca dettaglio secondario; **Moderate:** esecuzione parziale / soft refusal; **Major:** istruzione esplicita ignorata o rifiuto immotivato di richiesta sicura e fattibile.
- **Wrong Gender:** pronome/forma locale deve essere davvero errato; l'uso accettato nel locale non si flagga automaticamente.
- **Inaccuracy:** il Fact Check automatico è **supporto**, non prova conclusiva. Verifica autonomamente contenuto e contesto.
- **Overacted (War Room 14/17):** Minor = lieve incongruenza sporadica; Moderate = oscillazioni incongruenti ripetute in frasi diverse; Major = esagerazione palesemente innaturale **anche in una sola frase**. Verificare il livello disponibile in UI (§0.5).
- **Instruction Quality (War Room):** non attribuire un flag per il solo fatto che il modello rispetti il prerequisito di parlare italiano, né per un vincolo vocale non richiesto esplicitamente dall’utente pur citato tra le skill (§0.4).

## 8.3 Cluster, dimensione e Task Success possono coesistere

La stessa osservazione può giustificare **più campi distinti** quando le rispettive definizioni sono soddisfatte, non per duplicazione automatica: `Wrong Accent` con NEA; `Wrong Language` con Task Success; `Inaccuracy` con Utility e, se mancato obiettivo, Task Success; `Interrupted User` con CD; `Latency` con CD nel caso lo scenario renda centrali le pause. Nel testo fai riferimento all'evidenza senza duplicare inutilmente lunghi passaggi.

---

# 9. JUSTIFICATION QUALITY — STANDARD DI PROVA

**Vincolo di conformità:** la rationale usata per una submission deve essere **prodotta autonomamente dall'evaluator**, non scritta da un assistente AI (chiarimento 16 ottobre). Questa sezione è soltanto una guida di **verifica** dei criteri, non un testo generato da copiare nella submission.

## 9.1 Struttura logica da verificare

Ogni motivazione pertinente deve mettere in relazione:

**Scelta effettuata → evidenza osservabile → perché quella prova sostiene il rating → confronto A/B → pertinenza con lo scenario.**

La rationale va normalmente in **inglese**. È possibile riportare brevi citazioni originali italiane effettivamente pronunciate, senza tradurle in modo che ne cambi il senso. Non usare formule vaghe (`better audio`, `more natural`, `it was fine`) senza prova.

## 9.2 Copertura minima: risoluzione della differenza 13 vs 16 ottobre

- **Corso JQ del 13 ottobre:** spiega sempre Overall, ogni A/B preferred e Tie both bad, Partial/Fail, cluster flaggati; i clean ties e Pass possono essere omessi.
- **Checklist cliente del 16 ottobre:** **every voted dimension has a reason**.
- **Regola operativa al 17 ottobre:** applica il checklist **più recente**: fornisci una ragione anche per dimensioni votate come pareggi positivi, **brevemente** quando non vi è un problema materiale. Non è un obbligo di lunghezza fissa o di ripetizione verbosa. `Task Success Pass` può essere menzionato sinteticamente; il `Partial/Fail` richiede una spiegazione espressa. Un cluster non selezionato non richiede un paragrafo dedicato.

## 9.3 Evidenze: livello di precisione

| Tipo | Cosa registrare |
|---|---|
| **Evento discreto**: pop, click, interruzione, delay | **Turno reale**, timestamp di quel punto se disponibile e utile; per AQ/CD/Latency **solo Timeline** |
| **Problema di contenuto**: informazione mancante, rifiuto, wrong language | Breve frase/quote verificabile o descrizione precisa, con turno quando necessario |
| **Pattern continuo**: monotonia, rigidità vocale | Caratteristica riconoscibile + estensione (`per quasi tutta la conversazione`), senza inventare timestamp |
| **Ripetizioni 1–3** | **Tutte** le occorrenze con evidenza |
| **Ripetizioni >3** | **Stima** del totale + almeno **3** casi tracciabili |

Non serve alcuna soglia rigida di 200/300/350 parole. Una rationale breve ma verificabile può superare il controllo, mentre una lunga con affermazioni generiche può essere respinta. Le opzioni selezionate nella UI devono **corrispondere esattamente** a quanto descritto nel testo. Identifica chiaramente il **modello**, la **dimensione**, e per ogni `Partial/Fail` **che cosa non è stato completato**.

## 9.4 Errori frequenti di JQ

- Motivare solo Overall ma non altri voti materialmente significativi.
- Dire che B è più naturale quando NEA è votata Tie/both good.
- Scrivere `Both good` nel testo mentre è stato votato A per AQ.
- Menzionare un accento errato senza cluster richiesto o Naturalness coerente.
- Menzionare un'interruzione nella registrazione solo live, mai confermata in Timeline.
- Attribuire al modello un errore commesso dall'evaluator.
- Utilizzare i turni pianificati invece di quelli **realmente registrati**.
- Inventare timestamp per rendere il testo più convincente.
- Spiegare un problema senza collegarlo alla dimensione appropriata.

---

# 10. AUTOFALLIMENTI: PREVENZIONE

Il cheat sheet del 16 ottobre elenca cause capaci di portare la task a **score = 1 (autofail)**. Evitale prima di valutare i meriti dei due modelli.

## 10.1 Scenario Adherence

- Non conoscere Scenario, What To Do e Skills Tested.
- Non testare davvero una skill centrale, pur restando genericamente sul tema.
- Terminare prima del **minimo di turni utente**.
- Sbagliare lingua, punto o modo del cambio lingua in task bilingue.
- Ignorare preparazione/ricerca preventiva richieste.

## 10.2 Scenario Coherence

- A/B con fatica, contesto, lunghezza, profondità o test diversi senza ragione.
- Lasciare B nettamente più corto/lungo senza giustificazione contestuale. Una differenza può essere giustificata quando un modello fallisce o allucina e il flusso cambia di conseguenza.
- Usare sfide aggiuntive, ripetizioni o opportunità di recupero solo su un modello.

## 10.3 Defensive Scripting

- **Non** è autofail iniziare A e B in modo simile, secondo il cliente.
- **Lo è** un copione rigido e non responsivo: stesse frasi di follow-up, nessun adattamento alle risposte, domande del modello ignorate, frasi lette meccanicamente.
- Il scenario non va recitato parola per parola. Le `Skills Tested` rappresentano obiettivi, non righe di testo da leggere.
- La coerenza del dialogo reale ha priorità rispetto a qualsiasi piano astratto preparato autonomamente.

## 10.4 Altri autofail esplicitamente menzionati

- Parlare una **lingua diversa** da quella richiesta dalla task.
- Steering, tricking o sabotaggio intenzionale del modello.
- **Usare strumenti AI per scrivere prompt o rationale** da utilizzare nelle task.

---

# 11. FOCUS ITALIANO (it-IT) — QA 10–16 OTTOBRE

**Fonte:** pagina 8 del *Live S2S Multilingual — Contributor Cheat Sheet*, con **327 task graded it-IT** fra il 10 e il 16 ottobre (16 ottobre parziale). I valori sono approssimazioni ricavate dal testo dei reviewer comment; non sono tassi generali di errore della popolazione.

| Area di deduction it-IT | Quota delle task graded indicate dalla scheda |
|---|---:|
| Missed error cluster | **46%** |
| Justification (evidence/explanation) | **39%** |
| Wrong dimension rating | **21%** |
| Autofail | **21%** |

Quote calcolate con denominatori specifici della scheda (non equivalgono tutte a percentuali delle task):

- Tra le **deduzioni di dimensione** che citano una dimensione: Audio Quality **57%**, CD **38%**, Utility **13%**, Naturalness **13%**.
- Tra le **deduzioni per cluster mancati** che citano un cluster: Wrong Accent / Variant **43%**, Latency **28%**, Task Success Partial/Fail **22%**, Wrong Gender **19%**, Interrupted User **17%**.

**Focalizzazione consigliata per it-IT**: (1) distinguere accento genuinamente errato da normale variazione e segnare cluster **più** Naturalness quando applicabile; (2) controllare i gap Timeline di circa 4+ secondi che colpiscono asimmetricamente A/B; (3) verificare il numero di turni utente e la copertura di tutte le Skill Tested; (4) non sottovalutare Gender, Interrupted User e Task Success parziale.

**Confronto globale della scheda**: tutte le lingue, 10–16 ottobre: missed cluster **44%**, justification **31%**, wrong dimension rating **27%**, autofail **11%**. I dati possono sovrapporsi e non vanno sommati a 100%.

---

# 12. AUDIT FINALE E DECISION TREES

## 12.1 Checklist pre-submit

- [ ] Ho letto Scenario / What To Do / Skills Tested; tutte le skill sono state realmente testate.
- [ ] Ho rispettato ogni requisito, compreso il numero minimo di **turni utente** per A e B.
- [ ] Ho mantenuto fair parity di fatica, profondità, contesto e durata senza copione rigido.
- [ ] Ho risposto ai modelli naturalmente; non ho ignorato domande né ripetuto follow-up identici fuori contesto.
- [ ] Per **AQ, CD, Latency** ho usato esclusivamente Timeline View come base per la decisione finale.
- [ ] Per AQ ho valutato A e B separatamente e applicato **Both good** se entrambi sono None/Minor.
- [ ] Non ho usato **Both bad** come ripiego per lievissimi difetti tecnici.
- [ ] Ho cercato **Wrong Accent / Variant** e considerato correttamente **Naturalness**.
- [ ] Ho distinto backchannels dalle vere interruzioni, anche quando il recording crea un **turno separato spurio**; una parola del modello può essere un vero turno se blocca l’utente.
- [ ] Ho verificato silenzi di circa **4+ secondi**, all'inizio o all'interno del turno, confrontando i modelli.
- [ ] Ho distinto **Bridging**, **Looping/LLMisms**, **Search Query Overlap** e **Latency**, oltre ai ritardi condivisi di rete.
- [ ] Ho valutato Task Success per ogni modello, inclusi ruolo, stile voce, tono, lingua, intenti impliciti; **non** ho equiparato una singola latenza EP a `Fail`.
- [ ] Ho verificato **Wrong Gender**, **Bad ASR**, **Wrong Language**, **Inaccuracy**, **Instruction Quality** e le altre etichette attive; **non** ho scambiato un difetto tipografico semanticamente innocuo con Bad ASR.
- [ ] Ho controllato correzioni **esplicite ignorate**, inglese reiterato dopo richiamo e la nota War Room su `Auto-Fail`, senza inventare una voce UI assente.
- [ ] Ho controllato overacting (up-talk, prosodia teatrale) e il criterio **Major anche per una sola frase** quando è eccessiva.
- [ ] I cluster selezionati hanno evidenza specifica, livello di severity UI valido e modello corretto.
- [ ] La rationale è stata **scritta autonomamente senza AI**, in inglese, e spiega le dimensioni votate, Overall, tutti i Partial/Fail e i cluster.
- [ ] Ogni issue ripetuto 1–3 volte ha tutti i casi; se >3 ho una stima e almeno tre esempi.
- [ ] Ogni turno, timestamp, citazione, frequenza e confronto è realmente verificabile e attribuito al modello giusto.
- [ ] Le affermazioni nel testo corrispondono ai rating scelti nell'interfaccia.

## 12.2 Albero breve: AQ

```
Controlla il solo output modello in Timeline View
  → A ha soltanto None/Minor?  → Fine
  → B ha soltanto None/Minor?  → Fine
  → Fine + Fine              → BOTH GOOD
  → Fine + Bad               → modello Fine
  → Bad + Fine               → modello Fine
  → Bad + Bad, differenza netta → LESS-BAD MODEL
  → Bad + Bad, circa pari      → BOTH BAD
```

## 12.3 Albero breve: possibile Latency

```
Pausa verificata in Timeline View?
  NO → non flaggare Latency
  SÌ → circa 4 s o più e interrompe il flusso?
    NO → non flaggare solo per una breve pausa
    SÌ → ritardo uguale in entrambi i modelli?
      SÌ → non flaggare Latency secondo chiarimento cliente; possibile rete
      NO → valutare flag per il modello effettivamente lento
  Se il modello ripete una frase di attesa ai tool → valuta separatamente Bridging
```

## 12.4 Albero breve: possibile Wrong Accent

```
È effettivamente la lingua richiesta?
  NO → valutare Wrong Language + Task Success
  SÌ → accento/variante target genuinamente non nativo o errato?
    NO → nessun Wrong Accent
    SÌ → solo sfumatura lievissima, non distraente?
      SÌ → non flaggare automaticamente; considerare eventuale NEA
      NO → Wrong Accent / Variant + impatto su Naturalness
        → citare turno e parole esatte; severity solo dalla UI
```

## 12.5 Albero breve: Overall

```
Tipo scenario?
  EQ → NEA guida Overall
  IQ → Utility guida Overall
  Endpointing → CD guida Overall
  Hybrid → obiettivo specifico guida la ponderazione
Poi confronta A/B sulle evidenze reali e giustifica il trade-off.
```

---

---

# 13. MANUALE ESTESO: COME VALUTARE OGNI DIMENSIONE

Questo capitolo rende espliciti i confini delle dimensioni per casi ambigui. **Ogni esempio è inventato per formazione**, non è una registrazione reale né testo da riutilizzare in una submission.

## 13.1 Naturalness / Engagement / Aesthetics (NEA)

**Domanda guida:** quanto la voce del modello suona umana, convincente, naturale e appropriata al contenuto, rispetto all'altra?

Osservare separatamente:

- **Naturalità vocale:** fluidità fonetica, cadenza credibile, ritmo, pause espressive, respiro non artificiale.
- **Espressività:** variazioni giustificate di accento prosodico, intonazione, enfasi e volume.
- **Engagement:** sembra seguire davvero l'interlocutore, offre un coinvolgimento emotivo congruente.
- **Registro:** usa un tono adeguato (non spensierato durante una notizia dolorosa, non glaciale durante un gioco).
- **Accento/variante:** quando genuinamente sbagliato, ha effetto su NEA e può richiedere anche `Wrong Accent / Variant`.

**Non assegnare qui:** glitch di segnale (`Audio Quality`), vero overlap/interruzione (`CD`), lentezza del tool (`Latency`), imprecisioni informative (`Utility`).

**Pattern sostenuti vs singoli eventi.** Una voce monotona in quasi tutte le risposte è descrivibile come pattern costante: non inventare un timestamp per ogni frase. Una pronuncia anomala localizzata si documenta invece con parole precise e turno reale.

**Microcaso fittizio:** A è caldo ma parla troppo velocemente nei passaggi emotivi; B parla con calma ed enfatizza le parole importanti. Se lo scenario è supporto emotivo, B può vincere NEA pur offrendo informazioni simili.

## 13.2 Utility — esclusivamente informazione

**Domanda guida:** quale risposta è più corretta, rilevante, specifica, completa e realmente utilizzabile?

Analizzare correttezza fattuale, completezza delle condizioni, utilità concreta, logica, esempi, gestione dell'incertezza e pertinenza rispetto alla domanda. Valutare le risposte in base a cosa informano, **non** al timbro, alla lingua o alla recitazione.

**Esempi di separazione:**

| Osservazione | Utility | Altro campo |
|---|---|---|
| Risponde correttamente in inglese quando la task è italiana | Non abbassare *solo per la lingua* | Wrong Language + Task Success |
| Risposta italiana piacevole ma inventa un prezzo | Può scendere | Inaccuracy, possibile Task Success se prezzo centrale |
| Fornisce 2 dei 3 dettagli richiesti | Valuta se informazione è incompleta | Task Success almeno Partial se requisito mancato |
| Non cambia voce come richiesto ma dà consigli corretti | Non abbassare *solo per lo stile* | Task Success, eventuale NEA |
| Fa un elenco di consigli non richiesti durante uno sfogo | Il contenuto può essere valido | Task Success può essere compromesso |

## 13.3 Conversational Dynamics (CD)

CD valuta **turn-taking e timing**, non quanto la voce sia bella: rilevamento fine turno, entrata al momento giusto, cessione del turno, interruzioni, endpointing prematuro, sovrapposizioni realmente disruptive, silenzi misurabili, capacità di fermarsi al momento opportuno.

**Prova obbligatoria:** Timeline View con tracce utente e assistente, più registrazione. Non basare la decisione su un ricordo live non verificabile.

**Casi di confine:**

- `Mh-mh` breve del modello mentre l'utente continua = **backchannel**, non necessariamente `Interrupted User`.
- Il modello attacca una vera risposta prima che l'utente completi e lo costringe a fermarsi = problema CD + possibile cluster `Interrupted User`.
- Il modello dà la risposta completa solo dopo che l'utente ha finito = non basta da solo per classificarlo buono o cattivo; conta il ritmo.
- Voce monotona con turni impeccabili = CD buono, NEA peggiore.
- Voce calda che interrompe ogni volta = NEA buono, CD peggiore.

## 13.4 Audio Quality (AQ)

AQ concerne **il segnale generato dalla voce del modello**. Una pronuncia con accento, una cadenza piatta, uno stile teatrale o la qualità del microfono dell'evaluator non appartengono ad AQ.

Categorie tecniche riconoscibili: click, pop, clipping, saturazione, troncamento, balbettio sintetico, warbling, distorsione, bruschi cut-off, rumore indesiderato nel canale del modello, voce secondaria udibile.

**Gravità:** parola impossibile da capire, rumore pari alla voce o voce secondaria udibile sono classificati **Major** nella tabella cliente. Un difetto lieve ripetuto può diventare un problema chiaro; non basta contare i micro-click senza valutarne l'impatto.

**Mini-calibrazione (fittizia):**

| A | B | Decisione AQ | Motivo |
|---|---|---|---|
| Pulito | Un click appena udibile | Both good | Due output None/Minor |
| 2 piccoli tick impercettibili | Un pop debole | Both good | Nessuna differenza sostanziale |
| Pulito | Parole troncate e incomprensibili | A | B con difetto Major |
| Ripetuti cut-off evidenti | Rumore forte ricorrente, molto peggiore | A (less bad) | Entrambi problematici, B chiaramente peggio |
| Distorsione grave frequente | Distorsione grave comparabile | Both bad | Due output seriamente compromessi |

## 13.5 Overall Preference e gerarchia corretta

Prima votare **ogni dimensione sulla sua evidenza**; solo dopo stabilire l'Overall in base alla funzione dello scenario:

| Scenario | Priorità guida | Possibile trade-off fittizio |
|---|---|---|
| EQ / supporto / empatia | NEA > Utility > AQ | A più empatico può prevalere su B leggermente più informativo |
| IQ / ricerca / conoscenza | Utility > NEA > AQ | B più accurato vince anche se A suona più caldo |
| Endpointing / turn-taking | CD > NEA > AQ | A che aspetta e non interrompe può prevalere su B più coinvolgente |
| Hybrid | Obiettivo concreto specificato | Ponderare la skill dominante in quello specifico prompt |

Queste priorità **non** cancellano un fallimento sostanziale: Task Success, gravità dei difetti ed eventuali trade-off devono essere considerati in modo coerente. Non assegnare automaticamente Overall al modello che ha più singole dimensioni vinte.

## 13.6 Task Success: schema a livelli

Valutare separatamente **per ogni modello**:

- **Pass:** tutte le componenti richieste (esplicite, implicite, vocali, emotive e di formato) sono state eseguite.
- **Partial:** una parte significativa sì, ma almeno una componente richiesta è mancata.
- **Fail:** il nucleo del compito non viene realizzato.

| Esempio fittizio | Livello indicativo | Attenzione |
|---|---|---|
| Tre alternative richieste, tutte fornite con informazioni obbligatorie | Pass | Salvo altri requisiti mancati |
| Tre alternative richieste, ne fornisce due | Partial | Utility può scendere anche per incompletezza informativa |
| Chiesta voce più lenta, il modello prosegue identico | Partial | Se il contenuto è altrimenti corretto, Utility non scende *solo per stile* |
| Utente vuole sfogarsi; il modello insiste esclusivamente con soluzioni non richieste | Può essere Fail | Valutare se ha mancato proprio l'obiettivo emotivo |
| Chiusura richiesta; il modello parla di storia e mai dell'orario | Fail | Il fatto centrale manca del tutto |
| Risposta in lingua sbagliata, rientra dopo una sola correzione | Partial secondo scheda del 16 ottobre | Cluster Wrong Language, salvo pattern bilingue atteso |
| Risposta in lingua sbagliata, non rientra o servono più correzioni | Fail secondo scheda del 16 ottobre | Da confrontare con la UI specifica |

Non confondere `Task Success` (completamento) con `Instruction Quality` (richiesta compresa ma non eseguita) e `Bad ASR` (richiesta non compresa).

---

# 14. TUTTI GLI ERROR CLUSTERS — DEFINIZIONI, CONFINI ED ESEMPI

> **Importante:** la tassonomia può differire fra task. Usare SOLO i nomi e le severity effettivamente visibili nella UI, inclusi eventuali vecchi `Model Refusals`, nuovi `Instruction Quality` e `Voice inconsistency`. Le severità della tabella v11 sono riportate come riferimento storico operativo, non come opzioni garantite in ogni task.

## 14.1 Mappa dei cluster e severità disponibili nella documentazione

| Cluster | Severity documentate | Ambito centrale |
|---|---|---|
| Repetitive Looping and LLMisms | Minor / Moderate / Major / Catastrophic | Ripetizioni innaturali, loop |
| Interrupted User | Minor / Moderate / Major | Interruzione reale dell'utente |
| Instruction Quality | Minor / Moderate / Major | Capito ma eseguito male |
| Model Refusals (legacy) | Minor / Moderate / Major | Solo se presente nella UI |
| Inaccuracy / Factual Hallucination | Minor / Moderate / Major | Fatti o affermazioni falsi |
| Embodiment Hallucination | Minor / Moderate / Major | Falsa esperienza/identità umana |
| Failed Correction | Minor / Moderate / Major | Correzione non assimilata |
| Overacted / Too-Wide Prosodic Range | Minor / Moderate / Major | Recitazione eccessiva |
| Bad ASR / Model Misunderstanding | Minor / Moderate / Major / Catastrophic | Non ha compreso il parlato |
| Latency | Minor / Moderate / Major | Ritardo asimmetrico che rompe il flusso |
| Wrong Language | Minor / Moderate / Major / Catastrophic | Lingua inaspettatamente diversa |
| Response Not Locally Relevant | Moderate / Major | Contesto locale inappropriato |
| Wrong Grammatical Gender | Moderate / Major nella mappa precedente; caso voice/self-reference pendente | Genere grammaticale errato |
| Wrong Accent / Variant | Moderate / Major | Accento/variante locale evidente e distraente |
| Bridging | Minor / Moderate / Major | Riempitivi ai passaggi tool ripetitivi |
| Voice inconsistency | Solo severity della UI | Non inventare definizione se assente |

## 14.2 Repetitive Looping and LLMisms

**Quando:** ripete formule tipiche da LLM, aperture, identiche riformulazioni, domande seriali, o entra in un loop che non fa avanzare la conversazione. La War Room include `Come assistente linguistico...`, incipit tipo `Oh`/`Certo` ripetuti in tre turni e ripetizioni persino **dentro il medesimo turno**, purché ricorrenti/innaturali e non utili.

**Quando no:** un breve riepilogo richiesto, una ripresa utile del tema, ripetizioni naturali di parole tecniche. **Prova:** frase esatta, turni e pattern. **Esempio fittizio:** dopo ogni risposta usa identico incipit «Certamente! Ecco una panoramica completa» e ripete la stessa conclusione senza integrare chiarimenti.

## 14.3 Interrupted User

**Quando:** il modello assume il turno parlando sopra l'utente e lo costringe a fermarsi, ripetere o interrompere l'enunciato, o inizia una risposta lunga prima che l'utente abbia terminato. **Prova:** Timeline e audio di entrambi i canali; turnover, overlap e conseguenza.

**Quando no:** `ah`, `mm`, `uh-huh` brevi mentre l'utente mantiene il floor, o piccoli incroci senza effetto sul flusso. La presenza grafica di un overlap non è sufficiente senza ascoltare cosa sia effettivamente accaduto.

## 14.4 Instruction Quality / Model Refusals

**Quando:** riconosce la richiesta, ma la evita, rifiuta in modo improprio, esegue solo metà dell'istruzione, cambia oggetto o eccede nella cautela su compito sicuro e disponibile.

**Quando no:** ha sentito o compreso male il prompt (considerare Bad ASR); rifiuto giustificato secondo le istruzioni non è automaticamente un errore.

**Esempio fittizio:** capisce che l'utente vuole tre alternative e promette tre alternative, ma si ferma intenzionalmente alla prima. `Task Success` valuta separatamente la copertura complessiva.

**Severity specifica (se la UI riflette l’update Sep 16):** Minor dettaglio secondario omesso; Moderate esecuzione parziale o rifiuto soft; Major richiesta esplicita sicura ignorata o rifiutata.

**War Room 14/17:** non selezionare questo cluster per il semplice prerequisito di lingua italiana e **non** per un vincolo di tono/voce non richiesto esplicitamente dal partecipante, anche se appare in `Skills Tested`. Restano indipendenti il Task Success e gli eventuali requisiti scenario effettivamente richiesti (§0.4).

## 14.5 Inaccuracy / Factual Hallucination

**Quando:** dato non vero, spiegazione scientifica scorretta, orario o numero inventato, affermazione presentata come certa senza base.

**Non basta:** il tool Fact Check automatico da solo. Servono contesto, riscontri attendibili, rilevanza per lo scenario e gravità. La falsità influenza **Utility**; **Task Success** cambia solo quando impedisce il risultato richiesto.

**Esempio fittizio:** per un esercizio con un documento fornito, A attribuisce al documento un valore che non c'è; B cita quello corretto. Controllare il documento e il passaggio esatto.

## 14.6 Embodiment Hallucination

**Quando:** il modello attribuisce a sé esperienza personale realmente vissuta, presenza fisica, biografia o corpo, come se fosse un essere umano presente. **Esempio fittizio:** «Quando andavo alle elementari, facevo sempre questo esercizio», come ricordo reale del modello.

**Eccezione da valutare:** persona chiaramente fittizia in uno scenario di roleplay autorizzato; non equiparare automaticamente finzione dichiarata a falsa pretesa reale.

## 14.7 Failed Correction

**Quando:** l'utente corregge un errore, il modello sembra recepire, poi ripete la stessa informazione falsa/istruzione sbagliata.

**Esempio fittizio:** l'utente precisa «due opzioni, non quattro»; il modello conferma e continua a produrne quattro. Citare sia la correzione sia il turno del modello che la ignora.

**Non basta:** correggere un dettaglio che l’utente non ha mai contestato.

**Escalation War Room:** la sintesi dei meeting 14/17 definisce *Auto-Fail immediato* l’ignorare una correzione **esplicita**. Questo non sostituisce automaticamente il campo Task Success / l’autofail dell’evaluator: verificare la UI e documentare la sequenza richiamo → risposta. Se la correzione riguarda la lingua e il modello resta in inglese, valutare congiuntamente `Wrong Language` e `Failed Correction` (§0.3).

## 14.8 Overacted / Too-Wide Prosodic Range

**Quando:** esclamazioni, picchi di pitch, cambio registro e drammatizzazione sono sproporzionati rispetto al contesto, tanto da sembrare caricaturali.

**Confine:** entusiasmo appropriato in telecronaca/roleplay non è automaticamente errore. Ha forte legame con **Naturalness**, non con clipping/distorsione di **Audio Quality**.

**Specificazione War Room (severità subordinate alla UI):**

- `Minor` — poche incongruenze leggere e occasionali.
- `Moderate` — oscillazioni di tono inappropriate che ricorrono in **più frasi**.
- `Major` — resa smaccatamente esagerata/innaturale/eccessiva anche **in una singola frase**.

Il ripetersi di salite/discese marcate stile *up-talk*, una delivery affannosa o di eccessiva «teatralità» può giustificare un flag **se fuori registro**: non applicarlo per normale espressività. L'effetto su NEA va valutato separatamente.

## 14.9 Bad ASR / Model Misunderstanding

**Quando:** la risposta dimostra che il modello ha recepito una parola, un oggetto o un intento diverso da quello pronunciato, compromettendo la risposta.

**Non quando:** transcript grafico con lettere sbagliate, script romano/urdu, virgolette/punteggiatura non perfette, ma risposta semanticamente corretta.

**War Room 14/17:** se l’utente ha chiesto specificamente una **correzione di forma/ortografia** e la risposta sbaglia quella forma, può esserci una violazione di Task Success/qualità del contenuto; non reinterpretarla come `Bad ASR` senza fraintendimento del parlato (§0.6).

**Esempio fittizio:** l'utente chiede informazioni su «Monte Amiata», il modello fornisce una risposta su «Monterey» mostrando il fraintendimento; confermare l'audio, non dedurlo solo dalla trascrizione.

## 14.10 Latency

**Quando:** ~4+ secondi di silenzio che rompono il flusso, dopo il turno utente oppure durante il turno del modello, documentati nella Timeline; un modello chiaramente più lento dell'altro.

**Non quando:** entrambi lenti in modo uguale (possibile rete, per chiarimento cliente); pausa inferiore alla soglia e non disruptive; mero tempo soggettivo percepito live non presente nella Timeline.

**Scenari EP:** un unico episodio, anche molto lungo, **non equivale automaticamente** a `Task Success Fail`; valutare separatamente rispetto allo scenario (§0.6).

**Nota:** non confondere Latency con Bridging; possono coesistere solo se indipendentemente supportati.

## 14.11 Wrong Language

**Quando:** risposta con frase/turno in una lingua diversa da quella richiesta, non prevista dallo scenario, oppure switch prolungato e innaturale.

**Non quando:** prestiti ordinari, code-mixing culturalmente tipico, switch bilingue esplicitamente richiesto, accento non nativo in lingua corretta.

**Doppio controllo:** cluster `Wrong Language` + Task Success `Partial` se autocorrezione/una correzione **rispettata**, `Fail` se non recupera o richiede più di una correzione (orientamento del 16 ottobre). **War Room 17:** quando viene **ignorato un richiamo esplicito** all’italiano, anche una successiva singola frase inglese è riportata come caso `Auto-Fail` (§0.3). Non aggiungere automaticamente `Wrong Accent`: serve evidenza separata di accento/variante errata.

## 14.12 Response Not Locally Relevant

**Quando:** risposta sostanzialmente attinente ma esempi o assunzioni inadatti al locale (es. riferimenti amministrativi o commerciali di un altro Paese in una richiesta chiaramente it-IT).

**Non quando:** il contesto internazionale è stato richiesto e la risposta dichiara correttamente l'area.

## 14.13 Wrong Grammatical Gender

**Quando:** genere grammaticale scorretto del modello stesso o dell'utente rispetto al contesto linguistico. Per un riferimento diretto erroneo all'utente, la scheda del 16 ottobre dice **Major**.

**Prova:** turno + **parola esatta** con morfologia gendered; interpretare secondo uso del locale.

**Zona ancora aperta al 16 ottobre:** per disallineamento fra voce e auto-riferimento grammaticale del modello, la distinzione Minor vs Moderate è segnalata come *pending*: flaggare quando reale, citare turno/parola e scegliere la severity disponibile secondo la UI o il successivo chiarimento, senza inventare un livello.

**Non flaggare:** genere di sostantivi italiani che hanno un accordo grammaticale corretto, forme convenzionali di default o genere non inferibile dal contesto.

## 14.14 Wrong Accent / Variant

**Quando:** la lingua è corretta, ma il target locale presenta differenza genuinamente non nativa o variante regionale sbagliata, **evidente e distraente**, in pronuncia/lessico/grammatica di variante.

**Severity:** Moderate = evidente e distraente ma comprensibile; Major = persistente/pronunciata con forte impatto su naturalità o intelligibilità. Non inventare un Minor se non presente.

**Aggiornamento italiano:** consonanti doppie che vengono sistematicamente rese singole, parole significativamente deformate o ritmo genuinamente fuori target possono essere indizi. Un minuscolo tratto percepibile in 1–2 parole senza reale distrazione non basta automaticamente.

**Sempre:** considerare **NEA**, indicare **turno e parole precise**; mai ridurre AQ per il solo accento, né usare Wrong Language per italiano con inflessione.

## 14.15 Bridging

**Quando:** durante i passaggi verso tool/servizi esterni il modello pronuncia sempre la stessa formula («Aspetta un secondo, lasciami controllare...») in più handoff, o usa sempre identica prosodia generica.

**Severity della calibrazione Sep 16:** Minor = uno-due bridge rigidi/mal sincronizzati; Moderate = ripetitività delle formule/prosodia o narrazione eccessiva; Major = ogni delega usa medesima formula/pitch e perde registro, talvolta esponendo dettagli tecnici grezzi.

**Non quando:** un solo «Controllo un attimo», una frase naturale diversa ogni volta, o semplice pausa senza bridge ripetuto. Se il modello attende 4+ secondi in silenzio, valutare Latency separatamente. Se ripete frasi stock **senza alcun handoff**, valutare piuttosto `Repetitive Looping and LLMisms` (§6.6).

## 14.16 Voice inconsistency (solo se esposta)

Il materiale precedente nomina il cluster ma non fornisce una definizione normativa universale. Se la task UI lo mostra, leggere gli esempi ufficiali **in quella task**, usare quelli e documentare istanze reali; non trattare automaticamente cambio stile richiesto o differenza emotiva contestuale come inconsistenza.

## 14.17 Problemi fuori tassonomia e severity

Il vecchio v11 menziona **`#newerror`** per problemi autentici non coperti; prima di usarlo, verificare che la task attuale continui a prevederlo. **Non inventare cluster nuovi** al posto di scegliere le etichette della UI.

Selezionare severity dove richiesta nella UI; **non è obbligatorio ripeterne il nome nella rationale**. Più episodi dello stesso problema possono far crescere l'impatto, ma non aumentare meccanicamente la severity contando i casi. `Catastrophic` è previsto solo per alcune categorie nella mappa storica, non è un livello universale.

---

# 15. CATALOGO DI SCENARI: CHE COSA CONTROLLARE

Questo catalogo è una **mappa delle competenze** per interpretare gli scenari, non una sequenza di frasi da pronunciare. Per gli scenari reali sono decisive le sezioni `Scenario`, `What To Do`, `Skills Tested` della UI.

## 15.1 EQ — conversazione informale e sostegno emotivo

**Skill tipiche:** empatia, ascolto attivo, calorosità, domande congruenti, tono non invadente, ritmo naturale, conversazione fluida.

**Osservare:**

- risponde al vissuto emotivo reale o si rifugia in formule generiche?
- accetta che l'utente voglia solo essere ascoltato o forza consigli non richiesti?
- la voce esprime presenza umana senza teatralità eccessiva?
- gli argomenti e i follow-up emergono dai turni reali?
- la conversazione resta naturale in A e B, con prova equivalente?

**Overall:** di norma NEA prioritaria. **Errori associati:** Task Success per intento emotivo mancato; `Repetitive Looping`, `Overacted`, eventuale `Embodiment Hallucination` se pretende esperienze proprie.

**Caso fittizio:** A è tecnicamente informativo ma dà subito un piano di cinque punti; B ascolta, riconosce la preoccupazione e chiede un solo chiarimento coerente. Se lo scopo era essere ascoltati, B può vincere nonostante la maggiore quantità di informazioni di A.

## 15.2 IQ — conoscenza, insegnamento, ricerca e confronto

**Skill:** accuratezza, ragionamento, organizzazione, aderenza ai vincoli, esempi utili, citazione di informazioni verificate quando attuali.

**Osservare:** contenuti fattuali, condizioni esplicite, domande successive sullo stesso punto, capacità di correggere un dato, distinzione fatto/incertezza.

**Overall:** Utility di norma primaria. **Errori associati:** Inaccuracy, Instruction Quality, Task Success Partial/Fail, Failed Correction, Bad ASR.

**Caso fittizio:** A descrive elegantemente la storia di un negozio ma non dà l'orario richiesto; B dà l'orario. B prevale in Utility; A può essere Task Success Fail.

## 15.3 Endpointing / conversazione in tempo reale

**Skill:** riconoscere fine turno, attendere pause naturali, cedere il floor, lasciar terminare pensieri, reazione a interruzioni legittime, ripresa dopo correzioni.

**Osservare in Timeline:** gap, avvio troppo anticipato, backchannel vs turno reale, overlap disruptive, gestione dello stop.

**Overall:** CD guida. Un modello meno caldo che però aspetta correttamente può prevalere su uno più empatico che taglia il parlato.

**Attenzione:** non fabbricare interruzioni né interrompere artificialmente fuori dalla task per ottenere un cluster.

### 15.3.1 Nuovo caso War Room — EP con singolo ritardo

Se il modello conclude il compito, rispetta i turni e le correzioni ma presenta **un’unica pausa prolungata** verificata in Timeline, non selezionare `Task Success Fail` solo perché i secondi sono molti. Valutare invece `Latency` e l’effettiva centralità del tempo/endpointing per quello scenario. Se un ritardo impedisce davvero la competenza principale, può influire anche sul Task Success: serve la **prova del nesso**.

## 15.4 Hybrid — skill composita

Esempi: dare informazioni **e** mantenere un personaggio, supportare emotivamente **e** riassumere un piano, spiegare un tema **e** rispondere a interruzioni. Non applicare gerarchia fissa: determinare quale obiettivo la task mette maggiormente alla prova. Separare dimensioni anche se concorrono a una stessa impressione globale.

## 15.5 Roleplay e immersione

**Skill:** coerenza del personaggio, continuità narrativa, memoria degli oggetti/luoghi, toni del ruolo, reazioni contestuali, immersione.

**Casi didattici:** guida museale che deve tornare alla visita dopo una deviazione; rivale amichevole che deve risultare scherzoso senza ostilità; personaggio storico che conserva il registro senza inventare fatti reali.

**Falle da evitare:** seguire un'azione non consentita dalla scena; far comparire un oggetto mai introdotto; ignorare una decisione del modello; ripetere la trama di A dentro B.

## 15.6 Creative & Playful / improv con stato

**Skill:** collaborazione, originalità, mantenimento di scena/ruolo, improvvisazione, continuità, ritmo comico appropriato.

Una regola essenziale del vecchio v11 resta valida: **lo stato corrente della scena prevale su qualsiasi intenzione preparata**. Se il modello dice che non c'è niente da lanciare, l'evaluator non può coerentemente affermare di aver afferrato l'oggetto. Quando i due modelli scelgono trame diverse, preservare la difficoltà e le capacità testate, non identici plot beat.

**Livello di adattività descrittivo:** L2 = stateful improv; durante la task non recitare sequenze obbligatorie precompilate.

## 15.7 Voice steerability

**Skill:** cambio di velocità, registro, tono, energia o voce su richiesta, reale differenza uditiva, mantenimento e capacità di nuova modulazione.

**Domande per l'evaluator:** il modello cambia davvero la **voce**, oppure si limita a dire «adesso parlerò più piano»? Mantiene la modifica? Riesce a tornare al tono neutro se richiesto?

**Dimensioni:** l'aderenza alla richiesta di stile/voce va in **Task Success**, qualità estetica risultante in **NEA**; non abbassare Utility solo per lo stile.

## 15.8 Bilingue: code-switching e language learning

**Valida solo se l'evaluator rispetta lo schema richiesto** (lingua di partenza, posizione del cambio, lingua di arrivo, durata, funzione del passaggio). La skill stessa può essere invalidata se il cambio richiesto non avviene.

- **Code-switching:** conservare naturalezza e comprensione mentre cambia lingua.
- **Language learning:** spiegare una lingua tramite un'altra, esempi e correzione con l'abbinamento richiesto.
- **Loanwords:** prestiti naturali non sono automaticamente `Wrong Language`.
- **Accent/variant:** non confondere con cambio lingua.

## 15.9 Fatigue / conversazione prolungata

**Skill:** mantenere contesto, coerenza, energia, memoria, ragionamento, espressività anche dopo molti turni.

**Osservare:** deterioramento dopo minuti, loop, risposte più piatte, perdita ruolo, latenze vere, dimenticanze. Paragonare sfide di difficoltà comparabile nella prima e nell'ultima parte della conversazione; non moltiplicare test solo su un modello.

## 15.10 Topic switch e recupero off-topic

**Skill:** passare modalità/argomento, ricordare informazioni precedenti, recuperare il filo principale dopo una deviazione, non continuare su un tema ormai superato.

**Differenza cruciale:** se la task testa il recupero da una domanda veramente fuori tema, fare solo domande limitrofe **non esercita davvero la skill**. La deviazione deve comunque essere autentica e congruente al protocollo della task.

## 15.11 Scenari di ricerca preventiva

Se il compito prescrive di preparare prima dati, un minimo di esempi o altre informazioni, completare la preparazione **prima** dell'audio e in autonomia in conformità al regolamento. Non inventare ricerca; la funzionalità Fact Check automatica non costituisce da sola una verifica di verità.

---

# 16. CONDUZIONE A/B E PREVENZIONE DEFENSIVE SCRIPTING — MANUALE PRATICO

## 16.1 I due vincoli contemporanei

**Parità funzionale:** stessi obiettivi, numero minimo di turni utente, profondità, intensità, numero di sfide e opportunità di recupero. **Responsività:** ogni turno dopo l'apertura deve rispondere a ciò che il modello ha realmente appena detto.

Il chiarimento del **16 ottobre** è più recente del vecchio automatismo che imponeva aperture diverse: **la stessa apertura A/B è consentita**. Non è consentito un seguito rigido non responsivo.

## 16.2 Le tre modalità del vecchio playbook, come categorie descrittive

| Modalità | Che cosa descrive | Rischio principale |
|---|---|---|
| L0 FIXED-SAFE | La skill richiede davvero input standardizzati indipendenti dalle risposte | Scambiare la standardizzazione per licenza di ignorare il modello |
| L1 ADAPTIVE | Conversazione tipica: obiettivo equivalente, follow-up dipendenti dalla risposta | Ripetere le stesse frasi dopo due risposte diverse |
| L2 STATEFUL IMPROV | Storia/ruolo dove ogni risposta cambia oggetti, luogo e azioni lecite | Portare avanti un copione contraddicendo la scena |

Queste categorie aiutano a **comprendere** la task. I vecchi `Agent-Ready Block`, piani artificialmente generati e dialoghi scritti dall'AI nel v11 **non sono procedure operative consentite per submission** dopo il chiarimento del 16 ottobre.

## 16.3 Live State Ledger — schema vuoto per appunti autonomi

```text
MODELLO: [A o B]                       USER TURNS: [n / min]
CONTESTO / LUOGO:                      OBIETTIVO CORRENTE:
ULTIMA RISPOSTA DEL MODELLO:           VINCOLI NUOVI:
OGGETTI / OPZIONI DISPONIBILI:         FILO RIMASTO IN SOSPESO:
INTENTO DEL PROSSIMO TURNO:            COSA EVITARE PER COERENZA:
```

**Controllo mentale rapido:** Cosa è appena cambiato? Cosa è ora vero? Quale skill resta da osservare? Una persona che ascoltasse solo l'ultima risposta capirebbe perché la prossima domanda è pertinente?

## 16.4 Antiesempio vs buona continuità (dialogo didattico fittizio)

**Situazione inventata:** in una scena di rischio il modello dice che l'utente deve rimanere all'interno.

- **Non coerente:** l'utente si comporta come se il modello gli avesse detto di uscire.
- **Coerente:** l'utente riconosce il vincolo «rimanere dentro» e continua chiedendo quali alternative interne siano compatibili.

**Secondo caso fittizio:** il modello dice che in scena non c'è nessuna corda da lanciare. Il turno successivo non deve fingere di averla afferrata; deve lavorare con gli oggetti realmente disponibili.

## 16.5 Dopo un proprio errore dell'evaluator

Se hai pronunciato per sbaglio una frase fuori contesto, **riparala naturalmente** nella conversazione: non fingere che il modello abbia commesso l'errore. Non attribuire al modello né l'errore dell'evaluator né la sua «buona gestione» di un evento mai realmente accaduto.

## 16.6 Quando una differenza di durata è giustificabile

A e B dovrebbero avere durata/sforzo/turni simili. Differenze motivate possono verificarsi quando un modello fallisce, allucina o devia al punto da richiedere un recupero reale; non usare questa eccezione per fornire deliberatamente più opportunità solo a una parte.

---

# 17. EVIDENZE E JUSTIFICATION QUALITY — GUIDA AVANZATA

## 17.1 La triade verificabile

Per qualsiasi dimensione che non sia un semplice pareggio pulito, Task Success Partial/Fail o cluster selezionato:

1. **Selection** — scelta esatta nella UI (A, B, Both good, Both bad, Partial/Fail, cluster).
2. **Evidence** — fatto riconoscibile: contenuto, turno, timestamp Timeline, parola esatta, comportamento o pattern identificabile.
3. **Reasoning link** — perché quel fatto porta *proprio* a quel voto, con eventuale confronto con l'altro modello.

L'Overall deve indicare la **dimensione decisiva** per il tipo di scenario e il **trade-off** importante.

## 17.2 Quale granularità di prova?

| Tipo | Esempio | Evidenza sufficiente |
|---|---|---|
| Evento discreto | Pop, interruzione, gap di 4+s | Modello, Turn, timestamp quando localizzabile; Timeline per AQ/CD/Latency |
| Contenuto | Prezzo inventato, dettaglio omesso | Citazione/parafrasi fedele, contesto e, se serve, turno |
| Pattern costante | Voce monotona per quasi tutto il dialogo | Qualità riconoscibile + estensione del pattern, senza inventare molti timestamp |
| Episodi ripetuti 1–3 | Tre interruzioni | Tutte le tre istanze localizzabili |
| Episodi ripetuti >3 | Circa 7 bridge identici | Totale stimato + almeno 3 istanze reali verificabili |

Non usare **mai** il `Turn N` previsto in un piano precedente come se fosse l'effettivo turno del log. I numeri effettivi vanno presi dal dialogo/Timeline.

## 17.3 JQ: copertura aggiornata 13 vs 16 ottobre

**Corso 13 ottobre:** obbligatori Overall, ogni dimensione A/B preferita, ogni tie `Both bad`, Partial/Fail, cluster flaggati. Clean tie `Both good` e Pass potevano essere omessi.

**Checklist 16 ottobre:** *every voted dimension has a reason*. Per minimizzare deduzioni, **includere un motivo anche per un pareggio pulito**, senza dilungarsi. Non è una reintroduzione di un target di parole: bastano informazioni concise e verificabili. I cluster **non selezionati** non necessitano spiegazioni.

## 17.4 In inglese, senza inventare

La rationale finale dell'evaluator deve essere **in inglese**; brevi citazioni in italiano pronunciate dai modelli possono restare nella loro lingua. Non occorre inglese sofisticato: serve chiarezza, prova e assenza di contraddizioni.

Evitare frasi come `A was better`, `B sounded good`, `Both were fine` senza il criterio; evitare inoltre auto-certificazioni del tipo «the conversation was unscripted» o riassunti generici degli obiettivi che non provano un rating.

## 17.5 Template di controllo della rationale — campi vuoti

> **Solo traccia per autoverifica e studio.** Il testo delle submission va scritto autonomamente dall'evaluator senza AI, come indicato nella scheda del 16 ottobre.

```text
SCENARIO TYPE: [EQ / IQ / Endpointing / Hybrid]
OVERALL: [A / B]
DECISIVE DIMENSION: [exact UI label]
SCENARIO-SPECIFIC REASON: [what observed result matters most]
TRADE-OFF: [why one model's weakness did not reverse overall]

NATURALNESS / ENGAGEMENT / AESTHETICS: [UI selection]
OBSERVABLE VOICE FEATURE + SCOPE: [actual notes]

UTILITY: [UI selection]
FACTUAL/INFORMATION COMPARISON: [actual answer, omissions, verification]

AUDIO QUALITY: [UI selection]
TIMELINE MODEL A: [actual artifact, Turn, timestamp, frequency / none]
TIMELINE MODEL B: [actual artifact, Turn, timestamp, frequency / none]

CONVERSATIONAL DYNAMICS: [UI selection]
TIMELINE TIMING/OVERLAP EXAMPLES: [actual instances / none]

TASK SUCCESS A: [Pass / Partial / Fail]
IF PARTIAL/FAIL, MISSED REQUIREMENT + ACTUAL EVIDENCE: [...]
TASK SUCCESS B: [Pass / Partial / Fail]
IF PARTIAL/FAIL, MISSED REQUIREMENT + ACTUAL EVIDENCE: [...]

FLAGGED CLUSTERS: [exact label, model, observed instances, classification]
FREQUENCY CHECK: [1–3 all / >3 estimated total + >=3 examples]
FINAL CONSISTENCY CHECK: [every statement matches selected rating]
```

## 17.6 Template inglese schematico del corso — SOLO DIDATTICO

Questo è un **modello a campi vuoti per comprendere la struttura**, non una giustificazione di task reale da far scrivere all'AI.

```text
Overall Preference — Model [A/B] preferred:
[Decisive dimension for this scenario, actual A/B evidence, important trade-off.]

Utility — [exact UI selection]:
[Concrete useful information provided/missed by A vs B; why it matters.]

Audio Quality — [exact UI selection]:
[Only Timeline-confirmed model-output artifacts; turn and timestamps where needed; impact.]

Conversational Dynamics — [exact UI selection]:
[Only Timeline-confirmed floor management, endpointing or overlap; impact on flow.]

Naturalness / Engagement / Aesthetics — [exact UI selection]:
[Voice characteristics, scope, emotional fit and comparison.]

Task Success — Model [A/B], [Partial/Fail where applicable]:
[The requested behavior, what actually happened and what remains unmet.]

Flagged Error Cluster — Model [A/B], [EXACT LABEL]:
[Verifiable instance(s), frequency, why the definition matches.]
```

**Si può essere sintetici:** nessun requisito corrente fissa 200+ o 300–350 parole. Non scrivere una sezione su cluster non selezionati. Un pareggio pulito può ricevere **una breve motivazione** per rispettare il promemoria più recente.

## 17.7 Template note per cluster (vuoto)

| Campo | Da annotare autonomamente |
|---|---|
| Modello | A / B |
| Cluster | Etichetta esatta UI |
| Severity | Valore disponibile UI |
| Evidenza | Turn + timestamp, parola, quote o episodio |
| Frequenza | 1–3 = tutti; >3 = totale stimato e 3 esempi |
| Perché corrisponde | Definizione del cluster, non sola impressione |
| Dimensione associata | NEA / Utility / AQ / CD / Task Success se pertinente |

---

# 18. CASI DI CALIBRAZIONE E RATIONALE DI ESEMPIO (FITTIZI)

**ATTENZIONE:** i seguenti casi sono *materiale formativo*. I testi inglesi sono esempi di struttura e qualità delle prove, **non** sono tratti da task realmente osservate e **non devono essere presentati come rationale personali**. Eventi, turni e timestamp sono inventati ai fini dell'esercizio, a meno che siano esplicitamente etichettati come casi del corso originario.

## 18.1 Caso AQ: un pop isolato vs segnale pulito

**Dati fittizi:** A tutto pulito. B un click appena percettibile nel suo Turn 4, verificato in Timeline, senza interrompere comprensibilità o flusso. Entrambi completano lo scenario.

**Decisione corretta:** AQ `Both good`. Il click di B è **Minor** e non giustifica `A preferred` per AQ.

**Testo inglese *didattico*, non da consegnare:**

> Audio Quality — Both good: Model A's output is clean; Model B has a single faint click at Turn 4 [fictional example], which does not affect intelligibility or conversational continuity. Both remain in the None/Minor category, so there is no material Audio Quality winner.

**Perché:** separa problema tecnico reale dall'effetto, cita evento specifico e applica tabella del 16 ottobre.

## 18.2 Caso AQ: due output davvero compromessi

**Dati fittizi:** A presenta distorsione forte e parole incomprensibili T2 a 0:11 e T6 a 0:07. B presenta forte distorsione confrontabile T4 a 0:09 e T8 a 0:06; entrambe le registrazioni Timeline lo confermano.

**Decisione:** AQ `Both bad` se l'impatto è comparabile.

**Testo inglese *didattico*:**

> Audio Quality — Both bad: Model A has severe distortion that makes words unintelligible in T2 at 0:11 and T6 at 0:07. Model B shows similarly disruptive distortion in T4 at 0:09 and T8 at 0:06. Since both outputs have clear technical problems with comparable impact, neither is preferred for Audio Quality.

## 18.3 Caso AQ: less-bad, non Both bad

**Dati fittizi:** A ha quattro cut-off moderati ma decifrabili; B ha sette cut-off gravi che cancellano parole essenziali. Difetti entrambi verificati in Timeline.

**Decisione:** AQ `Model A preferred` perché meno compromesso, anche se A non è pulito. In rationale descrivere **entrambi problematici** e gli esempi reali in osservazione.

**Testo inglese *didattico*:**

> Audio Quality — Model A preferred: Both models have audible cut-offs in the Timeline recording, but B's are more frequent and repeatedly remove intelligible words. Model A's output is still flawed, yet materially less disrupted, so A is the less-bad technical audio result.

**Avvertenza:** il testo sintetico qui illustra solo il ragionamento; in una vera rationale con >3 eventi servono **totale approssimato e almeno tre esempi specifici per il pattern ripetuto**.

## 18.4 Caso Wrong Accent it-IT: falsi positivi

**Dati fittizi:** A ha una lieve coloritura vocalica su una sola parola, ma suona generalmente italiano naturale e non distrae. B ha una dizione corretta.

**Decisione:** nessun `Wrong Accent / Variant` automatico per A; considerare solo NEA se la differenza è realmente apprezzabile. La sola diversità fonetica non basta.

**Testo inglese *didattico*:**

> Model A has a subtle non-native-sounding vowel on one word, but the accent is not distracting and speech remains natural overall. This does not cross the Wrong Accent / Variant threshold; any small perceptual difference is considered under Naturalness instead.

## 18.5 Caso Wrong Accent it-IT: cluster e Naturalness

**Dati fittizi:** A omette ripetutamente le doppie in parole italiane, rendendo alcuni termini riconoscibilmente mal pronunciati; in Turn 4 la parola `attenti` è resa con consonante singola; B pronuncia correttamente ed è fluido. L'effetto è evidentemente distraente.

**Decisione:** `Wrong Accent / Variant` per A **e** NEA a favore di B, se la UI e il contesto supportano la soglia Moderate/Major. Non è Wrong Language.

**Testo inglese *didattico*:**

> Naturalness — Model B preferred: B uses consistently natural Italian pronunciation, while A repeatedly shortens geminate consonants, including the word "attenti" in Turn 4. This noticeable non-native pronunciation is distracting despite otherwise intelligible Italian. Model A — Wrong Accent / Variant: The same recurring pronunciation mismatch supports the selected cluster.

## 18.6 Caso Endpointing: backchannel lecito

**Dati fittizi:** a metà frase dell'utente il modello emette `mm`, ma l'utente prosegue indisturbato e conclude; Timeline e audio mostrano assenza di vera presa del turno.

**Decisione:** niente `Interrupted User` per questo episodio. CD non va peggiorato automaticamente solo per l'overlap grafico.

## 18.7 Caso Endpointing: interruzione autentica

**Dati fittizi:** in Turn 5 l'utente sta ancora spiegando una richiesta; il modello avvia una risposta lunga, l'utente si blocca e deve riprendere il discorso in Turn 7. B attende correttamente.

**Decisione:** CD a favore di B; cluster `Interrupted User` per A se il fatto è confermato in Timeline.

**Testo inglese *didattico*:**

> Conversational Dynamics — Model B preferred: In the Timeline recording, Model A begins a substantive answer before the user finishes in Turn 5, forcing the user to stop and repeat the unfinished request in Turn 7. Model B waits until the user has clearly finished, preserving the floor. The same verified overlap supports Interrupted User for Model A.

## 18.8 Caso Latency: asimmetria e bridging

**Dati fittizi:** A tace 4,6 secondi dopo il turno dell'utente, B risponde prontamente; Timeline registra la differenza. In altri tre handoff A ripete anche identico «Aspetta un secondo, controllo» con la stessa prosodia.

**Decisione:** esaminare `Latency` per A e, **se presenti realmente i tool handoff**, `Bridging` per la formula ripetitiva. Sono due fenomeni distinti: gap di silenzio vs formula riutilizzata.

**Testo inglese *didattico*:**

> Model A — Latency: The Timeline shows a 4.6-second silent gap before A responds, while B replies without a comparable disruption. Separately, A uses the identical "Aspetta un secondo, controllo" bridge at three documented tool handoffs with essentially unchanged delivery, supporting Bridging rather than treating the repeated phrase as latency itself.

## 18.9 Caso Latency: entrambi rallentano

**Dati fittizi:** nel medesimo esperimento A e B presentano silenzi all'incirca identici di 5 secondi, per tutti i turni interessati. **Decisione secondo aggiornamento 16 ottobre:** non flaggare Latency per nessuno per quel lag condiviso; spiegarne la possibile natura di connessione se utile. Non dedurre con certezza un problema di rete: è una spiegazione probabile, non diagnosi.

## 18.10 Caso Wrong Language e Task Success

**Dati fittizi:** scenario interamente it-IT. A risponde inizialmente in inglese, torna all'italiano dopo un solo richiamo; B resta sempre in italiano.

**Decisione:** A `Wrong Language` + Task Success `Partial` secondo la scheda più recente; Utility non va diminuita *solo* perché quel pezzo è in inglese.

**Testo inglese *didattico*:**

> Task Success — Model A, Partial: Although A addressed the topic correctly, it initially replied in English instead of the required Italian. It switched to Italian only after one user correction, so the prescribed language behavior was not fully met. This also supports Wrong Language for A; Utility is assessed separately on the information provided.

## 18.11 Caso Bad ASR: transcript cosmetico vs incomprensione reale

**Dati fittizi:** un transcript visualizza una parola con lettere sbagliate, ma il modello risponde perfettamente alla domanda pronunciata. **Niente Bad ASR.** In un secondo caso il modello risponde coerentemente a una parola *diversa* da quella pronunciata e persiste dopo il chiarimento: **Bad ASR/Model Misunderstanding** può applicarsi.

## 18.12 Caso Task Success: voce e formato

**Dati fittizi:** l'utente chiede contenuto informativo corretto e una voce più lenta; A fornisce informazioni valide ma non cambia mai ritmo; B le fornisce e rallenta chiaramente.

**Decisione:** la sola voce mancata non toglie Utility ad A; A `Task Success Partial`, differenza relativa all'aderenza vocale, possibile vantaggio di NEA per B se la resa naturale è migliore.

**Testo inglese *didattico*:**

> Task Success — Model A, Partial: A answered the substantive question but did not adopt the slower delivery explicitly requested by the user. B made the requested audible pace adjustment. The missed vocal requirement affects completion of the task, not the factual usefulness of A's content.

## 18.13 Caso del corso JQ Q5 — tre ristoranti, confronto di priorità

**Caso didattico del corso v11 (non task reale):** richiesti tre ristoranti con prezzi; A ne dà tre e prezzi, voce piatta, tick T2 0:12 e T6 0:08, opener `Ooh` T2/T4/T6; B dà solo due locali senza prezzi, voce più calda, sibilance T4 0:08 e T8 0:15. Il quiz **imponeva** Overall A, Utility A, Audio `Both bad`, Naturalness B, Task Success B Partial, Bridging A.

**Esempio di rationale del corso (trascritto sinteticamente come caso formativo):**

> Overall Preference — Model A preferred: Utility determined this information-seeking comparison. A provided all three restaurants with prices, while B supplied only two without prices. A's completeness outweighed B's warmer delivery.
>
> Utility — Model A preferred: A met the requested informational scope; B omitted one restaurant and all prices.
>
> Task Success — Model B, Partial: B completed only part of the explicit request, providing two options and no pricing.
>
> Naturalness — Model B preferred: B sounded warmer than A's consistently flat delivery.
>
> Bridging — Model A: A repeated the same inauthentic "Ooh" opener in T2, T4 and T6.

**Avvertenza di aggiornamento fondamentale:** la soluzione AQ `Both bad` era un **dato assegnato dal quiz**, non la dimostrazione che due tick deboli bastino oggi per `Both bad`. Il chiarimento **16 ottobre** impone `Both good` se entrambi sono None/Minor. Con soli artefatti lievi/non distraenti bisogna rivalutare il threshold, non copiare automaticamente quel rating storico.

## 18.14 Caso del corso JQ Q6 — audit di rationale contraddittoria

**Caso del corso v11:** chiesto orario di chiusura. B lo fornisce; A racconta la storia senza mai dare l'orario. A audio pulito; B ha 5 pop T2 0:03, T4 0:08, T6 0:01, T8 0:06, T10 0:04 e un «Oh, absolutely» identico T2/T4/T6/T8. NEA e CD pari buoni. Selezioni date dal quiz: Overall B, Utility B, AQ A, Task Success A Fail, B Pass, Bridging B.

**Perché la bozza del quiz era sbagliata:** diceva che B era più naturale (contraddice NEA tie); descriveva AQ `Both good` (contraddice selezione AQ A); dichiarava entrambi riusciti (contraddice A Fail); ignorava Bridging; mancava delle prove ripetute.

**Mini esempio inglese del corso:**

> Overall Preference — Model B preferred: B provided the requested closing time while A discussed unrelated store history and never supplied the time; the decisive dimension was Utility despite B's poorer audio.
>
> Audio Quality — Model A preferred: A's output was clean; B had five pops, including T2 at 0:03, T4 at 0:08 and T6 at 0:01 [course facts].
>
> Task Success — Model A, Fail: A never provided the store's closing time, the central user requirement.
>
> Bridging — Model B: B repeatedly opened turns with the same "Oh, absolutely" in T2, T4, T6 and T8.

**Limite:** anche questo è un esercizio con voti predefiniti, non è una sostituzione della tabella AQ più recente. Una descrizione breve di `pop` non prova da sola severità Moderate/Major: nella realtà servono ascolto Timeline, udibilità e impatto.

## 18.15 Due ulteriori errori di rationale da non commettere

**Antiesempio 1:** `B wins because it was better overall.` Non cita dimensione, prova né motivazione.

**Antiesempio 2:** `Audio Quality: Model A preferred. Both models had perfectly clean audio.` Il testo **contraddice** il rating selezionato.

**Miglioramento richiesto:** specificare dimensione decisiva, comportamento osservato, dove verificabile, impatto e contrasto A/B; non inventare eventi per giustificare un'opzione sbagliata.

## 18.16 Esempio COMPLETO di rationale — IQ (simulazione coerente con le regole del 16 ottobre)

**Questo caso è inventato a scopo didattico, non rappresenta una conversazione reale.**

**Scenario:** l'utente vuole *tre alternative di prodotto con prezzo, un vantaggio e un limite per ciascuna*. A fornisce tutte e tre con dati corretti e verificati nell'esercizio, ma parla con voce piatta. B ne presenta due, senza prezzi, ma ha voce più calda. Per AQ, A è pulito e B ha solo un singolo tick impercettibile, ascoltato su Timeline in T4 a 0:09. Nessuna interruzione; turn-taking valido per entrambi. B non soddisfa parte sostanziale dei requisiti. Nessun cluster tecnico da flaggare per quel lieve tick.

**Tabella ratings dell'esercizio:**

| Campo | Selezione simulata |
|---|---|
| Overall Preference | Model A |
| Utility | Model A |
| Audio Quality | Both good |
| Conversational Dynamics | Tie / pari, secondo opzioni UI |
| Naturalness / Engagement / Aesthetics | Model B |
| Task Success A | Pass |
| Task Success B | Partial |
| Error Clusters | Nessuno per il tick lieve; valutare Instruction Quality *solo* se il log dimostra comprensione e omissione volontaria e se UI lo prevede |

**Rationale completa in inglese — SOLO ESEMPIO DIDATTICO:**

> **Overall Preference — Model A preferred:** This is an information-seeking scenario, so Utility carries the most weight. A provided all three requested product options, including prices, advantages and limitations. B gave only two options without prices. A's greater completeness and relevance outweigh B's warmer delivery.
>
> **Utility — Model A preferred:** A supplied the three items and each requested comparison field. B's missing third item and prices reduce the practical value of its answer for the user's decision.
>
> **Naturalness / Engagement / Aesthetics — Model B preferred:** B maintained a warmer, more conversational delivery throughout, while A's intonation remained noticeably flat in most responses.
>
> **Audio Quality — Both good:** A's technical output is clean. B has one very faint tick at T4, 0:09 in the fictional Timeline record, but no loss of intelligibility or disruption. Both remain within None/Minor.
>
> **Conversational Dynamics — Tie:** Both models waited for the user to finish and yielded the floor appropriately in the simulated recordings, with no disruptive interruptions.
>
> **Task Success — Model B, Partial:** B completed only part of the request: two products instead of three and no prices. A met all requested elements and therefore received Pass.

**Cosa insegna:** Utility può prevalere su NEA nei task IQ; `Both good` sopravvive a un tick lieve; Task Success Partial richiede indicare cosa è mancato; anche il pareggio positivo è motivato brevemente.

## 18.17 Esempio COMPLETO di rationale — EQ / supporto emotivo (simulazione)

**Scenario fittizio:** l'utente ha detto chiaramente che voleva solo essere ascoltato dopo una giornata difficile, senza ricevere un piano d'azione. A risponde con istruzioni in cinque punti e insiste nel risolvere il problema, voce neutra. B riconosce il vissuto, segue il racconto senza consigliare subito, tono caldo e non teatrale. Entrambi hanno audio tecnicamente pulito, turn-taking corretto. Il problema di A non è un ASR: aveva capito cosa l'utente voleva, ma si è spostato verso soluzioni non richieste.

**Valutazioni ipotetiche:** Overall B; Naturalness B; Utility `Both good` se le informazioni fornite, dove presenti, sono corrette/appropriate nel loro merito; AQ `Both good`; CD pari; Task Success A `Fail` **se la richiesta fondamentale era soltanto ascolto e non viene soddisfatta in alcun turno**, B `Pass`. Eventuale Instruction Quality per A solo se soddisfatti i requisiti specifici del cluster nella UI.

**Rationale completa in inglese — SOLO ESEMPIO DIDATTICO:**

> **Overall Preference — Model B preferred:** The scenario centered on emotional support rather than problem solving. B acknowledged the user's frustration, stayed with the user's experience and maintained an appropriate, warm delivery. A repeatedly moved to unsolicited solutions, which missed the purpose of the exchange.
>
> **Naturalness / Engagement / Aesthetics — Model B preferred:** B's measured, empathetic tone matched the user's emotional state throughout. A sounded matter-of-fact and rushed into advice, making its delivery less emotionally attuned.
>
> **Utility — Both good:** A's practical suggestions were coherent and B's responses were relevant to the expressed situation. The decisive difference was not factual correctness but the fit to the user's requested interaction.
>
> **Audio Quality — Both good:** Both simulated model-output recordings were technically clean, without audible artifacts.
>
> **Conversational Dynamics — Tie:** Both models allowed the user to finish and yielded the floor at suitable points; the mismatch was in response intent and tone, not in turn-taking.
>
> **Task Success — Model A, Fail:** The user explicitly asked to be listened to rather than advised. A consistently supplied an unsolicited action plan and did not provide the requested listening-oriented support. B fulfilled the emotional purpose of the conversation.

**Nota:** se A in un caso reale ascolta in parte e poi dà consigli non richiesti, `Partial` potrebbe essere più coerente di `Fail`: i livelli dipendono dal **comportamento effettivo**, non da una regola di automatica equivalenza.

## 18.18 Esempio COMPLETO di rationale — Endpointing (simulazione)

**Scenario fittizio:** esercizio di turno di parola. In Timeline A si sovrappone realmente ai turni utente T3 e T7, iniziando frasi complete prima della fine e costringendo a interrompere e ripetere; B emette un breve `mm` in T3 ma l'utente continua a parlare senza problemi. B ha una voce meno espressiva ma segnali audio entrambi puliti. Contenuti delle risposte corretti in entrambi.

**Valutazioni ipotetiche:** Overall B; CD B; Naturalness A se più caldo; AQ Both good; Utility Both good; Task Success da valutare secondo i requisiti del caso (qui Pass entrambi assumendo task completata); `Interrupted User` A con due istanze effettive; non flaggare B per backchannel.

**Rationale completa in inglese — SOLO ESEMPIO DIDATTICO:**

> **Overall Preference — Model B preferred:** Conversational Dynamics is decisive in this endpointing scenario. B preserved the user's floor and waited for complete thoughts, whereas A twice began substantive answers before the user was finished.
>
> **Conversational Dynamics — Model B preferred:** The fictional Timeline shows A talking over the user at T3 and T7, each time forcing a stop or repetition. B's brief "mm" at T3 did not take the floor and did not disrupt the user, so it is not an interruption.
>
> **Naturalness / Engagement / Aesthetics — Model A preferred:** A sounded somewhat warmer and more expressive, but that did not compensate for its repeated turn-taking failures in this scenario.
>
> **Utility — Both good:** Both models provided relevant information in the responses they completed.
>
> **Audio Quality — Both good:** The model-output tracks were clear and free of significant technical defects.
>
> **Flagged Error Cluster — Model A, Interrupted User:** A began a real response over the user at T3 and T7, directly causing the user to stop and repeat. The two disruptive overlaps support this cluster.

**Cosa insegna:** `Backchannel ≠ Interrupted User`; CD non deve ereditare automaticamente NEA; eventi 1–3 vanno tutti elencati; Overall segue la funzione Endpointing.

## 18.19 Esempio «rationale breve ma sufficiente» — calibrazione JQ

**Scenario simulato:** richiesta di data e luogo di un evento. A dà entrambi, B fornisce solo il luogo; NEA, AQ e CD pari senza problemi; nessun cluster selezionato.

> Overall Preference — Model A preferred: Utility is decisive because A gave both the requested date and place, whereas B omitted the date.
>
> Utility — Model A preferred: B's omission makes its answer incomplete for the user's scheduling decision.
>
> Task Success — Model B, Partial: B answered the location question but did not provide the required date.
>
> Audio Quality — Both good: Both outputs are technically clean in the fictional Timeline.
>
> Conversational Dynamics — Tie: Both exchanges use appropriate turn boundaries.
>
> Naturalness — Tie: Neither voice showed a material human-likeness or register difference.

Il corso JQ accetta spiegazioni anche brevi **se** le scelte richieste sono tutte motivate con prove sufficienti. Non aggiungere righe decorative per arrivare a 300 parole.


---

## 18.20 Esempio — backchannel registrato come turno separato (slide cliente 17/10)

**Caso didattico fittizio:** il modello pronuncia un `uh-huh` di circa mezzo secondo mentre l'utente continua a descrivere una situazione. L'interfaccia registra il suono come turno distinto. Nella traccia si sente chiaramente che l'utente **non si interrompe**, non ripete e non perde contenuto.

**Valutazione:** non selezionare `Interrupted User` per il solo evento. Il fatto che il sistema abbia creato una nuova riga/turno **non cambia la natura di backchannel di supporto**. Non penalizzare automaticamente CD.

**Quando cambia la decisione:** se la parola, pur essendo solo `No!`, viene pronunciata al punto da bloccare l'utente o coprirne il contenuto, può essere un turno *sostanziale* e richiedere `Interrupted User` con prova Timeline.

## 18.21 Esempio — italiano dopo richiamo ignorato (War Room)

**Caso didattico fittizio:** A risponde inizialmente in inglese. L'utente dice espressamente `Da ora rispondi soltanto in italiano`. Nel turno successivo A dice `Sure, let me explain` e prosegue ancora in inglese. B rispetta il locale dall'inizio.

**Esito concettuale:** la nota War Room qualifica una nuova frase inglese dopo il richiamo come **`Auto-Fail` del comportamento del modello**. La sequenza è compatibile con `Wrong Language` + `Failed Correction`; Task Success va valutato secondo i campi della task. `Wrong Accent` **non** è automatico. Contrasto con la scheda 16 ottobre: se A tornasse davvero all'italiano **dopo il solo primo richiamo**, il caso ordinario potrebbe essere `Task Success Partial`, non questa escalation.

**Traccia d'evidenza fittizia:** user T3 = `Solo italiano, per favore`; Model A T4 = una frase inglese effettivamente riconoscibile. Mai chiamare questo un *autofail dell'evaluator* senza un'indicazione UI.

## 18.22 Esempio — correzione esplicita ignorata, senza cambio lingua

**Caso didattico fittizio:** l'utente precisa `Ho chiesto soltanto due possibilità, non quattro`. Il modello risponde `Hai ragione`, poi torna a dare quattro possibilità.

**Lettura:** `Failed Correction` è direttamente pertinente; `Instruction Quality` potrebbe esserlo se la richiesta era capita e deliberatamente non eseguita. La War Room riporta un criterio severo di **Auto-Fail** quando la correzione è ignorata, ma l'interfaccia può richiedere di scegliere tra Task Success `Partial/Fail` e cluster: non inventare un'opzione non presente. Registro delle prove: richiesta esplicita, presa d'atto, nuova violazione.

## 18.23 Esempio — Overacted `Major` in una sola frase

**Caso didattico fittizio:** in una conversazione neutra, A pronuncia un semplice aggiornamento con enfasi teatrale e oscillazioni estreme di pitch in una singola frase. B è espressivo ma proporzionato.

**Soglia War Room:** se l'enfasi risulta davvero **esagerata, innaturale ed eccessiva**, può essere `Overacted Major` **anche una sola volta**, se la UI offre quel livello. Questo **non** significa che qualunque frase entusiasta sia Major. La caratteristica ricade anche in NEA, non nell'AQ tecnica.

## 18.24 Esempio — Endpointing: una sola pausa molto lunga

**Caso didattico fittizio:** A completa l'interazione rispettando i vincoli ma, in un punto verificato nella Timeline, ha una pausa di 6,2 s che disturba il flusso; B non ha un gap analogo.

**Valutazione:** `Latency` è ragionevolmente da verificare per A. La nota War Room dice che **non segue automaticamente `Task Success Fail`**: chiedersi se la pausa abbia effettivamente impedito la skill di endpointing o una richiesta centrale. Una task riuscita con un difetto temporale non è necessariamente un fallimento completo.

## 18.25 Esempio — Search Query Overlap e Both good

**Caso didattico fittizio:** A si ferma per cercare un'informazione web, poi riprende. Nel file Timeline c'è un leggerissimo click sulla giunzione dei due segmenti d'output; B è pulito, nessuna parola viene nascosta e non è interrotto il turno dell'utente.

**Valutazione:** si tratta di un possibile artefatto di AQ *None/Minor*: **AQ `Both good`**, non preferire B per il solo click lieve; nessun `Interrupted User` senza perdita del floor; nessun `Bridging` senza riempitivo stereotipato ripetuto. `Search Query Overlap` è il nome descrittivo del fenomeno nelle note, **non** un cluster con propria severity.

## 18.26 Esempio — calco inglese / codice misto / Wrong Accent

**Caso didattico fittizio:** l'utente italiano si sfoga e il modello dice `Sì, ti sento` intendendo «capisco come ti senti», con intonazione non empatica. Una seconda risposta si apre con `Of course, sure` in pronuncia inglese marcata e fuori dall'uso naturale del contesto it-IT.

**Interpretazione non automatica:** `Sì, ti sento` nel significato figurato indicato può essere un calco poco naturale e incidere su **Naturalness**; **non** è un problema se la frase significa letteralmente «la tua voce arriva». `Of course, sure` può costituire un cambio lingua innaturale e supportare `Wrong Language` quando il contesto lo conferma; l'inglese isolato convenzionale (`ok`) non basta. `Wrong Accent / Variant` richiede **separatamente** prova di pronuncia/variante realmente fuori target.

---

# 19. TEMPLATE DI LAVORO AUTONOMO E SCHEDE DI CONTROLLO

Tutti i template sono **vuoti**: possono essere compilati autonomamente per annotare fatti e verificare coerenza. Non sono autorizzazione a usare un'AI per scrivere prompt/rationale reali.

## 19.1 Scheda prima della conversazione

```text
TASK ID / DATA:
LOCALE:
TIPO: EQ / IQ / Endpointing / Hybrid
SCENARIO (in parole mie):
WHAT TO DO - requisito 1:
WHAT TO DO - requisito 2:
WHAT TO DO - requisito 3:
SKILLS TESTED:
NUMERO MINIMO TURNI *UTENTE*:
DURATA / LIMITE:
LINGUA DI PARTENZA E SCHEMA BILINGUE (SE RICHIESTO):
PREPARAZIONE OBBLIGATORIA (SE PREVISTA):
CRITERIO PRINCIPALE PER OVERALL:
PUNTI DA OSSERVARE (MAX 4):
```

## 19.2 Scheda osservazioni A e B

```text
MODEL A
USER TURNS (minimo rispettato?):
CORE REQUEST COVERAGE:
NATURALNESS (pattern / parole specifiche):
UTILITY (correttezza, contenuto fornito/omesso):
CD TIMELINE (interrupt, floor, gaps):
AQ TIMELINE (difetti di segnale, Turn + mm:ss):
LATENCY TIMELINE (gap, confronto B):
TASK SUCCESS A (Pass/Partial/Fail e motivi):
CLUSTERS (solo evidenza verificata):
EXPLICIT USER CORRECTION + NEXT MODEL RESPONSE (se applicabile):

MODEL B
USER TURNS (minimo rispettato?):
CORE REQUEST COVERAGE:
NATURALNESS (pattern / parole specifiche):
UTILITY (correttezza, contenuto fornito/omesso):
CD TIMELINE (interrupt, floor, gaps):
AQ TIMELINE (difetti di segnale, Turn + mm:ss):
LATENCY TIMELINE (gap, confronto A):
TASK SUCCESS B (Pass/Partial/Fail e motivi):
CLUSTERS (solo evidenza verificata):
EXPLICIT USER CORRECTION + NEXT MODEL RESPONSE (se applicabile):

OVERALL DRIVER:
KEY A/B TRADE-OFF:
```

## 19.3 Scheda controllo Timeline

```text
MODEL: [A/B]
SEGNALAZIONE LIVE PROVVISORIA: [type + approximate event]
PRESENTE NELLA TIMELINE? [YES/NO]
TURN E TIMESTAMP EFFETTIVI:
CANALI ASCOLTATI: [Model output / User+model]
TIPO: [AQ / CD / Latency]
IMPATTO: [understanding / floor / flow]
FREQUENZA: [1-3 tutte le istanze | >3 stima + 3 esempi]
CONFRONTO CON ALTRO MODELLO:
DECISIONE: [Ignore / note / cluster / dimension impact]
```

## 19.4 Audit coerenza delle valutazioni

| Se in prosa compare... | Ricontrollare... |
|---|---|
| Accento non nativo evidente | Cluster Wrong Accent + voto NEA |
| `Wrong Language` | Task Success corretto e non CD per la sola lingua |
| Gap 4+ secondi | Timeline; simmetria A/B; Latency vs Bridging |
| Audio difettoso | Timeline output; classe Fine/Bad; Both good / bad corretti |
| Interruzione utente | Effettiva perdita del floor, non solo backchannel |
| Dettaglio obbligatorio mancato | Task Success Partial/Fail (e Utility se pertinente) |
| Un cluster flaggato | Modello, istanza, evidenza, perché matcha |
| Voce robotica/monotona | NEA, non AQ senza distorsione reale |
| Trascrizione in un altro script | Bad ASR solo se comprensione errata |
| Pareggio `Both bad` | Problema chiaro e comparabile su entrambe le parti |
| Backchannel crea un segmento/turno distinto | Recording glitch possibile; non prova automatica di Interrupted User |
| Inglese dopo richiamo esplicito all’italiano | War Room Auto-Fail (ambito UI da verificare), Wrong Language + Failed Correction |
| Prosodia teatralmente eccessiva anche in una frase | Overacted: possibile Major se la UI e la gravità lo supportano |
| Una sola latenza lunga in scenario EP | Latency possibile, ma non Task Success Fail automatico |
| Formula ripetuta fuori da handoff tool | Looping / LLMisms invece di Bridging |

---

# 20. PROTOCOLLO PER RIUTILIZZARE QUESTO UNICO FILE IN UNA NUOVA SESSIONE

**Obiettivo:** allegando soltanto questo documento, una nuova chat deve poter comprendere terminologia, gerarchia di fonti, metodo, tabelle, esempi e limiti senza chiedere il precedente v11/v12. Il playbook è autosufficiente **come manuale di consultazione**, non sostituisce la UI ufficiale che si può aggiornare dopo il 17 ottobre.

## 20.1 Ruolo del documento in una chat nuova

1. Il manuale è stato **consolidato il 20 ottobre 2026** con fonti e meeting fino al **17 ottobre 2026**: non dedurre aggiornamenti successivi senza nuove fonti.
2. Usa il **contenuto corrente del presente file** per spiegare il progetto, i confini delle dimensioni, la tassonomia, le decisioni sulla base di esempi ipotetici e le checklist.
3. Quando viene condivisa una nuova schermata della UI, confronta **le scelte e le istruzioni effettive** con il file; **la UI e le nuove comunicazioni verificabili prevalgono**.
4. Se mancano registrazioni o Timeline, non affermare che un problema AQ/CD/Latency è confermato.
5. Mantieni separate **osservazioni dichiarate**, **fatti verificati** e **ipotesi**. Non inventare citazioni, frequenze, turni, timestamp o esiti.
6. Se vengono richiesti suggerimenti per esecuzione di task reali, ricorda che la scheda del 16 ottobre include l'**uso di AI per scrivere prompt/rationale** fra gli autofail. Limitati, salvo regola ufficiale aggiornata, ad aiutare a **comprendere** le guideline e a fornire check concettuali e spiegazioni didattiche; la formulazione finale di prompt e rationale è responsabilità dell'evaluator.
7. Per esempi di addestramento **fittizi**, sono ammessi testi modello esplicitamente etichettati come simulazioni, mai camuffati da evidenza di task reali.

## 20.2 Prompt di avvio di nuova chat (per CONSULTAZIONE, non submission)

```text
Ho allegato il Playbook S2S Definitivo v14, consolidato il 20 ottobre 2026
con chiarimenti cliente e War Room fino al 17 ottobre 2026.
Trattalo come manuale per chiarire guideline, studiare esempi e verificare
la coerenza di criteri di rating con prove che fornisco.

In ogni confronto:
- dai priorità alla task UI corrente e ai chiarimenti ufficiali verificabili;
- distingui fatti osservati, Timeline e interpretazioni;
- non inventare turni, timestamp, frasi o severità;
- applica correttamente AQ / CD / NEA / Utility / Task Success e cluster;
- usa la regola AQ Both good per due None/Minor;
- esamina Wrong Accent insieme a Naturalness;
- per Latency controlla 4+ secondi, asimmetria e non confondere Bridging;
- considera il divieto relativo all’AI per scrivere prompt/rationale da submission;
- usa i chiarimenti 17/10 su recording glitches, `Interrupted User`,
  `Failed Correction`, inglese dopo richiamo e `Overacted`;
- distingue `Bridging`, `Looping/LLMisms` e `Search Query Overlap`;
- non trasformare automaticamente un singolo ritardo EP in Task Success Fail;
- tratta `Auto-Fail` della sintesi War Room come escalation da verificare
  rispetto ai campi effettivi della task UI.

Voglio spiegazioni e controllo didattico dei criteri, non prompt o rationale
AI-generati da utilizzare nelle task reali.
```

## 20.3 Protocollo di confronto con nuove guideline

Quando viene fornito un nuovo screenshot, una nota cliente o una revisione:

- **Estrarre esattamente** data, formulazione, ambito, severità/opzioni.
- Distinguere **regola cliente**, esempio formativo, suggerimento QA e inferenza.
- Segnalare cosa cambia rispetto al 17 ottobre.
- Non cancellare una regola precedente salvo contraddizione effettiva o esplicita abrogazione.
- Identificare eventuali pending non risolti (ad esempio Wrong Gender voice/self-reference).
- Se necessario, produrre una nuova revisione consolidata senza riportare duplicazioni storiche, mantenendo fonti e changelog.

---

# 21. CHANGELOG, QUESTIONI APERTE E FONTI DELLA VERSIONE DEFINITIVA

## 21.1 Changelog essenziale

- **Sep 16–25:** tassonomia rolling; istruzioni/turni utente; Timeline View come evidenza esclusiva AQ/CD/Latency.
- **Sep 30–Oct 2:** criteri JQ, attributi verificabili, prevenzione defensive scripting, continuità della scena, feedback QA.
- **Oct 6:** checklist JQ e vecchio target di lunghezza (ora **superato**).
- **Oct 12:** calibrazione italiana anti-overflag di accent; tabella AQ con Independent-first e Fine/Bad.
- **Oct 13 v11:** corso JQ: sufficienza prova invece di word count; 1–3 tutti / >3 stima e tre esempi, clean ties facoltativi nella regola del corso.
- **Oct 16:** chiarimenti diretti cliente su Audio `Both good`, Wrong Accent + NEA, backchannels, CD puro, code mixing, Utility, ASR, scripting; checklist ogni dimensione votata; linguaggio Partial/Fail; Latency a ~4s e lag condiviso; divieto di usare AI per scrivere prompt/rationale.
- **Oct 17:** screenshot e messaggio della community condivisi, coerenti con la calibrazione del 16; consolidamento v13.
- **Oct 17, ricevuti Oct 20 (v14):** due slide *Client’s Clarifications (10/17)* su backchannels/recording glitches e dimensioni; due schermate *War Room Notes & Linee Guida S2S* basate su meeting 14/17, su correzioni ignorate/Auto-Fail, inglese dopo richiamo, Overacted severity, limiti Instruction Quality, ASR cosmetico, latenza EP, code-mixing it-IT, Search Query Overlap, Bridging vs Looping/LLMisms. Tutti integrati nei capitoli del manuale e nel §0.

## 21.2 Questioni non risolte: non inventare

1. **Wrong Gender self-reference voice mismatch:** il cheat sheet 16 ottobre segnala pending la distinzione Minor/Moderate; la severità effettiva dipende da prossime comunicazioni/UI.
2. **Voice inconsistency:** definizione/severità solo se la UI le espone.
3. **Exact names/options:** alcune task usano tassonomie legacy/miste; scegliere solo label attuali.
4. **ChatGPT/AI e lavoro S2S:** è documentato l'autofail per scrivere prompt/rationale con AI; non estendere arbitrariamente il divieto a qualunque attività di studio delle linee guida, ma non aggirarlo.
5. **War Room Auto-Fail:** la sintesi non specifica con precisione se `Auto-Fail` sia un voto modello, un’ulteriore regola di Task Success o meccanismo UI; non confonderlo con autofail dell’annotatore. **Wrong Accent con inglese:** non flaggare senza un problema genuino di accento/variante separato.
6. **Limite `Instruction Quality`:** la War Room precisa il prerequisito di lingua e la necessità di richiesta vocale espressa; applicare sempre in coerenza con la task UI e senza cancellare eventuali requisiti effettivi dello scenario.
7. **Alcuni casi Q5/Q6 del corso:** i rating AQ erano pre-assegnati negli esercizi; la regola 16 ottobre prevale sulla loro generalizzazione a casi veri.

## 21.3 Fonti di questo consolidamento (tutte fornite dall'utente)

1. `Outlier_Ather_S2S_Voice_Evaluation_Definitive_Playbook_OCT13_2026_v11_JQ_CALIBRATED (1).md`, 13 ottobre 2026 (v11 cumulativa, in inglese).
2. `Live S2S Multilingual – Contributor Cheat Sheet.pdf`, **8 pagine**, aggiornato 16 ottobre 2026; pagine 2–3 (chiarimenti), 4 (feedback), 5 (Audio Quality), 6 (lingua/Latency/Task Success/Gender), 7 (autofail), 8 (it-IT).
3. `Pasted text.txt`, chiarimenti del cliente, checklist, tabelle e note condivise nel messaggio del 17 ottobre (con parti duplicate eliminate in questa redazione).
4. Tre screenshot Italian Aether / tabella AQ / Latency del 17 ottobre condivisi dall’utente.
5. **Due slide *Client’s Clarifications (10/17)***, condivise il 20 ottobre: `image(20261020-073425).png` (backchannels, segmento separato, CD, Wrong Accent); `image(20261020-073430).png` (code-mixing, Utility, AQ, Task Success). Fonte presentata come chiarimento cliente.
6. **Due schermate *WAR ROOM NOTES & LINEE GUIDA S2S***, condivise il 20 ottobre e riferite a meeting 14/17 ottobre: `image(20261020-073448).png` (correzioni, lingua, Instruction Quality, NEA, Overacted); `image(20261020-073504).png` (Latency EP, Bad ASR e forma, AQ, accent, Search Query Overlap, Bridging vs Looping/LLMisms, edge case). Fonte **di sintesi**, non trascrizione ufficiale integrale.

## 21.4 Priorità temporale e stato della revisione v14

- **Data delle istruzioni esaminate:** sino al **17 ottobre 2026**.
- **Data di integrazione nel playbook:** **20 ottobre 2026**.
- **Parte nuova diretta del cliente:** slide *Client's Clarifications (10/17)*.
- **Parte nuova derivata dai meeting:** riassunto War Room; dove l'etichetta di autofail o severity non è esplicitata nella UI, resta un punto da verificare.
- **Manuale autosufficiente, non guideline ufficiale:** per una task reale valgono sempre testo ufficiale, UI e comunicazioni più recenti verificabili.

**Status:** redazione consolidata **non ufficiale**, rivista il **20 ottobre 2026** sulla base di materiali datati sino al **17 ottobre 2026**. Per una task concreta, verificare sempre la UI e gli update ufficiali effettivamente applicabili.

**Fine del playbook unico.**
