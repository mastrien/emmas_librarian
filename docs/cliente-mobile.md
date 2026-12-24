# Aplicativo do celular

Telas para celular sobre o mesmo núcleo do aplicativo (issue #33, épica #27). O código fica em
`emmas_librarian/mobile/`, o build (`npm run build:mobile`) gera `dist-mobile/`, e o Capacitor o empacota para Android.

O aplicativo guarda uma **biblioteca própria no aparelho**, sincronizada com o computador
(`docs/sincronizacao-celular.md`). Ele lê e escreve sem o computador por perto.

> O acesso pelo navegador do celular (biblioteca do computador ao vivo) e a abertura de um `.emmapcarc` no celular foram
> removidos em dezembro de 2026 e nunca estiveram em uma versão publicada. Não há versão para iPhone.

## O que dá para fazer

- **Projetos e artigos:** lista com busca por título ou autor, situação do artigo; página do artigo com metadados,
  resumo e link do DOI. Dá para criar projetos que ficam só no celular.
- **PDF:** baixado do computador ou escolhido no aparelho. Leitura com zoom, uma página por vez ou em rolagem, e
  marcação de trechos com nota.
- **Diário:** uma página por vez, com calendário. Qualquer dia pode ser escrito.
- **Acesso rápido:** links abrem no navegador, e dá para adicionar um.
- **Categorias:** as do projeto aparecem na página do artigo e podem ser preenchidas. Criar ou mudar as categorias em si
  continua no computador.

## Como é feito

- `ProjectReader` e `ProjectWriter` (`mobile/src/reader/`) são o que as telas conhecem. No aplicativo quem responde é
  `LocalProjectReader`, sobre o IndexedDB do aparelho; nos testes das telas, `FakeProjectReader`.
- `LocalWorkspace` junta a biblioteca, os PDFs, o pareamento e a sincronização. As telas falam com ele, nunca com o
  armazenamento ou a rede.
- A aparência segue a do desktop: modo, tom, cor de destaque e as fontes Lexend, Source Serif 4 e JetBrains Mono.
- Tipos e utilitários vêm de `src/types` e `src/utils`, e a sincronização, de `core/sync`.

## Desenvolvimento

```bash
npx vite --config vite.mobile.config.mts
```

Abre o aplicativo no navegador, com recarga automática e a biblioteca no próprio navegador. Serve para trabalhar nas
telas: para sincronizar com o desktop é preciso o aplicativo no aparelho, porque a porta de sincronização só aceita
páginas do WebView. `npm run test:mobile-e2e` roda o cliente no Chromium contra uma sincronização de verdade.

## Gerar o APK de teste

O app Android é o build de `mobile/` (`dist-mobile/`) dentro do WebView do Capacitor. A pasta `android/` é gerada
(`npx cap add android`) e fica no `.gitignore`; o que a torna reproduzível é a configuração em `capacitor.config.ts`
e o passo `npm run android:prepare`, que ajusta o manifest gerado.

Por que isso importa (#208): a página roda em `https://localhost` e chama `http://<ip do computador>:47811/api/sync/*`.
`plugins.CapacitorHttp.enabled` faz o `fetch` sair pelo cliente HTTP nativo, sem preflight de CORS e sem bloqueio de
conteúdo misto. O Android 9 em diante recusa HTTP sem TLS, e `server.cleartext` não grava `usesCleartextTraffic` neste
projeto; por isso `android:prepare` grava o atributo (e a permissão `CAMERA` e o módulo do leitor de QR). Como segunda
linha de defesa, a porta de sincronização do desktop também responde ao preflight para `https://localhost`.

Pré-requisitos: JDK 21, Android SDK com a plataforma 36 e o build-tools (o Gradle baixa o que faltar se as licenças
estiverem aceitas) e uns 3 GB livres para os caches do Gradle. Em `emmas_librarian/`:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-21.0.11.10-hotspot'
$env:ANDROID_HOME = 'C:\Android\Sdk'
npm run build:mobile
npx cap add android          # só na primeira vez
npm run android:prepare      # cleartext, CAMERA e leitor de QR e sem backup no manifest; versão, ícone e tela de abertura
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

O APK sai em `android/app/build/outputs/apk/debug/app-debug.apk` (cerca de 28 MB, assinado com a chave de debug).
Para instalar:

- Com o celular em modo desenvolvedor, depuração USB ligada e cabo: `adb install -r app-debug.apk`.
- Ou copie o arquivo para o celular, abra-o e permita a instalação de fontes desconhecidas quando o Android pedir.

### Gerar o APK assinado

O workflow `Android APK` (`.github/workflows/android-apk.yml`) gera o APK de release e o assina. Rodado à mão na `main`,
usa a chave verdadeira e guarda o APK como artefato da execução, sem publicar nada. Numa tag de versão, o workflow
`Build and Release` chama este e põe o APK no rascunho da versão, junto com os instaladores: confira se ele está lá antes
de publicar. Em PRs e em outras branches, os mesmos passos rodam com uma chave descartável, criada na hora. A assinatura é um passo separado da compilação
(`mobile/android/signApk.sh`), para que nem o Gradle nem os pacotes do npm rodem com a senha no ambiente.

**A chave não pode se perder.** O Android só instala uma atualização por cima se ela tiver a mesma assinatura. Sem a
chave, quem já tem o app precisa desinstalar e perde o que ainda não sincronizou. Guarde o arquivo e a senha em dois
lugares fora do repositório.

O workflow recusa um APK assinado com outra chave: o SHA-256 do certificado esperado está nele.

Criar a chave e cadastrá-la uma única vez (rode um comando por vez, porque o `keytool` lê a senha da janela), numa janela do PowerShell, na pasta do repositório:

```powershell
$chave = "$HOME\emmas-librarian-android.p12"
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $chave -storetype PKCS12 -alias emmas-librarian `
  -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Emma's Librarian"
[Convert]::ToBase64String([IO.File]::ReadAllBytes($chave)) | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD
```

O `keytool` pede para criar a senha, e o último comando pede a mesma senha de novo. Os dois a leem da janela: ela não
fica no histórico do PowerShell. Para gerar o APK: `gh workflow run android-apk.yml --ref main`.

O `versionCode`, que o Android compara para aceitar uma atualização, sai da versão do `package.json` (1.5.0 vira 10500).
O APK de teste tem outra assinatura: para trocar um pelo outro é preciso desinstalar, com tudo já sincronizado, e
parear de novo.

### Ícone e backup

O ícone e a tela de abertura ficam em `mobile/android/res/` e entram no projeto gerado com `npm run android:prepare`. O
desenho é o mesmo de `mobile/public/logo.svg`; se ele mudar, um teste avisa que o do Android ficou para trás.

O app não entra no backup do Android nem na cópia para um celular novo, para a chave do pareamento não sair do aparelho.
Num celular novo, a biblioteca volta do computador ao parear; o que não foi sincronizado no antigo se perde.

### Testar no aparelho

1. Computador e celular na mesma rede Wi-Fi. O firewall do Windows pode pedir para liberar as portas do aplicativo:
   permita em redes privadas.
2. No desktop, em Configurações › Acesso pelo celular, ligue "Permitir sincronização pela rede local" e clique em
   "Parear um celular para sincronizar" para mostrar o QR.
3. No app, em Projetos, abra Sincronização (o botão no alto da tela) e leia o QR (aceite a permissão da câmera).
4. Sincronize e confira que a biblioteca do computador aparece no celular.
5. Crie algo no celular (uma página do diário ou um destaque), sincronize de novo e, no desktop, aplique a mudança
   na lista de mudanças do celular.
6. Se algo falhar, `adb logcat | findstr /i "Capacitor chromium"` mostra o erro de rede do WebView.

## Limitações conhecidas

- Testado em um único aparelho Android. O leitor de QR sem Google Play Services ainda não foi conferido.
- Marcação só em PDF com texto selecionável: um PDF escaneado abre, mas não dá para marcar.
