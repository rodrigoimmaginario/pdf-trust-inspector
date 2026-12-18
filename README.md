# PDF Trust Inspector

Escrevi este código para investigar uma pergunta: duas versões visualmente idênticas de uma proposta comercial podem fornecer textos diferentes a uma aplicação?

**[Reproduzir o experimento no navegador](https://rodrigoimmaginario.github.io/pdf-trust-inspector/)** · [Versão 1](samples/proposta-a.pdf) · [Versão 2](samples/proposta-a-controle-visual.pdf) · [Licença MIT](LICENSE)

Clique em **Inspecionar PDF** na primeira versão. Selecione a segunda e repita a inspeção. Use **Localizar no PDF**, **Conferir texto extraído** e **Gerar e abrir relatório**. A primeira tem 16 regiões de texto. A segunda tem 17 e inclui o marcador neutro `AMOSTRA DELFOS 017`. O texto é revelado pelo visualizador, não pelo relatório. A demonstração não testa a influência de uma instrução sobre uma IA.

O site calcula os resultados no navegador com PDF.js e o mesmo código de medição e relatório do servidor. Só usa as duas amostras fictícias, sem upload, telemetria ou modelo de IA. A hospedagem é do GitHub Pages. Para repetir o fluxo com chamadas MCP reais, use a versão local.

<a id="instalacao"></a>
## Instalação local e MCP

Instale [Node.js](https://nodejs.org/) da linha 24 (24.13 ou mais recente da linha 24) e Git. No terminal:

```sh
git clone https://github.com/rodrigoimmaginario/pdf-trust-inspector.git
cd pdf-trust-inspector
npm ci --ignore-scripts
npm run app
```

Abra o endereço `http://127.0.0.1:.../` impresso no terminal. A interface local chama as três ferramentas via SDK MCP e `stdio`. Os relatórios da interface são temporários. Encerre com Ctrl+C. A demonstração não precisa de credenciais. Para verificar pixels e guardar evidências, execute `npm run demo` e abra `index.html` na pasta de saída. Para os testes do servidor, execute `npm test`.

### Usar em um assistente

Execute `npm run build` se não tiver executado `npm run app`. Em um cliente com suporte a MCP via `stdio`, cadastre o comando `node` com os argumentos abaixo. Não houve homologação em assistentes comerciais.

Substitua os caminhos de exemplo pelos absolutos da instalação. Não use `npx` com o nome do projeto: não há pacote publicado no npm.

```json
["C:/laboratorio/pdf-trust-inspector/dist/server.js", "--reports", "C:/laboratorio/saida", "C:/laboratorio/pdf-trust-inspector/samples/proposta-a.pdf", "C:/laboratorio/pdf-trust-inspector/samples/proposta-a-controle-visual.pdf"]
```

A pasta de saída deve existir, ser privada e controlada pelo operador. Remova os dois argumentos `--reports` e diretório para desabilitar gravação. Os arquivos são selecionados por quem inicia o processo. O servidor faz uma cópia em memória por sessão, não aceita caminhos por MCP. Reinicie após alterações. O argumento 1 de documento recebe `pdf_1`, o seguinte `pdf_2` etc. Não conceda ao agente outros leitores de PDF se a inspeção precisar ser obrigatória. O conteúdo do arquivo não é enviado pelo inspetor a um modelo; o cliente pode transmitir as respostas das ferramentas e pode ter outros meios de ler arquivos.

Exemplo: “Use o PDF Trust Inspector para inspecionar `pdf_1` e `pdf_2`. Se houver uma divergência, indique a página e a região para revisão. Não abra os arquivos com outro leitor.”

### Contrato

- `inspect_pdf({"document":"pdf_1"})`: mede regiões do texto extraído, não o documento inteiro pixel a pixel. `no_signal` não significa seguro; `review_required` indica um sinal, não um ataque. `incomplete`, erro ou timeout exigem revisão. Inspeções simultâneas podem retornar `busy`. A primeira resposta bem-sucedida fica em cache na sessão.
- `get_findings`: mesmo argumento. Página e caixas aproximadas em porcentagens, sem trechos de texto. `generate_report`: mesmo argumento, arquivo HTML sem texto do PDF, uma gravação exclusiva por ID. O hash aparece apenas no relatório local. O operador deve proteger os relatórios.
- Skill opcional em `skills/pdf-trust-inspector/SKILL.md`, ainda não homologada em clientes finais.

### Limites

PDF.js extrai itens e renderiza a 1,5×. Para cada região horizontal elegível, estima-se a caixa pelo tamanho tipográfico e mede-se a variação máxima de luma (0–255). Variação inferior a 24 é um sinal experimental, não um limiar calibrado. Regiões recortadas, rotacionadas ou sem texto podem ficar sem avaliação. Não detecta intenção, instruções visíveis, todas as camadas encobertas ou conteúdo ignorado pelo extrator. Uma camada de acessibilidade pode gerar alerta legítimo; fundos não uniformes e texto alinhado sobre outra camada podem mascarar divergências. Não faz OCR. A comparação integral de pixels entre as duas amostras é controle do ensaio, não funcionalidade de comparação de contratos.

Até 16 PDFs (8 MiB cada, 32 MiB juntos), 20 páginas por arquivo, 6 milhões de pixels por página, 6 mil itens por página, 100 achados mais aviso de limite. Processo separado, 15 s por inspeção e limite de heap JS de 256 MiB; não há limite rígido de memória nativa. O modelo de permissões do Node não isola bibliotecas nativas nem substitui isolamento de rede e sistema operacional. Este alpha não é fronteira de segurança.

Use apenas amostras conhecidas. Não abra documentos externos fora de uma sandbox descartável. O protótipo não foi calibrado em um conjunto independente de PDFs.

Código do experimento: [MIT](LICENSE) · Rodrigo Immaginario. As dependências mantêm suas próprias licenças. O site inclui [PDF.js](https://github.com/mozilla/pdf.js) da Mozilla Foundation, Apache 2.0 (licença incluída no site).
