# S2S guidato in NEB Live

Dalla 0.3.20 la modalità **S2S guidato** è disabilitata nella build standard. Per verificarla in sviluppo, imposta `VITE_NEB_GUIDED_S2S=1` prima della build e usa `NEB_REVIEW_SMOKE=1` per lo smoke test dedicato.

Apri **Live → S2S guidato** per preparare uno scenario, svolgere due conversazioni comparabili con Model A e Model B e richiedere un'analisi delle evidenze. NEB interpreta l'utente della task; la voce della scheda browser è il modello valutato. Il percorso resta nella sezione Live e usa gli stessi controlli di configurazione audio.

## Preparazione su Windows

Avvia NEB da Windows PowerShell:

```powershell
cd C:\Users\r.nebili\.codex\worktrees\outlier-s2s\NebVoiceGenerator
.\scripts\run-windows.ps1
```

Servono un provider vocale Live configurato (Gemini o Fish), `OPENROUTER_API_KEY` nel file locale `.env.local` e il connettore browser pronto. Segui la [guida NEB Live](neb-live.md) per collegare e ascoltare la scheda, scegliere **CABLE Input** in NEB e **CABLE Output** come microfono del sito. L'avvio dell'ascolto della scheda richiede un clic nel popup del connettore. Usa **Configura audio** per controllare i prerequisiti prima di iniziare.

Il piano e l'analisi finale usano `google/gemini-3.8-flash` attraverso OpenRouter. Le conversazioni usano la configurazione vocale di Live e la generazione adattiva delle risposte; il profilo personale e il CV sono sostituiti dal contesto dello scenario confermato.

## Scenario, piano e apertura

1. Usa **Carica scenario** o **Incolla screenshot**: la lettura con Gemini tramite OpenRouter parte subito e compila **Scenario e istruzioni della task**, **What to do**, **Skills tested** e i minuti leggibili. Puoi aggiungere fino a quattro immagini PNG/JPEG, ciascuna fino a 10 MB. I campi restano modificabili e le modifiche manuali vengono mantenute nelle letture successive. **Rileggi screenshot** permette di riprovare sulle immagini già allegate. La lettura non avvia il piano. Puoi anche inserire tutto manualmente senza screenshot.
2. Controlla **Minuti minimi**, **Minuti massimi** e **Turni utente indicativi**. I valori manuali hanno precedenza. L'obiettivo per ciascun modello è la media tra minimo e massimo: per esempio, 5–15 minuti significa circa 10 minuti. Campi assenti o illeggibili vengono segnalati e mantengono il valore precedente. I turni vengono estratti solo se sono esplicitamente indicati come turni utente: altrimenti resta il riferimento indicativo, senza inventare un minimo ufficiale.
3. Se le conosci, inserisci nelle opzioni facoltative le dimensioni, le etichette e le severity disponibili nella UI della task. Potrai aggiornarle prima dell'analisi finale.
4. Premi **Prepara il piano**. Lo scenario e le immagini vengono inviati a OpenRouter per questa richiesta.
5. Rivedi il **Piano modificabile**: lingua, materiale, eventuale risposta corretta, durata, obiettivi comuni, punti di adattamento e criterio di chiusura. Controlla le fonti e le parti estratte dalle immagini; il modello può sbagliare. Un materiale originale sintetico deve essere riconoscibile come tale.
6. Rivedi **Apertura Model A** e **Apertura Model B**, separate dal piano. Sono le prime battute complete che NEB pronuncerà: stessa richiesta e stessi dati, con parole diverse, così le due prove non suonano come un copione. Se la task impone un’apertura identica, copia la stessa frase in entrambe; un’Apertura Model B vuota usa quella di A. Il piano descrive gli intenti dei turni successivi senza frasi pronte: le parole nascono nella live, adattate alle risposte reali. Battute e piano usano gli accordi del genere impostato per la voce.
7. Premi **Conferma piano** solo dopo la revisione. Puoi tornare allo scenario o rigenerare il piano prima della conferma; la generazione non avvia una conversazione.

Il piano stabilisce obiettivi condivisi, difficoltà e materiale comparabili. Le risposte dei modelli determinano i passaggi successivi: richiami, chiarimenti e interruzioni non sono errori da mettere in scena in anticipo.

## Conversazioni con A e B

1. Seleziona **Model A nel sito S2S**, quindi premi **Avvia Model A** in NEB. NEB apre la conversazione con la battuta approvata, ascolta la risposta e prosegue in modo adattivo. Ogni battuta della trascrizione mostra il proprio **Turno N** (Turno 1 è l’apertura NEB), da usare negli appunti.
2. Segui tempo, turni utente e turni modello separati. Le battute NEB contano come turni utente. Usa **Pausa**, **Riprendi** o **Rispondi ora** quando disponibili: **Rispondi ora** funziona anche mentre il modello parla, lo interrompe dove è arrivato e NEB risponde subito a quanto detto fin lì. Il massimo di durata e i limiti Live rimangono protezioni operative; verifica sempre come si è chiusa la conversazione. Negli ultimi 90 secondi prima dei minuti massimi NEB passa alla chiusura; se il limite arriva mentre NEB parla, la frase viene completata; se sta parlando il modello, NEB attende la fine della sua risposta e la trascrive. Poi la live va in pausa con **Durata massima dello scenario raggiunta**: premi Termina. La durata salvata si ferma alla pausa, non al momento in cui premi Termina.
   Per reindirizzare la conversazione scrivi nel campo sotto la trascrizione e premi **Di’ ora** (o Invio): NEB pronuncia subito il testo parola per parola, anche mentre il modello parla, e non cede la parola finché non ha finito. Quello che il modello aveva detto fino a quel punto viene trascritto prima della tua battuta, segnata **Scritta da te**; poi la live torna automatica. Il modello sente NEB parlargli sopra: usalo quando serve davvero.
3. Aggiungi osservazioni in **Appunti Model A** e, se utili, screenshot. Gli appunti restano distinti dalla trascrizione automatica e dalle registrazioni. Il riquadro contiene anche **Note generali A/B**.
4. Premi **Termina Model A** quando la conversazione è completa. Se il modello sta ancora rispondendo, NEB attende che finisca, trascrive la sua ultima risposta e poi chiude; nel frattempo il pulsante diventa **Termina subito**, per chiudere senza attendere. Servono almeno un intervento NEB e una risposta del modello per considerarla completata.
5. Seleziona **Model B nel sito S2S**, poi premi **Avvia Model B** in NEB. Il cambio di modello sul sito è manuale. Alla fine di A, NEB prepara in pochi secondi una **traccia per Model B** con gli intenti di ogni turno di A (cosa ha chiesto, quali complicazioni ha introdotto), senza le frasi: B affronta le stesse cose nello stesso ordine con parole diverse. Se la traccia non è disponibile, viene ritentata all’avvio di B e in ultima istanza B usa come riferimento le battute dette con A.
6. Per B il riferimento usa i turni utente effettivi di A, con un intervallo consigliato di **±3 turni** e almeno un turno. Mantieni durata, energia, materiale e difficoltà comparabili; il conteggio non sostituisce il raggiungimento degli obiettivi.
7. Premi **Termina Model B** per passare alle evidenze. L'analisi non parte automaticamente.

Gli appunti e gli screenshot sono separati per A e B e rimangono disponibili dopo il cambio di fase. Durante la live non vengono letti al modello della conversazione. Ogni modello riceve il proprio dialogo; il confronto completo viene preparato solo nell'analisi finale.

## Audio ed evidenze

NEB conserva la cattura PCM della scheda browser in segmenti WAV di circa **60 secondi**, fino a **20 minuti per modello**. La fine manuale consolida anche il segmento parziale nel salvataggio. In caso di arresto improvviso o chiusura anomala, l'ultimo segmento non ancora consolidato può andare perso; controlla lo stato di salvataggio e gli avvisi di cattura.

La cattura live contiene **solo l'audio del modello nella scheda**, senza la voce NEB. Discontinuità, pause e orologi locali possono rendere incompleta la registrazione. Non equivale alla Timeline ufficiale.

In **Evidenze**:

- Seleziona **Model A** o **Model B** per rivedere audio, trascrizione, appunti e screenshot del modello corretto. Sono disponibili fino a sei screenshot per modello.
- Apri **Aggiungi audio per turno (opzionale)** per integrare le registrazioni ufficiali. Sono accettati **WAV, MP3, M4A, OGG e FLAC**, fino a **20 MB per file** e **90 MB complessivi di audio per sessione**, compresi i segmenti live.
- Imposta **Primo turno del caricamento**: più file vengono associati a turni consecutivi nell'ordine selezionato. Controlla modello, ordine e corrispondenza dei turni prima del caricamento. Puoi riascoltare o rimuovere i file dall'elenco degli audio disponibili.
- Completa gli appunti e le **Opzioni della UI finale** con dimensioni, cluster e severity effettivamente visibili nella task.

Gli audio caricati restano facoltativi. Se non li aggiungi, l'analisi usa i segmenti live disponibili. Gli audio vengono inviati a OpenRouter solo quando premi **Analizza A e B**.

## Analisi e revisione finale

Dopo aver completato entrambe le conversazioni, premi **Analizza A e B**. La richiesta usa lo scenario, il piano, le trascrizioni, gli appunti, gli screenshot, gli audio disponibili e il playbook completo [S2S v14 fornito dall'utente](S2S_PLAYBOOK_v14.md). Insieme al playbook viene inviata la [sezione 8 dell'onboarding ufficiale sugli Error Clusters](S2S_ONBOARDING_ERROR_CLUSTERS_IT.md), che prevale per nomi e definizioni dei cluster: l'analisi usa le etichette della UI attuale (per esempio Instruction Following Quality, Anthropomorphism, Not Locally Relevant, Wrong Gender) e controlla come il modello si è rivolto all'utente in base al genere della voce impostato in Impostazioni. L'analisi richiede di solito alcuni minuti: Gemini ragiona a fondo su audio, trascrizioni e playbook; se la risposta viene comunque troncata, NEB la ripete una volta con un ragionamento più leggero. Puoi annullare la richiesta dall'indicatore di avanzamento; i dati locali restano conservati.

Il risultato segue il playbook: tipo di scenario (EQ, IQ, Endpointing o Hybrid) e dimensione decisiva per l'Overall; le cinque dimensioni con le sole opzioni della UI (Overall e Naturalness: Model A/Model B; Utility e Audio Quality anche Both good/Both bad; Conversational Dynamics anche Tie/Skip), motivazioni ed evidenze con i numeri di turno della trascrizione; Task Success separato per A e B; cluster con le etichette e le severity documentate; comparabilità e limiti. La bozza di rationale in inglese usa le intestazioni del playbook («Overall Preference — Model A preferred:», «Task Success — Model B, Partial:», «Flagged Error Cluster — …»). Se una riga manca o non corrisponde al voto, oppure una severity non è tra quelle documentate, l'avviso compare in **Limiti e verifiche**. **Leggi in grande** apre la rationale a tutto schermo con testo ingrandibile (A−/A+) e le intestazioni evidenziate, per leggerla mentre la trascrivi; le modifiche si fanno nel campo normale.

Per ogni battuta NEB l'analisi riceve anche una misura locale: quanto dopo la fine della voce NEB il modello ha iniziato a rispondere nella cattura della scheda, e quanto ha parlato sopra NEB. Un ritardo di circa 4 s o più solo per un modello viene proposto come possibile Latency, il parlato sopra NEB come possibile interruzione: sono punti da controllare nella Timeline, non prove. Usa **Integra evidenze e rianalizza** per correggere o aggiungere materiale prima di una nuova richiesta.

Verifica **Audio Quality, Conversational Dynamics, latenza e interruzioni nella Timeline ufficiale**. I tempi della trascrizione o della generazione Qwen/TTS non dimostrano latenza del modello o perdita del turno. Senza audio di entrambi i modelli il confronto sonoro resta non verificabile; una trascrizione non dimostra accento, prosodia o naturalezza. Gli appunti sono osservazioni soggettive e possono richiedere conferma.

L'utente ha confermato l'autorizzazione degli admin a usare AI per prompt, piani e rationale. La restrizione storica del playbook del 16 ottobre è quindi superata per questo workflow e non viene applicata alla generazione. Restano validi i criteri di valutazione e di evidenza. NEB non seleziona i voti, non compila i campi del sito e non invia submission. La verifica e ogni eventuale operazione sul sito restano manuali.

Il costo mostrato somma i costi restituiti dalle letture degli screenshot e dalle richieste di preparazione e analisi riuscite. Richieste annullate o fallite possono comunque avere un costo non incluso nel totale.

## Salvataggio, esportazione e riservatezza

La valutazione corrente viene salvata automaticamente in `neb-s2s-review.json` nella cartella dati dell'app Windows. Il file contiene scenario, piano, apertura, trascrizioni, appunti, immagini, audio e risultato. Attendi **Salvato sul dispositivo** prima di chiudere l'app; errori di salvataggio vengono mostrati nell'interfaccia.

Usa **Esporta sessione** per scaricare un JSON completo: include anche audio e immagini, non soltanto i riferimenti. Conservalo con attenzione se contiene materiale personale o riservato. **Nuova valutazione** sostituisce la valutazione locale corrente dopo una conferma; esporta prima ciò che vuoi conservare. L'esportazione produce un archivio consultabile, senza un comando di reimportazione nel percorso guidato.

Il salvataggio locale non avvia richieste AI. Il caricamento o l'incolla di uno screenshot nella fase Scenario lo invia subito a Gemini tramite OpenRouter per compilare i campi; lo stesso avviene con **Rileggi screenshot**. **Prepara il piano** invia scenario e immagini a OpenRouter; **Analizza A e B** invia anche le evidenze delle due conversazioni. Gli screenshot aggiunti agli appunti non avviano la compilazione dei campi. Durante la live, i normali servizi vocali e conversazionali elaborano il contesto e l'audio previsti dalla [guida NEB Live](neb-live.md).

## Stato delle verifiche

Sono state eseguite prove della UI con dati sintetici alle larghezze di 1260, 980 e 390 pixel e prove reali del provider per estrarre un piano da uno screenshot e analizzare audio silenzioso. Queste prove verificano il percorso software e la gestione di evidenze limitate. Il percorso completo con hardware audio Windows e una conversazione effettiva sul sito dell'utente richiede ancora una prova interattiva.
