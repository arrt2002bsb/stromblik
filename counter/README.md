# Strømbliks besøgstæller

GitHub Pages viser siden. Cloudflare Workers modtager registreringerne, og en SQLite-baseret Durable Object gemmer en række pr. dansk dato med besøgende og sidevisninger. Tælleren bruger ingen nøgler i browseren.

## Første udgivelse

Kør fra projektets rod på grenen feature/egen-besoegstaeller. Brug en konto med adgang til Cloudflare Workers og et workers.dev-underdomæne. Brug kun en ny Worker med navnet stromblik-counter, eller en du allerede har oprettet til dette projekt.

1. Log ind med `npx wrangler@4 login`.
2. Kør `npx wrangler@4 deploy --config counter/wrangler.jsonc`.
3. Kør `node counter/activate.mjs https://stromblik-counter.DIT-NAVN.workers.dev` med adressen fra trin 2. Scriptet kontrollerer læseadgang, henter de gamle offentlige tællere og indsætter både adresse og dagstal i frontenden. Det ændrer ingen tal hos CountAPI.
4. Kontrollér `git diff` og kør `node counter/client-test.cjs`. Commit index.html og visits.js, og flet først derefter grenen til main. Kontrollér GitHub Pages efter udgivelsen.

Aktivér kun én gang. Der kan mangle besøg fra gamle faner efter skiftet. Historiske tal fra CountAPI kan tidligere være ændret af andre. Ved nye versioner af Worker-koden bruges samme deploy-kommando med samme konto og Worker-navn. Bevar migrationshistorikken i wrangler.jsonc.

## API

- GET /daily?end=YYYY-MM-DD leverer op til syv datoer samt dags dato. Dage uden registreringer udelades. Frontenden lægger arkiverede tal til.
- POST /daily med X-Stromblik sat til first eller repeat registrerer én visning. Kun first øger også besøgstallet. Serveren vælger datoen. Der er ingen funktion til at sætte eller nulstille tællere.
- Browseren sender først besøg efter samtykke. Browseren husker sidste optællingsdato lokalt. Afslag forhindrer registrering. Et manuelt opslag i statistikken kontakter stadig Cloudflare.

## Begrænsninger

Statistikken er et skøn. En browser er ikke en person. Flere enheder og sletning af browserdata kan give flere optællinger. Origin-kontrollen er en afgrænsning for browsere, ikke autentifikation. Andre klienter kan efterligne et besøg. Cloudflare begrænser registreringer til cirka 15 pr. minut pr. IP pr. lokation. Delte IP-adresser kan give undertælling. Tællerens database indeholder ingen IP-adresser. Cloudflare behandler netværkstrafikken og bruger IP-adressen til begrænsningen.
