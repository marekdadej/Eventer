# Eventer

Strona i konfigurator 3D (Three.js) dla agencji eventowej: ASP.NET Core MVC, Identity, SQLite, galeria realizacji.

## Uruchomienie lokalne

1. Skopiuj `appsettings.Example.json` do `appsettings.Development.json` (plik jest ignorowany przez git) i uzupełnij `MailSettings` oraz `AdminEmails`. Hasła najlepiej podawać przez User Secrets lub zmienne środowiskowe (`MailSettings__Password`).
2. `dotnet ef database update` - tworzy lokalną bazę SQLite (`app.db` nie jest w repozytorium; bez niej strony korzystające z bazy, np. galeria, zwrócą błąd).
3. `dotnet run`
