# Caccia ai Premi — Protocollo di ricerca e controllo fonti
Versione 3.1 — 5 dicembre 2026. Si applica ai monitoraggi della Master List e alle ricognizioni manuali.

## Problema che il protocollo corregge
Il concorso Dove "Una festa per le tue ascelle", pubblicato il 15/07/2026 su https://www.dimmicosacerchi.it/concorso-dove.html e valido dal 13/07 al 30/09/2026, era assente anche dallo storico: cercare solo i nuovi post o poche parole chiave non basta. Fonti ufficiali: https://doveunafestaperleascelle.it/ e https://doveunafestaperleascelle.it/regolamento.pdf . Questo Dove **non è** il distinto Dove+Tigotà dicembre 2026.

## 1. Copertura obbligatoria — scansione separata delle sezioni, non sola ricerca globale
Le fonti seguenti sono indipendenti e vanno cercate e confrontate, indicando eventuali blocchi/errori:
- Soldissimi: forum Acquista e Vinci, concorsi gratuiti, Instant Win, promozioni locali; non basta una query globale.
- DimmiCosaCerchi: https://www.dimmicosacerchi.it/concorsi-a-premi/con-acquisto ; https://www.dimmicosacerchi.it/concorsi-a-premi/gratuiti ; https://www.dimmicosacerchi.it/tag/concorsi-tigota ; categorie concorsi giornalieri, social, Avvento, premi certi, in scadenza; usare le pagine successive della paginazione se necessarie.
- Vincimi: https://www.vincimi.it/ ; ricerca per acquista e vinci, gratuiti, instant win, retailer e brand.
- Tenta la Fortuna: https://www.tentalafortuna.com/ ; ricercare nelle categorie e nei post recenti.
- Scontrino Felice: https://www.scontrinofelice.it/ ; separare acquisti e gratuiti.
- Campioni Omaggio Gratuiti: https://www.campioniomaggiogratuiti.it/ ; articoli di concorsi, omaggi e cashback.
- OmaggioMania: https://www.omaggiomania.com/ ; concorsi nuovi.
- VivereGratis: https://www.viveregratis.it/ ; gratuiti, calendari e acquisti.
- Promotori e insegne: siti ufficiali dei marchi, PDF regolamenti, landing dei concorsi, volantini mensili Tigotà, Acqua & Sapone, supermercati, drugstore, programmi fidelity. https://www.giocaconnoievinci.it/ è la landing della campagna Essity, non un aggregatore generico.

Per ogni fonte consultare la sezione specifica, almeno una pagina di risultati e le successive finché si raggiunge la finestra temporale da controllare. Se l'indice sembra datato o discordante con i risultati di ricerca, cercare anche con query mirate `site:dominio "concorso" "2026"`, `site:dominio "Dove" "concorso"`, brand, insegna, mese e anno. Non usare solo i primi risultati Google: alcune URL storiche sono indicizzate fuori ordine.

## 2. Due passaggi distinti
**A. Scoperta corrente (ogni monitoraggio):** rassegna gli ultimi 14 giorni di pubblicazioni, le promozioni iniziate e in partenza, le scadenze entro 30 giorni e il nuovo volantino del mese. Incrocia almeno le fonti principali indipendenti; controlla se i concorsi già noti hanno subito proroghe.
**B. Recupero storico (almeno a rotazione mensile, e quando viene segnalata una lacuna):** ricerca la finestra dei 120 giorni precedenti per mese e per fonte, includendo pagine indicizzate e vecchie pagine di categoria. Recupera eventuali schede mancanti; se il termine è trascorso, inseriscile direttamente in `archived` o `freeArchived`, senza presentarle come giocabili oggi. Non dichiarare bonificato l'intero storico se è stato esaminato solo un sottoinsieme.

## 3. Riconciliazione con l'app
Leggere sempre il JSON corrente `data/latest.json` da GitHub prima delle ricerche, poi confrontare ogni candidato con `contests`, `freeContests`, `archived`, `freeArchived`, `pending`, `freePending`, `radar`, `freeRadar`. Duplicati: stesso promotore + iniziativa + anno + periodo + meccanica, non il solo nome del marchio. Distinguere concorsi Dove estate e Dove Tigotà dicembre.
Per ogni nuova scheda registrare: fonte di segnalazione e URL regolamento ufficiale, titolo esatto, promotore, date acquisto e termine giocata, prodotti e soglia, canali ammessi, eventuale insegna dedicata, premio, meccanica, limiti, documenti da conservare, fonte ufficiale e livello di verifica. Non inventare EAN.
La data di pubblicazione o "aggiornato il" di un articolo non è la scadenza del concorso. Per i PDF controllare l'ANNO e le date effettive del regolamento; mai riutilizzare PDF di edizioni precedenti. Dove possibile leggere visivamente il PDF nei passaggi di verifica.
Se regolamento non reperibile, usare `pending` o `freePending` con avvertenza, non `radar`. I premi certi e cashback vanno classificati distintamente.

## 4. Radar autentico delle scoperte
`radar` / `freeRadar`: SOLO iniziative trovate direttamente su fonti ufficiali e non rilevate nei siti specialistici verificati. Annotare `sitesChecked`, `checkedOn`, URL originale, meccanica e limitazioni. La mancanza di risultati non dimostra l'assenza assoluta da internet e non garantisce maggiori probabilità di vincita. Se un concorso è già su uno dei portali, va nelle schede ordinarie, non nel Radar.

## 5. Registro minimo di copertura
Dopo ogni esecuzione salvare un oggetto `sourceAudit` nel JSON pubblico contenente `checkedOn`, `window`, `sources` (dominio, URL sezioni realmente aperte, esito ok/parziale/bloccato, numero candidati esaminati), `unverified`, `added`, `archived`, `backfillWindow`, `gaps`. Non registrare come «verificato» un sito non aperto o consultato solo nei riassunti.
Se almeno una fonte obbligatoria è bloccata, segnalare copertura **parziale**. Registrare risultati negativi motivati per la ricerca del Radar. Non confondere «task completato» con «JSON pubblicato»: pubblicare il catalogo con SHA, poi rileggerlo dal repository e verificare conteggi e `revision` più recente.
Il JSON può includere campi aggiuntivi senza alterare lo schema=1. Non modificare la UI o i file delle giocate; nomi, scontrini e foto restano privati sul dispositivo.

## 6. Collaudi minimi prima di dichiarare l'aggiornamento riuscito
- La scheda Dove estate 2026 è presente nello **Storico**, NON fra gli attivi (regolamento: 13/07–30/09).
- Dove Tigotà dicembre 2026 (segnalazione da verificare) rimane distinto da Dove "Una festa per le tue ascelle".
- Un calendario dell'Avvento non viene duplicato nei gratuiti normali; le spunte familiari non cambiano.
- La lista Acquista e Vinci, Gratuiti, Calendari, Radar esclusivo, Da verificare, Storico e prodotti mantiene ID e campi esistenti.
- Il filtro per insegna della PWA v2.3 visualizza PRIMA i concorsi dedicati, poi i nazionali POTENZIALMENTE compatibili con il canale commerciale. Una classificazione «potenziale» non attesta che il singolo negozio sia aderente: occorre controllare il regolamento, l'effettiva disponibilita' dei prodotti e i documenti validi. Un concorso nazionale non va duplicato per ogni catena e un concorso archiviato non va rimesso fra gli attivi perche' teoricamente valido da Tigotà.
- Per ogni controllo comunicare elenco fonti realmente visitate, nuove schede, scaduti, lacune e SHA pubblicato.
