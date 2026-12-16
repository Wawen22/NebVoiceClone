# Installazione e trasferimento — NEB Voice Console 0.4.3

## Installazione su Windows

Esegui `NEB-Voice-Console-Setup-0.4.3.exe` su Windows x64 e segui la procedura. L’installer include Electron e le dipendenze. Avvia dal collegamento sul desktop o dal menu Start.

## NEB Test e NEB Companion

Nella vista Focus premi **Collega telefono** per aprire il QR e **Telefono collegato** per scollegarlo. Se la pagina contiene più domande, usa le frecce o il selettore per passare da una risposta all’altra. **Spiegazione**, **Fonte** e **Traduzione** si aprono una alla volta, se disponibili.

Per usare il telefono su una rete diversa, seleziona **Internet** nel pannello NEB Companion e genera il QR. Il PC richiede `NEB_COMPANION_HOST_KEY` nell'ambiente Windows; l'installer non contiene la chiave. L'invito e' monouso e scade dopo cinque minuti. La sessione dura al massimo 12 ore e si riconnette nella stessa scheda del telefono. **Scollega telefono** revoca la sessione. Usa solo reti e dati per cui questa connessione e' autorizzata.

In modalita' Internet, il relay conserva temporaneamente messaggi cifrati. Il telefono riceve i risultati recenti, non il testo grezzo, gli indirizzi della scheda o gli screenshot. Il PC deve restare acceso con NEB in esecuzione.

Per la 0.4.0 ricarica **NEB Browser Connector 1.3.0** in `edge://extensions` o `chrome://extensions`. Se manca **Collega a NEB Test**, verifica di aver caricato la cartella `resources\browser-extension` dell’installazione. Per aggiornare un host precedente usa **NEB Live → Configura → Audio → Salva host**.

1. Nella scheda dell’esercizio autorizzato scegli **Collega a NEB Test** nel popup.
2. In **NEB Test** seleziona l’indirizzo Wi-Fi del PC, premi **Genera codice QR** e inquadralo con il telefono sulla stessa rete privata. Il codice dura cinque minuti. L’indirizzo 127.0.0.1 funziona solo sul PC.
3. Premi **Avvia** sul telefono o sul PC. Puoi ridurre NEB a icona. Continua a navigare nella stessa scheda e sullo stesso sito. Il passaggio a un’altra origine richiede una nuova associazione dal popup. **Aggiorna** acquisisce la pagina, **Analizza** richiede la risposta. **Stop** ferma il monitoraggio. **Scollega telefono** chiude il collegamento.

La modalità automatica legge la scheda ogni due secondi e attende che il contenuto si stabilizzi. In **Opzioni** puoi scegliere la modalità manuale, il tipo di acquisizione, la lingua, il ragionamento e le istruzioni di scrittura. La lettura considera il documento principale e fino a 32.000 caratteri. Le immagini richiedono la scheda attiva e visibile. Se ci sono campi sensibili o la schermata è troppo pesante, usa la modalità testo.

Il collegamento telefonico HTTP/WebSocket non è cifrato. Usa una rete fidata. Se la pagina resta irraggiungibile, apri **Problemi di connessione? → Configura firewall Windows** sul PC. Con conferma amministratore puoi consentire la porta TCP 48762 soltanto per NEB e la sottorete locale sull’indirizzo scelto. La regola resta attiva fino alla rimozione in Windows Defender Firewall.

In **Opzioni → Modello OpenRouter** puoi scegliere Gemini 4 Hydrogen oppure Qwen 3.8 Omni Flash per la sessione. Le analisi inviano i materiali al modello selezionato e usano il credito della chiave configurata. Il costo mostrato somma gli importi ricevuti. Le ultime 20 analisi restano in memoria fino alla chiusura, a una nuova associazione o allo svuotamento della cronologia.

L'installer non contiene chiavi API, registrazioni personali o impostazioni. Non è firmato con un certificato di distribuzione; Windows può mostrare un avviso di autore sconosciuto.

## Aggiornare da una versione precedente

Nella 0.3.23 **Segui l’interlocutore** usa la domanda e gli interventi recenti per scegliere la lingua della risposta e della sintesi vocale. Per parlare sempre in inglese seleziona **Configura → Profilo → Lingua → English** prima di avviare la sessione.

La 0.3.22 mantiene aperta l’uscita audio di NEB Live per 350 ms dopo l’ultimo blocco vocale, così il dispositivo può riprodurre le sillabe finali. I comandi di interruzione restano immediati.

La 0.3.21 aggiunge **Intervieni** in NEB Live per leggere un testo esatto o rielaborare una frase nella lingua scelta.

Chiudi NEB ed esegui il nuovo installer: impostazioni, chiavi e voci in `%APPDATA%\neb-voice-console` restano. Se arrivi dalla 0.3.6 o precedente, l'installer aggiorna anche l'estensione del browser: dopo l'installazione apri `edge://extensions` o `chrome://extensions` e premi **Ricarica** sull'estensione NEB. Se l'estensione è caricata da un'altra cartella, caricala da `resources\browser-extension` dell'installazione e salva di nuovo il suo ID in NEB Live.

La 0.3.20 include il profilo **Zara · Full-Stack e AI Coding** e migliora la gestione dell’audio nei turni brevi. NEB Live apre direttamente **Conversazione**. La modalità **S2S guidato** è disabilitata nell’installazione standard.

Novità della 0.3.19: l'estensione del browser (1.2.3) ha un ID fisso, `fnikhbndjnnjmgenicenaeeelgnnilea`, uguale in ogni cartella, browser e PC, e NEB lo inserisce da solo. Dopo l'installazione rimuovi l'estensione NEB da `edge://extensions` (o `chrome://extensions`), caricala di nuovo da `resources\browser-extension` e premi **Salva host** in NEB.

Novità della 0.3.18: l'analisi S2S segue anche la sezione 8 dell'onboarding ufficiale sugli Error Clusters, con i nomi dei cluster della UI attuale e il controllo di come il modello si rivolge all'utente in base al genere della voce; in S2S guidato NEB chiede al modello di tornare all'italiano se cambia lingua.

Novità della 0.3.17: in S2S guidato **Termina** e il limite di durata aspettano la fine della risposta del modello e la trascrivono, così l'ultimo turno non va perso; NEB risponde prima alle risposte lunghe, trascritte a pezzi mentre il modello parla; la durata salvata si ferma alla pausa; NEB varia l'inizio delle sue battute; l'analisi riceve i tempi di risposta misurati e confronta gli obiettivi coperti da A e B; nel risultato **Leggi in grande** apre la rationale a caratteri grandi.

Novità della 0.3.16: **Rispondi ora** funziona anche mentre il modello sta parlando: lo interrompe dove è arrivato e NEB risponde subito a quanto detto fin lì, senza cedere la parola finché non ha finito.

Novità della 0.3.15: **Analizza A e B** non si interrompe più con "Analisi incompleta o troncata" (richiede alcuni minuti); il risultato segue il formato del playbook v14, con tipo di scenario, opzioni esatte della UI, etichette e severity dei cluster e una rationale in inglese con controllo di coerenza rispetto ai voti.

Novità della 0.3.14: in S2S guidato puoi scrivere una battuta sotto la trascrizione e premere **Di’ ora**: NEB la dice subito, parola per parola, anche interrompendo il modello. Corretto anche un difetto per cui il genere della voce e i suoni non verbali non arrivavano a NEB Live.

Novità della 0.3.13: l’estensione del browser non mostra più l’errore "Extension context invalidated" dopo essere stata ricaricata o aggiornata. Dopo l’installazione premi **Ricarica** sull’estensione NEB in `chrome://extensions` o `edge://extensions` e ricarica le schede S2S già aperte.

Novità della 0.3.12: in S2S guidato NEB non lascia più silenzi dopo la reazione iniziale, che facevano rispondere il modello in anticipo e segnavano il turno come "Interrotto · parziale"; al limite di durata finisce la frase prima della pausa; gli accordi in prima persona seguono il genere della voce ("mi sono accorta"); ogni battuta mostra il numero di turno; Model A e Model B hanno aperture con parole diverse e B segue una traccia degli intenti di A invece delle sue frasi. Rigenera il piano per avere le due aperture.

Novità della 0.3.11: in S2S guidato puoi tornare a Model A anche dopo averlo terminato, rileggere la conversazione e, se serve, riavviarla con conferma (Model B, che ne segue la traccia, viene azzerato se era già stato fatto); lo stesso vale per Model B dalle Evidenze.

Novità della 0.3.10: in S2S guidato, se lo screenshot non indica i turni utente, vengono stimati dalla durata (circa 1,2 al minuto) e si aggiornano quando cambi i minuti, finché non li modifichi a mano; mentre scrivi nei campi numerici non compare più l'errore "Numero S2S fuori intervallo".

Novità della 0.3.9: in NEB Live una barra mostra con le onde chi sta parlando; NEB risponde in modo più breve e umano, con esitazioni dosate e, con Gemini, qualche sospiro o risata; in Impostazioni → passo 3 puoi indicare se la voce è di un uomo o di una donna; in S2S guidato Model B segue la stessa traiettoria di Model A; nuova pausa Istantanea (1 secondo).

Novità della 0.3.8: i testi lunghi in Console vengono generati un paragrafo alla volta nello stesso audio, senza più il limite di 3 minuti; il limite resta solo con l'avatar attivo e la Console avvisa prima di iniziare se il testo lo supera.

Novità della 0.3.7: **Ctrl+Alt+L** avvia, mette in pausa o riprende NEB Live in modalità Libera anche con NEB in secondo piano; l'ascolto della scheda resta attivo quando torni sul browser e si stacca solo se la scheda viene chiusa o ricaricata; NEB Live inizia a parlare dalla prima frase della risposta.

## Esporta i tuoi dati dal PC attuale

**Procedura rapida dal kit:** dopo aver installato NEB anche sul PC attuale e chiuso l'app, fai doppio clic su `Esporta-i-miei-dati.cmd`. Scegli la password: verrà creato `NEB-backup.nebbackup` accanto allo script. Copia la cartella sull'altro PC, installa NEB, poi fai doppio clic su `Importa-i-miei-dati.cmd`. Mantieni script e backup in una cartella scrivibile, per esempio sul desktop. Per un secondo backup rinomina o sposta il precedente.

1. Installa questa versione anche sul PC attuale. Il profilo esistente in `%APPDATA%\neb-voice-console` viene mantenuto.
2. Chiudi tutte le finestre di NEB.
3. Apri **Windows PowerShell**, entra nella cartella contenente `Trasferisci-NEB.ps1` ed esegui, adattando il percorso del backup:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\Trasferisci-NEB.ps1 -Azione Esporta -Archivio "$env:USERPROFILE\Desktop\NEB-backup.nebbackup" -EnvFile "$env:LOCALAPPDATA\NEBVoiceConsole\dev\.env.local"
   ```

   `-EnvFile` serve per la prima migrazione dall'app di sviluppo, che usa `.env.local`. Se quel file è nel worktree, usa il suo percorso. Nei trasferimenti successivi dall'app installata ometti `-EnvFile`: le chiavi importate sono già salvate cifrate.

4. Scegli e conferma una password di almeno 12 caratteri. Non viene mostrata né salvata. Conserva la password separatamente: senza di essa il backup non si può recuperare.
5. Copia installer, script e file `.nebbackup` sull'altro PC. Il backup include credenziali e riferimento vocale Fish; condividilo solo con chi deve usare questi dati.

Lo script rileva l'installazione standard. Se hai scelto un'altra cartella, aggiungi `-Eseguibile 'D:\percorso\NEB Voice Console.exe'`. Lo script è incluso anche nella sottocartella `resources` dell'installazione.

## Ripristina sull'altro PC

1. Installa NEB con lo stesso installer e tieni l'app chiusa.
2. Da Windows PowerShell, nella cartella con script e backup:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\Trasferisci-NEB.ps1 -Azione Importa -Archivio .\NEB-backup.nebbackup
   ```

3. Scrivi `RIPRISTINA` e inserisci la password. Il ripristino sostituisce il profilo locale; i dati precedenti vengono conservati nella cartella `before-transfer-...` indicata al termine.
4. Avvia NEB dal desktop. Verifica le chiavi e fai una breve prova vocale.

## Che cosa viene trasferito

- Tutte le impostazioni e i profili Gemini delle tre chiavi, compresi ID e selezione della voce clonata.
- Chiavi Gemini, OpenRouter e Simli presenti nell'ambiente di origine, più l'eventuale chiave Gemini aggiuntiva salvata.
- Campione, trascrizione e profilo Fish già salvati nell'app.
- Progetti Outlier, configurazione NEB Live, impostazioni locali dell'interfaccia (zoom, avatar, posizione anteprima, barra progetti) e configurazione dell'uscita avatar.
- La sessione di revisione S2S in corso (scenario, piano, prove A/B con note, audio e screenshot, rapporto). Il backup ha un limite di 64 MiB: se la sessione contiene molto audio, rimuovi alcuni file prima di esportare.

Il backup usa AES-256-GCM e una chiave derivata dalla password con scrypt. All'importazione le credenziali vengono ricifrate con la protezione locale di Windows. Non basta copiare i file originali cifrati: sono legati all'utente Windows.

Le voci Gemini rimangono sul progetto Google originale: il trasferimento conserva gli ID e le chiavi per accedervi, non crea una copia del modello vocale. Accesso API, disponibilità e scadenze del provider continuano ad applicarsi. Occorre una connessione Internet.

## Da riconfigurare sul nuovo PC

- **Audio:** cuffie, microfono e cavo virtuale hanno ID diversi. L'uscita Console viene riportata al dispositivo predefinito. Installa l'eventuale VB-CABLE e seleziona i dispositivi corretti anche in NEB Live e nel browser.
- **Outlier / Edge:** carica l'estensione dalla cartella `resources\browser-extension` dell'installazione e configura il collegamento dall'app con **Salva host**: l'ID dell'estensione è fisso e già inserito. L'installer include sorgente e script del Native Host; NEB lo compila e registra sul nuovo PC. La connessione e i token della macchina precedente non sono trasferiti.
- **OBS:** installa OBS e il cavo virtuale se li usi; configura scena, sorgente browser e webcam virtuale. Il backup non installa driver o programmi esterni e non esporta i profili OBS.
- I file audio originali sul disco, i documenti esterni, le conversazioni non salvate, i cookie e gli accessi ai siti web non sono inclusi. Il riferimento Fish salvato nell'app è incluso.

## Aggiungere un'altra voce Gemini

In **Impostazioni**, seleziona la chiave/progetto da usare. Premi prima **Esporta profilo** per conservare l'attuale voce. Nel pannello **Crea la tua voce**, registra o carica 10–30 secondi di parlato naturale e una registrazione separata della stessa persona adulta che legga esattamente il consenso mostrato. Inserisci un nome, conferma il consenso e premi **CREA VOCE**.

Questa versione mantiene **una voce personale per chiave**. Una nuova clonazione sulla stessa chiave sostituisce il profilo locale attivo; per tornare a quello precedente usa **Importa profilo** con la stessa chiave/progetto. Le altre chiavi mantengono le proprie voci. Non elimina la voce precedente dal progetto Google.

## Per lo sviluppo

Da Windows PowerShell esegui `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\distribution\build-installer.ps1`. Lo script copia i sorgenti (senza `.env.local`) in `%LOCALAPPDATA%\NEBVoiceConsole\package-<versione>`, installa le dipendenze, esegue test e controllo dei tipi, crea l'installer e lo verifica con `smoke-package.mjs`. Il risultato è in `%LOCALAPPDATA%\NEBVoiceConsole\release-<versione>`; con `-Kit <cartella>` copia anche installer, script di trasferimento e `LEGGIMI.md` nella cartella indicata. Prima aggiorna la versione in `package.json` e `package-lock.json`. `npm run pack:win` produce la cartella verificabile `dist\win-unpacked`. Per l'app di sviluppo continua a usare `scripts\run-windows.ps1` da Windows PowerShell.
