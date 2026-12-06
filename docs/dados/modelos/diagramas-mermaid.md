# Diagramas das abordagens em Mermaid (alternativa)

Pedido de exemplo (hipotético): "Marque o artigo 3 como lido e registre no diário que li."

O GitHub e o VS Code (com extensão) desenham os blocos abaixo. Mesma informação dos diagramas em Matplotlib.

## full

```mermaid
sequenceDiagram
    autonumber
    actor P as Pessoa
    participant L as Modelo de linguagem<br/>(vê as 81 ferramentas)
    participant B as Biblioteca
    P->>L: pedido
    L->>B: articles__updateStatus(3, lido)
    B-->>L: resultado: feito
    L->>B: diary__appendAgentRecord(texto)
    B-->>L: resultado: feito
    L-->>P: resposta: artigo marcado e diário atualizado
    Note over L,B: As escritas pedem confirmação da pessoa antes de serem executadas
```

## routed

```mermaid
sequenceDiagram
    autonumber
    actor P as Pessoa
    participant L as Modelo de linguagem<br/>(começa vendo só select_areas)
    participant B as Biblioteca
    P->>L: pedido
    L->>B: select_areas(artigos, diario)
    B-->>L: libera as 10 ferramentas desses 2 assuntos
    L->>B: articles__updateStatus(3, lido)
    B-->>L: resultado: feito
    L->>B: diary__appendAgentRecord(texto)
    B-->>L: resultado: feito
    L-->>P: resposta: artigo marcado e diário atualizado
    Note over L,B: As escritas pedem confirmação da pessoa antes de serem executadas
```

## decided

```mermaid
sequenceDiagram
    autonumber
    actor P as Pessoa
    participant D as Modelo de decisão<br/>(d1-2B, 15 assuntos, sem gerar texto)
    participant L as Modelo de linguagem<br/>(vê só as 10 ferramentas dos 2 assuntos)
    participant B as Biblioteca
    P->>D: pedido
    D->>L: 2 assuntos mais prováveis: artigos e diário (+ pedido)
    L->>B: articles__updateStatus(3, lido)
    B-->>L: resultado: feito
    L->>B: diary__appendAgentRecord(texto)
    B-->>L: resultado: feito
    L-->>P: resposta: artigo marcado e diário atualizado
    Note over L,B: As escritas pedem confirmação da pessoa antes de serem executadas
    opt Reserva: refaz no modo full, com as 81 ferramentas
        Note over D,B: se o modelo de decisão falha, ou se a tentativa termina sem resposta<br/>ou usa ferramenta de fora dos 2 assuntos e nada alterou a biblioteca
    end
```
