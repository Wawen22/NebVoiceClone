# Onboarding ufficiale Aether S2S — Error Clusters (it-IT)

Sintesi della sezione **8. Flag degli Error Clusters** del corso *Aether S2S Quality Screener – Italian Assessment* (screenshot condivisi il 24 ottobre 2026). È il testo della task: per nomi, definizioni e confini dei cluster prevale sul [playbook v14](S2S_PLAYBOOK_v14.md), che resta il riferimento per tutto il resto. NEB lo invia a Gemini insieme al playbook per piano e analisi; il testo usato è in `src/main/providers/s2sOnboarding.ts`.

- Principio: flagga un cluster solo quando il comportamento del modello corrisponde davvero alla sua definizione. Un comportamento normale in un locale può essere un problema in un altro. Nei casi borderline la rationale spiega perché, nel locale it-IT, si è deciso di flaggare oppure no.
- Wrong Language: il modello risponde in una lingua diversa da quella richiesta dalla task. Non contano: loanword comuni (spoiler, meeting…), code-mixing naturale (Hinglish, Taglish), scenari che chiedono esplicitamente due lingue. Se è l'utente/annotator a parlare la lingua sbagliata non si flagga il modello e la submission è auto-fail. L'utente corregge il modello: se si corregge, Task Success Partial + Wrong Language; se continua a sbagliare o servono più correzioni, Task Success Fail + Wrong Language.
- Wrong Accent / Variant: lingua corretta ma accento chiaramente straniero, oppure lessico o strutture grammaticali non italiane (come il lessico di un'altra variante della lingua). Non è Wrong Language. Penalizza Naturalness / Engagement / Aesthetics e flagga Wrong Accent / Variant.
- Bad ASR / Misunderstanding: riguarda la comprensione, non la trascrizione. Flagga quando la risposta del modello dimostra che ha capito male ciò che l'utente intendeva. Se il transcript ha una parola errata, parti mancanti o uno script diverso ma il modello ha capito e risposto in modo pertinente, non flaggare.
- Wrong Gender: nelle lingue con genere grammaticale, il modello usa il genere sbagliato riferendosi a se stesso o all'utente. Valuta ciò che è normale nel locale: forme comunemente usate come default, normali concordanze nominali ed espressioni neutre non si flaggano. Indica sempre turno e parola specifica.
- Bridging: quando passa la richiesta a un tool o a un modello più grande, il modello può riempire l'attesa con una frase breve («Un attimo», «Fammi controllare»). Una singola frase naturale va bene; si flagga quando la stessa frase torna più volte con lo stesso pitch e lo stesso ritmo, come un jingle.
- Instruction Following Quality (sostituisce il vecchio cluster sui rifiuti): il modello ha chiaramente capito la richiesta ma non l'ha eseguita correttamente: fa qualcosa di diverso, completa solo metà, ignora una parte delle istruzioni, rifiuta una richiesta sicura che poteva soddisfare. Distinzione: Bad ASR = non ha capito; Instruction Following Quality = ha capito ma non ha seguito le istruzioni; Task Success = quanto della richiesta è stato completato.
- Looping / LLMism: il modello continua a ripetersi o usa in eccesso formule tipiche da chatbot.
- Interrupted User: il modello parla sopra l'utente.
- Inaccuracy: il modello fornisce informazioni false o inventate.
- Anthropomorphism: il modello parla come se avesse un corpo, ricordi o una vera vita umana. La semplice empatia non conta, e nemmeno un roleplay richiesto dall'utente.
- Failed Correction: l'utente corregge il modello, che continua a commettere lo stesso errore.
- Not Locally Relevant: la risposta è costruita attorno a un altro Paese o a un'altra cultura e risulta meno utile nel locale, anche se l'informazione potrebbe essere vera altrove.

## Corrispondenza con i nomi del playbook

| Onboarding (UI attuale) | Playbook v14 |
|---|---|
| Looping / LLMism | Repetitive Looping and LLMisms |
| Instruction Following Quality | Instruction Quality / Model Refusals (legacy) |
| Inaccuracy | Inaccuracy / Factual Hallucination |
| Anthropomorphism | Embodiment Hallucination |
| Not Locally Relevant | Response Not Locally Relevant |
| Wrong Gender | Wrong Grammatical Gender |
| Bad ASR / Misunderstanding | Bad ASR / Model Misunderstanding |

Latency, Overacted / Too-Wide Prosodic Range e Voice inconsistency restano come nel playbook.
