# Fresta Digital

Checklist diagnóstico das condições institucionais para o uso pedagógico das
tecnologias digitais na educação prisional.

Site estático, gratuito e de acesso aberto. **Nenhuma resposta é armazenada**:
o preenchimento fica no navegador de quem responde e o relatório em PDF é gerado
na própria máquina.

Endereço: <https://www.frestadigital.com.br>

## O que o site faz

A escola e a direção da unidade marcam o estágio de 28 itens distribuídos em sete
dimensões. Ao final, o site devolve um perfil por dimensão, leituras, orientações,
plano de ação e um relatório em PDF. Há também a opção de checklist impresso.

## Como rodar localmente

Não há etapa de build nem dependências a instalar. O site precisa ser servido por
HTTP, porque carrega o conteúdo do checklist por `fetch` e usa módulos ES.

```sh
python3 -m http.server 8000
# abra http://localhost:8000
```

## Estrutura

```
index.html                     página única; a navegação é montada em JavaScript
css/site.css                   estilos
js/app.js                      aplicação: rotas, telas e estado
js/calc.js                     cálculo do perfil por dimensão
js/report.js                   montagem do relatório em PDF
js/file.js                     salvar e retomar o preenchimento em arquivo
js/ui-text.js                  todos os textos de interface, em um só lugar
js/vendor/                     pdfmake e a fonte embutida para o PDF
content/checklist-v1.0.json    itens, dimensões, leituras e orientações
fonts/                         Atkinson Hyperlegible
img/unb.svg                    marca institucional
```

Para corrigir um texto da interface, edite `js/ui-text.js`. Para mudar itens,
dimensões ou orientações, edite `content/checklist-v1.0.json`.

## Publicação

GitHub Pages a partir da branch `main`, raiz do repositório. O arquivo `CNAME`
aponta para o domínio próprio e o `.nojekyll` desliga o processamento Jekyll.

## Como citar

> NORONHA, Filipe Matheus; FERREIRA, Bruno Santos. Fresta Digital: checklist
> diagnóstico das condições
> institucionais para o uso pedagógico das tecnologias digitais na educação
> prisional. Versão 1.0. Brasília: PPGE-MP/UnB, 2026. Disponível em:
> https://www.frestadigital.com.br.

## Licença

- Conteúdo (textos do checklist, leituras e orientações): Creative Commons
  Atribuição 4.0 Internacional (CC BY 4.0) — pode ser usado e adaptado, desde
  que os autores sejam citados.
- Código: licença MIT, em `LICENSE`.
- `js/vendor/pdfmake.min.js`: pdfmake, licença MIT, de seus próprios autores.
- Fonte Atkinson Hyperlegible: Braille Institute of America, sob SIL Open Font
  License 1.1.
