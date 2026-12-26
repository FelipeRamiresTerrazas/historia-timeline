# Linha do tempo da história

Uma linha do tempo que ocupa a tela toda, sem texto em volta. Começa com todas as eras juntas, da escrita até hoje, numa linha contínua e em escala. Cada era tem uma cor e uma faixa sobre o aqueduto; eras que coincidem (Antigo Oriente, Grécia, Roma) ficam uma sobre a outra. Cada toque numa faixa ou num arco (ou pinça, roda do mouse, botões + e −) aproxima: era, mil anos, cem, dez, um. A cada passo aparecem eventos menores. O texto, os livros e as referências só abrem ao tocar num evento.

Eras prontas: Antigo Oriente, Grécia Antiga, Roma Antiga, Idade Média, Idade Moderna e Idade Contemporânea. A Pré-história está no índice como `em-breve`: ela é tão mais longa que, em escala, espremeria todo o resto.

## Como se passa de uma era a outra

- Tocar na faixa de uma era leva até ela. Se você já está dentro do período, a era só passa para a frente (cor, nomes primeiro), sem sair do ano; um segundo toque mostra a era inteira.
- Na vista de uma era, as vizinhas aparecem na borda com o nome ao lado. Arrastar também atravessa de uma para outra.
- O botão do meio sobe um nível: era toda, depois todas as eras. A régua do alto mostra onde você está.

## Abrir no computador

A página lê os dados com `fetch`, então precisa de um servidor simples. Na pasta do projeto:

```
python3 -m http.server 8000
```

Depois abra `http://localhost:8000`. Também funciona no GitHub Pages sem etapa de build.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html`, `estilo.css`, `app.js` | A página. Não têm nenhum evento escrito dentro. |
| `dados/indice.json` | As eras, na ordem, e os futuros pontos de partida. |
| `dados/<era>.json` | A árvore de uma era. Uma era por arquivo. |
| `dados/bibliografia.json` | Livros e referências, usados por todas as eras. |
| `ferramentas/validar.mjs` | Confere os dados: `node ferramentas/validar.mjs`. |

## Como é um evento

```json
{
  "id": "batalha-de-canas",
  "titulo": "Batalha de Canas",
  "curto": "Canas",
  "peso": 2,
  "data": {
    "inicio": { "ano": -216, "mes": 8, "dia": 2 },
    "fim": { "ano": -216 },
    "texto": "2 de agosto de 216 a.C.",
    "tipo": "documentada",
    "nota": "Obrigatória se a data for tradicional ou disputada."
  },
  "resumo": "Uma frase.",
  "texto": ["Um parágrafo.", "Outro parágrafo."],
  "livros": ["goldsworthy-cartago"],
  "referencias": ["whe-canas", { "id": "suetonio-morte", "onde": "capítulo 80" }],
  "filhos": []
}
```

- `id`: minúsculas, números e hífen. É também o endereço (`#batalha-de-canas`), então não mude depois de publicar.
- `ano`: negativo para a.C. (`-44` é 44 a.C.). Não existe ano 0. `mes`, `dia` e `fim` são opcionais.
- `tipo`: `documentada`, `aproximada`, `tradicional` ou `disputada`. As três últimas aparecem na página.
- `curto`: o nome na bandeira. Até 24 letras.
- `peso`: a importância, que decide com quantos anos na tela o nome aparece. `1` com até 1.500 anos na tela; `2` com até 620 anos; `3` com até 170 (a vista de um século); `4` com até 50; `5` com até 6. Antes disso o evento é só um pontinho na água. Sem `peso`, o item é um período: dá nome ao trecho no alto da tela e não vira bandeira. Os limites estão em `LIMITE`, no `app.js`.
- `marco`: 1, 2, 3... Só nos poucos eventos que representam a era na vista de todas juntas; o número menor aparece antes.
- `filhos`: o mesmo formato, em qualquer profundidade e em ordem de data. O período do filho deve caber no do pai.

## Acrescentar uma era

1. Crie `dados/<id>.json` no formato acima, com `"natureza": "historia"` na raiz.
2. Em `dados/indice.json`, troque `"estado": "em-breve"` por `"pronto"` e preencha:
   - `arquivo`;
   - `cor` (o fundo) e `destaque` (faixa e bandeiras, cor clara para letra escura);
   - `arco`: `degrau`, `lintel`, `redondo`, `ogiva`, `abatido` ou `parabola`, o desenho do aqueduto;
   - `frente`: o trecho `[ano, ano]` em que o fundo é desta era quando nenhuma foi escolhida. Deve começar onde termina o da era anterior.
3. Acrescente os livros e as referências novas em `dados/bibliografia.json`.
4. Rode o validador.

A página não precisa mudar. As eras entram na ordem do índice, que é a ordem das faixas de cima para baixo.

## Livros e referências

Cada livro traz `conferido`: a página de editora, livraria ou catálogo onde autor, título, editora, ano e ISBN foram vistos. O validador confere o dígito do ISBN. Regra do projeto: o que não foi conferido numa fonte real não entra.

## Pontos de partida (preparado, ainda não construído)

`inicios`, em `dados/indice.json`, está vazio de propósito. Ele vai guardar a futura escolha da teoria do início. Cada item é um tronco próprio, com arquivo no mesmo formato das eras e fontes suas:

```json
{
  "id": "exemplo",
  "titulo": "Nome do ponto de partida",
  "natureza": "relato-religioso",
  "estado": "pronto",
  "arquivo": "dados/inicio-exemplo.json",
  "liga_em": "pre-historia"
}
```

- `natureza`: `relato-religioso` ou `explicacao-cientifica`. A raiz do arquivo repete o campo, e a página já sabe mostrar esse rótulo.
- `liga_em`: a era em que o tronco se junta à linha comum.

O validador já confere esse formato. Falta fazer a tela de escolha.
