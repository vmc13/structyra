import {
  BLOCK_MAX_LINES,
  DEPENDENCIES_PER_CAR,
  HOUSE_MAX_LINES,
  MAX_CARS,
  MAX_PEOPLE,
  SYMBOLS_PER_PERSON,
} from '@structyra/city-engine';
import type { LegendItem, Messages } from './en.js';

const number = new Intl.NumberFormat('pt-BR');
const plural = (count: number, one: string, many = `${one}s`): string =>
  `${number.format(count)} ${count === 1 ? one : many}`;

const LINES: LegendItem = {
  icon: 'lines',
  name: 'Linhas',
  meaning:
    'Dependências do arquivo selecionado: verdes até o que ele usa, brancas a partir de quem o usa. Uma linha tracejada é menos certa.',
};
const NOT_CODE = 'Um arquivo que não é código, como documentação, imagens ou configurações.';
const ROOT = 'raiz do repositório';

export const ptBR: Messages = {
  tagline: 'Seu código é um mundo. Explore.',
  importIntroduction:
    'Cole o endereço de um repositório público do GitHub para vê-lo como uma cidade. O código é lido, nunca executado.',
  readyCities: 'Ou explore uma cidade pronta:',
  readFiles: (done, total) => `${number.format(done)} de ${number.format(total)} arquivos`,
  repositoryAddress: 'Endereço do repositório',
  examples: 'Ou experimente',
  repositoryRef: 'Branch, tag ou commit (opcional)',
  defaultBranch: 'Branch padrão',
  buildCity: 'Construir a cidade',
  lookingUp: 'Procurando o repositório',
  openAnother: 'Abrir outro repositório',
  tryAgain: 'Tentar de novo',
  copyLink: 'Copiar link',
  linkCopied: 'Link copiado',
  linkNotCopied: 'Copie da barra de endereço',
  steps: {
    queued: 'Esperando uma vaga',
    fetching: 'Baixando o código',
    analysing: 'Lendo os arquivos e suas dependências',
    ready: 'Construindo a cidade',
  },
  errors: {
    'invalid-url':
      'Este não é o endereço de um repositório do GitHub. Ele deve ser parecido com https://github.com/dono/nome.',
    'invalid-request': 'Falta alguma coisa neste pedido. Confira o endereço e tente de novo.',
    'invalid-ref': 'Este não é um nome válido de branch, tag ou commit.',
    'repository-not-found':
      'O GitHub não tem um repositório público neste endereço. Confira se ele está escrito certo. Repositórios privados não são aceitos.',
    'repository-moved': 'Este repositório mudou de lugar. Use o novo endereço dele no GitHub.',
    'ref-not-found': 'Este repositório não tem essa branch, tag ou commit.',
    'too-large': 'Este repositório é grande demais. O limite é de 500 MB para um commit.',
    'too-many-files':
      'Este repositório tem arquivos demais. O limite é de 100.000 arquivos, sendo até 20.000 de código.',
    'too-large-for-browser':
      'Este repositório é grande demais para analisar no navegador. O limite é de 3.000 arquivos de código ou 40 MB de código.',
    'github-limit':
      'O GitHub limita quanto cada conexão pode ler por hora, e a sua chegou ao limite. Espere um pouco ou abra uma das cidades prontas.',
    'github-unreachable':
      'O GitHub não respondeu como esperado. Confira sua conexão e tente de novo.',
    timeout:
      'A análise passou do tempo permitido e foi interrompida. Um repositório menor deve funcionar.',
    cancelled: 'A análise foi interrompida. Tente de novo.',
    'git-failed': 'O GitHub não respondeu como esperado. Espere um momento e tente de novo.',
    'analysis-failed': 'A análise parou por causa de um problema inesperado com este repositório.',
    'not-found': 'Não há nenhuma análise neste endereço.',
    'not-ready': 'Esta cidade ainda não está pronta. Tente de novo daqui a pouco.',
    'rate-limited': 'Foram muitos pedidos em pouco tempo. Espere um minuto e tente de novo.',
    internal: 'Algo deu errado do nosso lado. Tente de novo.',
    unreachable: 'O Structyra não respondeu. Confira se ele está rodando e tente de novo.',
  },
  loading: 'Abrindo a cidade',
  noSnapshotTitle: 'Ainda não há uma cidade aqui',
  noSnapshotBody:
    'Analise um repositório público do GitHub a partir da pasta do projeto e recarregue a página:',
  noSnapshotCommand: 'pnpm analyze https://github.com/colinhacks/zod',
  invalidSnapshot:
    'Esta análise foi feita por outra versão. Rode a análise de novo e recarregue a página.',
  noWebGl: 'Este navegador não consegue desenhar a cidade em 3D, por isso você vê o mapa.',
  switchTo: { city: 'Ver em 3D', map: 'Ver como mapa' },
  map: 'Mapa da cidade',
  mapKeys:
    'As setas vão para o próximo arquivo naquela direção. Mais e menos mudam o zoom, e zero mostra a cidade inteira. A busca encontra qualquer arquivo pelo nome.',
  zoomIn: 'Aproximar',
  zoomOut: 'Afastar',
  selectedOnMap: (name, directory, value) =>
    `${name}, ${directory === '' ? ROOT : directory}. ${value}`,
  search: 'Buscar um arquivo',
  noResults: 'Nenhum arquivo encontrado',
  close: 'Fechar detalhes',
  resetView: 'Ver a cidade inteira',
  files: (count) => plural(count, 'arquivo de código', 'arquivos de código'),
  lines: (count) => plural(count, 'linha'),
  coverage: (known, total) =>
    `${number.format(known)} de ${plural(total, 'dependência interna localizada', 'dependências internas localizadas')}`,
  trees: (count) => `${plural(count, 'árvore')}: arquivos que não são código`,
  oversizedFiles: (count) =>
    plural(
      count,
      'arquivo de código grande demais para analisar',
      'arquivos de código grandes demais para analisar',
    ),
  lens: 'Colorir por',
  lenses: {
    language: 'Linguagem',
    lines: 'Linhas de código',
    complexity: 'Complexidade',
    coupling: 'Conexões',
    cycles: 'Ciclos',
  },
  lensHints: {
    language: 'A cor marca as linguagens que o Structyra analisa.',
    lines: 'Linhas em branco não contam, nem comentários nas linguagens que o Structyra analisa.',
    complexity: 'Funções mais pontos de decisão em cada arquivo.',
    coupling: 'Arquivos do repositório que cada arquivo usa ou que o usam.',
    cycles:
      'Arquivos que dependem uns dos outros em círculo. Importações só de tipos e ambíguas ficam de fora.',
  },
  range: (from, to) =>
    to === undefined
      ? `${number.format(from)} ou mais`
      : `${number.format(from)} a ${number.format(to)}`,
  notParsed: 'Ainda não analisado',
  inCycle: 'Em um ciclo',
  notInCycle: 'Fora de ciclos',
  noCycles: 'Nenhum ciclo encontrado',
  cycleGroup: (count) => plural(count, 'arquivo'),
  shortestCycle: 'Menor ciclo',
  cycleExplanation: (count) =>
    `Um de ${number.format(count)} arquivos que dependem todos uns dos outros. A partir daqui, cada arquivo usa o seguinte:`,
  legendTitle: { city: 'O que a cidade mostra', map: 'O que o mapa mostra' },
  legend: {
    city: [
      {
        icon: 'building',
        name: 'Prédio',
        meaning: `Um arquivo de código. Mais alto tem mais linhas de código, e mais largo tem mais funções e classes. Casas têm até ${number.format(HOUSE_MAX_LINES)} linhas, prédios médios até ${number.format(BLOCK_MAX_LINES)}, e torres têm mais.`,
      },
      {
        icon: 'windows',
        name: 'Janelas acesas',
        meaning: 'Quanto mais arquivos usam este, mais janelas dele ficam acesas.',
      },
      {
        icon: 'neon',
        name: 'Neon e telhado',
        meaning:
          'A cor deles segue o painel Colorir por. O prédio selecionado fica dourado, e os que não têm relação com ele escurecem.',
      },
      { icon: 'tree', name: 'Árvore', meaning: NOT_CODE },
      {
        icon: 'street',
        name: 'Rua',
        meaning: 'Separa as pastas. É mais larga perto da raiz do repositório.',
      },
      {
        icon: 'car',
        name: 'Carro',
        meaning: `Até ${number.format(DEPENDENCIES_PER_CAR)} dependências localizadas entre os arquivos que a rua contorna e o resto do repositório. Uma rua tem no máximo ${number.format(MAX_CARS)} carros.`,
      },
      {
        icon: 'person',
        name: 'Pessoa',
        meaning: `Até ${number.format(SYMBOLS_PER_PERSON)} funções e classes nos arquivos que estão direto naquela pasta. Uma pasta tem no máximo ${number.format(MAX_PEOPLE)} pessoas.`,
      },
      LINES,
      {
        icon: 'scenery',
        name: 'Só cenário',
        meaning:
          'Morros, céu, postes, texturas e as cores de carros, roupas e janelas não têm significado.',
      },
    ],
    map: [
      {
        icon: 'square',
        name: 'Quadrado',
        meaning:
          'Um arquivo de código, no mesmo lugar que em 3D. Mais largo tem mais funções e classes. A cor segue o painel Colorir por.',
      },
      { icon: 'circle', name: 'Círculo', meaning: NOT_CODE },
      {
        icon: 'street',
        name: 'Rua',
        meaning:
          'Separa as pastas. É mais larga perto da raiz do repositório, e as pastas mais internas são mais claras.',
      },
      LINES,
    ],
  },
  game: {
    title: 'Detetive',
    play: 'Jogar detetive',
    resume: 'Continuar o caso',
    leave: 'Pausar',
    missionOf: (current, total) => `Missão ${number.format(current)} de ${number.format(total)}`,
    questions: {
      tallest: 'Encontre o arquivo com mais linhas de código.',
      landmark: 'Encontre o arquivo que mais arquivos usam.',
      cycle:
        'Alguns arquivos daqui dependem uns dos outros em círculo. Encontre dois arquivos do mesmo círculo.',
    },
    impact: (name, count) =>
      `Se ${name} quebrasse, outros ${number.format(count)} arquivos poderiam quebrar junto, porque o usam direto ou por meio de outros. Encontre todos.`,
    bridge: (origin, destination) =>
      `${origin} não usa ${destination} direto, mas depende dele por meio de outro arquivo. Qual arquivo faz a ponte entre os dois?`,
    origin: { impact: 'Arquivo quebrado', bridge: 'Começo' },
    destination: 'Fim',
    foundOf: (found, needed) => `${number.format(found)} de ${number.format(needed)}`,
    hints: {
      tallest:
        'A altura segue as linhas de código, então procure o prédio mais alto. No mapa, escolha a cor por linhas de código.',
      landmark:
        'Quanto mais arquivos usam um arquivo, mais janelas dele ficam acesas. Compare “Usado por” nos detalhes.',
      cycle: 'No painel Colorir por, escolha Ciclos.',
      impact:
        'Selecione o arquivo quebrado e siga as linhas brancas. Depois faça o mesmo a partir de cada arquivo que encontrar.',
      bridge:
        'Selecione o começo e veja aonde vão as linhas verdes. Depois selecione o fim e veja de onde vêm as brancas. A ponte é o prédio que aparece nas duas.',
    },
    hintFolder: (directory) => `Procure em ${directory}.`,
    askHint: 'Quero uma dica (custa uma estrela)',
    showAnswer: 'Mostrar a resposta (sem estrelas)',
    selectFirst: 'Selecione um prédio para responder',
    alreadyFound: 'Você já encontrou este',
    inQuestion: 'Este arquivo faz parte da pergunta',
    answerWith: (name) => `Responder com ${name}`,
    shorter: (name, count) =>
      `${name} tem ${plural(count, 'linha')} de código. Outro arquivo tem mais.`,
    lessUsed: (name, count) =>
      `${name} é usado por ${plural(count, 'arquivo')}. Outro é usado por mais.`,
    noCircle: (name) => `${name} não está em nenhum círculo.`,
    otherCircle: (name) => `${name} não está no mesmo círculo que o primeiro arquivo.`,
    unaffected: (name, origin) => `${name} não depende de ${origin}.`,
    doesNotUse: (from, name) => `${from} não usa ${name}.`,
    solved: 'Resolvida',
    answerShown: 'Aqui está a resposta',
    solvedTallest: (name, count) =>
      `${name} tem ${plural(count, 'linha')} de código. Arquivos muito longos costumam ser mais difíceis de entender e mudar.`,
    solvedLandmark: (name, count) =>
      `${plural(count, 'arquivo usa', 'arquivos usam')} ${name}, então uma mudança nele pode alcançar uma grande parte do projeto.`,
    solvedCycle: (count) =>
      `Este círculo tem ${plural(count, 'arquivo')}. É difícil entender ou reaproveitar um sem os outros.`,
    solvedImpact: (origin) =>
      `Antes de mudar ${origin}, estes são os arquivos a conferir, até onde mostram as dependências localizadas.`,
    solvedBridge: (origin, middle, destination) =>
      `${origin} usa ${middle}, que usa ${destination}. Por isso uma mudança em ${destination} pode alcançar ${origin}, mesmo sem uma ligação direta.`,
    evidence: (count, shown) =>
      count > shown
        ? `A prova no código, ${number.format(shown)} de ${number.format(count)} linhas:`
        : 'A prova no código:',
    uses: (from, to) => `${from} usa ${to}`,
    nextMission: 'Próxima missão',
    seeResult: 'Ver o resultado',
    guideOf: (name) => `Você é guia da cidade ${name}`,
    guideMeaning: 'Você resolveu todas as missões e já sabe andar por este código.',
    caseClosed: 'Caso encerrado',
    closedMeaning: 'Resolva todas as missões sem ver a resposta para virar guia da cidade.',
    stars: (count, total) => `${number.format(count)} de ${number.format(total)} estrelas`,
    playAgain: 'Jogar de novo',
    fog: 'Névoa: as pastas acendem quando você seleciona um arquivo delas',
  },
  movingTraffic: 'Carros e pessoas em movimento',
  linesOfCode: 'Linhas de código',
  complexity: 'Complexidade',
  usedBy: 'Usado por',
  uses: 'Usa',
  symbols: 'Símbolos',
  nothing: 'Nada',
  showMore: (count) => `Mostrar mais (${plural(count, 'restante')})`,
  openSource: 'Abrir no GitHub',
  readSource: 'Ler o código',
  sourceOf: (name) => `Código de ${name}`,
  closeSource: 'Fechar o código',
  loadingSource: 'Carregando o código do GitHub',
  markedLines:
    'As linhas marcadas usam outros módulos. Uma marca tracejada é menos certa. Aponte para uma linha para ver detalhes.',
  sourceProblems: {
    missing: 'O GitHub não tem mais este arquivo no commit analisado.',
    unreachable: 'O GitHub não respondeu. Confira sua conexão e tente de novo.',
  },
  codeSearch: {
    Find: 'Buscar',
    next: 'próximo',
    previous: 'anterior',
    all: 'todos',
    'match case': 'diferenciar maiúsculas',
    regexp: 'expressão regular',
    'by word': 'palavra inteira',
    close: 'fechar',
    'current match': 'resultado atual',
    'on line': 'na linha',
    'Go to line': 'Ir para a linha',
    go: 'ir',
  },
  repositoryRoot: ROOT,
  parseErrors:
    'Uma parte deste arquivo não pôde ser analisada, então alguns detalhes podem faltar.',
  showDetails: 'Detalhes',
  hideDetails: 'Esconder',
  notCode: 'Este arquivo não é código, por isso não foi analisado.',
  languageNotParsed: (name) => `O Structyra ainda não analisa ${name}. Só as linhas são contadas.`,
  status: {
    verified: 'Verificada',
    inferred: 'Deduzida',
    ambiguous: 'Ambígua',
    unresolved: 'Não encontrada',
    external: 'Externa',
  },
  atLine: (line) => `linha ${number.format(line)}`,
  number: (value) => number.format(value),
};
