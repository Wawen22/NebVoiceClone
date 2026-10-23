import { useState } from 'react'
import { Icon } from './Icons'
import { VoiceReplicationWizard } from './VoiceReplicationWizard'
import type { AppSettings, GeminiKeySource, GeminiKeyStatus, ProviderStatus, SaveGeminiKeyRequest, VoiceGender } from '../../shared/contracts'
import { geminiKeyLabel } from '../../shared/geminiKeyLabels'
import { FishVoicePanel } from './FishVoicePanel'

interface SettingsProps {
  fish: ProviderStatus
  onUpdate: (patch: Partial<AppSettings>) => void
  onFishBusy: (busy: boolean) => void
  gemini: ProviderStatus
  geminiMessage: string
  settings: AppSettings
  keyStatus: GeminiKeyStatus | null
  keyBusy: boolean
  keyMessage: string
  keyError: string
  voiceProfileBusy: boolean
  voiceProfileMessage: string
  voiceProfileError: string
  onCheckGemini: () => void
  onSaveGeminiKey: (request: SaveGeminiKeyRequest) => Promise<boolean>
  onSelectGeminiKey: (source: GeminiKeySource) => Promise<void>
  onRemoveGeminiKey: () => Promise<void>
  onExportVoiceProfile: () => void
  onImportVoiceProfile: () => void
  onVoiceCreated: (settings: AppSettings) => void
}

const KEY_SOURCES: GeminiKeySource[] = ['environment', 'project', 'saved']

function Step({ number, title, summary, children }: { number: number; title: string; summary?: React.ReactNode; children: React.ReactNode }): React.JSX.Element {
  return <section className="settings-step" aria-labelledby={`settings-step-${number}`}>
    <div className="settings-step-marker" aria-hidden="true">{number}</div>
    <div className="settings-step-body">
      <header className="settings-step-head"><h3 id={`settings-step-${number}`}>{title}</h3>{summary && <p>{summary}</p>}</header>
      {children}
    </div>
  </section>
}

function GenderPicker({ voiceId, settings, disabled, onUpdate }: { voiceId: string; settings: AppSettings; disabled: boolean; onUpdate: (patch: Partial<AppSettings>) => void }): React.JSX.Element {
  const value = settings.voiceGenders?.[voiceId]
  const choose = (gender: VoiceGender): void => onUpdate({ voiceGenders: { ...settings.voiceGenders, [voiceId]: gender } })
  return <fieldset className="gender-picker" disabled={disabled}>
    <legend>Chi parla con questa voce</legend>
    <div className="gender-options">
      {([['M', 'Uomo'], ['F', 'Donna']] as const).map(([gender, label]) => <label key={gender} className={value === gender ? 'gender-option is-active' : 'gender-option'}>
        <input type="radio" name={`gender-${voiceId}`} value={gender} checked={value === gender} onChange={() => choose(gender)} />{label}
      </label>)}
    </div>
    <small>{value ? `NEB Live parla al ${value === 'M' ? 'maschile' : 'femminile'}: “sono ${value === 'M' ? 'stato' : 'stata'}”, “${value === 'M' ? 'stanco' : 'stanca'}”.` : 'Non impostato: NEB Live evita le forme al maschile o femminile quando può.'}</small>
  </fieldset>
}

export function SettingsPage({ fish, onUpdate, onFishBusy, gemini, geminiMessage, settings, keyStatus, keyBusy, keyMessage, keyError, voiceProfileBusy, voiceProfileMessage, voiceProfileError, onCheckGemini, onSaveGeminiKey, onSelectGeminiKey, onRemoveGeminiKey, onExportVoiceProfile, onImportVoiceProfile, onVoiceCreated }: SettingsProps): React.JSX.Element {
  const [keyLabel, setKeyLabel] = useState('Chiave aggiuntiva')
  const [keyDraft, setKeyDraft] = useState('')
  const usesGemini = settings.providerId !== 'fish-openrouter'
  const activeKeyName = geminiKeyLabel(settings.geminiKeySource, keyStatus)
  const voice = settings.replicatedVoice
  const locked = keyBusy || voiceProfileBusy
  async function saveKey(): Promise<void> {
    if (await onSaveGeminiKey({ label: keyLabel, apiKey: keyDraft })) setKeyDraft('')
  }
  function keyAvailability(source: GeminiKeySource): { available: boolean; text: string } {
    if (source === 'environment') return { available: Boolean(keyStatus?.environmentConfigured), text: keyStatus?.environmentConfigured ? 'Disponibile' : 'Non configurata' }
    if (source === 'project') return { available: Boolean(keyStatus?.projectConfigured), text: keyStatus?.projectConfigured ? 'Disponibile' : 'Non configurata' }
    return { available: Boolean(keyStatus?.savedLabel && keyStatus.secureStorageAvailable), text: 'Salvata cifrata' }
  }
  const sources = KEY_SOURCES.filter((source) => source !== 'saved' || keyStatus?.savedLabel)
  const inUse = usesGemini ? `Gemini · ${activeKeyName} · ${voice?.displayName ?? 'voce predefinita'}` : `Fish · ${settings.fishVoice?.displayName ?? 'nessun campione salvato'}`

  return <div className="content settings-page">
    <header className="settings-intro">
      <h2>Impostazioni</h2>
      <p>Scegli il motore, poi la chiave e la voce. Ogni passo dipende da quello prima.</p>
      <p className="settings-in-use"><span className="status-dot green" aria-hidden="true" /> In uso: <strong>{inUse}</strong></p>
    </header>

    <Step number={1} title="Motore vocale" summary="Vale per Console e NEB Live.">
      <div className="settings-fields">
        <label>Provider vocale<select aria-label="Provider vocale" value={settings.providerId} disabled={locked} onChange={e=>onUpdate({providerId:e.target.value as AppSettings['providerId']})}><option value="gemini">Gemini</option><option value="fish-openrouter">Fish · OpenRouter</option></select></label>
        {!usesGemini && <label>Modello Fish<select aria-label="Modello Fish" value={settings.fishModel} disabled={locked} onChange={e=>{
          const model=e.target.value as AppSettings['fishModel']
          if(model==='fish-audio/s2.1-pro' && !window.confirm('Fish Pro e a pagamento in base all\'utilizzo. Autorizzi l\'uso di questo modello per le prossime generazioni?')) return
          onUpdate({fishModel:model})
        }}><option value="fish-audio/s2.1-pro-free:free">Fish S2.1 Pro Free · gratuito</option><option value="fish-audio/s2.1-pro">Fish S2.1 Pro · a pagamento</option></select></label>}
      </div>
    </Step>

    {usesGemini ? <>
      <Step number={2} title="Chiave Gemini" summary="Ogni chiave ha la sua voce personale. Modello, uscita audio e volume restano uguali e si regolano in Console.">
        <div className={gemini.ready ? 'settings-connection ready' : 'settings-connection'} role="status">
          <span className="status-dot" aria-hidden="true" />
          <span>{activeKeyName}: <strong>{geminiMessage}</strong></span>
          <button className="secondary-button" type="button" onClick={onCheckGemini}><Icon name="refresh" size={14} /> Ricontrolla connessione</button>
        </div>
        <fieldset className="key-list" disabled={keyBusy}>
          <legend className="visually-hidden">Chiave attiva</legend>
          {sources.map((source) => {
            const availability = keyAvailability(source)
            const voiceName = settings.voiceProfiles[source].replicatedVoice?.displayName
            const active = settings.geminiKeySource === source
            return <label key={source} className={active ? 'key-option is-active' : 'key-option'}>
              <input type="radio" name="gemini-key" value={source} checked={active} disabled={!availability.available} onChange={() => void onSelectGeminiKey(source)} />
              <span className="key-option-name">{geminiKeyLabel(source, keyStatus)}<small>{active ? 'In uso' : availability.text}</small></span>
              <span className={voiceName ? 'key-option-voice' : 'key-option-voice is-empty'}>{voiceName ?? 'Nessuna voce personale'}</span>
            </label>
          })}
        </fieldset>
        <details className="settings-disclosure">
          <summary>{keyStatus?.savedLabel ? `Gestisci ${keyStatus.savedLabel}` : 'Aggiungi una terza chiave'}</summary>
          <p>La chiave viene salvata cifrata su questo PC; dopo il salvataggio vedi solo il nome. Puoi crearla da <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer">Google AI Studio <Icon name="external" size={12} /></a>.</p>
          <form className="gemini-key-form" onSubmit={(event) => { event.preventDefault(); void saveKey() }}>
            <label>Nome della chiave<input type="text" value={keyLabel} maxLength={40} autoComplete="off" onChange={(event) => setKeyLabel(event.target.value)} /></label>
            <label>Nuova chiave API<input type="password" value={keyDraft} autoComplete="off" spellCheck={false} placeholder="Incolla la chiave qui" onChange={(event) => setKeyDraft(event.target.value)} /></label>
            <div className="inline-actions"><button className="secondary-button" type="submit" disabled={keyBusy || !keyDraft.trim() || !keyLabel.trim() || !keyStatus?.secureStorageAvailable}>Salva chiave aggiuntiva</button>{keyStatus?.savedLabel && <button className="text-button danger" type="button" disabled={keyBusy} onClick={() => void onRemoveGeminiKey()}>Rimuovi chiave aggiuntiva</button>}</div>
          </form>
          {keyStatus && !keyStatus.secureStorageAvailable && <p className="hint">L’archiviazione cifrata non è disponibile in questo ambiente. Apri l’app Windows nativa per salvare una terza chiave.</p>}
        </details>
        {keyMessage && <p className="settings-message" role="status">{keyMessage}</p>}
        {keyError && <p className="notice error" role="alert">{keyError}</p>}
      </Step>

      <Step number={3} title="Voce personale" summary={<>La voce clonata con <strong>{activeKeyName}</strong>. Le altre chiavi non cambiano.</>}>
        {voice ? <div className="voice-card">
          <div className="voice-card-main"><strong>{voice.displayName}</strong><span>{voice.model} · creata il {new Date(voice.createdAt).toLocaleDateString('it-IT')}{voice.expiresAt ? ` · scade il ${new Date(voice.expiresAt).toLocaleDateString('it-IT')}` : ''}</span></div>
          <div className="voice-card-actions"><button className="secondary-button" type="button" disabled={voiceProfileBusy} onClick={onExportVoiceProfile}><Icon name="upload" size={14} /> Esporta profilo</button><button className="secondary-button" type="button" disabled={voiceProfileBusy} onClick={onImportVoiceProfile}><Icon name="copy" size={14} /> Importa profilo</button></div>
        </div> : <div className="voice-card is-empty">
          <div className="voice-card-main"><strong>Nessuna voce personale</strong><span>Creane una qui sotto, oppure importa un profilo esportato con questa stessa chiave.</span></div>
          <div className="voice-card-actions"><button className="secondary-button" type="button" disabled={voiceProfileBusy} onClick={onImportVoiceProfile}><Icon name="copy" size={14} /> Importa profilo</button></div>
        </div>}
        {voice && <GenderPicker voiceId={voice.id} settings={settings} disabled={locked} onUpdate={onUpdate} />}
        <p className="hint">Il profilo contiene solo ID, nome, modello e genere della voce: niente chiavi né registrazioni.</p>
        {voiceProfileMessage && <p className="settings-message" role="status">{voiceProfileMessage}</p>}
        {voiceProfileError && <p className="notice error" role="alert">{voiceProfileError}</p>}
        <details className="settings-disclosure voice-create" open={!voice}>
          <summary>{voice ? 'Crea una nuova voce' : 'Crea la voce'} per {activeKeyName}</summary>
          {voice && <p className="settings-caution">La nuova voce sostituirà <strong>{voice.displayName}</strong> su questa chiave. Prima premi <strong>Esporta profilo</strong> per poterla ripristinare.</p>}
          <VoiceReplicationWizard gemini={{ ...gemini, message: geminiMessage }} activeKeyName={activeKeyName} onCreated={onVoiceCreated} />
        </details>
      </Step>
    </> : <Step number={2} title="Voce Fish" summary="Il campione e la trascrizione con cui Fish riproduce la voce.">
      <FishVoicePanel settings={settings} status={fish} locked={locked} onChanged={onVoiceCreated} onBusy={onFishBusy} />
      {settings.fishVoice && <GenderPicker voiceId={settings.fishVoice.id} settings={settings} disabled={locked} onUpdate={onUpdate} />}
    </Step>}

    <p className="settings-privacy">Il testo da pronunciare viene inviato al provider scelto. Fish riceve anche campione e trascrizione a ogni richiesta; qui restano cifrati. Rimuoverli da questo PC non cancella i dati conservati dai provider.</p>
  </div>
}

export { DiagnosticsPage } from './DiagnosticsPage'
