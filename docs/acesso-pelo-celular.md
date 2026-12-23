# Portas que o aplicativo abre

O aplicativo do computador atende em dois lugares, um para o celular e um para o CLI. Nenhum serve páginas.

> O acesso pelo navegador do celular (servidor HTTPS, código de pareamento e token por dispositivo, issue #32) foi
> removido em dezembro de 2026, antes de entrar em qualquer versão publicada. O celular usa só o aplicativo Android.

## Sincronização com o celular

Configurações › Acesso pelo celular › "Permitir sincronização pela rede local". Vem desligada. Ligada, o aplicativo
escuta em HTTP na porta 47811 (ou em outra livre, se essa estiver ocupada) enquanto estiver aberto, e volta a ligar
sozinho na próxima abertura. No Windows, o firewall pede permissão na primeira vez. O protocolo, o pareamento e a
revisão das alterações estão em `docs/sincronizacao-celular.md`.

> **Fora da versão publicada.** Enquanto o celular está em desenvolvimento, só a execução em desenvolvimento mostra os
> controles e abre a porta. No aplicativo empacotado a seção só avisa que a função vem em breve (`PhoneSettings`), e a
> porta não abre nem com a opção salva (`offered` em `RemoteAccessService`).

- **O que atende:** `POST /api/sync/{pair,hello,round,pdf}`, cifrado de ponta a ponta. Nenhum comando da biblioteca
  passa por ali. `GET /api/ping` responde o nome do aplicativo.
- **Interfaces:** escuta em todas as interfaces de rede do computador. Ligue só em redes em que você confia.
- **Tentativas:** dez chamadas recusadas a partir do mesmo endereço em um minuto e ele espera um minuto.
- **Limites:** o corpo vai até 1 MB. Erros internos chegam sem o detalhe, que poderia citar pastas do computador.
- **Endereço:** vem do QR code; não há descoberta automática (mDNS). Se o IP do computador mudar, o celular
  avisa que ele não respondeu e pede o endereço novo, que o computador mostra em Configurações › Acesso pelo celular. O
  celular só troca o endereço se a sincronização funcionar nele; o pareamento e as alterações continuam.

## Canal local do CLI

Separado da sincronização e sempre ativo com o aplicativo aberto: um servidor HTTP em `127.0.0.1`, em porta
aleatória, com um token novo a cada abertura do aplicativo, gravados em `app-running.json` na pasta de dados (só
o dono lê). É por ele que o CLI roda comandos dentro do aplicativo aberto (ver `docs/cli.md`). Nada fora do
computador alcança esse canal.
